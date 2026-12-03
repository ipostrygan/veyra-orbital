-- The 2031 mission line-up: Orbit, Apogee and Zenith.
--
-- A tier can now include a cabin (Apogee: the Horizon Suite; Zenith: the
-- Zenith Room, the whole top deck). Booking that cabin on that tier waives
-- the cabin's supplement, so the price matches what the tier card promises.

alter table public.tiers
  add column included_cabin_id uuid references public.cabin_types (id);

-- Databases seeded with the first line-up: rename and reprice in place, so
-- existing reservations keep their tier. On a fresh database these touch no
-- rows, and seed.sql inserts the same values.
update public.tiers set slug = 'zenith', name = 'Zenith' where slug = 'sovereign';

update public.tiers t
set nights            = v.nights,
    price_from_usd    = v.price_from_usd,
    features          = v.features,
    included_cabin_id = (select c.id from public.cabin_types c where c.slug = v.cabin_slug)
from (values
  ('orbit',  7,  2400000, null,             array[
    'Seven nights aboard the station',
    'Private cabin with an Earth-facing window',
    'Twelve weeks of flight preparation',
    'Chef-prepared tasting menu in orbit'
  ]),
  ('apogee', 7,  4900000, 'horizon-suite',  array[
    'Seven nights aboard the station',
    'Private window suite',
    'One guided spacewalk',
    'Personal flight surgeon, training to recovery'
  ]),
  ('zenith', 10, null,    'zenith-room',    array[
    'Ten nights aboard the station',
    'The entire top deck, for your party alone',
    'Launch window set around you',
    'Dedicated crew of four'
  ])
) as v(slug, nights, price_from_usd, cabin_slug, features)
where t.slug = v.slug;

-- Booking: unchanged but for step 6, which waives an included cabin's supplement.
create or replace function public.create_reservation(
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
           else v_tier.price_from_usd * p_guests
                + case when v_tier.included_cabin_id = v_cabin.id then 0 else v_cabin.price_modifier_usd end
      end,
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
