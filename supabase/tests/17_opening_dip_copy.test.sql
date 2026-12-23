-- D130: the opening dip is copied from last night's closing dip and follows its corrections.
begin;
create extension if not exists pgtap with schema extensions;
select plan(21);

insert into auth.users (id, email) values ('22222222-2222-2222-2222-222222222222', 'manager.x@users.pumphisaab.com');
create temp table ids on commit drop as
select p.id as x, public.current_business_date(p.id) as today,
  (select id from public.tanks where pump_id = p.id and product = 'HSD') as hsd,
  (select id from public.tanks where pump_id = p.id and product = 'MS') as ms
from public.pumps p where p.name = 'Shree Lokanath Filling Station';
grant select on ids to authenticated;
insert into public.pump_members (pump_id, user_id, username, full_name, role) values
  ((select x from ids), '22222222-2222-2222-2222-222222222222', 'manager.x', 'Manager X', 'MANAGER');
update public.pumps set first_business_date = (select today - 3 from ids) where id = (select x from ids);

-- One line per opening dip of a day: "123.4 cm copied", "nothing" when there is no number.
create function pg_temp.opening(p_day uuid, p_tank uuid) returns text language sql as $$
  select coalesce((select coalesce(dip_cm::text, 'empty') || case when copied then ' copied' else '' end from public.tank_readings
                   where day_id = p_day and tank_id = p_tank and reading_type = 'OPENING'), 'nothing');
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

-- A day before the pump's first day, with a closing dip: never copied into the first day.
create temp table d on commit drop as select
  public.open_day((select x from ids), (select today - 4 from ids)) as before_first,
  public.open_day((select x from ids), (select today - 3 from ids)) as d1,
  public.open_day((select x from ids), (select today - 2 from ids)) as d2;
insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm) select x, before_first, hsd, 'CLOSING', 55.5 from ids, d;
select is(pg_temp.opening((select d1 from d), (select hsd from ids)), 'nothing', 'The first day has nothing to copy');
select lives_ok($$ insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm) select x, d1, hsd, 'OPENING', 150.0 from ids, d $$,
  'so its opening dip is typed');
select is(pg_temp.opening((select d1 from d), (select hsd from ids)), '150.0', 'and marked as typed');

-- Closing dip typed when the next day is already open.
insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm) select x, d1, hsd, 'CLOSING', 123.4 from ids, d;
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '123.4 copied', 'A closing dip fills the next day''s opening dip');
select is((select round(dip_l, 2) from public.tank_readings where day_id = (select d2 from d) and reading_type = 'OPENING'), 13215.37, 'with its litres from the chart');
select is(pg_temp.opening((select d2 from d), (select ms from ids)), 'nothing', 'A tank without a closing dip stays empty');

-- A correction follows.
update public.tank_readings set dip_cm = 122.0 where day_id = (select d1 from d) and tank_id = (select hsd from ids) and reading_type = 'CLOSING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '122.0 copied', 'A corrected closing dip is followed');
update public.tank_readings set dip_cm = null where day_id = (select d1 from d) and tank_id = (select hsd from ids) and reading_type = 'CLOSING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), 'empty', 'A removed closing dip empties the copy');
update public.tank_readings set dip_cm = 121.0 where day_id = (select d1 from d) and tank_id = (select hsd from ids) and reading_type = 'CLOSING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '121.0 copied', 'and typing it again fills it again');

-- IOCL stock alone doesn't touch the dip.
update public.tank_readings set book_stock_l = 13000 where day_id = (select d2 from d) and tank_id = (select hsd from ids) and reading_type = 'OPENING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '121.0 copied', 'Typing the IOCL stock keeps the copied dip');

-- Changed by hand: kept.
update public.tank_readings set dip_cm = 119.0 where day_id = (select d2 from d) and tank_id = (select hsd from ids) and reading_type = 'OPENING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '119.0', 'An opening dip changed by hand is marked as typed');
update public.tank_readings set dip_cm = 120.0 where day_id = (select d1 from d) and tank_id = (select hsd from ids) and reading_type = 'CLOSING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '119.0', 'and a later correction of the closing dip doesn''t change it');
select is((select s7_flag from public.v_tank_day where day_id = (select d2 from d) and tank_id = (select hsd from ids)), true, 'S7 still shows the owner that it differs from last night');
update public.tank_readings set dip_cm = null where day_id = (select d2 from d) and tank_id = (select hsd from ids) and reading_type = 'OPENING';
select is(pg_temp.opening((select d2 from d), (select hsd from ids)), '120.0 copied', 'Emptying the box brings back last night''s closing dip');

-- Opened after the closing dip was typed.
insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm) select x, d2, ms, 'CLOSING', 88.8 from ids, d;
create temp table d3 on commit drop as select public.open_day((select x from ids), (select today - 1 from ids)) as id;
select is(pg_temp.opening((select id from d3), (select ms from ids)), '88.8 copied', 'A day opened later copies too');
select is((select done from public.day_sections((select id from d3)) where section = 'openingDip'), false, 'Opening dip isn''t done while a tank has none');
insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm) select x, d2, hsd, 'CLOSING', 90.0 from ids, d;
select is((select done from public.day_sections((select id from d3)) where section = 'openingDip'), true, 'and done by itself once every tank has a number');

-- Rows saved before this migration keep their own number, even on a submitted day; a copied one follows and tells the owner.
reset role;
update public.business_days set status = 'SUBMITTED' where id in (select d2 from d union select id from d3);
set local role authenticated;
update public.tank_readings set dip_cm = 89.0 where day_id = (select d2 from d) and tank_id = (select hsd from ids) and reading_type = 'CLOSING';
select is(pg_temp.opening((select id from d3), (select hsd from ids)), '89.0 copied', 'After Submit a correction still follows');
reset role;
select is((select count(*)::int from public.owner_alerts), 2, 'and the owner gets an alert for both days');

-- The app saves with "insert or update" and no version, so a row changed many times can still be changed.
set local role authenticated;
select ok((select version > 1 from public.tank_readings where day_id = (select id from d3) and tank_id = (select hsd from ids) and reading_type = 'OPENING'),
  'The copied row was changed before');
select lives_ok($$ insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm, book_stock_l)
  values ((select x from ids), (select id from d3), (select hsd from ids), 'OPENING', 88.0, null)
  on conflict (day_id, tank_id, reading_type) do update set pump_id = excluded.pump_id, dip_cm = excluded.dip_cm, book_stock_l = excluded.book_stock_l $$,
  'and saving it the way the app does still works');
reset role;

select * from finish();
rollback;
