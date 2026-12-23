/**
 * The day as 4 steps (D130): Shift A, B, C, then Finish the day. What each step says, what the one
 * big button does next, and what is left before the day can be sent. Pure functions, tested in
 * steps.test.ts.
 */

import type { DayResult, Issue, Product, ShiftCode } from "@/calc";
import { Decimal } from "@/lib/decimal";
import { fmtDate, fmtLitres } from "@/lib/format";
import { activeTanks, shiftProgress, type TypedTank } from "./model";
import type { Day, DaySetup, ExpenseType, PastSlip, Receipt, ShiftData, TankReading } from "./queries";

export const FUEL_WORD: Record<Product, string> = { HSD: "Diesel", MS: "Petrol" };

// ─── Shifts ───────────────────────────────────────────────────────────────
export type ShiftPart = "meters" | "money";
export type ShiftStep = {
  code: ShiftCode;
  /** Meters typed (and possible) of the nozzles in use. */
  saved: number;
  total: number;
  /** All meters in and someone ticked as working. */
  metersDone: boolean;
  done: boolean;
  /** Worked out once the cash is typed. */
  money: DayResult["shifts"][number] | null;
};

export function shiftSteps(setup: DaySetup, data: ShiftData, result: DayResult): ShiftStep[] {
  return data.shifts.map((s) => {
    const p = shiftProgress(s, setup, data);
    return {
      code: s.code as ShiftCode,
      saved: p.typedCount,
      total: p.total,
      metersDone: p.done,
      done: p.done && Boolean(s.salesDoneAt),
      money: result.shifts.find((m) => m.shift === s.code) ?? null,
    };
  });
}

/** Where tapping a shift goes: its money once the meters are in. */
export const partOf = (s: ShiftStep): ShiftPart => (s.metersDone ? "money" : "meters");

/** The line under a shift on Today. `saved` is shown in green with a tick: it is safe. */
export function shiftWords(s: ShiftStep): { saved?: string; detail: string } {
  if (s.done) return { detail: "" };
  if (s.metersDone) return { saved: "Meters saved", detail: "Money left" };
  if (s.saved > 0 && s.saved === s.total) return { saved: "Meters saved", detail: "Tap who worked" };
  if (s.saved > 0) return { saved: `${s.saved} of ${s.total} meters saved`, detail: "" };
  return { detail: "Meters, then cash, Paytm, cards" };
}

export type MainAction = { label: string; go: { to: "day"; date: string } | { to: "shift"; code: ShiftCode; part: ShiftPart } | { to: "finish" } };

/**
 * The one big button on Today. An earlier day still open comes first: after 6 AM the date moves on,
 * but Shift C and the dips of the day before are still to be typed. `late` = its date.
 */
export function mainAction(day: Day, steps: ShiftStep[], late: string | null): MainAction | null {
  if (late) return { label: `Finish ${fmtDate(late, "short")}`, go: { to: "day", date: late } };
  if (day.status !== "DRAFT") return null;
  const s = steps.find((x) => !x.done);
  if (!s) return { label: "Finish the day", go: { to: "finish" } };
  const part = partOf(s);
  const label = part === "money" ? `Continue Shift ${s.code}: money` : s.saved > 0 ? `Continue Shift ${s.code}: meters` : `Fill Shift ${s.code}`;
  return { label, go: { to: "shift", code: s.code, part } };
}

// ─── Finish the day ───────────────────────────────────────────────────────
/** What still has to be typed or answered, in the order it stands on the screen: "Left: diesel dip, tanker, Shift C". */
export function leftToFinish({
  setup,
  day,
  readings,
  typed = {},
  steps,
  receipts,
  expenseCount,
}: {
  setup: DaySetup;
  day: Day;
  readings: TankReading[];
  typed?: Record<string, TypedTank>;
  steps: ShiftStep[];
  receipts: Receipt[];
  expenseCount: number;
}): string[] {
  const tanks = activeTanks(setup);
  const has = (tankId: string, type: "OPENING" | "CLOSING") => {
    const t = type === "CLOSING" ? typed[tankId]?.closingDipCm : undefined;
    return t !== undefined ? t !== null : readings.some((r) => r.tankId === tankId && r.type === type && r.dipCm !== null);
  };
  const name = (product: Product, label: string) => (tanks.filter((t) => t.product === product).length > 1 ? label : FUEL_WORD[product].toLowerCase());
  return [
    ...tanks.filter((t) => !has(t.id, "OPENING")).map((t) => `${name(t.product, t.label)} opening dip`),
    ...tanks.filter((t) => !has(t.id, "CLOSING")).map((t) => `${name(t.product, t.label)} dip`),
    ...(receipts.length === 0 && !day.noTanker ? ["tanker"] : []),
    ...(expenseCount === 0 && !day.noExpenses ? ["expenses"] : []),
    ...steps.filter((s) => !s.done).map((s) => `Shift ${s.code}`),
    ...[...new Set(tanks.map((t) => t.product))].filter((p) => !day.prices[p]).map((p) => `${FUEL_WORD[p].toLowerCase()} price (owner)`),
  ];
}

/**
 * A closing dip that can't be right: tank and meters are more than a tenth apart. Said at the box,
 * where it can still be measured again; the exact limit (0.5%) stays the owner's flag.
 */
export function dipLooksWrong(result: DayResult, product: Product): string | null {
  const p = result.products.find((x) => x.product === product);
  if (!p || p.withinLimit) return null;
  const most = Decimal.max(p.soldAsPerMeters.abs(), p.soldAsPerTank.abs());
  if (p.difference.abs().lte(most.div(10))) return null;
  return `Tank and meters differ by ${fmtLitres(p.difference.abs())}. Look at the ${FUEL_WORD[product].toLowerCase()} dip again.`;
}

/** Where to go to look at a flag or fix an error. null = it is on the screen already. */
export type Target = { to: "shift"; code: string; part: ShiftPart } | { to: "openingDip" | "tanker" | "expenses" | "slips" | "finish" };
export function targetFor(issue: Issue): Target {
  const code = issue.where?.shift;
  switch (issue.code) {
    case "S2":
    case "H9":
      return code ? { to: "shift", code, part: "money" } : { to: "slips" };
    case "H7":
      return { to: "slips" };
    case "S3":
    case "S7":
      return { to: "openingDip" };
    case "S6":
      return { to: "tanker" };
    case "S9":
      return { to: "expenses" };
  }
  return code ? { to: "shift", code, part: "meters" } : { to: "finish" };
}

const OWNER_WILL_SEE = / The owner will see this\.$/;
export const flagText = (f: Issue) => f.message.replace(OWNER_WILL_SEE, "");

// ─── Tea and fooding boxes ────────────────────────────────────────────────
/** The expense types that get their own box in every shift, by the names the pump uses. */
export function drawerTypes(types: ExpenseType[]): ExpenseType[] {
  const first = (...names: RegExp[]) => names.map((n) => types.find((t) => n.test(t.name.trim()))).find(Boolean);
  return [first(/^tea\b/i, /^tiffin$/i), first(/^food(ing)?$/i, /^staff food$/i, /^fooding\b/i)].filter((t): t is ExpenseType => Boolean(t));
}

// ─── Credit slip helpers ──────────────────────────────────────────────────
/** Vehicles seen before whose number holds what was typed (last 4 digits are enough), newest first. */
export function vehicleMatches(past: PastSlip[], typed: string, most = 3): PastSlip[] {
  const q = typed.replace(/[\s-]/g, "").toUpperCase();
  if (q.length < 2) return [];
  const seen = new Set<string>();
  const hits = past.filter((p) => p.vehicleNo.includes(q) && !seen.has(p.vehicleNo) && seen.add(p.vehicleNo));
  // Ending with the typed digits is what the slip shows, so those come first.
  return [...hits.filter((p) => p.vehicleNo.endsWith(q)), ...hits.filter((p) => !p.vehicleNo.endsWith(q))].slice(0, most);
}

/**
 * The next number in the book. Slips come from more than one book, so it follows the last slip of
 * the same company when there is one. "" when there is nothing to follow.
 */
export function nextSlipNo(past: PastSlip[], customerId: string | null): string {
  const numbered = past.filter((p) => /^\d{1,9}$/.test(p.slipNo));
  const last = numbered.find((p) => p.customerId === customerId) ?? numbered[0];
  if (!last) return "";
  const used = new Set(past.map((p) => p.slipNo));
  const write = (n: number) => String(n).padStart(last.slipNo.length, "0");
  let n = Number(last.slipNo) + 1;
  while (used.has(write(n))) n += 1;
  return write(n);
}
