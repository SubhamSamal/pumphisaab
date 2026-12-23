-- D127: a manager's change to a submitted day tells the owner (owner_alerts): before → after,
-- one alert per sitting, every day table covered, only the owner sees it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner.x@users.pumphisaab.com'),
  ('22222222-2222-2222-2222-222222222222', 'manager.x@users.pumphisaab.com'),
  ('33333333-3333-3333-3333-333333333333', 'owner.y@users.pumphisaab.com');

create temp table ids on commit drop as
select p.id as x, gen_random_uuid() as y, public.current_business_date(p.id) as today,
  (select id from public.tanks where pump_id = p.id and product = 'HSD') as hsd,
  (select id from public.nozzles where pump_id = p.id and label = 'HSD-3') as hsd3,
  (select id from public.payment_types where pump_id = p.id and name = 'Paytm') as paytm,
  (select id from public.payment_types where pump_id = p.id and name = 'Cash') as cash,
  (select id from public.cash_denominations where pump_id = p.id and value = 500) as note500,
  (select id from public.expense_categories where pump_id = p.id order by sort_order limit 1) as category,
  gen_random_uuid() as ramesh, gen_random_uuid() as suresh, gen_random_uuid() as customer,
  gen_random_uuid() as receipt, gen_random_uuid() as line, gen_random_uuid() as slip
from public.pumps p where p.name = 'Shree Lokanath Filling Station';
grant select on ids to authenticated, anon;

insert into public.pumps (id, name, rules) select y, 'Pump Y', '{}'::jsonb from ids;
insert into public.pump_members (pump_id, user_id, username, full_name, role) values
  ((select x from ids), '11111111-1111-1111-1111-111111111111', 'owner.x', 'Owner X', 'OWNER'),
  ((select x from ids), '22222222-2222-2222-2222-222222222222', 'manager.x', 'Manager X', 'MANAGER'),
  ((select y from ids), '33333333-3333-3333-3333-333333333333', 'owner.y', 'Owner Y', 'OWNER');
insert into public.staff (id, pump_id, name) select ramesh, x, 'Ramesh' from ids union all select suresh, x, 'Suresh' from ids;
insert into public.credit_customers (id, pump_id, name) select customer, x, 'Test Transport' from ids;
update public.pumps set first_business_date = (select today - 5 from ids) where id = (select x from ids);

-- Two days in a row, HSD-3 typed on the first day's Shift C and the next day's Shift A.
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';
create temp table d on commit drop as select public.open_day((select x from ids), (select today - 5 from ids)) as day,
  public.open_day((select x from ids), (select today - 4 from ids)) as next_day;
create temp table s on commit drop as select
  (select id from public.shifts where day_id = (select day from d) and shift_code = 'A') as a,
  (select id from public.shifts where day_id = (select day from d) and shift_code = 'C') as c,
  (select id from public.shifts where day_id = (select next_day from d) and shift_code = 'A') as next_a;
insert into public.nozzle_readings (pump_id, day_id, shift_id, nozzle_id, opening, opening_typed, closing) select x, (select day from d), (select a from s), hsd3, 0, true, 900 from ids;
insert into public.nozzle_readings (pump_id, day_id, shift_id, nozzle_id, opening, opening_typed, closing) select x, (select day from d), (select c from s), hsd3, 900, true, 1000 from ids;
insert into public.nozzle_readings (pump_id, day_id, shift_id, nozzle_id, closing) select x, (select next_day from d), (select next_a from s), hsd3, 1200 from ids;
insert into public.shift_payments (pump_id, day_id, shift_id, payment_type_id, amount) select x, (select day from d), (select a from s), paytm, 500 from ids;
reset role;
select is((select count(*)::int from public.owner_alerts), 0, 'Filling a day that isn''t submitted tells nobody');
update public.business_days set status = 'SUBMITTED' where id in (select day from d union select next_day from d);
create view pg_temp.lines as
  select a.day_id, x ->> 'label' as label, x ->> 'unit' as unit, x ->> 'old' as old, x ->> 'new' as new
  from public.owner_alerts a, jsonb_array_elements(a.changes) x;
grant select on pg_temp.lines to authenticated;

-- ── One change, before → after ────────────────────────────────────────────
set local role authenticated;
update public.shift_payments set amount = 450 where shift_id = (select a from s);
reset role;
select is((select label || '|' || unit || '|' || old || '|' || new from lines), 'Shift A · Paytm|RS|500.00|450.00', 'Paytm ₹500 → ₹450 on a submitted day tells the owner');
select is((select created_by from public.owner_alerts), '22222222-2222-2222-2222-222222222222'::uuid, 'with who changed it');
set local role authenticated;
update public.shift_payments set amount = 450 where shift_id = (select a from s);
update public.shift_payments set amount = 400 where shift_id = (select a from s);
reset role;
select is((select string_agg(old || '>' || new, ',') from lines), '500.00>400.00', 'Changed again in the same sitting: one line, first before → last after');
set local role authenticated;
update public.shift_payments set amount = 500 where shift_id = (select a from s);
reset role;
select is((select count(*)::int from public.owner_alerts), 0, 'Put back as it was: the unseen alert goes away');

-- ── A closing that moves the next day ─────────────────────────────────────
set local role authenticated;
update public.nozzle_readings set closing = 1050 where shift_id = (select c from s);
reset role;
select is((select label || '|' || old || '|' || new from lines where day_id = (select day from d)), 'Shift C · HSD-3 closing meter|1000.00|1050.00', 'The closing changed');
select is((select label || '|' || old || '|' || new from lines where day_id = (select next_day from d)),
  'Shift A · HSD-3 opening meter (copied from the shift before)|1000.00|1050.00', 'and the next day''s opening moved with it, with its own alert');

-- ── Every day table tells the owner ───────────────────────────────────────
set local role authenticated;
select lives_ok($$ insert into public.tank_readings (pump_id, day_id, tank_id, reading_type, dip_cm) select x, (select day from d), hsd, 'OPENING', 120 from ids $$, 'dip saved');
update public.shifts set opening_cash = 100 where id = (select a from s);
insert into public.shift_attendants (pump_id, day_id, shift_id, staff_id) select x, (select day from d), (select a from s), v from ids, lateral (values (ramesh), (suresh)) w(v);
insert into public.nozzle_attendants (pump_id, day_id, shift_id, nozzle_id, staff_id) select x, (select day from d), (select a from s), hsd3, ramesh from ids;
delete from public.nozzle_attendants where shift_id = (select a from s);
insert into public.nozzle_attendants (pump_id, day_id, shift_id, nozzle_id, staff_id) select x, (select day from d), (select a from s), hsd3, suresh from ids;
insert into public.nozzle_tests (pump_id, day_id, shift_id, nozzle_id, litres, measured_l) select x, (select day from d), (select a from s), hsd3, 5, 4.98 from ids;
insert into public.cash_counts (pump_id, day_id, shift_id, denomination_id, note_count) select x, (select day from d), (select a from s), note500, 3 from ids;
insert into public.credit_sales (id, pump_id, day_id, shift_id, customer_id, vehicle_no, slip_no, product, entry_by, rupees, litres, rate)
  select slip, x, (select day from d), (select a from s), customer, 'OD02CD9087', '5650', 'HSD', 'RUPEES', 1000, 9.83, 101.74 from ids;
insert into public.customer_payments (pump_id, day_id, shift_id, customer_id, payment_type_id, amount) select x, (select day from d), (select a from s), customer, cash, 250 from ids;
insert into public.expenses (pump_id, day_id, category_id, amount, paid_from) select x, (select day from d), category, 60, 'SHIFT_A' from ids;
insert into public.tanker_receipts (id, pump_id, day_id, vehicle_no) select receipt, x, (select day from d), 'OD05AB1234' from ids;
insert into public.receipt_lines (id, pump_id, day_id, receipt_id, product, tank_id, ordered_l, short_l) select line, x, (select day from d), receipt, 'HSD', hsd, 5000, 10 from ids;
insert into public.receipt_chambers (pump_id, day_id, receipt_line_id, chamber_no, litres, dip_before_cm, dip_after_cm) select x, (select day from d), line, 1, 5000, 80, 120 from ids;
insert into public.settlement_pending (pump_id, day_id, payment_type_id, amount) select x, (select day from d), paytm, 75 from ids;
update public.business_days set no_expenses = true where id = (select day from d);
reset role;
select is((select unit || '|' || new from lines where label like '%opening dip'), 'CM|120.0', 'tank_readings');
select is((select old is null and new = '100.00' from lines where label = 'Shift A · cash at start'), true, 'shifts: cash at start');
select is((select string_agg(new, ',' order by new) from lines where label = 'Shift A · who worked'), 'Ramesh,Suresh', 'shift_attendants, both people');
select is((select new from lines where label = 'Shift A · who was on HSD-3'), 'Suresh', 'nozzle_attendants: removed and picked again is one line');
select is((select string_agg(new, ',' order by label) from lines where day_id = (select day from d) and label like 'Shift A · HSD-3 %'), '4.98,5.00', 'nozzle_tests');
select is((select new from lines where label = 'Shift A · ₹500 notes'), '3', 'cash_counts');
select is((select new from lines where label = 'Shift A · credit slip 5650, Test Transport'), '1000.00', 'credit_sales: a new slip is one line');
select is((select new from lines where label = 'Shift A · payment from Test Transport'), '250.00', 'customer_payments');
select is((select new from lines where label like 'Expense: %'), '60.00', 'expenses');
select is((select new from lines where label = 'Tanker'), 'OD05AB1234', 'tanker_receipts');
select is((select string_agg(new, ',' order by label) from lines where label in ('Tanker OD05AB1234 HSD ordered', 'Tanker OD05AB1234 HSD short')), '5000.00,10.00', 'receipt_lines');
select is((select new from lines where label = 'Tanker OD05AB1234 HSD chamber 1'), '5000.00', 'receipt_chambers');
select is((select new from lines where label = 'Paytm not settled yet'), '75.00', 'settlement_pending');
select is((select old || '>' || new from lines where label = 'No expenses today'), 'No>Yes', 'business_days');
select is((select count(*)::int from public.owner_alerts where day_id = (select day from d)), 1, 'All of it in one alert');

-- ── Moves, where no amount changes ────────────────────────────────────────
set local role authenticated;
update public.credit_sales set shift_id = (select c from s) where id = (select slip from ids);
update public.nozzle_tests set nozzle_id = (select id from public.nozzles where label = 'MS-3' and pump_id = (select x from ids)) where shift_id = (select a from s);
update public.expenses set description = 'Generator repair' where day_id = (select day from d);
reset role;
select is((select old || '>' || new from lines where label = 'Credit slip 5650 shift'), 'Shift A>Shift C', 'A slip moved to another shift is told');
select is((select old || '>' || new from lines where label = 'Shift A · nozzle tested'), 'HSD-3>MS-3', 'Another nozzle tested is told');
select is((select new from lines where label like 'Expense: %, details'), 'Generator repair', 'An expense''s details are told');

-- ── Changes that move the next day ────────────────────────────────────────
set local role authenticated;
insert into public.shift_payments (pump_id, day_id, shift_id, payment_type_id, coins) select x, (select day from d), (select c from s), cash, 20000 from ids;
update public.receipt_chambers set next_day = true where receipt_line_id = (select line from ids);
reset role;
select is((select new from lines where day_id = (select next_day from d) and label = 'Day before · Shift C · Cash'), '20000.00', 'The last shift''s cash is the next day''s cash at start: told on that day too');
select is((select new from lines where day_id = (select next_day from d) and label like 'Day before · Tanker%counted today'), '5000.00', 'A chamber counted the next day is told on that day too');
set local role authenticated;
delete from public.receipt_chambers where receipt_line_id = (select line from ids);
insert into public.receipt_chambers (pump_id, day_id, receipt_line_id, chamber_no, litres, dip_before_cm, dip_after_cm) select x, (select day from d), line, 1, 5000, 80, 120 from ids;
reset role;
select is((select count(*)::int from lines where label like 'Day before · Tanker%'), 0, 'Put back to today: that line goes');
set local role authenticated;
update public.shifts set opening_cash = 20000 where id = (select next_a from s);
update public.shift_payments set coins = 15000 where shift_id = (select c from s) and payment_type_id = (select cash from ids);
reset role;
select is((select new from lines where label = 'Day before · Shift C · Cash'), '20000.00', 'With the next day''s cash at start typed, a later change no longer moves it');
select is((select new from lines where day_id = (select day from d) and label = 'Shift C · Cash'), '15000.00', 'and is told on its own day');

-- ── Removing a slip or a whole tanker works and is told ───────────────────
set local role authenticated;
select lives_ok($$ delete from public.tanker_receipts where id = (select receipt from ids) $$, 'A manager removes a tanker from a submitted day');
select is((select count(*)::int from public.owner_alerts), 0, 'A manager doesn''t see the owner''s alerts');

-- ── Owner ─────────────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
update public.owner_alerts set seen_at = now();
select is((select count(*)::int from public.owner_alerts where seen_at is not null), 2, 'The owner sees both alerts and marks them seen');
update public.shift_payments set amount = 1 where shift_id = (select a from s);
select is((select count(*)::int from public.owner_alerts), 2, 'The owner''s own change makes no alert');

set local request.jwt.claims = '{"sub": "33333333-3333-3333-3333-333333333333", "role": "authenticated"}';
select is((select count(*)::int from public.owner_alerts), 0, 'Another pump''s owner sees nothing');

select * from finish();
rollback;
