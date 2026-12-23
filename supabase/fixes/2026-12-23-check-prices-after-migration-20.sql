-- READ ONLY: changes nothing. Run after migration 20 (it can be run again any time).
-- Lists what the owner should look at on days not sent yet:
--   1. credit slips whose saved rate isn't the price in force on their day;
--   2. prices a manager sent with "Price is different" that nobody answered.
-- "No rows returned" = nothing to do. Otherwise send the table to Claude.
select 'slip with an older price' as what, d.business_date as day, s.product, s.rate::text as saved, public.price_for(d.pump_id, s.product, d.business_date)::text as price_that_day, count(*) as how_many
from public.credit_sales s join public.business_days d on d.id = s.day_id
where d.status = 'DRAFT' and s.rate is distinct from public.price_for(d.pump_id, s.product, d.business_date)
group by 2, 3, 4, 5
union all
select 'price waiting for your answer', r.starts_on, r.product, r.per_litre::text, public.price_for(r.pump_id, r.product, r.starts_on)::text, 1
from public.price_requests r where r.status = 'WAITING'
order by 2, 3;
