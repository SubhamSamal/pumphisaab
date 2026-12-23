# Simpler app, open editing, new dashboard (plan, 23 Dec 2026)

Status: **Steps 1 and 2 built 23 Dec (owner's go), waiting for the owner to paste migration 19 and check Preview. Steps 3 and 4 not started.** Owner's asks (23 Dec): no hard stop on editing, an extremely simple app for managers and pump boys, a design skill that runs by itself, then a clear dashboard.

## Where we start from
- Managers' app (production) = Phase 5a **Part 2** (21 Oct). **Part 3** (Next tag, numbered Sales, money bar, two-step tanker) is only on PumpHisaab Preview; the owner's check and migration 18 are not confirmed.
- October and November are in the live database, filled from the notebooks. Managers typed nothing after 05 Oct as of the last check (16 Dec), so ease of use is the real problem to solve.
- As of 16 Dec, 18 Oct-30 Nov were drafts. December is not filled.

## Step 1. Managers can edit any day (migration 19)
**Today:** a submitted day locks 3 business days after its date; managers can start a day only up to 10 days back; the owner can also lock a day by hand.

**Change:**
1. No lock by age, no owner Lock / Unlock buttons, no 10-day limit for managers. Future dates stay closed.
2. An edit on a submitted day saves at once and tells the owner: who, when, which day, old number → new number. Several edits to one day in one sitting make one alert. No reason is asked (hard rule 7).
3. Alerts show in the bell (today the bell screen is empty). Phone push comes later: it needs Firebase and a reinstall of the app (Phase 5b).
4. "Matched" is worked out again after an edit. Today it is stored at Submit, so it would go stale.

**Watch out:** a changed closing meter also changes the next shift's opening, across days. So one edit can move the next day's result. The alert must name both days. Today such an edit is refused when the next day is locked.

**Stays:** hard checks H1-H9, owner approval for a meter change (H2) and for a new price (D119), days submitted in order (D3), the full change log.

**Needs the owner's yes:** one new table, `owner_alerts` (what changed, and whether the owner has seen it). The change log can't store "seen", because nobody can edit it. Migration 19 replaces functions; it deletes no data.

## Step 2. Design skill: `pumphisaab-design`
Lives in `.claude/skills/pumphisaab-design/`. Its description makes Claude load it whenever a screen is designed or redesigned, on mobile or web. A line in `CLAUDE.md` makes it compulsory. It is a thin layer on what is already installed: `impeccable` does the craft, the `design-critic` agent does the picture review.

**The gate, in order. A screen that fails any line is not done.**
1. **One job:** say in one sentence who uses the screen and the one thing they do there.
2. **Cut:** list every box and button; remove, prefill or fold each one that isn't needed most days.
3. **Principles:** answer the checks below that apply. Don't force the rest.
4. **Pump test:** 390 px, small cheap Android, sunlight, one thumb, interrupted halfway, reads English slowly.
5. **House rules:** keyboard never covers typing, text never cut off, tokens only, words from hard rule 13.
6. **Pictures:** light and dark screenshots, `design-critic` says `GATE: PASS`, the owner approves on Preview.

| Group | Principles | Check on our screens |
|---|---|---|
| Less to do | Occam's razor, Pareto, Tesler's law, Parkinson's law, default effect | Can the app fill it, copy it or drop it? Is the common case one tap? |
| Less to think | Cognitive load, progressive disclosure, recognition over recall, paradox of the active user | One question at a time; pick, don't remember; works with no training |
| Easy to see | Proximity, common region, similarity, uniform connectedness, Prägnanz | Things that belong together look together; same look means same action |
| Where to look | Von Restorff, serial position | One strong button per screen; key items first and last |
| Keep going | Goal gradient, Zeigarnik | Shows what's left and picks up where they stopped |
| Feels good | Aesthetic-usability, peak-end rule | Clean, and the day ends on a clear "Matched" or "Short ₹X" |

**Skills looked at (23 Dec; from listings and search results, contents not reviewed):**
| Skill | Verdict |
|---|---|
| impeccable; web-design-guidelines (Vercel) | Already installed. Keep |
| Expo's official plugin (`expo@claude-plugins-official`) | Install: made for our stack, includes native screen patterns |
| Anthropic's Design plugin | Install: critique, accessibility, plain wording |
| UI UX Pro Max, community "Laws of UX" skills, Mobile UI Design, UX Grandmaster | Skip: overlap with the above. Our own skill covers the laws |

## Step 3. Extremely simple entry
1. Ask the two managers why they stopped, and watch one of them enter one shift. Run the time-per-shift query (`supabase/fixes/2026-10-20-read-time-per-shift.sql`).
2. Run every entry screen through the gate and list what to cut.
3. Show the owner pictures of the new Today and Shift screens before any code.
4. Starting idea to test: **one shift = one guided flow**, one question per screen: closing meters → cash → Paytm and cards → credit slips → done. Everything rare (testing, who was on each nozzle, not settled, meter change) sits behind "More".
5. Build one screen at a time: Preview → owner → production.

Pump boys logging in themselves needs a third role (D116). That is a separate yes from the owner; the flow above is designed so it can be reused for them.

## Step 4. Dashboard and reports (brainstorm after Steps 1-3)
Known now:
- Today's dashboard has the 30-day fuel trend and nozzle checks only.
- It looks back 30 days, so most of October and November is out of view. It needs a month picker.
- Month totals count submitted days only, so the draft days must be submitted first.
- Questions to settle: which 3 questions should it answer in 10 seconds; per day, month or both; what to export and for whom.

## Checks for every step
typecheck, lint, tests; database tests locally and in CI; light and dark at 390 px and web; Preview → owner → production.
