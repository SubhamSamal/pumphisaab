-- Structure rules every table must follow (CLAUDE.md hard rules 3 and 5).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

-- Tables that are infrastructure, not pump data: the migration change log and the audit log itself.
create temp table exempt (name text) on commit drop;
insert into exempt values ('schema_migrations_applied'), ('audit_log');

select is(
  (select string_agg(t.table_name || '.' || c.col, ', ' order by t.table_name, c.col)
   from information_schema.tables t
   cross join (values ('id'), ('pump_id'), ('created_by'), ('created_at'), ('updated_by'), ('updated_at'), ('version')) c(col)
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
     and t.table_name not in (select name from exempt)
     and not (t.table_name = 'pumps' and c.col = 'pump_id')
     and not exists (select 1 from information_schema.columns ic
                     where ic.table_schema = 'public' and ic.table_name = t.table_name and ic.column_name = c.col)),
  null,
  'Every table has id, pump_id, created_by/at, updated_by/at and version'
);

select is(
  (select string_agg(c.relname, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null,
  'Row Level Security is on for every table'
);

select is(
  (select string_agg(t.table_name, ', ' order by t.table_name) from information_schema.tables t
   where t.table_schema = 'public' and t.table_type = 'BASE TABLE'
     and t.table_name not in (select name from exempt)
     and (select count(*) from pg_trigger g join pg_class c on c.oid = g.tgrelid join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relname = t.table_name and g.tgname in ('stamp_row', 'audit_row')) <> 2),
  null,
  'Every table has the automatic stamps and the audit trigger'
);

select is(
  (select string_agg(table_name || '.' || column_name, ', ') from information_schema.columns
   where table_schema = 'public' and data_type in ('real', 'double precision')),
  null,
  'No floating-point columns anywhere (money and litres are numeric)'
);

select is(
  (select array_agg(name order by name) from public.schema_migrations_applied),
  array['20260926120000_foundations', '20260926120100_setup_tables', '20260926120200_calc_functions', '20260926120300_seed_pilot_pump', '20260927120000_day_opening', '20260927130000_shift_meters', '20260927140000_tanker', '20260927150000_sales', '20260927160000_tanker_chambers', '20260928120000_margin_and_chamber_dips', '20260929120000_expenses', '20260929130000_closing_and_submit', '20260929140000_expense_types_by_managers', '20261003120000_pilot_fixes_1', '20261010120000_phonepe_and_bank_deposit', '20261020120000_price_requests', '20261021120000_nozzle_checks_and_attendants', '20261021130000_settlement_pending', '20261223120000_open_editing_and_owner_alerts', '20261223130000_price_by_owner_and_dip_copy'],
  'The migration change log lists every migration, in order'
);

select * from finish();
rollback;
