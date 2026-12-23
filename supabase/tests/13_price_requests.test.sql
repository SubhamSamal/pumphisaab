-- D129: only the owner sets the price; every day uses the price in force, with no confirm tap.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- ── Setup (as the database owner) ─────────────────────────────────────────
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.x@users.pumphisaab.com'),
  ('22222222-2222-2222-2222-222222222222', 'manager.x@users.pumphisaab.com'),
  ('33333333-3333-3333-3333-333333333333', 'manager.y@users.pumphisaab.com');

create temp table ids on commit drop as
select p.id as x, gen_random_uuid() as y, public.current_business_date(p.id) as today, gen_random_uuid() as done_day
from public.pumps p where p.name = 'Shree Lokanath Filling Station';
grant select on ids to authenticated, anon;

insert into public.pumps (id, name, rules) select y, 'Pump Y', '{}'::jsonb from ids;
insert into public.pump_members (pump_id, user_id, username, full_name, role) values
  ((select x from ids), '11111111-1111-1111-1111-111111111111', 'owner.x', 'Owner X', 'OWNER'),
  ((select x from ids), '22222222-2222-2222-2222-222222222222', 'manager.x', 'Manager X', 'MANAGER'),
  ((select y from ids), '33333333-3333-3333-3333-333333333333', 'manager.y', 'Manager Y', 'MANAGER');
-- The owner's dealer margin on the price in force (D64): an approved price carries it over.
update public.fuel_prices set margin_per_l = 2.60 where pump_id = (select x from ids) and product = 'HSD';
insert into public.business_days (id, pump_id, business_date) select done_day, x, today - 1 from ids;
update public.business_days set status = 'SUBMITTED', ms_price = 110.07, hsd_price = 101.74 where id = (select done_day from ids);
insert into public.credit_customers (pump_id, name) select x, 'Test Transport' from ids;

-- ── Manager of pump X ─────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

create temp table opened on commit drop as select public.open_day((select x from ids)) as today_id;
select is((select array[ms_price, hsd_price] from public.v_business_days where id = (select today_id from opened)), array[110.07, 101.74]::numeric[],
  'A new day has the price in force, with nothing to tap');
select ok((select price_confirmed from public.v_business_days where id = (select today_id from opened)), 'and it counts as ready for money');
select throws_ok($$ select public.request_price((select today_id from opened), 'HSD', 102.10) $$,
  'P0001', 'Only the owner changes the price now. Tell the owner the new price.', 'An older app''s "Price is different" is refused for a manager');
select throws_ok($$ select public.request_price((select today_id from opened), 'HSD', 102.10) $$, 'P0001', null, 'every time');
select throws_ok($$ insert into public.price_requests (pump_id, day_id, product, per_litre, starts_on)
  values ((select x from ids), (select today_id from opened), 'MS', 1, (select today from ids)) $$,
  '42501', null, 'Requests can''t be written directly');
select throws_ok($$ insert into public.fuel_prices (pump_id, product, per_litre, starts_on) values ((select x from ids), 'MS', 120, (select today from ids)) $$,
  '42501', null, 'Hard rule 10: a manager can''t add a price');

-- Two diesel slips today (one typed in rupees, one in litres), one petrol, and one on the submitted day.
insert into public.credit_sales (pump_id, day_id, shift_id, customer_id, vehicle_no, slip_no, product, entry_by, rupees, litres, rate)
select i.x, s.day_id, s.id, c.id, 'OD01AB1234', v.no, v.product, v.by, v.rs, v.l, 1
from ids i, public.credit_customers c, public.shifts s,
  lateral (values ('1', 'HSD', 'RUPEES', 1000, 1), ('2', 'HSD', 'LITRES', 1, 10), ('3', 'MS', 'LITRES', 1, 10)) v(no, product, by, rs, l)
where c.pump_id = i.x and c.name = 'Test Transport' and s.day_id = (select today_id from opened) and s.shift_code = 'A';
select public.open_day((select x from ids), (select today - 1 from ids));
insert into public.credit_sales (pump_id, day_id, shift_id, customer_id, vehicle_no, slip_no, product, entry_by, rupees, litres, rate)
select i.x, s.day_id, s.id, c.id, 'OD01AB1234', '4', 'HSD', 'LITRES', 1, 10, 1
from ids i, public.credit_customers c, public.shifts s
where c.pump_id = i.x and c.name = 'Test Transport' and s.day_id = (select done_day from ids) and s.shift_code = 'A';

-- ── Manager of pump Y can't see pump X's days ─────────────────────────────
set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select throws_ok($$ select public.confirm_prices((select today_id from opened)) $$, '42501', 'Day not found.', 'Another pump''s manager can''t touch the day');

-- ── Owner of pump X ───────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$ insert into public.fuel_prices (pump_id, product, per_litre, starts_on) values ((select x from ids), 'HSD', 105.00, (select today from ids)) $$,
  'The owner adds a diesel price that starts today');
select is((select hsd_price from public.v_business_days where id = (select today_id from opened)), 105.00, 'Today uses it at once');
select is((select string_agg(slip_no || ': ' || rupees || ' = ' || litres || ' L at ' || rate, ', ' order by slip_no) from public.credit_sales where day_id = (select today_id from opened)),
  '1: 1000.00 = 9.53 L at 105.00, 2: 1050.00 = 10.00 L at 105.00, 3: 1100.70 = 10.00 L at 110.07',
  'Today''s diesel slips follow: rupees typed stay, litres typed stay, petrol is untouched');
select is((select rupees || ' at ' || rate from public.credit_sales where slip_no = '4'), '1017.40 at 101.74', 'A slip on a submitted day keeps its price');
select is((select hsd_price from public.v_business_days where id = (select done_day from ids)), 101.74, 'and so does the submitted day');
select lives_ok($$ insert into public.fuel_prices (pump_id, product, per_litre, starts_on) values ((select x from ids), 'MS', 120.00, (select today + 1 from ids)) $$,
  'A price that starts tomorrow');
select is((select ms_price from public.v_business_days where id = (select today_id from opened)), 110.07, 'doesn''t change today');
create temp table req on commit drop as select public.request_price((select today_id from opened), 'MS', 111.11) as id;
select is((select status from public.price_requests where id = (select id from req)), 'APPROVED',
  'The owner''s "Price is different" in an older app still adds the price at once');
select is((select ms_price from public.v_business_days where id = (select today_id from opened)), 111.11, 'and today uses it');

select * from finish();
rollback;
