-- READ ONLY: changes nothing. Checks that migrations 18, 19 and 20 are fully in place.
-- Paste into Supabase > SQL editor > Run. Every row should say OK. Any MISSING: send the table to Claude.
with checks (no, what, ok) as (
  values
    (1, '18 finished', exists (select 1 from public.schema_migrations_applied where name = '20261021130000_settlement_pending')),
    (2, '18: Not settled yet table, protected', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.settlement_pending')), false)),
    (3, '19 finished', exists (select 1 from public.schema_migrations_applied where name = '20261223120000_open_editing_and_owner_alerts')),
    (4, '19: owner alerts table, protected', coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.owner_alerts')), false)),
    (5, '19: days do not lock', private.day_is_locked('LOCKED', false, date '2026-10-01', null) is false),
    (6, '19: no day is still locked', not exists (select 1 from public.business_days where status = 'LOCKED')),
    (7, '19: changes on a sent day alert the owner', exists (select 1 from pg_trigger where tgname = 'tell_owner' and tgrelid = 'public.business_days'::regclass and tgenabled <> 'D')),
    (8, '20 finished', exists (select 1 from public.schema_migrations_applied where name = '20261223130000_price_by_owner_and_dip_copy')),
    (9, '20: opening dip fills itself', exists (select 1 from pg_trigger where tgname = 'copy_opening_dip' and tgrelid = 'public.tank_readings'::regclass and tgenabled <> 'D')
        and exists (select 1 from pg_attribute where attrelid = 'public.tank_readings'::regclass and attname = 'copied' and not attisdropped)),
    (10, '20: slips follow the owner''s price', exists (select 1 from pg_trigger where tgname = 'slips_follow_price' and tgrelid = 'public.fuel_prices'::regclass and tgenabled <> 'D'))
)
select no, what, case when ok then 'OK' else 'MISSING' end as result from checks order by no;
