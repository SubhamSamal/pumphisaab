# Owner's manual: the simple app

**23 Dec 2026.** Do the steps in order. If something looks different, send Claude a screenshot.

## Step 1. Paste the database updates, in this order
For each one: open the link › click **Raw** › **Cmd + A**, **Cmd + C** › in Supabase open **pumphisaab** › **SQL Editor** › **+ New query** › paste › **Run**.
"Success. No rows returned" means done. "was already applied. Nothing was changed." is also fine. Any other red message: stop and send it to Claude.
- [ ] **18** (skip if you did it): https://github.com/SubhamSamal/pumphisaab/blob/main/supabase/migrations/20261021130000_settlement_pending.sql
- [ ] **19** (open editing, alerts): https://github.com/SubhamSamal/pumphisaab/blob/main/supabase/migrations/20261223120000_open_editing_and_owner_alerts.sql
- [ ] **20** (price without a tap, dip copied): https://github.com/SubhamSamal/pumphisaab/blob/main/supabase/migrations/20261223130000_price_by_owner_and_dip_copy.sql

From this moment, for the managers' app too: days don't lock, nobody confirms a price, and the opening dip fills itself.

## Step 2. Check the fuel prices
1. **Profile** › **Fuel prices**. Is the price marked **Now** right for diesel and petrol?
2. Paste and run this check the same way as step 1 (it only reads): https://github.com/SubhamSamal/pumphisaab/blob/main/supabase/fixes/2026-12-23-check-prices-after-migration-20.sql . "No rows" is good. If a table shows, send it to Claude.
3. If a price is wrong, **Add new price** with its start date. From now on only you do this. If you forget, the money shows short or excess.
- [ ] Done

## Step 3. Update PumpHisaab Preview
1. **Profile** › **Check for update**. The app reopens by itself.
- [ ] Done

## Step 4. Try it like a manager (Preview uses the real data, so use a day you can correct)
1. **Today:** one big button says what's next, below it 4 steps.
2. **Shift › Meters:** type one meter, close the app fully, open it again. The number is there, and Today says "✓ 1 of 4 meters saved".
3. **Shift › Money:** cash, Paytm, PhonePe, cards, tea. Tap **Shift done**.
4. **Credit slip:** type the last 4 digits of a vehicle that came before. Its company fills in. **Save, next slip** keeps the page open.
5. **Finish the day:** two dips, tanker yes or no, your day's result, **Send to owner**.
6. **Slips** is now a tab. The old "By type" totals are on your **Dashboard**.
- [ ] Done

## Step 5. Check open editing
1. Ask a manager to change one number on a sent day. Within a minute the **bell** shows a red number: old number → new number.
2. Tap **Mark as seen**.
- [ ] Done

## Step 6. Decide the first day for the managers
A day can be sent only when every day before it is sent. Old days (18 Oct to 30 Nov) were still drafts on 16 Dec, and December is empty. Either you send them, or tell Claude the date the managers should start from.
- [ ] Done

## Step 7. Send it to the managers
1. Tell Claude: **"Preview OK, send to production"**.
2. Tell the managers: **Profile › Check for update**, and send them the new guide (`docs/manager-guide.md`).
- [ ] Done
