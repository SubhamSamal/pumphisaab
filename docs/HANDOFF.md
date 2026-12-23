# Start here (new Claude Code session)

Last updated: 23 Dec 2026. **This file is the one place for "where are we".** EXECUTION.md has the phase plan; the plan files have the detail.

## 1. What to read (and what not to)
**Always:** `CLAUDE.md` (hard rules), then this file. That's enough to start.
**Only when the task needs it** (search, don't read whole files):
- `docs/decisions.md`: D1-D111, newest first. Grep by D-number or word. A decision marked "(Replaced by Dxx)" is history. Decisions override the PRD.
- `docs/learnings.md`: pump/notebook facts and build gotchas. Read section 6 (technical) before touching keyboard, text inputs, drafts, offline, EAS or Sentry.
- `docs/PRD-PumpHisaab-v1.1.md`: behaviour source of truth (with decisions on top). Search the F-number (F6 Sales, F10 engine, F11 checks…).
- `docs/design/canvas/*.dc.html` + `docs/design-tokens.json`: visual source of truth. Extract text with a small script rather than reading the HTML.
- Planned next (not built, owner 09 Oct: build in the upcoming phases): `docs/plans/ui-audit-1.md`, `docs/plans/short-tracking.md`. Last shipped: `docs/plans/archive/pilot-fixes-1.md`. Owner's current tick-box list: `docs/plans/START-HERE-owner-checklist.md` (owner, 21 Oct: only the current step, short and to the point; keep everything else here in HANDOFF). Finished plans are in `docs/plans/archive/`.

## 2. Where we are
**Now (23 Dec 2026):** checked on Expo: production = 5a Part 2 (21 Oct), Preview = 5a Part 3. Part 3 waits for the owner's check; whether migration 18 is pasted is not confirmed. **The managers are not entering days in the app** (nothing typed by them after 05 Oct, as of the 16 Dec check), so any line below that says the parallel run is going is out of date. Next plan: `docs/plans/simple-app-and-dashboard.md` (owner said go for steps 1-2, 23 Dec). **Built 23 Dec, not yet on Preview:** open editing + owner alerts in the bell (migration 19, **owner to paste** after 18; D127) and the `pumphisaab-design` skill (D128). **Step 3 (simple entry) built 23 Dec** (D129, D130; plan `docs/plans/simple-entry.md`, picture `docs/design/mockups/simple-entry.html`): new Today, Shift (Meters + Money), Credit slip, Finish the day, Slips tab; **migration 20 `20261223130000_price_by_owner_and_dip_copy.sql`, owner to paste after 18 and 19 and before the update reaches a phone.** Everything goes in one push, then Preview, the owner's check, production. Before production the owner must send or skip the old draft days (a day can be sent only after every day before it). Next: step 4 (dashboard brainstorm).

| Phase | Status |
|---|---|
| 0 Setup · 1 App shell · 2 Engine · 3 Foundations | Done 25-27 Sep |
| **4 Daily entry + go-live** | **Done.** 4a-4g built and checked; production app `com.pumphisaab.app` with the owner and 2 managers; **real days typed in the app since 01 Oct 2026**, beside the notebooks (the parallel run has started). Pilot fixes round 1 + the owner's check shipped over the air 09 Oct (production update 01a1206; 13 Oct update 01a13478 = 99c1448): split tanker over two days, drop-downs + tick list, instant ticks, cash as one total, Debit/Credit card, lighter hints, slip before vehicle, Profile › Nozzles, managers 10 days back, no default company names (D97-D108). Migrations 1-17 pasted. **10 Oct:** migration 15 (PhonePe + Cash deposited in bank boxes, D111); 2-5 Oct back-filled from the notebooks by `supabase/fixes/2026-10-10-fill-2-to-5-oct.sql` (owner pasted; owner checked and submitted 01-05 Oct on 13 Oct). |
| 5 Owner loop (flags, bell, push, unlock request, owner notes, edit-after-submit) + pilot backlog | Not started — next |
| 6 Settings screens, dashboard (incl. fuel trend), PostHog | Not started |
| 7 Hardening, web on pumphisaab.com | Not started |
| 8 Pilot measure, notebooks retired | Not started (parallel run already running) |

**Pending, in the order the owner wants (no building until a phase is planned and the owner says "go"):**
1. **Done 13 Oct:** 01-05 Oct checked against the notebooks and submitted by the owner; managers carry on from 06 Oct.
2. **Done 13 Oct:** 99c1448 (customer payments can't pick "Cash deposited in bank") passed the owner's Preview check and went to **production** (update 01a13478, Profile shows "update 01a1347"). Production now matches `main` app code.
3. **Asked 10 Oct, waiting for the owner's formula:** a third line on Review › Fuel, "Sold as per sales amount" per fuel. Money is per shift for both fuels, so the owner must say how money splits by fuel (the summary book's "cash sale litres" = meters − credit litres, which wouldn't catch a meter fault). Goes into the Phase 5 plan unless the owner wants it sooner.
4. **Phase 5a plan written** (`docs/plans/phase-5a.md`, D112-D115): 3 parts, over the air. **Part 1 built 20 Oct:** migration 16 `20261020120000_price_requests.sql` (written, **owner to paste**), "Price is different" → owner approves (D119-D120), Profile › Fuel prices, Dashboard › Fuel trend, read-only `supabase/fixes/2026-10-20-read-time-per-shift.sql`. Owner checked; fixes (straight price strip, trend as a bar chart with day details) and **production 21 Oct (update 01a15e4d)**. Graphs to be polished later (owner). Still in Part 1: golden cases from 02-05 Oct. **Part 2 built 21 Oct:** migration 17 `20261021120000_nozzle_checks_and_attendants.sql` (**owner to paste**): 5 L measure (S10, `v_nozzle_checks`, golden case day-26), who on each nozzle (`nozzle_attendants`), Review "Who sold what", Dashboard nozzle checks, Profile "Check for update" (D122-D123). Migration 17 pasted; owner checked; **production 21 Oct (update 01a15e96)**. **Part 3 built 21 Oct:** migration 18 `20261021130000_settlement_pending.sql` (**owner to paste**), Today Next tag + folded cards, dip first, Sales numbered parts + money bar + Saved tick + keyboard Next, tanker in two steps, Not settled yet, plainer words (D124). On Preview. Golden cases from 02-05 Oct still to add. Then 5b (owner loop + push, one reinstall).
   - **October fill (06 Nov):** the managers stopped entering after 05 Oct; 01-05 Oct in the app agree with the shift book. The owner's notebooks are the source of truth for 06-31 Oct (D125). Fill file is `.local-oct/fill-6-to-31-oct.sql`, private and never committed (repo is public); tested locally. Owner pasted it 06 Nov and the result table equals the local test. All 26 days are DRAFT: the owner does Review and Submit from 06 Oct in order. 01 Nov onward is not filled. Page 1 of the 27 Oct summary is still to come.
   - **November fill (16 Dec):** live app: 01-17 Oct SUBMITTED, 18-31 Oct DRAFT, November was empty before the fill. Both November books read into `.local-nov/data/` (private, never commit); strict shift table `.local-nov/norm.py`, generator `gen.py`, output `.local-nov/fill-1-to-30-nov.sql` (D126). Tested locally: fills, October untouched, 06 Oct-30 Nov all submit in order, second run refused. **Owner pasted it 16 Dec; the live result table equals the local test.** All 30 days are DRAFT: the owner submits 18-31 Oct first, then 01 Nov onward in order. Tanker vehicle numbers, dips and real shorts wait for the November unloading register; 11 and 14 Nov show the same invoice no.; 27 Nov invoice blank. December not filled.
5. **Phase 6:** settings screens (limits incl. expense caps, payment and expense types, shift times, companies), Dashboard (today, 30-day calendar, flags), PostHog. Prices + fuel trend moved to 5a; tanks/chart upload to v2.
6. **Waiting on the owner (the manual now shows only the current step, owner 21 Oct):** photos for the 06-19 Oct fill (list in `docs/plans/fill-6-to-19-oct.md`) and its 7 answers; 16 Oct Lingaraj slips 5650-5664 check; the time-per-shift query result (`supabase/fixes/2026-10-20-read-time-per-shift.sql`); the "Sold as per sales amount" formula; shift boys' phone models/Android versions; English/Odia/Hindi; whether the managers should catch up 16-21 Oct in the app.
7. Owner to confirm D78 (what the offline outbox covers). Odia/Hindi labels: ask the managers (later). Re-run `restore-test.yml` monthly (next ~09 Nov).
The owner's live list: `docs/plans/START-HERE-owner-checklist.md`.

## 3. Map of the code
- **Screens** `app/`: sign-in, starting, (tabs) today/slips/tanker/dashboard (owner only)/profile, day/{shift (Meters + Money), credit-slip, finish, opening-dip, tanker, expenses, expense}, profile/{logins, add-manager, staff, nozzles}, alerts, gallery (dev only).
- **Design system** `src/components/ui/` (all in `/gallery`; pick-one = `SelectField`, pick-many = `CheckRow`, never chips for choices, D102). Theme from tokens (`npm run theme`). Every `TextInput` uses `typingText` (D69); rows with a value beside a label wrap (learnings).
- **Engine** `src/calc/` (pure, decimal.js): limits in `rules.ts`, checks in `checks.ts`, `evaluateDay()` in `day.ts`.
- **Prices** `src/features/prices/` (owner only, D129) · **Dashboard** `src/features/dashboard/` (fuel trend from `v_day_match`, `TrendDayRow`).
- **Alerts** `src/features/alerts/` + `app/alerts.tsx` (the bell, owner only): rows written by the database trigger `tell_owner` (migration 19). A new day table needs that trigger and a branch in `private.alert_values`.
- **Entry screens** (D130): `src/features/today/TodayBody`, `shift/` (MetersStep, MoneyStep, ResultStep), `slips/SlipForm`, `finish/FinishForm`; whole screens with sample data at `/gallery?screen=today` (list in `gallery/SampleScreen.tsx`).
- **Day feature** `src/features/day/`: `queries.ts` (all Supabase reads/saves), `model.ts` (engine inputs), `steps.ts` (pure, tested: the 4 steps, big button, what's left, slip helpers), `useWholeDay.ts`, `useTyped.ts` (boxes kept on the phone as typed, D130), `NamePicker`/`CustomerPicker` (2 most used, D82), drafts (`useDraft.ts` + `src/lib/drafts.ts`, D67), offline outbox (`Outbox.tsx`, `outboxOverlay.ts`, `src/lib/outbox.ts`, D70/D78).
- **Database** `supabase/migrations/` (20 files; 1-17 pasted; 18 = settlement_pending, 19 = open_editing_and_owner_alerts, 20 = price_by_owner_and_dip_copy), tests `supabase/tests/00-17` (pgTAP), `supabase/cleanup/remove-test-days.sql` (DELETES data; used once, 29 Sep), one-off data fixes in `supabase/fixes/` (2026-10-03 first day = 1 Oct; 2026-10-10 read query + fill of 2-5 Oct). Nightly backup `.github/workflows/backup.yml` + `restore-test.yml` (running since 09 Oct; restore test loads data as `supabase_admin`). Views: `v_shift_money`, `v_shift_match`, `v_day_match`; `submit_day()`.
- **Golden cases** `tests/golden/cases/*.json` (from `tests/golden/generate.py`); `npm run golden:sql` regenerates `supabase/tests/03_golden.test.sql` (a test fails if it's stale).
- **Build config** `app.config.ts` (APP_VARIANT: development / preview / production, D91), `eas.json`, icons from `scripts/make-icons.py`, Sentry in `src/lib/crashReports.ts` (D90).

## 4. The live world (no secrets here)
| Thing | Where / what |
|---|---|
| GitHub | https://github.com/SubhamSamal/pumphisaab (public), branch `main`, CI = App job + Database job |
| Supabase | project `pumphisaab`, `https://iyvrnvknxiyfbkqwidec.supabase.co`, Mumbai. Migrations 1-17 pasted; 18 not confirmed. 01 Oct-30 Nov filled (06 Oct onward from the notebooks, D125-D126). First day in the app = 01 Oct 2026. Free plan. **Nightly backup on** since 09 Oct (02:00 IST, encrypted, 30 days, GitHub Actions; first restore test passed 09 Oct: 11 days, 24 readings, 31 slips, 14 migrations, 3 logins). Re-run `restore-test.yml` monthly |
| Edge Function | `create-user` (owner deployed) |
| Logins | `subham` (owner) + 2 real manager logins (made by the owner 29 Sep-03 Oct). `manager.test` removed |
| Expo / EAS | `@pumphisaab/pumphisaab`; EAS CLI logged in on the Mac as `pumphisaab`. Env vars in EAS for preview + production: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` (secret, owner's) |
| Apps | **PumpHisaab** `com.pumphisaab.app` (production, channel `production`) on the owner's and 2 managers' Android phones; **PumpHisaab Preview** `com.pumphisaab.app.preview` (channel `preview`) on the owner's phone for checking changes first. The old development app was replaced. iPhone: Expo Go (dev only) |
| Sentry | sentry.io org `pumphisaab`, project `react-native` (EU region) |

## 5. How to run and check
```bash
npm run typecheck && npm run lint && npm test          # app checks
cd tools/db-local-check && node runtests.mjs           # database tests locally (PGlite, no Docker)
APP_VARIANT=preview npx eas-cli update --channel preview --environment preview --platform android --message "…"            # 1. to Preview, owner checks
APP_VARIANT=production npx eas-cli update --channel production --environment production --platform android --message "…"   # 2. to the managers' app
npx eas-cli build --platform android --profile preview|production --non-interactive --no-wait   # new APK (~20 min), only for new phone-side code
```
Signed-in screens can't be opened in the browser preview (sign-in is the live project): check logic with tests, look at `/gallery?screen=…` (whole screens, sample data), and let the owner check on the phone.

## 6. How we work with the owner
- The owner doesn't write code: plain language, short bullets, a short summary after every task.
- Phase/slice: plan in `docs/plans/` → MCQs (recommended first) → wait for "go" → build in small commits → checks + CI → owner steps, all at once, click by click, with what to send back.
- Migrations: files only; the owner pastes them. Never apply to live. DATA SAFETY header, refuse to run twice or out of order, ledger line.
- Ask before a new library, table, or hard-rule change. Log decisions and learnings the same day.
- Commit messages end with the Co-Authored-By line; push to `main`; check CI.
