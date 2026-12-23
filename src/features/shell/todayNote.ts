/** One short line for Today to show when it opens next ("Shift A done · Matched"). Shown once. */
let note: string | null = null;

export function leaveTodayNote(text: string) {
  note = text;
}

export function takeTodayNote(): string | null {
  const text = note;
  note = null;
  return text;
}
