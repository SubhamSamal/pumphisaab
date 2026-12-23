# Decisions log

Newest first. Date, decision, why. A decision marked "(Replaced by Dxx)" is history: follow the newer one.
**Don't read this file top to bottom:** search it for the D-number or the word you need (`grep -n "D47" docs/decisions.md`). HANDOFF.md says which decisions matter for the current work.

## 23 Dec 2026 (simpler app and dashboard)
**D130. The simple entry flow (owner, 23 Dec 2026: "Start building"). Built 23 Dec, migration 20 for the dip copy.** Replaces D76, D79, D84 (three review pages), D104 (nine cards), D105 (numbered Sales) and the "Sales" tab. Today = one big button that says what is next + 4 steps (Shift A, B, C, Finish the day). A shift = "1 Meters, 2 Money", always both in sight. Every letter is kept on the phone as typed; a box is sent when it is left, and the one still open stays on the phone (it may be half-typed). "Shift done" writes every payment at once, needs the cash typed (0 if none; before, an empty box became ₹0 and then the next shift's starting cash), and works without internet; so do the tea and food boxes (D78 kept expenses out). The opening dip is copied from last night's closing dip like the meters (D54, D96): it follows a correction, unless someone typed another number, and is never copied into the pump's first day. Credit slips: the vehicle's last 4 digits find the company; the next number follows the same company's last slip; the shift is the one running now. "By type" is on the owner's Dashboard. Never filled by the app: closing meters, closing dips, cash. Example text inside boxes stays very light (below the 4.5:1 rule, a logged exception): managers took darker examples for typed text on 03 Oct, so an instruction never lives only there. Why: from about 190 taps a day to about 85, and nothing lost if the app closes.

**D129. Only the owner handles fuel prices; managers confirm nothing (owner, 23 Dec 2026; replaces D119, D120 and the confirm part of hard rule 10).** Built 23 Dec, migration 20: a day not sent uses the price in force, its credit slips follow a new price, and Submit writes the price on the day for good. The owner changes the price when ordering. Managers see the price but have no "Confirm" and no "Price is different". A day uses the latest price that has started. Why: managers never change it, so the tap was wasted.

**D127. Managers can edit any day; the owner is told instead (owner, 23 Dec 2026; replaces D49's lock and D101's 10-day limit).** Built 23 Dec, migration 19. No hard stop on editing a past or submitted day. Each change to a submitted day alerts the owner with who, when, old and new number. Hard checks H1-H9 and the owner's approvals (meter change, price) stay. Details and what needs the owner's yes: `docs/plans/simple-app-and-dashboard.md`. Only a manager's change to a submitted day makes an alert (not the owner's own, not the SQL editor); changes to one day within 30 minutes are one alert; a number put back before the owner looks removes its line. A change that also moves the next day (closing meter, last shift's cash, a chamber counted the next day) is told on that day too. "Matched" on a submitted day is worked out live. Managers can go back to the pump's first day in the app. In the bell for now; phone push needs Firebase and a reinstall (5b). Why: the lock is friction for the managers, and every change is already logged.

**D128. Our own design skill, `pumphisaab-design` (owner, 23 Dec 2026).** Lives in `.claude/skills/pumphisaab-design/`, loads whenever something on screen is designed or changed, and holds the gate: one job, cut, principles, house rules, pictures, `design-critic`, the owner's yes. It sits on top of `impeccable` (craft) and does not replace it. Filled-in defaults are never used for measured numbers (dip, meter, cash): that would hide a leak. Other skills chosen: Expo's official plugin and Anthropic's Design plugin; the owner switches them on. Why: the same bar for every screen without the owner having to ask.

## 21 Oct 2026 (Phase 5a Part 3)
**D126. How 01-30 Nov goes in (16 Dec 2026, owner: add November, I'll check it in the app).** Same rules as D125. Tanker short is the book's own allowance (28 L on 14,000/15,000 L, 36 L on 18,000 L, 25 L on 5,000 L petrol), with vehicle UNKNOWN and no chambers or dips, until the owner sends the unloading register. Where the books disagree the shift book is used, except 23 Nov C (card and cash from the summary, which the next shift's opening confirms). Cash paid for outside diesel shows as an expense. Why: the two November books have no register page, and nothing should be invented.

**D125. How 06-31 Oct goes in from the notebooks (06 Nov 2026, owner: the notebooks are the source of truth).** One one-off file kept private (the repo is public), pasted by the owner; days stay DRAFT. Fuel bought outside and sold straight off (not through tank or meters) and lube sales stay out of the app, because such slips would break hard check H9; only cash paid out shows as an expense. Salaries are the cash actually paid. Cash counted is the shift book's balance, so a book mistake shows as a Difference. Nozzles MS-1, MS-2, HSD-1, HSD-2 are switched on. A slip with no number in the book gets a made-up number starting NB. Tanker splits over two days use the first day's closing dip for the first part, as the register has whole-tanker dips only. Why: same rules as 2-5 Oct, and every day must pass Submit.

**D124. Part 3 details (21 Oct 2026, from D103-D106 and UI audit 1).** Today: the first section that's ready and not done carries a teal "Next" tag; done cards fold to one line. Opening dip: dip first, then "IOCL stock (DSR), optional". Shift Sales: numbered parts with a tick each (1 Cash · 2 Paytm, card, XtraPower, bank · 3 Credit slips · 4 Payments from customers), Received and the Difference always in the bottom bar, keyboard "Next" from cash through every payment box, a short green "Saved" tick by the box just left. Tanker: two steps on one form with one Save (1 Challan: tanker, invoice amount, invoice no., date shown as "today · Change", ordered and short per fuel → 2 Chambers: chambers, next-day, totals with the price chips). "Not settled yet" (migration 18, `settlement_pending`): one optional box per day for Paytm, PhonePe, XtraPower and cards (not cash, credit, bank transfer or bank deposit), on Sales › By type and shown on Review › Money; never part of the money check. Plainer words: "Should have (by meters)", "Was any nozzle tested (5 L check)?", "A meter reading needs your OK", "Short can't be more than Ordered (X L)". Small ghost buttons became outlined.

## 21 Oct 2026 (Phase 5a Part 2)
**D122. "Check for update" in Profile (owner, 21 Oct 2026).** One tap asks for a newer over-the-air update; if there is one it downloads and the app reopens on it, else "You have the latest version". Uses expo-updates (already in the app, no new library, no reinstall). Why: "close and reopen twice" confused everyone. Shipped with Part 2.
**D123. Part 2 details (21 Oct 2026, from D110/D115/D121).** The measure box is optional and its error shows under the test (red when the nozzle gives more than it counts, amber when customers get less, green within ±0.5%); S10 is a flag only and never changes the stock maths or "Matched". "Who was on each nozzle" is optional, one pick per nozzle from the people ticked on the shift, with "Put X on all nozzles" when one person worked; unticking someone takes them off their nozzles. Review step 1 shows "Who sold what" (each person's nozzles, litres after testing, about ₹); Dashboard shows each nozzle's last 5 measure checks with who was on it.

## 20 Oct 2026 (Phase 5 planning)
**D119. Prices: managers can flag a wrong price; the owner approves (owner MCQ, 20 Oct 2026; changes hard rule 10).** Today's price strip gets "Confirm" and "Price is different". A manager's price (₹/L, starts on; margin stays the owner's) is stored as a request and used only after the owner taps Approve; "Keep old price" rejects it. The owner can still add prices any time (used at once). Why: confirm-only was a flaw (PRD F: "manager calls the owner, no edit option"), and IOCL price changes reach the managers first. New table `price_requests` (migration 16). Replaces the PRD line "the manager only taps Confirm".
**D120. While a manager's price waits, the day keeps going but the money check and Submit wait (owner MCQ, 20 Oct 2026).** Why: using the old price meanwhile would show a false short or excess for hours.
**D121. Who was on which nozzle is stored as its own list, built for several people per nozzle (owner, 20 Oct 2026; detail of D115).** One tap per nozzle now ("mostly one person per nozzle"); the table `nozzle_attendants` (shift, nozzle, staff, optional handover reading) allows several people with their own readings later, without a rebuild ("most accurate is X people on all nozzles; design it scalable").
**D118. Web and SaaS at pumphisaab.com (owner, 20 Oct 2026).** Phase 7: a SaaS landing page at www.pumphisaab.com and the web app at app.pumphisaab.com (Cloudflare Pages), the owner's pump as the first customer. v2: other pumps sign up, set up their pump from the app, and pay (onboarding + billing). The database is already built for many pumps (pump_members, RLS by pump), so no rebuild is needed. Open: how visitors get in touch (WhatsApp/phone vs a form that stores their details) and the exact address layout, to be asked when Phase 7 is planned.
**D116. No photo reading (OCR); make the app fast enough for the shift boys (owner, 20 Oct 2026).** The owner first thought of OCR because the boys found it hard to fill papers in parallel. Agreed instead: aim for 10-15 minutes or less per shift, and later let the boys enter their own shift (Phase 7a) with the manager checking. Why: once the notebooks stop, paper + photo is a detour; a fast app removes the extra work instead of moving it. Measure time per shift first.
**D117. The app must run well on low-end Android phones (owner, 20 Oct 2026).** The boys may have old Android versions and slow phones. Added to Phase 7 (test on a real cheap phone, small app, light screens) and as a check for every new screen from Phase 7a.
**D112. Phase 5 is split into 5a and 5b (owner MCQ, 20 Oct 2026).** 5a = daily fixes from the pilot, all over the air, no reinstall (plan: `docs/plans/phase-5a.md`). 5b = owner loop (flags, bell, unlock request, owner notes, edit-after-submit, change history) + push notifications (one reinstall, Firebase setup). Why: managers get the easier screens in about a week instead of waiting for push.
**D113. Profile › Fuel prices and Dashboard › Fuel trend move into 5a (owner MCQ, 20 Oct 2026).** Why: a new IOCL price could only be added by pasting SQL until Phase 6; the owner is tracking the petrol short by hand. The database already lets only the owner write prices (no migration).
**D114. "Set up a second pump from the app" (tanks, dip chart upload) moves from Phase 6 to v2 (owner MCQ, 20 Oct 2026).** Why: the pilot pump doesn't need it; it belongs with selling the app to other pumps. Phase 6 keeps settings this pump uses + the Dashboard + PostHog.
**D115. Staff-wise entry = who sold on which nozzle (owner MCQ, 20 Oct 2026).** Each shift, each in-use nozzle gets the attendant who worked it, so a short or a nozzle that's off can be traced to a person. Details in `phase-5a.md` Q1-Q2.

## 28-29 Sep 2026 (4d-4g: owner checks, 4e/4f, preview app)

## 03 Oct 2026 (owner's demo with the managers)

## 09 Oct 2026 (owner's check of round 1)

**D111. PhonePe and "Cash deposited in bank" boxes (owner MCQ, 10 Oct 2026).** Two new ways of getting paid in each shift's Sales: PhonePe (after Paytm) and Cash deposited in bank (after Bank transfer; drawer cash taken to HDFC during the shift, counted as money the shift handed over). Both are ordinary OTHER types, so no formula changes; "Cash deposited in bank" is left out of "How was it paid?" for customer payments. Migration 15. Came up while filling 2-5 Oct from the notebooks (PhonePe ₹8,000 on 2 Oct; deposits ₹50,000 on 3 Oct and ₹40,000 on 5 Oct). Dip chart checked the same day: the app's chart matches the IOCL sheet; notebooks drop the decimals (≤1 L) and one 3 Oct lookup used 149.6 cm's litres for 149.2 cm (owner: keep the app exact).

**D110. Nozzle test records what the measure got (owner MCQ, 09 Oct 2026).** Testing gets "The 5 L measure got" beside the meter's litres; the app shows each nozzle's error (measure − meter, and %), flags it beyond ±0.5% (IOCL's 25 mL per 5 L, a pump setting), and keeps a per-nozzle history. Optional box. Plan: `docs/plans/short-tracking.md`.

**D109. Daily fuel trend for the owner (owner MCQ, 09 Oct 2026).** Dashboard › Fuel trend: last 30 business days per fuel (tank vs meters, Difference L / % / ₹) and the month total, from `v_day_match`. Why: 1 Oct's petrol short (−26.58 L, −6.89%) is real (nozzle problems); the owner tracks it daily.

**D108. Company box: no names until a letter is typed (owner, 09 Oct; changes D82 for companies).** Two default names confused managers on the credit slip. Expense types keep the 2 most used. Split-tanker choices read "Chambers 2 to 3" / "Only chamber 3". Review's Difference pill always sits under the word.

**D107. Cash is one total per shift, not a note count (owner, 09 Oct; replaces D20).** "Cash in the drawer now (notes + coins)" is one box (stored as the cash row's amount; old note counts for that shift are set to 0 when the total is saved, and shifts typed by notes show their total). "Cash already in the drawer at the start" shows as a line from the last count with **Change** (D46 unchanged).

**D106. Tanker in two steps (owner MCQ, 03 Oct 2026):** 1 Challan (tanker no., invoice amount, ordered, short), 2 Chambers. Price chips move to the totals; the invoice date shows as "today · Change".

**D105. Shift sales in numbered parts with a money bar (owner MCQ):** 1 Cash · 2 Paytm, cards… · 3 Credit slips · 4 Customer payments, each ticked when done; a slim bar at the bottom always shows Received and Short/Matched.

**D104. Today shows where to start (owner MCQ):** the first card not done gets a teal "Next" tag; done cards fold to one line.

**D103. "Not settled" is a separate day box per payment type (owner MCQ, 03 Oct 2026; replaces D26's "ignored").** The shift box keeps the machine's total (what customers paid), so the shift match doesn't change. "Not settled yet ₹" per type per day on Sales › By type; the owner sees it on Review. PhonePe is added as an optional payment type.

**D102. "Pick one" is a drop-down, "pick many" is a tick list (owner, 03 Oct 2026).** `SelectField` (a box with ▾, the list opens from the bottom) replaces chips for: testing nozzle, expense "where did the money come from", customer payment "how was it paid". "Who worked" is a `CheckRow` tick list; the tick shows at once and the row greys while it saves (no double taps). The 2-3 option switches (shift, fuel, ₹/litres) stay. Example text in empty boxes starts with "e.g." and uses the new very light `placeholder` colour; helper lines use the lighter `text-faint` (managers thought the example text was typed and pressed back to delete it). Credit slip: slip number before vehicle.

**D101. The pilot's first day is 1 Oct 2026 (replaces D96's 15 Sep).** Fix file `supabase/fixes/2026-10-03-first-day-1-oct.sql` sets it and removes empty days before it. Managers can go back 10 days (rule `managerDaysBack`), and the 3-day lock after submit stays.

**D100. Nozzles are switched on/off by the owner in Profile › Nozzles (owner MCQ).** A nozzle switched on shows on every shift from then; its first opening is typed (cold start).

**D99. Card is split into Debit card and Credit card (owner MCQ).** The existing "Card" type is renamed Debit card (past amounts move with it); Credit card is added.

**D98. An emergency sale while a tanker unloads gets no extra box (owner MCQ).** The meters record it, so the day's totals stay right; only that chamber's dip check shows yellow. Managers avoid it and tell the owner if it happens.

**D97. A tanker can finish unloading the next day (owner MCQ).** One switch on the tanker: "Unloading finished next day", "from chamber N". Chambers from N count as received on the next business day; the rest, minus the challan's short, on the tanker's day. Tanker totals and the dip check stay with the whole tanker. Same maths in the engine and the database.

**D96. (Replaced by D101.) The pilot's first day is 15 Sep 2026 (owner, 29 Sep 2026).** Managers type the notebook days from 15 Sep onwards in front of the owner (the live demo is the real test; the earlier test steps were skipped), so the clean-up runs now and sets the first day to 15 Sep. Cold start is covered and tested (`supabase/tests/12_cold_start.test.sql`): the first day's openings are typed with no approval; a day whose previous closing is missing takes a typed opening with no approval; when that closing is typed later it either agrees (becomes a normal copied opening) or waits for the owner (H2).

**D95. 1-2 managers, all Android (owner MCQ, 29 Sep 2026):** the production app's install link goes on WhatsApp with a one-page manager guide.

**D94. Two apps (owner MCQ, 29 Sep 2026):** managers and the owner's real days use production (`com.pumphisaab.app`); the owner also keeps PumpHisaab Preview, which gets every change first. Updates go preview → owner checks → production. The development app is replaced by production.

**D93. Backups: a free nightly copy for now (owner, 29 Sep 2026).** Every save is stored the moment it's made; a GitHub Actions job copies the whole database every night, encrypted (the repo is public), kept 30 days, with a hand-run restore test into a throwaway Supabase. Supabase Pro when the data grows. The free plan is fine for the pilot (500 MB is years of data; it only pauses after a week without use).

**D92. Go live now, beside the notebooks (owner MCQ, 29 Sep 2026).** Phase 5's parallel run starts before the rest of Phase 5 and Phase 6 are built; new work arrives over the air. Plan: `docs/plans/archive/go-live-trial.md`.

**D91. `app.json` is now `app.config.ts`** so one file makes the dev, preview and production apps (APP_VARIANT from `eas.json`). The icon and splash are generated by `scripts/make-icons.py` from the brand colours.

**D90. What crash reports send (4g, 29 Sep 2026).** Only the installed preview and production apps (not the dev app, not web). The error, the screen and the phone model; no usernames, emails, or typed numbers (`sendDefaultPii` off, console lines dropped). Environment = the app variant; release and dist are left to Sentry so they match the readable code uploaded with the build. The Sentry project is in Sentry's EU region (`de.sentry.io`), organisation `pumphisaab`, project `react-native`.

**D89. Readable Sentry crash reports (owner MCQ):** source maps are uploaded with each build and update, using a Sentry auth token the owner stores as an Expo secret.

**D88. App icon and splash are made from the drop logo now (owner MCQ).**

**D87. The preview app installs beside the development app (owner MCQ):** Android ID `com.pumphisaab.app.preview`, name "PumpHisaab Preview". Production keeps `com.pumphisaab.app` (D34).

**D86. Claude runs EAS from the Mac for 4g (owner MCQ, 29 Sep 2026)**: preview settings (public Supabase URL and key, Sentry DSN), the build and the test update, telling the owner before each. Secrets (the Sentry auth token) are pasted by the owner into Expo, never seen by Claude.

**D85. What's allowed (owner asked, 29 Sep):** money ±₹100 per shift (S2), fuel ±0.5% of sold as per tank (S1), IOCL 4% + evaporation (R1). Being beyond any of them is yellow only: it never stops Submit.

**D84. Review step 3 is "Summary": red, yellow, green (owner, 29 Sep 2026).** Red = must fix to submit (a section not done, said in plain words like "Sales: tap Done on Shift C", a red box H1-H9, price not confirmed, locked day, the no-tanker question). Yellow = minor, you can submit, the owner sees it (every flag S1-S9 and R1, e.g. "MS-3 sold nothing today"). Green = the main checks that passed (price, all sections, each fuel within 0.5%, each shift within ₹100, tanker as per challan, no meter change waiting). The colour comes from the engine's severity (hard → red, soft/compliance → yellow), so the rules stay in one place (`src/calc/rules.ts` for the limits, `src/calc/checks.ts` for the checks, mirrored by the database).

**D83. Review is the last card on Today, not a bar (owner, 29 Sep 2026).** Today's bottom Submit bar is gone. A 9th card "Review and submit" (not counted in the 8) says what's left or "Ready", and after submit "Submitted · Matched/Not matched". Replaces D79.

**D82. Pick-from-a-list boxes show only the 2 most used (owner, 29 Sep 2026).** Company (slips, customer payments) and expense type ("What for") use one picker: nothing typed → the 2 most used (from the latest slips/payments/expenses), typing → up to 5 matches, no exact match → "Add … as a new company/type". Managers can add expense types too (migration 13), like companies (D50). Replaces D68's "first few" and the expense type chips.

**D81. The first day doesn't look back past itself (28 Sep 2026, fix in migration 12).** Opening an old date (just browsing) makes that day's empty shifts; the pump's first day then treated them as "last night" ("last night's shift has no closing yet", owner's 4b check). Now a day on or after the pump's first day looks back only to days on or after it; old notebook days before it still chain among themselves. The overnight notebook test therefore goes on 28 Sep, not 15 Sep.

**D80. Pre-pilot clean-up script (D45) is `supabase/cleanup/remove-test-days.sql`,** not a migration. It deletes the pilot pump's test days (and everything on them) and the manager.test link, sets the pump's first day to the pilot start, and keeps setup, staff, customers and the audit log. Checked on a local test database; pasted only when the owner decides.

**D79. (Replaced by D83.) Today's bar (4f).** Grey and disabled with what's left ("Finish 2 more sections to submit") until all 8 sections are done and the price is confirmed; then teal "Review and submit". A submitted day shows "Review · Submit again".

**D78. What the outbox covers (28 Sep 2026, detail of D70).** Queued offline: dips (opening/closing, IOCL stock), meter readings (closing, typed opening), cash note counts and coins, other payment totals, drawer cash at the start. Not queued (they show "No internet" and can be tapped again): attendant ticks, testing, Done, meter approval, price Confirm, the Save-button forms (their draft is kept, D67), Submit. A queued save is sent without its row version (last save wins, D71). Screens need the internet to open; if the app is closed while saves wait, they are kept on the phone and sent when it's opened with internet. A waiting save the database refuses later (say the day got locked) is dropped and shown once on Today. **Owner to confirm** this scope in the morning.

**D77. The database's match views (hard rule 4, 28 Sep 2026):** `v_day_match` (per fuel: sold as per tank vs meters, Difference, %, S1 within-limit, R1) and `v_shift_match` (per shift, S2), plus `day_is_matched()`. The golden loader checks them against every worked example, the 15 Sep notebook day included. Two made-up cases (day-01, day-22) use dips with 2 decimals, which the database keeps to 1 decimal (hard rule 14), so their fuel numbers are not compared in SQL (the app still checks them).

**D76. Closing dip, Review and Submit (4f, 28 Sep 2026).** Closing dip shows "Sold today as per tank" with the sum written out and the "Did you mean 171.4?" hint (canvas F3). Review has 3 steps (Fuel, Money, Flags) with the owner's exact message; "Did no tanker come today?" is asked on Review, not on Today (owner, 27 Sep: no switch on Today). Submit goes only through the database's `submit_day()`, which refuses in order: locked, an earlier day not submitted (from the pump's first day), price not confirmed (H6), sections not done (H4, all named), H2/H8/H9. Flags never block. Submitting again after a fix is allowed and updates `is_matched`; the first submit time is kept and the latest is stored (`last_submitted_at`). After submit: result in 3 lines and "Start <next day>" (only once that day has begun at 6 AM).

**D75. S9 limits live on the expense types (28 Sep 2026).** `expense_categories.daily_cap` is the one place; the app reads it into the engine's rules and the database's `v_expense_caps` uses it. None set (D72).

**D74. Expenses screens (4e, 28 Sep 2026).** Expenses is a Today section (canvas F7): a list with "From Shift B cash / Paid by owner / Paid by bank" on each row, totals (from shift cash, paid by owner or bank, total), "No expenses today" when empty (Undo available). Add expense: type chips, "Write what it was" only for Other (the database refuses Other without it), the company only for "Cash advance to credit customer" (optional, D28), amount, paid from (defaults to the shift running now), draft kept (D67). Fixed/variable and the date come from the type and the day. Drawer expenses are added back to that shift's Received in the app and in `v_shift_money`.

**D73. Anyone (owner or manager) can add any expense (28 Sep 2026, owner MCQ),** including those paid by the owner or bank: they're only recorded and don't change a shift's money. Everything is logged.

**D72. No S9 expense caps for now (28 Sep 2026, owner MCQ).** S9 is built and tested; caps get set from Settings in Phase 6.

**D71. Two phones editing the same box: last save wins (28 Sep 2026, owner MCQ).** The audit log keeps both values. A "someone else changed this" message comes with Phase 5 alerts. Replaces the parent plan's "row versions stop overwrites" for now.

**D70. Offline = an outbox on the phone (28 Sep 2026, owner MCQ).** A box save that fails for no internet waits on the phone (AsyncStorage, D11) and is sent by itself, in order, when the internet is back; the header shows "Offline · N waiting". Forms with a Save button keep their draft (D67) and ask to tap Save again. No new library or app build. Submit needs the internet.

**D69. Every typing box's text fills the box (28 Sep 2026)** (owner: a "0" in the cash boxes showed as "U"). Android measured the box for the smaller placeholder and kept that height once a digit was typed or filled in, cutting the top off. All TextInputs now share `typingText` (stretch to the box's height, no Android font padding, centred); a test checks every TextInput uses it.

**D68. (Replaced by D82.) Company picker is a type-ahead drop-down (28 Sep 2026)** (owner: there will be many companies). Type in the Company box; a list under it shows up to 5 matching companies (names starting with the typed text first, then names containing it; capitals and extra spaces ignored). Tap one to pick it (a tick shows in the box). If no company has exactly that name, the last row is "Add “ABCD” as a new company". Changing the name after picking un-picks it. Replaces the chip + "Tap the name to change it".

**D67. Forms with a Save button keep a draft on the phone (28 Sep 2026)** (owner: pressing Back lost a whole tanker). The tanker and credit slip forms write what's typed to AsyncStorage (D11) on every change and bring it back when that form is opened again, with a "Brought back what you typed · Start again" note. The draft is cleared on Save or Remove, and dropped after 14 days. Key: pump + business date + the tanker/slip id (or "new"), so one unsaved new tanker per day. Boxes that save by themselves (dips, meters, cash) don't need it. Brought forward from 4f's offline drafts; 4f builds on `src/lib/drafts.ts`.

**D66. The challan check is one plain sentence under the totals**, only when they differ: "The challan is ₹51.00 more than litres × invoice price (₹13,87,960.00)." (replaces the confusing "Price × litres (+₹… on the challan)" row).

**D65. Every chamber has its own dip before and dip after** (migration 10: `receipt_chambers.dip_before_cm`). Diesel may be sold between two chambers to make room, so a chamber's rise = its own after − its own before, and the tanker's rise (for the S6 dip check) = the chambers' rises added up, not last-after − first-before. Adding a chamber pre-fills its "before" with the previous chamber's "after" (editable). The separate "Tank dip before unloading" box is gone. Chambers saved earlier without a "before" use the previous chamber's "after".

**D64. The dealer margin is the owner's setting, kept with the price** (`fuel_prices.margin_per_l`, migration 10). The margin in force on a day is the one on that day's price row. On the tanker screen the selling price, the margin and the invoice price (selling − margin) show as small **chips**, not typing boxes; the owner taps the Margin chip to set it (managers see it, and "Ask the owner to set the margin" when it's missing). A tanker line still saves the margin and price it was entered with. Why: "Manager confirms price and Owner can set Margin"; the boxes were cramped and the selling price was cut off.

## 27 Sep 2026 (owner's 4b/4c phone check) — tanker parts later replaced by D64-D66

**D61. Tanker, changed by the owner** (replaces parts of D59):
- **No "No tanker today" switch.** No tanker added means none came; the Tanker section is always done ("No tanker today"). The Review before Submit (4f) asks once on a day with no tanker. (`business_days.no_tanker` stays unused.)
- **Invoice amount is required**, typed from the challan. **Price per litre = today's selling price − margin** (selling price from Today, margin prefilled from the last tanker). To pay = invoice amount − short amount; the totals also show price × litres and how much it differs from the challan (15 Sep: ₹51).
- **Chamber-wise dips are mandatory:** our tank's dip before unloading, then per chamber its litres (they vary, typed from the challan; must add up to Ordered) and our tank's dip after it. Per chamber the app shows how much the tank went up and the chamber's short (amber beyond the dip-check limit). The line's "dip after" is the last chamber's. Stored in `receipt_chambers` (migration 9); the database does the same maths (`v_receipt_chambers`).
- Petrol opens with "Add petrol"; helper text cut down.
Why: the owner's pump checks every chamber on every tanker; the challan total is what gets paid.

**D62. Meter change by the owner is approved in one step** ("Save new opening"), and an approved opening shows green ("Meter change approved"). A manager's change still waits for the owner (amber, Approve on the row and a banner on Today).

**D63. Side-by-side number boxes use 18 px numbers** (`compact`), and every number box turns off Android's extra font padding, which cut the tops off typed numbers.

## 27 Sep 2026 (slice 4d build, owner at lunch: built to the approved plan)

**D60. Sales, as built in 4d:**
- **Sales tab** has two views (canvas F6): **By shift** (Should have, every part of Received, Difference per shift) and **By type** (day total per way of payment, split by shift, "None today"). Money is typed on one screen per shift (Cash, other totals, credit slips, payments from customers, the money card), opened from either view or Today.
- **Cash:** note count per shift + coins. The cash counts as counted as soon as a note or coins is saved, or when Done is tapped. "Cash in the drawer at the start" stays empty = the previous shift's count (across days for Shift A), typed = that amount (D46).
- **Done** fills every empty box with ₹0 (coins ₹0 if nothing counted) and marks the shift's sales done; editing after Done is allowed and logged. The Sales section is done when all shifts are Done.
- **"None today"** is on the By type view for Paytm/Card/XtraPower/Bank (₹0 in every shift still empty). Credit has no separate "None today": a shift marked Done with no slips has no credit.
- **Credit slip:** shift, company (search or add, D50), vehicle, slip number, fuel, ₹ or litres; the database works out the other at the day's confirmed price with the pump's rounding (D27) and refuses a slip before Confirm (H6) or a number used before, naming who has it (H7).
- **Payments from customers:** company, amount, how paid. A payment method whose name contains "bank" carries no shift (only recorded, D47); any other is taken off the shift it's entered in. Bank ones show on every shift screen and in the day's totals.
- The worked example of the real 15 Sep day was updated to D47 (bank ₹6,00,000 of dues outside the shift; XtraPower dues ₹9,65,052 taken off); Received and Should have are unchanged at ₹6,60,664.52. New case `day-23-d47-dues-by-method`.
- The database's money check per shift is `v_shift_money` (drawer expenses join it in 4e); it gives the same answers as the app on every worked example with money.

## 27 Sep 2026 (slice 4c build) — price/margin line and "No tanker today" replaced by D61, D64-D66, D76

**D59. Tanker, as built in 4c:**
- One screen per tanker (the canvas shows it in two steps: diesel, then petrol and totals). Everything fits one scroll: tanker number, invoice number, invoice date, "Unloaded on" (= the day open on Today), a card per fuel, totals, Save.
- A fuel whose **Ordered** box is empty isn't on that tanker (no extra switch). Short is empty = 0.
- Price and margin per litre are copied from the **last tanker of that fuel** and shown as one line with **Change** (canvas F4); on the very first tanker the boxes show straight away. Both are optional: without a price the totals show "—".
- Saving is one tap (**Save tanker**), not per box: a tanker is one challan. Ids are made on the phone, so a retry never adds it twice. A tanker can be **removed** (logged), e.g. if added by mistake.
- "No tanker today" is on the day (`business_days.no_tanker`) and can't be on while a tanker exists for that day.
- The database works out received, amounts, margin, dip rise and S6 (`v_receipt_lines`, `v_tanker_totals`, `v_day_received`), checked against the same worked examples as the app.

## 27 Sep 2026 (4b phone check, owner feedback)

**D55. Nozzle row redesigned by the owner** (overrides the canvas F5 row): name and litres sold ("223.26 L") on one line, then two boxes side by side, **Opening** and **Closing**. A copied opening is a grey locked box (tap it for a meter change); where there's nothing to copy (first reading in the app, or the earlier shift has no closing yet) the opening is a white box typed directly. Meter numbers are 18 px so a lakh reading fits.
Why: "Tap to type" wasn't obvious and the closing box did nothing until the opening existed.

**D56. Numbers show Indian commas while being typed** (1,26,942.71) in every number box, so lakhs and thousands can't be confused. The stored number never has commas.

**D58. The owner approves a meter change with an Approve button right on the nozzle row,** and Today shows the owner a banner ("1 meter change waiting for your approval" › Open Shift B). Found on the phone check: a note saying "tap it" wasn't enough. Sign-in shows the logo beside the name (shorter top, fits above the keyboard).

**D57. Error messages under a box are 14 px and short** ("Less than the opening. Check the meter."), and the screen keeps a message that appears while typing above the keyboard.

## 27 Sep 2026 (slice 4b build)

**D54. Meter readings, as built in 4b** (inside the approved plan):
- A day's shifts (A, B, C) are made when the day is opened, from the shift timings in force on that date; Shift C ends at 06:00 next morning and belongs to the day it started.
- The database copies each opening from the **previous shift's** closing (across days: Shift A from last night's C). When a closing is fixed later, the next shift's copied opening follows.
- A typed opening that differs from the previous closing waits for the owner (H2); the owner approves it on the reading (Approve button in the opening sheet). Changing an approved opening again needs a new approval. The very first reading in the app, or a shift whose earlier shift has no closing yet, takes a typed opening with nothing to approve.
- A shift is **done** when every in-use nozzle has an opening and a closing **and** at least one attendant is ticked (PRD F5). Testing is optional.
- H1 and H5 are refused on save; H2 and H8 are listed by `day_problems()` and will block Submit (4f).
- Meter readings are saved without the row-version check (the next shift's row changes by itself when a closing is fixed, which would otherwise make the manager's next save look like a clash). Two people typing the same nozzle at once: last save wins; both are in the audit log.

## 27 Sep 2026 (slice 4a build)

**D53. Small rules settled while building 4a** (inside the approved plan):
- A day row is created the first time someone opens it (`open_day()`), not by a nightly job. Nobody can open a future date. A manager can **start** only today and the 2 days before; the owner can start any past day (old notebook days). A day that already exists can be opened by anyone and edited if it isn't locked.
- The pump's **first day in the app** (`pumps.first_business_date`) is set to the day migration 5 is pasted. "Submit yesterday first" and the not-submitted warnings only count days from then on; the pre-pilot clean-up resets it.
- The prices the manager confirmed are stored on the day. If the owner then adds a price for that date, the strip asks again ("New price from today", showing the confirmed price as "was").
- Only a submitted day can be locked. Unlocking a day the owner locked makes it Submitted again (and exempt from auto-lock until locked).
- The owner's date picker goes back up to a year; a manager's goes back 2 days.

## 27 Sep 2026 (Phase 4 MCQ round)

Plan: `docs/plans/archive/phase-4-daily-entry.md`.

**D45. Phase 4 slices are tried on the real pump** (Shree Lokanath), not a separate practice pump. A separate, clearly marked clean-up script removes the test days and the `manager.test` link before the pilot; the audit log keeps their history (it can't be deleted).
Why: owner's choice; keeps one pump and one setup.

**D46. Drawer cash at shift start is prefilled** from the previous shift's counted cash (Shift A from the day before's Shift C) and the manager can change it (e.g. the owner took cash out). Confirms D24 and closes the open item "cash counted includes opening drawer cash".

**D47. Customer dues payments by method** (refines D29). XtraPower (IOCL's fleet card, works like a credit card), Card (POS), Paytm and Cash dues payments land inside that shift's total, so the app takes them off before matching. Dues paid by **bank transfer** come separately, outside every shift total, so they are recorded only and never taken off. Closes the open item "machine totals include customers' dues payments". Formula change: engine, SQL view and golden cases (incl. 15 Sep) updated together in slice 4d.
Why: owner confirmed after being shown the 15 Sep XtraPower figures (₹10,03,216.67 total incl. ₹9,65,052 dues).

**D48. IOCL report stock ("Op. Stock") is optional** at the opening dip; S3 runs only on days it's typed. The opening dip is still required.

**D49. (Replaced by D127.) Day locking (moves into Phase 4).** A submitted day locks automatically once it is 3 business days old: on the morning of 05 Oct, 02 Oct and older lock (the database works it out from the server date; no scheduled job). A day that was never submitted does **not** auto-lock; instead Today warns about yesterday and the day before (push alert in Phase 5), so it shouldn't happen. Managers can open and edit any unlocked day. The owner can Lock or Unlock any day; a day the owner unlocks stays open (managers may edit it) until the owner taps Lock again. Manager "Request unlock" stays in Phase 5.
Why: owner wants old days fixed in place without having to lock each one by hand.

**D50. Managers can add a new credit customer** while adding a slip (like Staff, D38). The owner can rename or switch it off later.

**D51. One migration and one phone check per slice** (6 rounds in Phase 4).

**D52. Sentry is added with the first preview build** at the end of Phase 4 (one Android rebuild for both). Library `@sentry/react-native` approved.

**Housekeeping:** CLAUDE.md's pilot line said nozzles HSD-A..D / MS-A..D; the seed and D30 use HSD-1..4 / MS-1..4 (1 and 2 not in use). CLAUDE.md corrected to match.

## 27 Sep 2026 (Phase 3 close)

**D44. The first EAS Update test moves to Phase 4,** with the first standalone preview build. The development app loads code from the Mac, so an over-the-air update can't be meaningfully tested on it yet.

## 26 Sep 2026 (Phase 3 build)

**D41. Web is a single-page app** (`web.output: "single"`), not pre-rendered pages. The app sits behind a login, so there's nothing to pre-render, and the saved-login storage needs a real browser. Cloudflare Pages serves it the same way.

**D42. Audit log order uses a running number (`seq`)** as well as the exact clock time, so changes saved together always read in the right order.

**D43. Build profiles** (`eas.json`): `development` (our own dev app, Android APK), `preview` and `production` (installable APKs, no Play Store), each on its own EAS Update channel of the same name.

## 26 Sep 2026 (Phase 3 MCQ round)

**D34. Android package ID: `com.pumphisaab.app`** (permanent).

**D35. Edge Functions are pasted by the owner** in Supabase › Edge Functions, like migrations. Claude Code never deploys to the live project.

**D36. Hidden login email: `<username>@users.pumphisaab.com`** (a domain the owner controls; no email is ever sent). Replaces `@pumphisaab.app` in PRD F16.

**D37. Seed data:** pump, real dip chart, tanks, nozzles (1 and 2 not in use), shifts, payment types, notes, expense types, rules, and prices MS ₹110.07 / HSD ₹101.74 starting 15 Sep 2026. **Credit customers and staff are not seeded;** they are added in the app.

**D38. Staff list is managed in the app** (Profile › Staff: add, rename, switch off), built in Phase 3. Owner and managers can both manage staff (attendants change often); every other setup table stays owner-only.

**D39. Logins:** owner username `subham`; first manager is a test login `manager.test`, created from Profile › Logins and removed before the pilot.

**D40. Sentry waits until Phase 4** (not in Phase 3). iPhone stays on Expo Go (a development build needs a paid Apple account); Android gets the development build.

## 26 Sep 2026 (real notebook day 15 Sep 2026, owner answered 16 MCQs)

Source: `docs/data/notebook/Sept15-daily-report.pdf`, transcribed in `2026-09-15-transcription.md`.

**D21. The pump keeps a shift notebook plus a day-summary notebook.** Meters are read at 6 AM / 2 PM / 10 PM and money is collected per shift. The app stays per shift (one place for everything).

**D22. "Op. Stock" is IOCL's book (DSR) stock**, which has drifted from the dips (2,534 L MS, 4,528 L HSD on 15 Sep). **S3 is redefined:** flag when the gap (book stock − opening dip) changes from yesterday's gap by more than the limit (0.5% of the opening dip litres). Old drift is ignored; new drift is caught.

**D23. Tanker short is taken off:** received net = invoice litres − short (15 Sep: 14,000 − 28 = 13,972 L). The notebook added the full 14,000 L to the tank, so the app shows HSD −47.11 L where the notebook shows −75.

**D24. Cash is physically counted per shift and compared.** A shift's cash counted includes whatever was already in the drawer at the start (opening cash), which is subtracted. On 15 Sep: opening cash ₹36,013.04, cash in hand ₹22,919.99.

**D25. Ways of getting paid, per shift:** Cash (note count), Paytm (UPI), Card swipe (POS, debit + credit together), XtraPower (IOCL fleet card), Bank transfer, Credit. PhonePe in the PRD becomes Paytm. Names stay editable.

**D26. Settlement adjustments are ignored.** The manager types each shift's total from the Paytm / XtraPower / card machine. Bank settlement ("Adj", "not settled") is out of scope for v1; owner will confirm later if an adjustment field is needed.

**D27. Credit slip in ₹ or in litres.** Rupee fill: litres = ₹ ÷ rate, **rounded up** to 2 decimals (matches every slip on 15 Sep, e.g. ₹15,000 ÷ 101.74 = 147.4346 → 147.44). Litre fill: ₹ = litres × rate, rounded to paise. Rounding direction is a setting.

**D28. Cash advance to a credit customer** (S.V.T. ₹11,000) is an expense paid from the shift drawer, category "Cash advance to credit customer". It will also count against the customer's dues once the ledger exists (v2).

**D29. Payments from customers** (old dues or advances; by bank, XtraPower, Paytm, card or cash) get a simple entry: customer, ₹, how, shift. They are kept out of fuel sales: the amount is taken off that shift's matching machine/bank total (or drawer, if cash) before matching. Full ledger and balances stay v2. The ₹1/L discount for 2 partner customers is given later on their bill, so slips stay at full price and the day is unaffected.

**D30. Nozzles 1 and 2 (both fuels) are not in use.** Marked inactive: no readings needed, no flags.

**D31. Slip numbers come from the pump's own books;** a number can never repeat across customers (H7 as in the PRD).

**D32. Testing is random:** any nozzle, any shift, usually 10 L per fuel per day. The per-shift "nozzle + litres" design stays.

**D33. Expense types:** Salary, Staff advance, Tiffin, Staff food, Bakshis, DG rent, Tanker unloading, Tanker driver food, Cash advance to credit customer, Other (owner can rename/add).

## 26 Sep 2026 (Phase 2 MCQ round)

**D18. Notebook week: owner sends photos, Claude transcribes.** Photos go in `docs/data/notebook/`; Claude fills a spreadsheet from them; the owner checks it once for misread numbers before the days become golden cases.

**D19. R1 (IOCL compliance) = |Stock Difference| beyond 4% of the day's sold as per tank + that fuel's evaporation allowance.** Allowances by yearly sales: HSD above 600 KL/year → 0.20%; MS below 600 KL/year → 0.75%. So R1 fires beyond 4.20% for HSD and 4.75% for MS. Stored as settings the owner can change later.
Why: same base as S1, easy to explain.

**D20. (Replaced by D107.) Cash is entered as a note count** (closes open question Q1). Notes × value + coins = cash total, per shift. Matches the PRD and removes hand-adding mistakes.

## 26 Sep 2026 (Phase 1 decisions, owner answered the MCQ round)

**D7. Phase 1 libraries approved:** NativeWind 4.2 + Tailwind 3.4 (current stable, not the v5 preview), Inter via `@expo-google-fonts/inter`, Lucide icons (`lucide-react-native` + `react-native-svg`), Vitest, decimal.js. All run in Expo Go.
Why: in the CLAUDE.md stack or required by the design (Lucide, Inter).

**D8. Gallery and role switch are developer-only.** The component gallery and an Owner/Manager preview switch exist only in development (Expo Go / localhost), never in released builds.
Why: login arrives in Phase 2; no extra surface in the real app.

**D9. Tabs show simple empty states in Phase 1** (title, bell, one line saying which phase fills it). No fake numbers.

**D10. Light / Dark / Auto switch in Profile is built in Phase 1.** Default Auto (follows the phone); the choice is remembered on that phone only.

**D11. AsyncStorage added** (`@react-native-async-storage/async-storage`) to remember the theme choice; it will also hold offline drafts in Phase 5. Owner approved.

**D12. Component geometry follows the canvas stylesheet exactly.** Screens may use only theme tokens (colours, type, the 4-40 px spacing scale, radii, sizes). Inside `src/components/ui/` only, a few exact measurements from `docs/design/canvas/ph.css` that aren't tokens are used as-is (e.g. 28 px pills, 10 px row padding, 92 | 1fr | 80 nozzle grid, 52 px calendar cells). Tailwind's default colours, font sizes, spacing and radii are removed, so a non-token class doesn't exist.

**D13. Where the canvas and the design-system notes differ on components, the canvas wins** (extends D2):
- Units trail the number in every input, including ₹ ("1,21,600 ₹"); values are left-aligned.
- Short and Excess both use the warning-triangle icon; Matched uses a tick; "Not matched" pill uses an X; "Submitted" pill uses a send icon.
- Section "not started" = grey outline circle; flags on a section = amber count; hard errors = red count.
- A difference inside the owner's limit shows green "OK · 30 L" (the limit check itself belongs to the calc engine, Phase 3).

**D14. Components built later, with the screen that first needs them:** searchable select and date field (Phase 4/6), payment-type row and equation lines (Phase 6), price Confirm strip (Phase 5), change-history list (Phase 7). Each is added to the gallery when built.

**D15. Phases re-planned** (owner approved after a CTO review). Calc engine moves before the database (it's the riskiest part and defines what must be stored). Daily entry is built in vertical slices (tables + screen + tests per section) instead of all tables first. The 30-day notebook comparison starts as soon as a full day can be submitted. The pilot pump is seeded by migration; full setup screens move after the pilot starts (prices, logins and limits first). New order is in `docs/EXECUTION.md`.
Why: less risk to live data, mistakes found in days not weeks, first real day on the phone ~2 weeks sooner.

**D16. Database safety net: throwaway database in CI.** Every push builds a temporary Supabase from all migrations inside GitHub Actions and runs pgTAP. Each migration also records itself in a ledger table so the live database can be checked against the repo. Hard rule 1 unchanged: the live project is only ever changed by the owner pasting reviewed SQL.

**D17. Robustness built in from Phase 3:** own development build + EAS Update for instant fixes (Expo Go can't receive Android push anyway); Sentry from the first real data (Phase 3), PostHog stays with the dashboard (Phase 6); idempotent saves; server time decides the business date; row versions to catch two people editing the same thing; dip charts versioned, never edited in place.

**Open: backups** (Supabase Pro vs free plan + nightly copy). Owner chose "decide later"; must be settled before real pilot data (Phase 5). Note: the free plan pauses projects inactive for a week.

## 25 Sep 2026

**D1. One PRD.** `docs/PRD-PumpHisaab-v1.1.md` is the only PRD. The draft copy that lived in the design canvas folder was deleted, along with the old v1 canvas and the design-system zip (duplicate of the folder).
Why: owner confirmed. Two PRDs that disagree is a bug factory.

**D2. The v2 design canvas (`docs/design/canvas/`) is the final design.** Where the design-system component notes (`docs/design/design-system/components/*/README.md`, `formatting.md`, `README.md`) disagree with the canvas or the PRD, the canvas and PRD win. Known stale bits in the design-system notes, to be ignored:
- "Add reason" buttons, reason sheet, reason chip in audit rows, "edit requires a reason" on NozzleRow (hard rule 7: no reasons).
- SectionCard "Not started = red dot" (now a grey circle).
- ReconCard words Expected / Collected / Variance, Tank L / Nozzle L (now Should have / Received / Difference, Sold as per tank / Sold as per meters).
- "PRD engine formula Tank − Nozzle is flipped at display" (the PRD now defines Difference = meters − tank directly; no flip anywhere).
- Alerts as a nav tab with a badge (now a bell, top right).
- "Edit prices" link on the Today top bar (managers only Confirm).
- ProgressBar "7 of 10" (now 8 sections).
Why: owner confirmed the canvas is final; the component notes were written before the v2 walkthrough.

**D3. Three canvas features are in v1** (they are in the canvas but not yet in the PRD):
- **Owner notes:** the owner pins a note to a section (e.g. "Shift B sales") with quick phrases; the manager gets a push, bell count, a Today banner with a button to the right screen, and a badge on that card; the manager can reply or just fix the number and mark it seen. Needs a new `owner_notes` table in Phase 2 (all standard columns, RLS, audit trigger) and events `owner_note_sent`, `owner_note_seen`.
- **Yesterday first:** if the previous business day isn't submitted, the manager can fill today but can't submit it until yesterday is submitted (red banner "Submit 01 Oct first").
- **"None today" buttons** on empty Credit, XtraPower and Bank transfer (canvas Flow 15) so an unused type still counts as done.
Why: owner confirmed "design canvas is the final one".

**D4. Monitoring and hosting accounts deferred.** Sentry, PostHog and Cloudflare are not created yet and are no longer Phase 0 blockers. Create Sentry + PostHog at the start of Phase 8, Cloudflare (and point pumphisaab.com) in Phase 9.
Why: nothing uses them before then.

**D5. Canvas sample numbers are illustrative only.** The canvas dip-chart screen shows a 20,000 L tank up to 195 cm (128.5 cm = 14,820 L). The real pilot chart is 0-210 cm, full = 21,628.93 L, and 128.5 cm = 13,870.76 L. Code and tests use only `docs/data/DipChart_20KL_MS1_HSD1.xlsx`.

**D6. Expo app layout.** Expo SDK 57, default template reduced to a blank shell. Routes live in `app/` at the repo root (per CLAUDE.md), not the template's `src/app/`. ESLint uses `eslint-config-expo`. Template demo screens, Expo's MIT licence file and its Claude/VS Code settings were removed.

## Open (need the owner)

- Backups: Supabase Pro vs free plan + nightly copy (before real pilot data, Phase 5). See D17 note.
