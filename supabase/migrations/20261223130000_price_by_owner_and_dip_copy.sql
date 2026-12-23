-- ════════════════════════════════════════════════════════════════════════════
--  Migration 20 · 20261223130000_price_by_owner_and_dip_copy   (D129, D130, owner, 23 Dec 2026)
--
--  WHAT IT DOES
--    • Price: only the owner sets it. Nobody confirms it any more. A day not sent yet always uses
--      the latest price that has started by that day; Submit writes the price onto the day, and a
--      submitted day keeps it. A credit slip on a day not sent yet follows a new price too.
--    • "Price is different" from a manager is refused with a plain message.
--    • Opening dip: copied from last night's closing dip, like the meters. It follows a later
--      correction of that closing dip, unless someone typed another number. Typed by hand when
--      there is no closing dip to copy.
--
--  DATA SAFETY:  DELETES NOTHING. CHANGES NO NUMBER THAT IS ALREADY SAVED.
--    • ALTER TABLE tank_readings: ADD COLUMN copied (new, "false" for every row there now).
--    • New triggers on tank_readings and fuel_prices. Replaces the functions fill_credit_slip(),
--      confirm_prices(), request_price(), submit_day(), open_day() and the view v_business_days
--      (same columns). No DROP · no TRUNCATE · no DELETE · no UPDATE of existing rows now.
--    • From now on: opening an old day that isn't sent yet fills its EMPTY opening dips.
--
--  HOW TO APPLY:  paste the whole file into Supabase › SQL editor › Run, after migration 19.
-- ════════════════════════════════════════════════════════════════════════════

do $$
begin
  if not exists (select 1 from public.schema_migrations_applied where name = '20261223120000_open_editing_and_owner_alerts') then
    raise exception 'Apply migration 19 (20261223120000_open_editing_and_owner_alerts) first.';
  end if;
  if exists (select 1 from public.schema_migrations_applied where name = '20261223130000_price_by_owner_and_dip_copy') then
    raise exception 'Migration 20261223130000_price_by_owner_and_dip_copy was already applied. Nothing was changed.';
  end if;
end $$;


-- ─── 1. The price of a day, without a confirm tap ──────────────────────────
-- Same columns in the same order. ms_price / hsd_price: a day not sent yet has the price that is
-- in force on that date; a submitted day has the price written on it at Submit.
-- price_confirmed now means "every fuel this pump sells has a price".
create or replace view public.v_business_days with (security_invoker = true) as
select
  d.id, d.pump_id, d.business_date, d.status,
  p.ms_price, p.hsd_price,
  d.price_confirmed_by, d.price_confirmed_at,
  d.no_tanker, d.no_expenses, d.submitted_by, d.submitted_at, d.locked_by, d.locked_at, d.owner_opened,
  case when d.status = 'DRAFT' then d.is_matched
       else public.day_is_matched(d.id) and not exists (select 1 from public.day_problems(d.id)) end as is_matched,
  d.created_by, d.created_at, d.updated_by, d.updated_at, d.version,
  private.day_is_locked(d.status, d.owner_opened, d.business_date, d.pump_id) as is_locked,
  p.ms_now as ms_price_now,
  p.hsd_now as hsd_price_now,
  not exists (
    select 1 from public.tanks t
    where t.pump_id = d.pump_id and t.is_active
      and case t.product when 'MS' then p.ms_price else p.hsd_price end is null) as price_confirmed
from public.business_days d
cross join lateral (
  select n.ms_now, n.hsd_now,
    case when d.status = 'DRAFT' then n.ms_now else coalesce(d.ms_price, n.ms_now) end::numeric(8, 2) as ms_price,
    case when d.status = 'DRAFT' then n.hsd_now else coalesce(d.hsd_price, n.hsd_now) end::numeric(8, 2) as hsd_price
  from (select public.price_for(d.pump_id, 'MS', d.business_date) as ms_now,
               public.price_for(d.pump_id, 'HSD', d.business_date) as hsd_now) n
) p;

-- An older app may still show "Confirm": there is nothing to confirm, so it changes nothing.
create or replace function public.confirm_prices(p_day uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_day public.v_business_days;
begin
  select * into v_day from public.v_business_days where id = p_day;
  if v_day.id is null or not private.is_member(v_day.pump_id) then
    raise exception 'Day not found.' using errcode = '42501';
  end if;
  if not v_day.price_confirmed then
    raise exception 'No price is set for %. Ask the owner to add it in Profile › Fuel prices.', to_char(v_day.business_date, 'DD Mon YYYY')
      using errcode = 'P0001', hint = 'H6';
  end if;
end;
$$;

-- Only the owner changes a price (hard rule 10 as changed by D129). The owner's way still works.
create or replace function public.request_price(p_day uuid, p_product text, p_per_litre numeric)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_day public.business_days;
  v_id uuid;
begin
  select * into v_day from public.business_days where id = p_day;
  if v_day.id is null or not private.is_member(v_day.pump_id) then
    raise exception 'Day not found.' using errcode = '42501';
  end if;
  if not private.is_owner(v_day.pump_id) then
    raise exception 'Only the owner changes the price now. Tell the owner the new price.' using errcode = 'P0001';
  end if;
  if v_day.status <> 'DRAFT' then
    raise exception 'This day is already submitted, so it keeps its price.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.tanks t where t.pump_id = v_day.pump_id and t.product = p_product and t.is_active) then
    raise exception 'This pump has no % tank.', p_product using errcode = 'P0001';
  end if;
  if p_per_litre is null or p_per_litre <= 0 or p_per_litre >= 1000 or p_per_litre <> round(p_per_litre, 2) then
    raise exception 'Type the price per litre, like 110.07.' using errcode = 'P0001';
  end if;

  update public.price_requests set per_litre = p_per_litre
  where day_id = p_day and product = p_product and status = 'WAITING'
  returning id into v_id;
  if v_id is null then
    insert into public.price_requests (pump_id, day_id, product, per_litre, starts_on)
    values (v_day.pump_id, p_day, p_product, p_per_litre, v_day.business_date)
    returning id into v_id;
  end if;
  perform public.answer_price_request(v_id, true);
  return v_id;
end;
$$;


-- ─── 2. Credit slips use the day's price ───────────────────────────────────
-- Same sums as migration 8 (D27); only where the rate comes from has changed.
create or replace function private.fill_credit_slip()
returns trigger language plpgsql
as $$
declare
  v_rules jsonb;
  v_decimals int;
  v_scale numeric;
begin
  select case new.product when 'MS' then d.ms_price else d.hsd_price end into new.rate
  from public.v_business_days d where d.id = new.day_id;
  if new.rate is null then
    raise exception 'No % price is set for this day. Ask the owner to add it in Profile › Fuel prices.',
      case new.product when 'MS' then 'petrol' else 'diesel' end using errcode = 'P0001', hint = 'H6';
  end if;
  new.vehicle_no := upper(regexp_replace(new.vehicle_no, '[\s-]', '', 'g'));
  new.slip_no := trim(new.slip_no);

  select p.rules into v_rules from public.pumps p where p.id = new.pump_id;
  v_decimals := coalesce((v_rules -> 'creditSlip' ->> 'litreDecimals')::int, 2);
  v_scale := power(10::numeric, v_decimals);
  if new.entry_by = 'RUPEES' then
    if new.rupees is null then raise exception 'Type the rupees on the slip.'; end if;
    new.litres := case when coalesce(v_rules -> 'creditSlip' ->> 'litreRounding', 'up') = 'up'
                       then ceil(new.rupees / new.rate * v_scale) / v_scale
                       else round(new.rupees / new.rate, v_decimals) end;
  else
    if new.litres is null then raise exception 'Type the litres on the slip.'; end if;
    new.rupees := round(new.litres * new.rate, 2);
  end if;
  return new;
end;
$$;

-- The owner adds or changes a price: slips already saved on days not sent yet are worked out again
-- (saving a slip fills in its rate, above). Submitted days keep their price, so their slips too.
create function private.slips_follow_price()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.fuel_prices := case when tg_op = 'DELETE' then old else new end;
  v_from date := case when tg_op = 'UPDATE' then least(old.starts_on, new.starts_on) else v_row.starts_on end;
begin
  update public.credit_sales s set rate = public.price_for(d.pump_id, s.product, d.business_date)
  from public.business_days d
  where d.id = s.day_id and d.pump_id = v_row.pump_id and d.status = 'DRAFT' and d.business_date >= v_from
    and s.product = v_row.product
    and s.rate <> public.price_for(d.pump_id, s.product, d.business_date);
  return null;
end;
$$;
create trigger slips_follow_price after insert or update or delete on public.fuel_prices
  for each row execute function private.slips_follow_price();


-- ─── 3. Submit writes the price on the day ─────────────────────────────────
-- Same as migration 13, except: no "confirm the price first"; the price in force is written on
-- the day at the first Submit and never changes after that.
create or replace function public.submit_day(p_day uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_day public.v_business_days;
  v_first date;
  v_missing text;
  v_problem record;
  v_problems int;
  v_matched boolean;
begin
  select * into v_day from public.v_business_days where id = p_day;
  if v_day.id is null or not private.is_member(v_day.pump_id) then
    raise exception 'That day belongs to another pump.' using errcode = '42501';
  end if;

  -- Yesterday first (D3): every earlier day from the pump's first day in the app is submitted.
  select p.first_business_date into v_first from public.pumps p where p.id = v_day.pump_id;
  if v_first is not null and v_day.business_date > v_first then
    select to_char(g.dt, 'DD Mon') into v_missing
    from generate_series(v_first, v_day.business_date - 1, interval '1 day') g(dt)
    where not exists (select 1 from public.business_days b
                      where b.pump_id = v_day.pump_id and b.business_date = g.dt::date and b.status <> 'DRAFT')
    order by g.dt
    limit 1;
    if v_missing is not null then
      raise exception 'Submit % first. Days are submitted in order.', v_missing using errcode = 'P0001', hint = 'D3';
    end if;
  end if;

  if not v_day.price_confirmed then
    raise exception 'No price is set for %. Ask the owner to add it in Profile › Fuel prices.', to_char(v_day.business_date, 'DD Mon YYYY')
      using errcode = 'P0001', hint = 'H6';
  end if;

  select string_agg(s.title, ', ' order by s.sort_order) into v_missing from public.day_sections(p_day) s where not s.done;
  if v_missing is not null then
    raise exception 'Finish these first: %.', v_missing using errcode = 'P0001', hint = 'H4';
  end if;

  select count(*) into v_problems from public.day_problems(p_day);
  if v_problems > 0 then
    select * into v_problem from public.day_problems(p_day) limit 1;
    raise exception '%', v_problem.message || case when v_problems > 1 then ' (and ' || (v_problems - 1) || ' more to fix)' else '' end
      using errcode = 'P0001', hint = v_problem.code;
  end if;

  v_matched := public.day_is_matched(p_day);

  update public.business_days
  set status = 'SUBMITTED',
      ms_price = v_day.ms_price,
      hsd_price = v_day.hsd_price,
      is_matched = v_matched,
      submitted_by = coalesce(submitted_by, auth.uid()),
      submitted_at = coalesce(submitted_at, now()),
      last_submitted_by = auth.uid(),
      last_submitted_at = now()
  where id = p_day;

  return jsonb_build_object('is_matched', v_matched, 'submitted_at', now());
end;
$$;


-- ─── 4. Opening dip = last night's closing dip ─────────────────────────────
-- true = the number came from last night's closing dip, so it follows a correction of it.
-- Rows saved before today stay "false": they keep their own number.
alter table public.tank_readings add column copied boolean not null default false;

-- Last night's closing dip of a tank. Like the meters: the pump's first day in the app has no
-- "last night", so nothing is copied into it from a day before that.
create function private.last_closing_dip(p_day uuid, p_tank uuid)
returns numeric
language sql stable security definer set search_path = ''
as $$
  select r.dip_cm
  from public.business_days d
  join public.pumps p on p.id = d.pump_id
  join public.business_days y on y.pump_id = d.pump_id and y.business_date = d.business_date - 1
  join public.tank_readings r on r.day_id = y.id and r.tank_id = p_tank and r.reading_type = 'CLOSING'
  where d.id = p_day
    and (p.first_business_date is null or d.business_date < p.first_business_date or y.business_date >= p.first_business_date);
$$;
revoke execute on function private.last_closing_dip(uuid, uuid) from public, anon, authenticated;

-- Runs before fill_dip_litres (triggers run in order of name), so the litres follow the copied dip.
-- An opening dip left empty takes last night's closing dip; the same number typed counts as copied.
create function private.copy_opening_dip()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_last numeric;
begin
  if new.reading_type <> 'OPENING' then
    new.copied := false;
    return new;
  end if;
  v_last := private.last_closing_dip(new.day_id, new.tank_id);
  new.dip_cm := coalesce(new.dip_cm, v_last);
  new.copied := coalesce(new.dip_cm = v_last, false);
  return new;
end;
$$;
create trigger copy_opening_dip before insert or update on public.tank_readings
  for each row execute function private.copy_opening_dip();

-- The opening dips a day doesn't have yet.
create function private.fill_opening_dips(p_day uuid)
returns void language sql security definer set search_path = ''
as $$
  insert into public.tank_readings (pump_id, day_id, tank_id, reading_type)
  select d.pump_id, d.id, t.id, 'OPENING'
  from public.business_days d join public.tanks t on t.pump_id = d.pump_id and t.is_active
  where d.id = p_day and private.last_closing_dip(d.id, t.id) is not null
  on conflict (day_id, tank_id, reading_type) do nothing;
$$;
revoke execute on function private.fill_opening_dips(uuid) from public, anon, authenticated;

-- A closing dip typed or corrected: the next morning's opening dip follows, if it was copied.
create function private.next_opening_dip_follows()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_next uuid;
begin
  select n.id into v_next from public.business_days d
  join public.business_days n on n.pump_id = d.pump_id and n.business_date = d.business_date + 1 where d.id = new.day_id;
  if v_next is null then
    return null;
  end if;
  -- Empty means "copy it again" (copy_opening_dip above).
  update public.tank_readings set dip_cm = null
  where day_id = v_next and tank_id = new.tank_id and reading_type = 'OPENING' and (copied or dip_cm is null)
    and dip_cm is distinct from private.last_closing_dip(v_next, new.tank_id);
  perform private.fill_opening_dips(v_next);
  return null;
end;
$$;
create trigger next_opening_dip_follows after insert or update of dip_cm on public.tank_readings
  for each row when (new.reading_type = 'CLOSING') execute function private.next_opening_dip_follows();

-- Same as migration 19, plus the opening dips.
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
  perform private.fill_opening_dips(v_id);
  return v_id;
end;
$$;


insert into public.schema_migrations_applied (name) values ('20261223130000_price_by_owner_and_dip_copy');
