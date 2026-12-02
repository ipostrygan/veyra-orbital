-- VEYRA ORBITAL: catalogue, departures, reservations, rate limits.
--
-- The app talks to these tables only through the server (secret key), never from
-- the browser. RLS is on everywhere with no policies, so the anon and
-- authenticated roles can read and write nothing.

create type public.departure_status as enum ('open', 'sold_out', 'closed');
create type public.reservation_status as enum ('pending', 'confirmed', 'cancelled');

-- Catalogue -------------------------------------------------------------------

create table public.tiers (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name           text not null,
  nights         smallint not null check (nights > 0),
  -- Per guest. NULL = priced on request.
  price_from_usd integer check (price_from_usd > 0),
  features       text[] not null default '{}',
  sort_order     smallint not null default 0
);

create table public.cabin_types (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name               text not null,
  size_m2            numeric(5, 1) not null check (size_m2 > 0),
  view               text not null check (view in ('nadir', 'horizon', 'zenith', 'panoramic')),
  max_guests         smallint not null check (max_guests between 1 and 4),
  -- Once per reservation, on top of the tier price per guest.
  price_modifier_usd integer not null default 0 check (price_modifier_usd >= 0),
  sort_order         smallint not null default 0
);

create table public.departures (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  launch_date timestamptz not null,
  return_date timestamptz not null,
  launch_site text not null,
  total_seats smallint not null check (total_seats > 0),
  status      public.departure_status not null default 'open',
  check (return_date > launch_date)
);

-- Reservations ----------------------------------------------------------------

create table public.reservations (
  id              uuid primary key default gen_random_uuid(),
  reference       text not null unique check (reference ~ '^VO-[0-9]{2}-[A-HJ-NP-Z2-9]{4}$'),
  departure_id    uuid not null references public.departures (id),
  cabin_type_id   uuid not null references public.cabin_types (id),
  tier_id         uuid not null references public.tiers (id),
  guests          smallint not null check (guests between 1 and 4),
  full_name       text not null check (char_length(full_name) between 2 and 120),
  email           text not null check (char_length(email) <= 254),
  phone           text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  date_of_birth   date not null,
  nationality     char(2) not null check (nationality ~ '^[A-Z]{2}$'),
  requests        text check (char_length(requests) <= 1000),
  status          public.reservation_status not null default 'pending',
  total_price_usd integer check (total_price_usd >= 0),
  -- A client retry with the same key returns the original reservation.
  idempotency_key text unique,
  request_hash    text,
  created_at      timestamptz not null default now(),
  check ((idempotency_key is null) = (request_hash is null))
);

-- Seat counting reads every live reservation on a departure.
create index reservations_departure_live_idx
  on public.reservations (departure_id) include (guests)
  where status <> 'cancelled';

-- Seats taken = guests on pending and confirmed reservations.
create view public.departure_availability
with (security_invoker = true) as
select
  d.*,
  greatest(
    d.total_seats - coalesce(sum(r.guests) filter (where r.status <> 'cancelled'), 0),
    0
  )::integer as seats_remaining
from public.departures d
left join public.reservations r on r.departure_id = d.id
group by d.id;

-- Rate limiting (fixed window, shared by every server instance) ----------------

create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (key, window_start)
);

create function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz :=
    to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into rate_limits as rl (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set hits = rl.hits + 1
  returning rl.hits into v_hits;

  -- Cheap housekeeping: about one call in a hundred clears windows older than a day.
  if random() < 0.01 then
    delete from rate_limits where window_start < now() - interval '1 day';
  end if;

  return query select
    v_hits <= p_limit,
    greatest(p_limit - v_hits, 0),
    v_window + make_interval(secs => p_window_seconds);
end;
$$;

-- References ------------------------------------------------------------------

-- Four characters from a 32-symbol alphabet. The bytes come from gen_random_uuid(),
-- which is cryptographically random and needs no extension. Bytes 0–5 of a v4
-- UUID are fully random, and 256 % 32 = 0, so there is no modulo bias.
create function public.reservation_code(p_length integer default 4)
returns text
language sql
volatile
as $$
  select string_agg(
    substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + get_byte(s.bytes, i) % 32, 1),
    '' order by i
  )
  from (select uuid_send(gen_random_uuid()) as bytes) s,
       generate_series(0, least(p_length, 6) - 1) as i;
$$;

-- Booking ---------------------------------------------------------------------

-- Creates a reservation in one transaction. Returns a JSON outcome rather than
-- raising, so the API can map each case to its HTTP status:
--   created | replayed           → { reference }
--   invalid                      → { fields }
--   sold_out | departure_closed | key_reused
--   insufficient_seats           → { seats_remaining }
create function public.create_reservation(
  p_departure_id    uuid,
  p_cabin_type_id   uuid,
  p_tier_id         uuid,
  p_guests          integer,
  p_full_name       text,
  p_email           text,
  p_phone           text,
  p_date_of_birth   date,
  p_nationality     text,
  p_requests        text,
  p_idempotency_key text,
  p_request_hash    text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_departure  departures%rowtype;
  v_cabin      cabin_types%rowtype;
  v_tier       tiers%rowtype;
  v_existing   reservations%rowtype;
  v_fields     jsonb := '{}'::jsonb;
  v_taken      integer;
  v_remaining  integer;
  v_reference  text;
  v_constraint text;
begin
  -- 1. Lock the departure row. Every booking for this departure queues here,
  --    so the seat count below can't change until this transaction ends.
  select * into v_departure from departures where id = p_departure_id for update;
  if not found then
    return jsonb_build_object(
      'outcome', 'invalid',
      'fields', jsonb_build_object('departureId', 'This departure does not exist.')
    );
  end if;

  -- 2. Idempotency, checked under the lock: of two concurrent retries, the
  --    second waits above, then sees the first one's reservation here.
  select * into v_existing from reservations where idempotency_key = p_idempotency_key;
  if found then
    if v_existing.request_hash = p_request_hash then
      return jsonb_build_object('outcome', 'replayed', 'reference', v_existing.reference);
    end if;
    return jsonb_build_object('outcome', 'key_reused');
  end if;

  -- 3. Cabin and tier.
  select * into v_cabin from cabin_types where id = p_cabin_type_id;
  if not found then
    v_fields := v_fields || jsonb_build_object('cabinTypeId', 'This cabin does not exist.');
  elsif p_guests > v_cabin.max_guests then
    v_fields := v_fields || jsonb_build_object(
      'guests',
      format('The %s sleeps up to %s %s.', v_cabin.name, v_cabin.max_guests,
             case when v_cabin.max_guests = 1 then 'guest' else 'guests' end)
    );
  end if;

  select * into v_tier from tiers where id = p_tier_id;
  if not found then
    v_fields := v_fields || jsonb_build_object('tierId', 'This tier does not exist.');
  end if;

  if v_fields <> '{}'::jsonb then
    return jsonb_build_object('outcome', 'invalid', 'fields', v_fields);
  end if;

  -- 4. Availability.
  if v_departure.status = 'closed' or v_departure.launch_date <= now() then
    return jsonb_build_object('outcome', 'departure_closed');
  end if;

  select coalesce(sum(guests), 0) into v_taken
  from reservations
  where departure_id = v_departure.id and status <> 'cancelled';
  v_remaining := v_departure.total_seats - v_taken;

  if v_departure.status = 'sold_out' or v_remaining <= 0 then
    return jsonb_build_object('outcome', 'sold_out');
  end if;
  if p_guests > v_remaining then
    return jsonb_build_object('outcome', 'insufficient_seats', 'seats_remaining', v_remaining);
  end if;

  -- 5. Reference, unique across all reservations.
  loop
    v_reference := 'VO-' || to_char(v_departure.launch_date at time zone 'UTC', 'YY')
                   || '-' || reservation_code(4);
    exit when not exists (select 1 from reservations where reference = v_reference);
  end loop;

  -- 6. Insert. The price comes from the database, never from the client.
  begin
    insert into reservations (
      reference, departure_id, cabin_type_id, tier_id, guests,
      full_name, email, phone, date_of_birth, nationality, requests,
      total_price_usd, idempotency_key, request_hash
    ) values (
      v_reference, v_departure.id, v_cabin.id, v_tier.id, p_guests,
      p_full_name, p_email, p_phone, p_date_of_birth, p_nationality, p_requests,
      case when v_tier.price_from_usd is null then null
           else v_tier.price_from_usd * p_guests + v_cabin.price_modifier_usd end,
      p_idempotency_key, p_request_hash
    );
  exception when unique_violation then
    -- The departure lock can't stop the same key arriving at the same moment
    -- for a *different* departure. That is a different request, so it's a reuse.
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'reservations_idempotency_key_key' then
      return jsonb_build_object('outcome', 'key_reused');
    end if;
    raise;
  end;

  if v_remaining - p_guests = 0 then
    update departures set status = 'sold_out' where id = v_departure.id;
  end if;

  return jsonb_build_object('outcome', 'created', 'reference', v_reference);
end;
$$;

-- Access ----------------------------------------------------------------------

alter table public.tiers        enable row level security;
alter table public.cabin_types  enable row level security;
alter table public.departures   enable row level security;
alter table public.reservations enable row level security;
alter table public.rate_limits  enable row level security;

revoke all on function public.hit_rate_limit(text, integer, integer) from public;
revoke all on function public.reservation_code(integer) from public;
revoke all on function public.create_reservation(
  uuid, uuid, uuid, integer, text, text, text, date, text, text, text, text
) from public;

do $$
begin
  -- Supabase roles. Guarded so the migration also runs on plain Postgres.
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.hit_rate_limit(text, integer, integer) from anon, authenticated';
    execute 'revoke all on function public.reservation_code(integer) from anon, authenticated';
    execute 'revoke all on function public.create_reservation(uuid, uuid, uuid, integer, text, text, text, date, text, text, text, text) from anon, authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.hit_rate_limit(text, integer, integer) to service_role';
    execute 'grant execute on function public.create_reservation(uuid, uuid, uuid, integer, text, text, text, date, text, text, text, text) to service_role';
  end if;
end;
$$;
