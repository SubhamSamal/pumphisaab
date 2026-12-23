# Design principles, applied to PumpHisaab

Each line: what it says → what to do here → how it goes wrong.

## Less to do
- **Occam's razor:** the simplest design that works is best. → Between two layouts that both work, ship the one with fewer parts. ✗ Cutting something the numbers need.
- **Pareto principle:** a few things make most of the use. → Closing meters, cash, Paytm and slips are most of a shift: give them the screen. ✗ A rare case (meter change) sitting level with a daily one.
- **Tesler's law:** some complexity can't be removed, only moved. → Move it into the app: dip to litres, opening from the last closing, the sums. ✗ Asking a person for something the app can work out.
- **Parkinson's law:** work fills the time given. → Keep each step short with a clear end; show "2 boxes left". Never a countdown clock. ✗ One long page with no finish line.
- **Default effect:** people keep what is already filled. → Fill the likely answer (today, last shift's people, 5 L test). ✗ Filling a **measured** number (dip, meter, cash): it would hide a leak. Those always start empty.

## Less to think
- **Cognitive load:** people can hold only a little at once. → One question at a time; the app does the arithmetic. ✗ Showing a formula where a result will do.
- **Progressive disclosure:** show the basics, the rest on request. → "More" for testing, meter change, not settled. ✗ Hiding something that blocks Submit.
- **Recognition over recall:** picking is easier than remembering. → Two most used companies first, then search; show the last value beside the box. ✗ Asking for a code or an exact name.
- **Paradox of the active user:** people start straight away and don't read help. → The screen teaches as it is used: labels, examples, messages at the box. ✗ A tour, a manual, or a paragraph on top.

## Easy to see
- **Proximity:** near means related. → Label, box and message tight together; bigger gaps between groups. ✗ Equal gaps everywhere.
- **Common region:** a shared box makes a group. → One card per group. ✗ Cards inside cards.
- **Similarity:** same look means same kind. → Everything tappable looks tappable; read-only looks different. ✗ A label styled like a button.
- **Uniform connectedness:** linked things read as one, stronger than nearness. → Join opening and closing of one nozzle in one row; join steps with a line. ✗ Lines between unrelated things.
- **Law of Prägnanz:** the eye picks the simplest shape. → Plain rows and columns, edges lined up. ✗ Mixed widths and odd shapes.

## Where to look
- **Von Restorff effect:** the odd one out is remembered. → One teal button; red only for a real loss. ✗ Three things shouting at once.
- **Serial position effect:** first and last are remembered best. → The most used item first, the finishing action last; same in tabs and lists. ✗ The key number in the middle of a long list.

## Keep going
- **Goal gradient effect:** people speed up near the end. → Show progress, count what is already filled. ✗ Fake progress.
- **Zeigarnik effect:** unfinished tasks stay in mind. → "Next" tag, half-done marks, drafts that come back. ✗ Nagging about things that aren't theirs to do.

## Feels good
- **Aesthetic-usability effect:** good-looking feels easier. → Calm, even, clean; it buys patience. ✗ Letting looks hide a real problem: test the task, not the picture.
- **Peak-end rule:** people remember the strongest moment and the end. → End a shift and a day on a clear result: "Matched" or "Short ₹250", and what's next. ✗ Ending on a spinner or a silent return.

## For dashboards and reports
- First the answer (fine or not), then how much, then where, then the detail on tap.
- One question per card. The biggest number answers it.
- Always say what period and which days are counted ("26 of 30 days submitted").
- A picture for a trend, a table for exact numbers, never both at full size.
