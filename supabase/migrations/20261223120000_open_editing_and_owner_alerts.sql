-- ════════════════════════════════════════════════════════════════════════════
--  Migration 19 · 20261223120000_open_editing_and_owner_alerts   (D127, owner, 23 Dec 2026)
--
--  WHAT IT DOES
--    • Days no longer lock: a manager can change any day, however old and also after Submit.
--      The 10-day limit for starting an old day is gone. A day in the future still can't be opened.
--    • owner_alerts: when a MANAGER changes a day that is already submitted, the owner gets an
--      alert: which day, who, when, and each number before → after. Changes to one day within
--      30 minutes go into one alert. The owner's own changes and the SQL editor make no alert.
--      A change that moves the next day's result (closing meter, last shift's cash, a tanker
--      chamber counted the next day) makes an alert for that day too.
--    • "Matched" on a submitted day is worked out live, so it is right after a change.
--    • Unchanged: checks H1-H9, the owner's OK for a meter change and a new price, submit in
--      order, and the change log.
--
--  DATA SAFETY:  DELETES NOTHING. ONE SMALL CHANGE TO EXISTING ROWS.
--    • UPDATE business_days: days the owner locked by hand go back to "Submitted" (status only).
--    • CREATE TABLE owner_alerts (new, empty) with the standard columns, Row Level Security and
--      the audit trigger, and one new trigger on each day table.
--    • Replaces day_is_locked(), lock_day(), open_day() and the view v_business_days (same columns).
--    • No DROP · no TRUNCATE · no ALTER of existing tables. The only DELETE is inside a function:
--      an unseen alert is removed when the manager puts every number back as it was.
--
--  HOW TO APPLY:  paste the whole file into Supabase › SQL editor › Run, after migration 18.
-- ════════════════════════════════════════════════════════════════════════════

do $$
begin
  if not exists (select 1 from public.schema_migrations_applied where name = '20261021130000_settlement_pending') then
    raise exception 'Apply migration 18 (20261021130000_settlement_pending) first.';
  end if;
  if exists (select 1 from public.schema_migrations_applied where name = '20261223120000_open_editing_and_owner_alerts') then
    raise exception 'Migration 20261223120000_open_editing_and_owner_alerts was already applied. Nothing was changed.';
  end if;
end $$;


-- ─── 1. Days don't lock any more ───────────────────────────────────────────
-- Every "is this day locked?" check in the database asks this one function (replaces D49).
create or replace function private.day_is_locked(p_status text, p_owner_opened boolean, p_date date, p_pump uuid)
returns boolean
language sql stable
as $$
  select false;
$$;

update public.business_days set status = 'SUBMITTED', locked_by = null, locked_at = null where status = 'LOCKED';

-- An older app may still show "Lock day": say plainly that it's gone.
create or replace function public.lock_day(p_day uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  raise exception 'Days don''t lock any more. You get an alert when a manager changes a submitted day.' using errcode = 'P0001';
end;
$$;

-- Same as migration 14, without the "days back" limit for managers (replaces D101's limit).
create or replace function public.open_day(p_pump uuid, p_date date default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_today date := public.current_business_date(p_pump);
  v_date date := coalesce(p_date, v_today);
  v_id uuid;
begin
  if not private.is_member(p_pump) then
    raise exception 'You are not a member of this pump.' using errcode = '42501';
  end if;
  if v_date > v_today then
    raise exception 'That day hasn''t started yet.' using errcode = 'P0001';
  end if;

  select d.id into v_id from public.business_days d where d.pump_id = p_pump and d.business_date = v_date;
  if v_id is null then
    insert into public.business_days (pump_id, business_date) values (p_pump, v_date)
    on conflict (pump_id, business_date) do nothing;
    select d.id into v_id from public.business_days d where d.pump_id = p_pump and d.business_date = v_date;
  end if;

  perform private.ensure_shifts(v_id);
  return v_id;
end;
$$;


-- ─── 2. "Matched" is always up to date ─────────────────────────────────────
-- Same columns in the same order. Only is_matched changes: on a submitted day it is worked out
-- now, instead of the value stored at Submit (which stays in the table).
create or replace view public.v_business_days with (security_invoker = true) as
select
  d.id, d.pump_id, d.business_date, d.status, d.ms_price, d.hsd_price, d.price_confirmed_by, d.price_confirmed_at,
  d.no_tanker, d.no_expenses, d.submitted_by, d.submitted_at, d.locked_by, d.locked_at, d.owner_opened,
  case when d.status = 'DRAFT' then d.is_matched
       else public.day_is_matched(d.id) and not exists (select 1 from public.day_problems(d.id)) end as is_matched,
  d.created_by, d.created_at, d.updated_by, d.updated_at, d.version,
  private.day_is_locked(d.status, d.owner_opened, d.business_date, d.pump_id) as is_locked,
  public.price_for(d.pump_id, 'MS', d.business_date) as ms_price_now,
  public.price_for(d.pump_id, 'HSD', d.business_date) as hsd_price_now,
  (d.price_confirmed_at is not null
    and d.ms_price is not distinct from public.price_for(d.pump_id, 'MS', d.business_date)
    and d.hsd_price is not distinct from public.price_for(d.pump_id, 'HSD', d.business_date)) as price_confirmed
from public.business_days d;


-- ─── 3. Alerts for the owner ───────────────────────────────────────────────
create table public.owner_alerts (
  id              uuid primary key default gen_random_uuid(),
  pump_id         uuid not null references public.pumps (id),
  day_id          uuid not null references public.business_days (id),
  -- What changed, oldest first: [{"key", "label", "unit", "old", "new"}]. Numbers are kept as
  -- text, exactly as stored (hard rule 3). unit: RS, L, CM, METER, COUNT or TEXT.
  changes         jsonb not null default '[]'::jsonb,
  last_change_at  timestamptz not null default now(),
  seen_at         timestamptz,                    -- empty until the owner taps Seen
  created_by      uuid,                           -- the manager who made the changes
  created_at      timestamptz not null default now(),
  updated_by      uuid,
  updated_at      timestamptz not null default now(),
  version         integer not null default 1
);
create index owner_alerts_pump on public.owner_alerts (pump_id, last_change_at desc);
create index owner_alerts_day on public.owner_alerts (day_id, created_by);
select private.add_standard_triggers('public.owner_alerts');

alter table public.owner_alerts enable row level security;
create policy "Owner reads" on public.owner_alerts for select to authenticated using (private.is_owner(pump_id));
create policy "Owner marks seen" on public.owner_alerts for update to authenticated
  using (private.is_owner(pump_id)) with check (private.is_owner(pump_id));
revoke insert, update, delete on public.owner_alerts from authenticated;
revoke all on public.owner_alerts from anon;
grant update (seen_at) on public.owner_alerts to authenticated;


-- ─── 4. What a row says, in plain words ────────────────────────────────────
-- One line per number the owner cares about. "key" is the same when a row is removed and typed
-- again, so that shows as one change. main = shown also when the whole row is added or removed.
create function private.alert_values(p_table text, r jsonb)
returns table (k text, label text, unit text, val text, main boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_id text := r ->> 'id';
  v_shift text;
  v_nozzle text;
  v_name text;
  v_line record;
begin
  if r is null then
    return;
  end if;
  select 'Shift ' || s.shift_code || ' · ' into v_shift from public.shifts s where s.id = (r ->> 'shift_id')::uuid;
  v_shift := coalesce(v_shift, '');
  select n.label into v_nozzle from public.nozzles n where n.id = (r ->> 'nozzle_id')::uuid;

  case p_table
    when 'business_days' then
      return query values
        ('ms_price', 'Petrol price', 'RS', r ->> 'ms_price', true),
        ('hsd_price', 'Diesel price', 'RS', r ->> 'hsd_price', true),
        ('no_tanker', 'No tanker today', 'TEXT', case when (r ->> 'no_tanker')::boolean then 'Yes' else 'No' end, true),
        ('no_expenses', 'No expenses today', 'TEXT', case when (r ->> 'no_expenses')::boolean then 'Yes' else 'No' end, true);

    when 'tank_readings' then
      select t.label into v_name from public.tanks t where t.id = (r ->> 'tank_id')::uuid;
      return query values
        (concat_ws(':', 'dip', r ->> 'tank_id', r ->> 'reading_type'), v_name || ' ' || lower(r ->> 'reading_type') || ' dip', 'CM', r ->> 'dip_cm', true),
        (concat_ws(':', 'dsr', r ->> 'tank_id', r ->> 'reading_type'), v_name || ' IOCL stock (DSR)', 'L', r ->> 'book_stock_l', true);

    when 'shifts' then
      return query values
        ('opening_cash:' || v_id, 'Shift ' || (r ->> 'shift_code') || ' · cash at start', 'RS', r ->> 'opening_cash', true);

    when 'shift_attendants' then
      select s.name into v_name from public.staff s where s.id = (r ->> 'staff_id')::uuid;
      return query values
        (concat_ws(':', 'worked', r ->> 'shift_id', r ->> 'staff_id'), v_shift || 'who worked', 'TEXT', v_name, true);

    when 'nozzle_readings' then
      return query values
        (concat_ws(':', 'opening', r ->> 'shift_id', r ->> 'nozzle_id'),
         v_shift || v_nozzle || case when (r ->> 'opening_typed')::boolean then ' opening meter' else ' opening meter (copied from the shift before)' end,
         'METER', r ->> 'opening', false),
        (concat_ws(':', 'closing', r ->> 'shift_id', r ->> 'nozzle_id'), v_shift || v_nozzle || ' closing meter', 'METER', r ->> 'closing', true);

    when 'nozzle_tests' then
      return query values
        ('test_nozzle:' || v_id, v_shift || 'nozzle tested', 'TEXT', v_nozzle, false),
        ('test:' || v_id, v_shift || v_nozzle || ' litres tested', 'L', r ->> 'litres', true),
        ('measure:' || v_id, v_shift || v_nozzle || ' 5 L measure got', 'L', r ->> 'measured_l', true);

    when 'nozzle_attendants' then
      select s.name into v_name from public.staff s where s.id = (r ->> 'staff_id')::uuid;
      return query values
        (concat_ws(':', 'who', r ->> 'shift_id', r ->> 'nozzle_id'), v_shift || 'who was on ' || v_nozzle, 'TEXT', v_name, true);

    when 'shift_payments' then
      select t.name into v_name from public.payment_types t where t.id = (r ->> 'payment_type_id')::uuid;
      return query values
        (concat_ws(':', 'pay', r ->> 'shift_id', r ->> 'payment_type_id'), v_shift || v_name, 'RS', coalesce(r ->> 'amount', r ->> 'coins'), true);

    when 'cash_counts' then
      select '₹' || trim_scale(c.value) || ' notes' into v_name from public.cash_denominations c where c.id = (r ->> 'denomination_id')::uuid;
      return query values
        (concat_ws(':', 'notes', r ->> 'shift_id', r ->> 'denomination_id'), v_shift || v_name, 'COUNT', r ->> 'note_count', true);

    when 'credit_sales' then
      select c.name into v_name from public.credit_customers c where c.id = (r ->> 'customer_id')::uuid;
      return query values
        ('slip:' || v_id, v_shift || 'credit slip ' || (r ->> 'slip_no') || ', ' || v_name, 'RS', r ->> 'rupees', true),
        ('slip_shift:' || v_id, 'Credit slip ' || (r ->> 'slip_no') || ' shift', 'TEXT', nullif(rtrim(v_shift, ' ·'), ''), false),
        ('slip_no:' || v_id, v_shift || 'credit slip number', 'TEXT', r ->> 'slip_no', false),
        ('slip_who:' || v_id, v_shift || 'credit slip ' || (r ->> 'slip_no') || ' company', 'TEXT', v_name, false),
        ('slip_vehicle:' || v_id, v_shift || 'credit slip ' || (r ->> 'slip_no') || ' vehicle', 'TEXT', r ->> 'vehicle_no', false),
        ('slip_fuel:' || v_id, v_shift || 'credit slip ' || (r ->> 'slip_no') || ' fuel', 'TEXT', r ->> 'product', false),
        ('slip_litres:' || v_id, v_shift || 'credit slip ' || (r ->> 'slip_no') || ' litres', 'L', r ->> 'litres', false);

    when 'customer_payments' then
      select c.name into v_name from public.credit_customers c where c.id = (r ->> 'customer_id')::uuid;
      return query values
        ('paid:' || v_id, v_shift || 'payment from ' || v_name, 'RS', r ->> 'amount', true),
        ('paid_shift:' || v_id, 'Payment from ' || v_name || ' shift', 'TEXT', coalesce(nullif(rtrim(v_shift, ' ·'), ''), 'To the bank, no shift'), false),
        ('paid_who:' || v_id, v_shift || 'payment, company', 'TEXT', v_name, false),
        ('paid_how:' || v_id, v_shift || 'payment from ' || v_name || ', paid by', 'TEXT',
          (select t.name from public.payment_types t where t.id = (r ->> 'payment_type_id')::uuid), false);

    when 'expenses' then
      select c.name into v_name from public.expense_categories c where c.id = (r ->> 'category_id')::uuid;
      return query values
        ('expense_note:' || v_id, 'Expense: ' || v_name || ', details', 'TEXT', r ->> 'description', false),
        ('expense_who:' || v_id, 'Expense: ' || v_name || ', company', 'TEXT',
          (select c.name from public.credit_customers c where c.id = (r ->> 'customer_id')::uuid), false),
        ('expense:' || v_id, 'Expense: ' || v_name || coalesce(' (' || nullif(trim(r ->> 'description'), '') || ')', ''), 'RS', r ->> 'amount', true),
        ('expense_type:' || v_id, 'Expense type', 'TEXT', v_name, false),
        ('expense_from:' || v_id, 'Expense: ' || v_name || ', money from', 'TEXT',
          case r ->> 'paid_from' when 'SHIFT_A' then 'Shift A cash' when 'SHIFT_B' then 'Shift B cash' when 'SHIFT_C' then 'Shift C cash'
            when 'OWNER' then 'Owner' else 'Bank' end, false);

    when 'tanker_receipts' then
      return query values
        ('tanker:' || v_id, 'Tanker', 'TEXT', r ->> 'vehicle_no', true),
        ('invoice:' || v_id, 'Tanker ' || (r ->> 'vehicle_no') || ' invoice no.', 'TEXT', r ->> 'invoice_no', false),
        ('invoice_date:' || v_id, 'Tanker ' || (r ->> 'vehicle_no') || ' invoice date', 'TEXT', to_char((r ->> 'invoice_date')::date, 'DD Mon YYYY'), false),
        ('invoice_rs:' || v_id, 'Tanker ' || (r ->> 'vehicle_no') || ' invoice amount', 'RS', r ->> 'invoice_amount', false);

    when 'receipt_lines' then
      select 'Tanker ' || t.vehicle_no || ' ' into v_name from public.tanker_receipts t where t.id = (r ->> 'receipt_id')::uuid;
      v_name := coalesce(v_name, 'Tanker ') || (r ->> 'product');
      return query values
        (concat_ws(':', 'ordered', r ->> 'receipt_id', r ->> 'tank_id'), v_name || ' ordered', 'L', r ->> 'ordered_l', true),
        (concat_ws(':', 'short', r ->> 'receipt_id', r ->> 'tank_id'), v_name || ' short', 'L', r ->> 'short_l', true),
        (concat_ws(':', 'before', r ->> 'receipt_id', r ->> 'tank_id'), v_name || ' dip before', 'CM', r ->> 'dip_before_cm', false),
        (concat_ws(':', 'after', r ->> 'receipt_id', r ->> 'tank_id'), v_name || ' dip after', 'CM', r ->> 'dip_after_cm', false);

    when 'receipt_chambers' then
      select l.product, t.vehicle_no into v_line
      from public.receipt_lines l join public.tanker_receipts t on t.id = l.receipt_id where l.id = (r ->> 'receipt_line_id')::uuid;
      v_name := concat_ws(' ', 'Tanker', v_line.vehicle_no, v_line.product, 'chamber', r ->> 'chamber_no');
      v_id := concat_ws(':', r ->> 'receipt_line_id', r ->> 'chamber_no');
      return query values
        ('chamber:' || v_id, v_name, 'L', r ->> 'litres', true),
        ('chamber_before:' || v_id, v_name || ' dip before', 'CM', r ->> 'dip_before_cm', true),
        ('chamber_after:' || v_id, v_name || ' dip after', 'CM', r ->> 'dip_after_cm', true),
        ('chamber_next:' || v_id, v_name || ' counted next day', 'TEXT', case when (r ->> 'next_day')::boolean then 'Yes' else 'No' end, true);

    when 'settlement_pending' then
      select t.name into v_name from public.payment_types t where t.id = (r ->> 'payment_type_id')::uuid;
      return query values
        ('pending:' || (r ->> 'payment_type_id'), v_name || ' not settled yet', 'RS', r ->> 'amount', true);
  end case;
end;
$$;
revoke execute on function private.alert_values(text, jsonb) from public, anon, authenticated;


-- ─── 5. Tell the owner ─────────────────────────────────────────────────────
-- Adds one line to a day's alert (only if that day is submitted). The same number changed again
-- keeps its first "before"; put back as it was, the line goes, and so does an alert left empty.
create function private.add_alert_line(p_pump uuid, p_day uuid, p_key text, p_label text, p_unit text, p_old text, p_new text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_alert public.owner_alerts;
  v_changes jsonb;
  v_old text := p_old;
begin
  if not exists (select 1 from public.business_days d where d.id = p_day and d.status <> 'DRAFT') then
    return;
  end if;
  -- One at a time per day and person, so two quick saves never make two alerts.
  perform pg_advisory_xact_lock(hashtextextended(p_day::text || auth.uid()::text, 0));
  -- "for update": if the owner taps Seen at this very moment, a new alert is made instead.
  select * into v_alert from public.owner_alerts a
  where a.day_id = p_day and a.created_by = auth.uid() and a.seen_at is null and a.last_change_at > now() - interval '30 minutes'
  order by a.last_change_at desc limit 1 for update;

  select x ->> 'old' into v_old from jsonb_array_elements(coalesce(v_alert.changes, '[]'::jsonb)) x where x ->> 'key' = p_key;
  if not found then
    v_old := p_old;
  end if;
  select coalesce(jsonb_agg(x order by i), '[]'::jsonb) into v_changes
  from jsonb_array_elements(coalesce(v_alert.changes, '[]'::jsonb)) with ordinality e(x, i) where x ->> 'key' <> p_key;
  if v_old is distinct from p_new then
    v_changes := v_changes || jsonb_build_array(jsonb_build_object('key', p_key, 'label', p_label, 'unit', p_unit, 'old', v_old, 'new', p_new));
  end if;

  if v_alert.id is null then
    if v_changes <> '[]'::jsonb then
      insert into public.owner_alerts (pump_id, day_id, changes) values (p_pump, p_day, v_changes);
    end if;
  elsif v_changes = '[]'::jsonb then
    delete from public.owner_alerts where id = v_alert.id;
  else
    update public.owner_alerts set changes = v_changes, last_change_at = now() where id = v_alert.id;
  end if;
end;
$$;
revoke execute on function private.add_alert_line(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;

create function private.tell_owner()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_pump uuid := (v_row ->> 'pump_id')::uuid;
  v_day uuid := (case when tg_table_name = 'business_days' then v_row ->> 'id' else v_row ->> 'day_id' end)::uuid;
  v_next uuid;       -- the next day, when this change moves its result too
  c record;
begin
  -- Only a manager's change through the app.
  if auth.uid() is null or private.is_owner(v_pump) then
    return null;
  end if;
  -- Submit itself is not a change to a submitted day.
  if tg_table_name = 'business_days' and v_old ->> 'status' = 'DRAFT' then
    return null;
  end if;

  -- Cash counted on a day's last shift is the next day's cash at start, unless that was typed.
  if tg_table_name = 'cash_counts' or (tg_table_name = 'shift_payments' and exists (
       select 1 from public.payment_types t where t.id = (v_row ->> 'payment_type_id')::uuid and t.kind = 'CASH')) then
    select n.day_id into v_next
    from public.shifts this
    join lateral (select s.day_id, s.opening_cash from public.shifts s
                  where s.pump_id = this.pump_id and s.starts_at > this.starts_at order by s.starts_at limit 1) n on true
    where this.id = (v_row ->> 'shift_id')::uuid and n.day_id <> this.day_id and n.opening_cash is null;
  end if;

  for c in
    select coalesce(n.k, o.k) as k, coalesce(n.label, o.label) as label, coalesce(n.unit, o.unit) as unit, o.val as old_val, n.val as new_val
    from private.alert_values(tg_table_name, v_old) o
    full join private.alert_values(tg_table_name, v_new) n on n.k = o.k
    where o.val is distinct from n.val and (tg_op = 'UPDATE' or coalesce(n.main, o.main))
  loop
    perform private.add_alert_line(v_pump, v_day, c.k, c.label, c.unit, c.old_val, c.new_val);
    if v_next is not null then
      perform private.add_alert_line(v_pump, v_next, 'before:' || c.k, 'Day before · ' || c.label, c.unit, c.old_val, c.new_val);
    end if;
  end loop;

  -- A chamber counted on the next day (D97) moves the next day's tank stock.
  if tg_table_name = 'receipt_chambers' then
    select nd.id into v_next from public.business_days d
    join public.business_days nd on nd.pump_id = d.pump_id and nd.business_date = d.business_date + 1 where d.id = v_day;
    for c in
      select x.k, x.label, case when (v_old ->> 'next_day')::boolean then v_old ->> 'litres' end as old_val,
        case when (v_new ->> 'next_day')::boolean then v_new ->> 'litres' end as new_val
      from private.alert_values(tg_table_name, v_row) x where x.k like 'chamber:%'
    loop
      if v_next is not null and c.old_val is distinct from c.new_val then
        perform private.add_alert_line(v_pump, v_next, 'before:' || c.k, 'Day before · ' || c.label || ', counted today', 'L', c.old_val, c.new_val);
      end if;
    end loop;
  end if;
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['tank_readings', 'shifts', 'shift_attendants', 'nozzle_readings', 'nozzle_tests', 'nozzle_attendants',
    'shift_payments', 'cash_counts', 'credit_sales', 'customer_payments', 'expenses', 'tanker_receipts', 'receipt_lines',
    'receipt_chambers', 'settlement_pending'] loop
    execute format('create trigger tell_owner after insert or update or delete on public.%I for each row execute function private.tell_owner()', t);
  end loop;
end $$;
create trigger tell_owner after update on public.business_days for each row execute function private.tell_owner();


insert into public.schema_migrations_applied (name) values ('20261223120000_open_editing_and_owner_alerts');
