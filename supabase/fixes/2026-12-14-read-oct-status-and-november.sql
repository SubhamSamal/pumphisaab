-- DATA SAFETY: READ ONLY. Changes nothing (only SELECT). Safe to run any time.
-- Why: (1) shows whether 01-31 Oct is in the live app and which days are submitted;
-- (2) shows what the app holds for 01-30 Nov, so the November notebooks can be checked day by day.
-- How: paste in Supabase › SQL editor › Run. One cell comes back: click it › copy › paste to Claude.

with p as (select id from public.pumps limit 1),
days as (
  select d.* from public.business_days d, p
  where d.pump_id = p.id and d.business_date between date '2026-11-01' and date '2026-11-30'
)
select (jsonb_build_object(
  'october', (select jsonb_agg(jsonb_build_object('d', to_char(d.business_date, 'DD'), 's', d.status,
      'shifts', (select count(*) from public.shifts s where s.day_id = d.id),
      'diff', (select jsonb_object_agg(m.product, round(m.difference, 2)) from public.v_day_match m where m.day_id = d.id))
    order by d.business_date)
    from public.business_days d, p where d.pump_id = p.id and d.business_date between date '2026-10-01' and date '2026-10-31'),
  'november', (select jsonb_agg(jsonb_build_object(
      'd', to_char(d.business_date, 'DD'), 's', d.status, 'pc', d.price_confirmed_at is not null,
      'noT', d.no_tanker, 'noE', d.no_expenses,
      'dips', (select jsonb_object_agg(t.label || '_' || left(r.reading_type, 1), r.dip_cm)
               from public.tank_readings r join public.tanks t on t.id = r.tank_id where r.day_id = d.id),
      'fuel', (select jsonb_object_agg(m.product, jsonb_build_object('tank', round(m.sold_as_per_tank, 2), 'met', round(m.sold_as_per_meters, 2), 'diff', round(m.difference, 2), 'recv', m.received_l))
               from public.v_day_match m where m.day_id = d.id),
      'tk', (select jsonb_agg(jsonb_build_object('v', tr.vehicle_no, 'i', tr.invoice_no,
               'l', (select jsonb_agg(jsonb_build_object('p', rl.product, 'o', rl.ordered_l, 'sh', rl.short_l, 'b', rl.dip_before_cm, 'a', rl.dip_after_cm,
                       'nx', (select coalesce(sum(rc.litres), 0) from public.receipt_chambers rc where rc.receipt_line_id = rl.id and rc.next_day)))
                     from public.receipt_lines rl where rl.receipt_id = tr.id)))
             from public.tanker_receipts tr where tr.day_id = d.id),
      'bank', (select jsonb_agg(jsonb_build_array(cu.name, cp.amount)) from public.customer_payments cp join public.credit_customers cu on cu.id = cp.customer_id
               where cp.day_id = d.id and cp.shift_id is null),
      'sh', (select jsonb_agg(jsonb_build_object(
          'c', s.shift_code, 'done', s.sales_done_at is not null, 'open', s.opening_cash,
          'staff', (select jsonb_agg(st.name) from public.shift_attendants a join public.staff st on st.id = a.staff_id where a.shift_id = s.id),
          'close', (select jsonb_object_agg(n.label, r.closing) from public.nozzle_readings r join public.nozzles n on n.id = r.nozzle_id where r.shift_id = s.id),
          'test', (select jsonb_object_agg(x.product, x.l) from (select n.product, sum(t.litres) l from public.nozzle_tests t join public.nozzles n on n.id = t.nozzle_id where t.shift_id = s.id group by n.product) x),
          'pay', (select jsonb_object_agg(pt.name, coalesce(sp.amount, sp.coins)) from public.shift_payments sp join public.payment_types pt on pt.id = sp.payment_type_id where sp.shift_id = s.id and coalesce(sp.amount, sp.coins) <> 0),
          'slips', (select string_agg(cs.slip_no || ':' || cs.rupees, ' ' order by cs.created_at) from public.credit_sales cs where cs.shift_id = s.id),
          'dues', (select jsonb_agg(jsonb_build_array(cu.name, pt.name, cp.amount)) from public.customer_payments cp join public.credit_customers cu on cu.id = cp.customer_id join public.payment_types pt on pt.id = cp.payment_type_id where cp.shift_id = s.id),
          'exp', (select sum(e.amount) from public.expenses e where e.day_id = d.id and e.paid_from = 'SHIFT_' || s.shift_code),
          'diff', (select round(m.difference, 2) from public.v_shift_money m where m.shift_id = s.id)
        ) order by s.starts_at) from public.shifts s where s.day_id = d.id)
    ) order by d.business_date) from days d),
  'nozzles', (select jsonb_agg(n.label || case when n.in_use then '' else ' (off)' end order by n.sort_order) from public.nozzles n, p where n.pump_id = p.id),
  'companies', (select jsonb_agg(c.name order by c.name) from public.credit_customers c, p where c.pump_id = p.id and c.is_active),
  'staff', (select jsonb_agg(s.name order by s.name) from public.staff s, p where s.pump_id = p.id and s.is_active),
  'expense_types', (select jsonb_agg(c.name order by c.sort_order) from public.expense_categories c, p where c.pump_id = p.id and c.is_active),
  'prices', (select jsonb_agg(jsonb_build_object('p', f.product, 'rs', f.per_litre, 'from', f.starts_on) order by f.starts_on) from public.fuel_prices f, p where f.pump_id = p.id)
)) as oct_nov;
