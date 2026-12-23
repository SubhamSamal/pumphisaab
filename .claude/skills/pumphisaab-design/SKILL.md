---
name: pumphisaab-design
description: Design gate for PumpHisaab. Use whenever any screen, sheet, card, form, chart, dashboard, report, landing page, icon or on-screen wording in this project is designed, redesigned, added, moved, simplified or reviewed, on mobile or web, even when the request only says "make it simpler", "fix the layout" or "add a button". Load it BEFORE sketching or writing UI code, and pass its gate before calling UI work done. Not for database, calculation or tooling work with nothing on screen.
---

# PumpHisaab design gate

The people: pump managers and pump boys on cheap Android phones, in sunlight, one thumb, interrupted every few minutes, reading English slowly. The owner checks results in seconds. They will not read a guide.

**The test for every screen: could a new pump boy finish it correctly the first time, with nobody helping?**

This skill decides *what* goes on the screen and whether it passes. For visual craft use `impeccable`; for charts use `dataviz`; don't stack other design skills on top.

## Before designing
1. Write one line: **who** uses it, the **one job**, **when** in their day.
2. List every box, button and line of text now on (or planned for) the screen. For each, take the first that works:
   **remove → fill it by itself → copy it from earlier → pick instead of type → fold behind "More" → keep.**
3. Count typed boxes and taps for a normal day, before and after. A redesign that doesn't lower either needs a reason.
4. For a new screen or a changed flow, show the owner a picture and get a yes before writing code.

## Principles
Use the ones that change a decision. Never add decoration to tick one off. Read [references/principles.md](references/principles.md) when choosing between two layouts or explaining a choice.

- **Less to do:** Occam's razor, Pareto, Tesler's law, Parkinson's law, default effect
- **Less to think:** cognitive load, progressive disclosure, recognition over recall, paradox of the active user
- **Easy to see:** proximity, common region, similarity, uniform connectedness, Prägnanz
- **Where to look:** Von Restorff, serial position
- **Keep going:** goal gradient, Zeigarnik
- **Feels good:** aesthetic-usability, peak-end rule

When two clash: correct numbers first, then fewer steps, then easier to read, then nicer to look at.

## House rules (from CLAUDE.md; a break is a fail)
- Only `src/components/ui/` parts and theme tokens. A new part goes into `/gallery`.
- The keyboard never covers the box being typed in, its message, or the next button (`ScreenBody`, `KeyboardSafeScroll`, `BottomSheet`).
- Text is never cut off: try a single `0`, and the longest real value.
- Words: Should have, Received, Sold as per tank, Sold as per meters, Difference, Flag. Never debit, credit (as accounting), variance, reconciliation.
- Difference: minus = loss, red. Plus = excess, amber. Zero = Matched, green. Always a word with the colour.
- ₹1,50,490 · 48,210.50 L · 123.5 cm · 01 Oct 2026.
- Never ask for a reason. Save by itself. Forms with a Save button keep a draft.
- Every state is designed: loading, empty, error with what to do, offline, already submitted.
- Android first: no heavy animation; respect reduced motion.

## The gate
Work is not done until every line is a yes. Report it in this form, with the failures fixed, not explained away.

1. **One job:** the main action is obvious within 5 seconds of looking.
2. **Cut:** nothing left that isn't needed most days; the rest is folded.
3. **One strong button** per screen; nothing competes with it.
4. **Grouping:** things that belong together sit together; same look means same behaviour.
5. **Progress:** the person sees what's done, what's next, and what they get at the end.
6. **Mistakes:** a wrong number is caught where it is typed, and the message says what to type.
7. **Touch and sight:** targets at least 48 px, text contrast at least 4.5:1, colour never the only signal.
8. **House rules** above all hold.
9. **Pictures looked at:** 390 px light and dark, and web 1280 px, with real-length values. Use `/gallery` when the screen needs a login.
10. **`design-critic` agent says `GATE: PASS`** on those pictures. Metrics don't count as approval.
11. **The owner said yes** on PumpHisaab Preview before production.

Lines 10 and 11 can't be passed by the one who made the design. If one hasn't happened yet, say so plainly: "gate open: waiting for …".
