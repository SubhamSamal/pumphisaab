// What's typed in the boxes that save by themselves, kept on the phone until the server has it, so
// closing the app in the middle loses nothing (D130). Pure logic; useTyped.ts runs it in the app.

import { Decimal } from "./decimal";

/** `v` = typed; `was` = what was saved when typing began; `sent` = the last number this phone sent for the box. */
export type TypedEntry = { v: string; was: string; sent?: string };
export type TypedDraft = {
  boxes: Record<string, TypedEntry>;
  /** The box being typed in when the app went away: its number may be half-typed. */
  open: string | null;
};

const NUMBER = /^\d+(\.\d+)?$/;

/** "1200" and "1200.00" are the same number; an empty box only equals an empty box. */
export function sameValue(a: string, b: string): boolean {
  if (a === b) return true;
  return NUMBER.test(a) && NUMBER.test(b) && new Decimal(a).equals(b);
}

/**
 * Boxes whose typed number the server (or the outbox) doesn't have yet. A number typed back to the
 * saved one still counts while another number is on its way: that one would land otherwise.
 */
export function unsentBoxes(boxes: Record<string, TypedEntry>, saved: Record<string, string>): Record<string, TypedEntry> {
  return Object.fromEntries(Object.entries(boxes).filter(([k, e]) => !sameValue(e.v, saved[k] ?? "") || (e.sent !== undefined && !sameValue(e.sent, e.v))));
}

/** The entry after typing: typing over a number that is already saved starts from that number. */
export function typeInto(before: TypedEntry | undefined, v: string, saved: string): TypedEntry {
  if (!before || sameValue(before.v, saved)) return { v, was: saved };
  return { ...before, v };
}

/**
 * What to bring back when the screen opens again. If a box was changed on another phone meanwhile,
 * that newer number wins and the old typing is dropped.
 */
export function restoreTyped(draft: TypedDraft | null, saved: Record<string, string>): Record<string, TypedEntry> {
  if (!draft?.boxes) return {};
  const unsent = unsentBoxes(draft.boxes, saved);
  return Object.fromEntries(Object.entries(unsent).filter(([k, e]) => sameValue(e.was, saved[k] ?? "") || (e.sent !== undefined && sameValue(e.sent, saved[k] ?? ""))));
}
