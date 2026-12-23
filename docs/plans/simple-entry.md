# Simple entry (plan, 23 Dec 2026)

Status: **built 23 Dec 2026 (owner: "Start building"), D130; waiting for migration 20 and the Preview check.** The picture it was built from: `docs/design/mockups/simple-entry.html`. Step 3 of `simple-app-and-dashboard.md`. It ships together with open editing (D127), in one push (owner, 23 Dec).

## What November shows (30 days, from the notebooks)
- 483 credit slips: 16 a day, up to 41. 97% diesel. 70% are for the same company as the slip before it in the book. Half the vehicles had come earlier in the month.
- Closing dip = the next morning's opening dip, every time (58 of 58).
- Paytm in every shift, XtraPower in 69%, debit card 39%, credit card 34%. Others almost never.
- About 8 expenses a day. Tea in every shift, fooding in most.
- The 5 L test is done nearly every day.

## Counted steps, one normal day
16 slips, 8 expenses, 8 nozzles, no tanker. Counted from the screens; typing time is not included and no manager has been timed yet.

| | Now | New |
|---|---|---|
| Things to finish on Today | 9 | 4 |
| Taps, credit slips | about 112 | about 45 |
| Taps, everything else | about 80 | about 35 to 40 |
| **Taps in a day** | **about 190** | **about 80 to 85** |
| Boxes typed | about 94 | about 82, and shorter |

## What changes
| Today | New |
|---|---|
| "Confirm price" every morning, "Price is different" | Gone for managers (D129). They only see the price in small text |
| 9 cards, readings and sales apart | 4 steps: Shift A, B, C, Finish the day. One button always says what is next |
| Opening dip typed again | Copied from last night's closing dip, like meters. Can be changed. A dip that gives a big difference is questioned where it is typed |
| A shift is two screens in two places | Two steps in a row, both named at the top: "1 Meters", "2 Money" (the owner couldn't find the money part in the first drawing, 23 Dec). Matched goes straight to the next shift; only a short or excess stops to show what to check |
| 7 payment boxes | 5: Paytm, PhonePe, XtraPower, debit card, credit card. Bank transfer and cash put in the bank sit under "More" |
| Slip: 7 taps, closes after each | Stays open. Last 4 digits find the vehicle and its company; the next slip number is suggested. Shift, fuel and number stay in sight. Nothing is guessed about the company until the vehicle matches |
| Tea and fooding: 5 taps each | Two boxes inside the shift |
| Staff ticked one by one | "Yes, same as yesterday" in one tap |
| Test typed per nozzle | "5 L test on every nozzle?" Yes, No, Some. It shows the litres taken off the sale. "The 5 L measure got" stays, under "More" |
| 3 review pages, then submit | One page: dips, tanker yes or no, **tank vs meters for each fuel**, each shift's money, anything to fix, Send. Who sold what is folded |
| Sales tab | Slips tab. "By type" moves to the owner's dashboard; "Not settled yet" sits under "More" in Finish the day |

## Never filled by the app
Closing meters, closing dips and cash. The app filling these would hide a leak. "Shift done" refuses an empty cash box (today it saves ₹0, which then becomes the next shift's starting cash). The opening dip is not a guess: it is the dip a person measured at the end of Shift C.

## Rules the build must follow
- **Nothing typed is ever lost (owner, 23 Dec).** Every letter is kept on the phone as it is typed, on the Meters and Money steps too (today a box is saved only when you leave it, so the box being typed is lost if the app closes). A box goes to the server when it is left, or when the app goes to the background. A half-typed number stays on the phone only, so a wrong meter never reaches the owner. Works without internet, as now.
- **It continues where it stopped.** Today shows, on the shift's own line, "✓ 5 of 8 meters saved", then "✓ Meters saved · Money left". The main button changes to "Continue Shift A: meters" or "Continue Shift A: money" and opens that step. The Meters tab turns into "✓ Meters". Same words when a manager continues on another phone, once the first phone has sent its numbers.
- **"Saved" is only said when it is true:** kept on the phone but not sent yet reads "Saved on this phone".
- **After 6 AM** Today moves to the new date, but Shift C and the dips of the day before are still open. So the main button first says "Finish 22 Dec". The dip box says "Dip at 6 AM".
- **Opening dip copy** follows the meter rules (D54, D96): typed when there is no closing yet, follows a later correction, and days already filled keep their own numbers.
- **A slip goes to the shift running now**, not the first unfinished one. The shift can be changed on the slip.
- **Slip numbers** come from more than one book, so the suggestion follows the last slip of the same company when there is one.
- **People:** one tap to confirm, names in plain sight. A wrong tap is still possible, so "Who sold what" keeps showing the names.
- **Tea and fooding** must also save without internet; expenses don't today (D78).
- **Price (D129):** the owner sets it in Profile › Fuel prices with its start date (today or later, as now). Every day uses the latest price that has started, with no tap. A new price that starts today updates today's sums by itself; days already sent keep their price. The day can't be sent if no price exists.
- **No expenses at all** in a day is asked on the last page.
- Other expenses: the last used types in one tap, shift already filled.
- Date arrows, the late-day message, IOCL stock, flags, meter change approval, drafts, the tanker's two steps and all checks H1-H9 stay.

## Decisions this changes (logged when the owner says yes)
D76 and D84 (three review pages become one), D104 (nine cards become four steps), S7 (opening dip against last night's closing dip: only shows when the opening dip is changed by hand). D119-D120 (a manager's price request) and **hard rule 10** (managers confirm the day's price): replaced by D129, the owner's own decision.

## Before the managers get it
A day can be sent only when every earlier day is sent. On 16 Dec, 18 Oct to 30 Nov were drafts and December was empty. The owner either submits them, or moves the app's first day to a new start date.

## Database and size
- Migration 20 for the opening dip copy and the price without a confirm tap. The riskiest part: both need their own tests, and the price change touches the sums in the app and the database (golden cases in both, hard rule 4).
- Vehicle and company come from past slips, but the app loads only the last 300 slips' companies today; it must load vehicle and fuel too, over about 60 days. No new table.
- "Same as yesterday" needs one new query.

## Build order after the yes
1. Today and the shift flow. 2. Slips. 3. Finish the day and the dip copy. 4. Expenses, tabs, wording. 5. Checks, design gate on the real screens, then one push with open editing.
