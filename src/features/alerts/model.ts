/**
 * Alerts for the owner (D127): a manager changed a day that was already submitted.
 * The database writes them (migration 19); this file only turns them into words.
 */

import { fmtClock, fmtDate, fmtDip, fmtLitres, fmtMeter, fmtRupees, istDate } from "@/lib/format";

export type ChangeUnit = "RS" | "L" | "CM" | "METER" | "COUNT" | "TEXT";
/** One number, before and after. Kept as text so nothing passes through floating point (hard rule 3). */
export type AlertChange = { key: string; label: string; unit: ChangeUnit; old: string | null; new: string | null };
export type OwnerAlert = {
  id: string;
  dayId: string;
  businessDate: string;
  who: string;
  lastChangeAt: string;
  seenAt: string | null;
  changes: AlertChange[];
};

const FORMAT: Record<ChangeUnit, (value: string) => string> = {
  RS: (v) => fmtRupees(v, "input"),
  L: fmtLitres,
  CM: fmtDip,
  METER: fmtMeter,
  COUNT: (v) => v,
  TEXT: (v) => v,
};

export function changeValue(value: string | null, unit: ChangeUnit): string {
  return value === null ? "not entered" : FORMAT[unit](value);
}

/** Changes shown before "Show more"; one extra is shown rather than hidden behind a tap. */
const FIRST = 4;

/** Shift A, B, C first, then the day's dips, tanker and the rest; split into what shows at once and what folds. */
export function foldChanges(changes: AlertChange[]): { shown: AlertChange[]; folded: AlertChange[] } {
  const rank = (c: AlertChange) => (c.label.startsWith("Shift ") ? c.label.slice(0, 7) : "Z");
  const sorted = [...changes].sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
  const cut = sorted.length > FIRST + 1 ? FIRST : sorted.length;
  return { shown: sorted.slice(0, cut), folded: sorted.slice(cut) };
}

/** "Changed by Ramesh, 23 Dec, 4:05 PM" (India time). */
export function alertByline(a: Pick<OwnerAlert, "who" | "lastChangeAt">): string {
  return `Changed by ${a.who}, ${fmtDate(istDate(a.lastChangeAt), "short")}, ${fmtClock(a.lastChangeAt)}`;
}

/** New ones first on the screen; the ones already seen below. Each keeps the order it came in. */
export function splitAlerts(alerts: OwnerAlert[]): { fresh: OwnerAlert[]; seen: OwnerAlert[] } {
  return { fresh: alerts.filter((a) => !a.seenAt), seen: alerts.filter((a) => a.seenAt) };
}
