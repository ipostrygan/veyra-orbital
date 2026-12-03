-- Seed: 3 tiers, 6 cabins, 12 departures across 2031–2032 (2 sold out).
-- Idempotent: safe to run again on a database that already holds this data.
-- The 2031 season has six flights of four seats: the 24 seats the site promises.

insert into public.cabin_types (slug, name, size_m2, view, max_guests, price_modifier_usd, sort_order) values
  ('meridian-berth',   'Meridian Berth',    9.5, 'nadir',     1,       0, 1),
  ('zenith-room',      'Zenith Room',      11.0, 'zenith',    2,  250000, 2),
  ('dawnline-cabin',   'Dawnline Cabin',   12.5, 'horizon',   2,  400000, 3),
  ('nadir-studio',     'Nadir Studio',     14.0, 'nadir',     2,  650000, 4),
  ('horizon-suite',    'Horizon Suite',    18.0, 'horizon',   2, 1100000, 5),
  ('cupola-residence', 'Cupola Residence', 24.0, 'panoramic', 4, 2400000, 6)
on conflict (slug) do nothing;

-- After the cabins: a tier may include one, which waives its supplement.
insert into public.tiers (slug, name, nights, price_from_usd, features, included_cabin_id, sort_order)
select v.slug, v.name, v.nights, v.price_from_usd, v.features, c.id, v.sort_order
from (values
  ('orbit',  'Orbit',  7,  2400000, null,            array[
    'Seven nights aboard the station',
    'Private cabin with an Earth-facing window',
    'Twelve weeks of flight preparation',
    'Chef-prepared tasting menu in orbit'
  ], 1),
  ('apogee', 'Apogee', 7,  4900000, 'horizon-suite', array[
    'Seven nights aboard the station',
    'Private window suite',
    'One guided spacewalk',
    'Personal flight surgeon, training to recovery'
  ], 2),
  ('zenith', 'Zenith', 10, null,    'zenith-room',   array[
    'Ten nights aboard the station',
    'The entire top deck, for your party alone',
    'Launch window set around you',
    'Dedicated crew of four'
  ], 3)
) as v(slug, name, nights, price_from_usd, cabin_slug, features, sort_order)
left join public.cabin_types c on c.slug = v.cabin_slug
on conflict (slug) do nothing;

insert into public.departures (code, launch_date, return_date, launch_site, total_seats, status) values
  ('VX-01', '2031-03-21 06:00Z', '2031-03-29 06:00Z', 'Kourou, French Guiana',   4, 'sold_out'),
  ('VX-02', '2031-05-16 04:30Z', '2031-05-24 04:30Z', 'Cape Canaveral, Florida', 4, 'sold_out'),
  ('VX-03', '2031-07-11 05:15Z', '2031-07-19 05:15Z', 'Kourou, French Guiana',   4, 'open'),
  ('VX-04', '2031-09-05 06:45Z', '2031-09-13 06:45Z', 'Mahia, New Zealand',      4, 'open'),
  ('VX-05', '2031-10-31 03:30Z', '2031-11-08 03:30Z', 'Cape Canaveral, Florida', 4, 'open'),
  ('VX-06', '2031-12-19 07:00Z', '2031-12-27 07:00Z', 'Kourou, French Guiana',   4, 'open'),
  ('VX-07', '2032-02-13 06:00Z', '2032-02-21 06:00Z', 'Mahia, New Zealand',      6, 'open'),
  ('VX-08', '2032-04-09 05:30Z', '2032-04-17 05:30Z', 'Kourou, French Guiana',   6, 'open'),
  ('VX-09', '2032-06-04 04:45Z', '2032-06-12 04:45Z', 'Cape Canaveral, Florida', 6, 'open'),
  ('VX-10', '2032-07-30 06:15Z', '2032-08-07 06:15Z', 'Kourou, French Guiana',   6, 'open'),
  ('VX-11', '2032-09-24 05:00Z', '2032-10-02 05:00Z', 'Mahia, New Zealand',      6, 'open'),
  ('VX-12', '2032-11-19 06:30Z', '2032-11-27 06:30Z', 'Cape Canaveral, Florida', 6, 'open')
on conflict (code) do nothing;

-- Fictional guests who fill VX-01 and VX-02, plus two early bookings elsewhere.
-- Seed rows carry no idempotency key: they never came through the API.
insert into public.reservations (
  reference, departure_id, cabin_type_id, tier_id, guests,
  full_name, email, phone, date_of_birth, nationality, requests, status, total_price_usd
)
select
  s.reference, d.id, c.id, t.id, s.guests,
  s.full_name, s.email, s.phone, s.date_of_birth::date, s.nationality, s.requests,
  s.status::public.reservation_status,
  case when t.price_from_usd is null then null
       else t.price_from_usd * s.guests
            + case when t.included_cabin_id = c.id then 0 else c.price_modifier_usd end
  end
from (values
  ('VO-31-A7K2', 'VX-01', 'horizon-suite',    'apogee',    2, 'Ines Calloway',   'ines@example.com',    '+442079460958', '1978-04-12', 'GB', 'Window side, please.', 'confirmed'),
  ('VO-31-M3QD', 'VX-01', 'zenith-room',      'orbit',     2, 'Tomas Ekdahl',    'tomas@example.com',   '+46701234567',  '1984-09-30', 'SE', null,                   'confirmed'),
  ('VO-31-R8VW', 'VX-02', 'cupola-residence', 'zenith',    4, 'Amara Okonkwo',   'amara@example.com',   '+2348031234567','1971-01-05', 'NG', 'Vegetarian menu for two guests.', 'confirmed'),
  ('VO-31-H2NB', 'VX-03', 'nadir-studio',     'apogee',    1, 'Julien Marchetti','julien@example.com',  '+33612345678',  '1990-06-21', 'FR', null,                   'pending'),
  ('VO-32-C9TX', 'VX-08', 'dawnline-cabin',   'orbit',     2, 'Hana Fujisawa',   'hana@example.com',    '+819012345678', '1982-11-02', 'JP', 'Celebrating an anniversary.', 'pending')
) as s(reference, departure_code, cabin_slug, tier_slug, guests, full_name, email, phone,
       date_of_birth, nationality, requests, status)
join public.departures  d on d.code = s.departure_code
join public.cabin_types c on c.slug = s.cabin_slug
join public.tiers       t on t.slug = s.tier_slug
on conflict (reference) do nothing;
