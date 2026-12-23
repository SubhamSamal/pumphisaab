/**
 * Turns what's saved for a day into the engine's input, plus small sums and rules the screens share
 * (the day's steps and what's left are in steps.ts). Pure functions, no React, no Supabase,
 * so they are tested directly (model.test.ts).
 */

import {
  evaluateDay,
  type DayInput,
  type DayResult,
  type Expense,
  type Issue,
  type Product,
  type CustomerPayment,
  type ShiftCode,
  type ShiftInput,
  type TankDay,
  type TankerReceipt,
} from "@/calc";
import { addDays } from "@/lib/businessDay";
import { Decimal, toDecimal } from "@/lib/decimal";
import { fmtClock } from "@/lib/format";
import type {
  Day,
  DaySetup,
  DayStatus,
  ExpenseRow,
  NozzleLine,
  Receipt,
  SalesData,
  SalesSetup,
  SetupNozzle,
  Shift,
  ShiftData,
  TankReading,
  TankYesterday,
} from "./queries";

/**
 * What's typed on screen right now for a tank, before or after it is saved.
 * undefined = use what's saved; null = the box is empty (or not a valid number yet).
 */
export type TypedTank = { openingDipCm?: string | null; closingDipCm?: string | null; bookStockLitres?: string | null };

const pick = (typed: string | null | undefined, saved: string | null | undefined): string | undefined =>
  typed === undefined ? (saved ?? undefined) : (typed ?? undefined);

export function activeTanks(setup: DaySetup) {
  return setup.tanks.filter((t) => t.isActive);
}

/** Saved readings, overlaid with anything typed but not yet saved, as the engine wants them. */
export function tankDays(
  setup: DaySetup,
  readings: TankReading[],
  yesterday: TankYesterday[],
  typed: Record<string, TypedTank> = {},
): TankDay[] {
  const out: TankDay[] = [];
  for (const tank of activeTanks(setup)) {
    const opening = readings.find((r) => r.tankId === tank.id && r.type === "OPENING");
    const closing = readings.find((r) => r.tankId === tank.id && r.type === "CLOSING");
    const y = yesterday.find((r) => r.tankId === tank.id);
    const t = typed[tank.id] ?? {};
    const openingDipCm = pick(t.openingDipCm, opening?.dipCm);
    if (openingDipCm === undefined) continue; // the engine needs an opening dip for a tank
    const closingDipCm = pick(t.closingDipCm, closing?.dipCm);
    const book = pick(t.bookStockLitres, opening?.bookStockLitres);
    out.push({
      tankId: tank.id,
      openingDipCm,
      ...(closingDipCm !== undefined ? { closingDipCm } : {}),
      ...(book !== undefined ? { bookStockLitres: book } : {}),
      ...(y?.closingDipCm ? { yesterdayClosingDipCm: y.closingDipCm } : {}),
      ...(y?.bookGapLitres ? { yesterdayBookGapLitres: y.bookGapLitres } : {}),
    });
  }
  return out;
}

/** Everything known about the day so far, through the calculation engine (src/calc). */
export function evaluate(
  setup: DaySetup,
  day: Day,
  days: TankDay[],
  shifts: ShiftInput[] = [],
  tankers: TankerReceipt[] = [],
  customerPayments: CustomerPayment[] = [],
  expenses: Expense[] = [],
  tankersFromYesterday: TankerReceipt[] = [],
): DayResult {
  const input: DayInput = {
    businessDate: day.businessDate,
    // The day's own price: the one in force, or the one written on it at Submit (D129).
    prices: (Object.entries(day.prices) as [Product, string][]).map(([product, perLitre]) => ({ product, perLitre, startsOn: day.businessDate })),
    tanks: activeTanks(setup).map((t) => ({ id: t.id, label: t.label, product: t.product, chart: setup.charts[t.chartId] ?? [] })),
    tankDays: days,
    tankers,
    tankersFromYesterday,
    shifts,
    expenses,
    customerPayments,
  };
  return evaluateDay(input, setup.rules);
}

export const issuesForTank = (issues: Issue[], tankId: string) => issues.filter((i) => i.where?.tankId === tankId);

// ─── Shift meters and testing (slice 4b) ──────────────────────────────────
/**
 * Readings typed on screen but maybe not saved yet: closings by `${shiftId}:${nozzleId}`, and
 * typed openings (first reading, nothing to copy) by `open:${shiftId}:${nozzleId}`. null = empty.
 */
export type TypedClosings = Record<string, string | null>;
export const lineKey = (shiftId: string, nozzleId: string) => `${shiftId}:${nozzleId}`;
export const openingKey = (shiftId: string, nozzleId: string) => `open:${shiftId}:${nozzleId}`;

/** The opening on screen: typed (not yet saved) if there is one, else the saved or copied one. */
function openingShown(line: NozzleLine | undefined, shiftId: string, nozzleId: string, typed: TypedClosings): string | null {
  const key = openingKey(shiftId, nozzleId);
  return key in typed ? typed[key] : openingOf(line);
}

export const inUseNozzles = (setup: DaySetup) => setup.nozzles.filter((n) => n.inUse);

/**
 * The opening a line has, or will have once saved: a typed opening, or the previous shift's
 * closing (the database copies it on save). Null while that closing isn't known.
 */
export function openingOf(line: NozzleLine | undefined): string | null {
  if (!line) return null;
  return line.opening ?? (line.openingTyped ? null : line.previousClosing);
}

/** "6 AM to 2 PM" */
export const shiftHours = (shift: Shift) => `${fmtClock(shift.startsAt)} to ${fmtClock(shift.endsAt)}`;

/** The day's shifts as the engine wants them: readings (with typed closings on top), testing and, once Sales exists, money. */
export function shiftInputs(setup: DaySetup, data: ShiftData, typed: TypedClosings = {}, sales?: SalesBundle): ShiftInput[] {
  return data.shifts.map((shift) => ({
    code: shift.code as ShiftCode,
    nozzles: setup.nozzles.map((n) => {
      const line = data.lines.find((l) => l.shiftId === shift.id && l.nozzleId === n.id);
      const key = lineKey(shift.id, n.id);
      const closing = key in typed ? typed[key] : line?.closing;
      const opening = openingShown(line, shift.id, n.id, typed);
      return {
        nozzleId: n.id,
        label: n.label,
        product: n.product,
        tankId: n.tankId,
        inUse: n.inUse,
        ...(opening ? { opening } : {}),
        ...(closing ? { closing } : {}),
        ...(line?.hasPrevious && line.previousClosing ? { previousClosing: line.previousClosing } : {}),
        ...(line?.meterChange === "APPROVED" ? { meterChangeApproved: true } : {}),
      };
    }),
    tests: data.tests
      .filter((t) => t.shiftId === shift.id)
      .map((t) => ({ nozzleId: t.nozzleId, litres: t.litres, ...(t.measured ? { measuredLitres: t.measured } : {}) })),
    ...(sales ? shiftMoneyInput(shift, sales) : { openingCash: "0", otherPayments: [], creditSlips: [] }),
  }));
}

// ─── Sales (slice 4d) ─────────────────────────────────────────────────────
export type SalesBundle = { setup: SalesSetup; data: SalesData };

/**
 * One shift's money as the engine wants it. The cash counts as counted once any note or the coins
 * are saved (or Done is tapped). Cash at the start: typed, else what the database worked out from
 * the previous shift's count (D46), else 0.
 */
export function shiftMoneyInput(shift: Shift, { setup, data }: SalesBundle): Pick<ShiftInput, "cash" | "openingCash" | "otherPayments" | "creditSlips"> {
  const cashType = setup.types.find((t) => t.kind === "CASH");
  const cashRow = data.payments.find((p) => p.shiftId === shift.id && p.typeId === cashType?.id);
  const counts = data.counts.filter((c) => c.shiftId === shift.id);
  const customerName = (id: string) => setup.customers.find((c) => c.id === id)?.name ?? "";
  return {
    openingCash: shift.openingCash ?? data.money.find((m) => m.shiftId === shift.id)?.openingCash ?? "0",
    ...(cashRow || counts.length
      ? {
          cash: {
            byNotes: counts.map((c) => ({ noteValue: setup.notes.find((n) => n.id === c.noteId)?.value ?? "0", count: String(c.count) })),
            coins: cashRow?.coins ?? "0",
          },
        }
      : {}),
    otherPayments: setup.types
      .filter((t) => t.kind === "OTHER")
      .flatMap((t) => {
        const row = data.payments.find((p) => p.shiftId === shift.id && p.typeId === t.id);
        return row?.amount != null ? [{ type: t.name, amount: row.amount }] : [];
      }),
    creditSlips: data.slips
      .filter((x) => x.shiftId === shift.id)
      .map((x) => ({
        slipNo: x.slipNo,
        customer: customerName(x.customerId),
        vehicleNo: x.vehicleNo,
        product: x.product,
        entry: x.entryBy === "RUPEES" ? { by: "rupees" as const, rupees: x.rupees } : { by: "litres" as const, litres: x.litres },
      })),
  };
}

/** Drawer cash taken to the bank (D111): a shift box only, never a way a customer pays. */
export const CASH_TO_BANK = "Cash deposited in bank";

/** Ways a customer can pay old dues: every type except Credit and the drawer's bank deposit. */
export function customerPayMethods<T extends { name: string; kind: string }>(types: T[]): T[] {
  return types.filter((t) => t.kind !== "CREDIT" && t.name !== CASH_TO_BANK);
}

/** Payments from customers as the engine wants them; a bank transfer carries no shift (D47). */
export function customerPaymentInputs(shifts: Shift[], { setup, data }: SalesBundle): CustomerPayment[] {
  return data.customerPayments.map((p) => {
    const code = shifts.find((s) => s.id === p.shiftId)?.code;
    return {
      customer: setup.customers.find((c) => c.id === p.customerId)?.name ?? "",
      rupees: p.amount,
      method: setup.types.find((t) => t.id === p.typeId)?.name ?? "",
      ...(code ? { shift: code as ShiftCode } : {}),
    };
  });
}

/** Each in-use nozzle's opening and closing are known, and at least one person is ticked. */
export function shiftProgress(shift: Shift, setup: DaySetup, data: ShiftData, typed: TypedClosings = {}) {
  const nozzles = inUseNozzles(setup);
  const lines = nozzles.map((n) => data.lines.find((l) => l.shiftId === shift.id && l.nozzleId === n.id));
  const closingOf = (n: SetupNozzle, i: number) => {
    const key = lineKey(shift.id, n.id);
    return key in typed ? typed[key] : lines[i]?.closing;
  };
  // A reading counts as typed only when it can be true (closing not below opening, H1).
  const typedCount = nozzles.filter((n, i) => {
    const opening = openingShown(lines[i], shift.id, n.id, typed);
    const closing = closingOf(n, i);
    return opening && closing && !new Decimal(closing).lessThan(opening);
  }).length;
  const people = data.attendants.filter((a) => a.shiftId === shift.id).length;
  const started = nozzles.some((n, i) => closingOf(n, i)) || people > 0 || data.tests.some((t) => t.shiftId === shift.id);
  return { typedCount, total: nozzles.length, people, started, done: nozzles.length > 0 && typedCount === nozzles.length && people > 0 };
}

// ─── "Submit yesterday first" (D3) and the not-submitted warnings (D49) ────
/**
 * Yesterday and the day before, if not submitted (or never started), newest first. Only days from
 * the pump's first day in the app count, so old notebook days never warn.
 */
export function daysNotSubmitted(
  today: string,
  firstBusinessDate: string | null,
  recent: { business_date: string; status: DayStatus }[],
): string[] {
  const out: string[] = [];
  for (const back of [1, 2]) {
    const date = addDays(today, -back);
    if (firstBusinessDate && date < firstBusinessDate) continue;
    if (!firstBusinessDate) continue;
    const row = recent.find((r) => r.business_date === date);
    if (!row || row.status === "DRAFT") out.push(date);
  }
  return out;
}

// ─── Tanker (slice 4c) ────────────────────────────────────────────────────
/** Saved tankers as the engine wants them. */
export function tankerInputs(receipts: Receipt[]): TankerReceipt[] {
  return receipts.map((r) => ({
    id: r.id,
    vehicleNo: r.vehicleNo,
    ...(r.invoiceNo ? { invoiceNo: r.invoiceNo } : {}),
    ...(r.invoiceAmount ? { invoiceAmount: r.invoiceAmount } : {}),
    lines: r.lines.map((l) => ({
      product: l.product,
      tankId: l.tankId,
      orderedLitres: l.orderedLitres,
      shortLitres: l.shortLitres,
      ...(l.pricePerLitre ? { pricePerLitre: l.pricePerLitre } : {}),
      ...(l.marginPerLitre ? { marginPerLitre: l.marginPerLitre } : {}),
      ...(l.dipBeforeCm ? { dipBeforeCm: l.dipBeforeCm } : {}),
      ...(l.dipAfterCm ? { dipAfterCm: l.dipAfterCm } : {}),
      ...(l.chambers.length
        ? {
            chambers: l.chambers.map((c) => ({
              litres: c.litres,
              dipAfterCm: c.dipAfterCm,
              ...(c.dipBeforeCm ? { dipBeforeCm: c.dipBeforeCm } : {}),
              ...(c.nextDay ? { nextDay: true } : {}),
            })),
          }
        : {}),
    })),
  }));
}

/**
 * Price and margin per litre from the last tanker of each fuel (canvas F4: prefilled, shown as a
 * line to check). `recent` is newest first; the tanker being edited is left out.
 */
export function lastPrices(recent: Receipt[], exceptId?: string): Partial<Record<Product, { price: string | null; margin: string | null }>> {
  const out: Partial<Record<Product, { price: string | null; margin: string | null }>> = {};
  for (const r of recent) {
    if (r.id === exceptId) continue;
    for (const l of r.lines) {
      if (!out[l.product] && (l.pricePerLitre || l.marginPerLitre)) out[l.product] = { price: l.pricePerLitre, margin: l.marginPerLitre };
    }
  }
  return out;
}

/**
 * The price row in force for a fuel on a date (latest start date on or before it), with the dealer
 * margin the owner set on it (D64). Invoice price per litre = selling price − margin.
 */
export function priceRowFor(setup: DaySetup, product: Product, date: string) {
  return (
    setup.priceRows
      .filter((r) => r.product === product && r.startsOn <= date)
      .sort((a, b) => (a.startsOn < b.startsOn ? 1 : -1))[0] ?? null
  );
}

// ─── Expenses (slice 4e) ──────────────────────────────────────────────────
/** Saved expenses as the engine wants them: the type's name (S9 limits are per type). */
export function expenseInputs(setup: DaySetup, rows: ExpenseRow[]): Expense[] {
  return rows.map((e) => ({
    id: e.id,
    type: setup.expenseTypes.find((t) => t.id === e.typeId)?.name ?? "",
    rupees: e.amount,
    paidFrom: e.paidFrom,
  }));
}

/** "From Shift B cash" / "Paid by owner" / "Paid by bank" (canvas F7). */
export const paidFromLabel = (p: ExpenseRow["paidFrom"]) =>
  p === "OWNER" ? "Paid by owner" : p === "BANK" ? "Paid by bank" : `From Shift ${p.slice(-1)} cash`;

/** Totals under the list: from shift cash, paid by owner or bank, total. */
export function expenseTotals(rows: ExpenseRow[]) {
  const sumOf = (list: ExpenseRow[]) => list.reduce((t, e) => t.plus(e.amount), new Decimal(0));
  const fromShifts = sumOf(rows.filter((e) => e.paidFrom.startsWith("SHIFT_")));
  const byOwnerOrBank = sumOf(rows.filter((e) => !e.paidFrom.startsWith("SHIFT_")));
  return { fromShifts, byOwnerOrBank, total: fromShifts.plus(byOwnerOrBank) };
}

/** The shift running at this moment (for "Paid from"), from the day's shift times; A if none. */
export function shiftNow(shifts: Shift[], nowMs: number): "SHIFT_A" | "SHIFT_B" | "SHIFT_C" {
  const running = shifts.find((s) => Date.parse(s.startsAt) <= nowMs && nowMs < Date.parse(s.endsAt));
  const code = running?.code ?? (shifts.length && nowMs >= Date.parse(shifts[shifts.length - 1].endsAt) ? "C" : "A");
  return `SHIFT_${code}` as "SHIFT_A" | "SHIFT_B" | "SHIFT_C";
}

// ─── Who sold what (D115) ─────────────────────────────────────────────────
export type PersonSale = { staffId: string | null; name: string; litres: Partial<Record<Product, Decimal>>; rupees: Decimal | null };
export type ShiftPeopleSales = { shift: string; people: PersonSale[] };

/**
 * Per shift, the litres each person's nozzles sold (closing − opening − testing on that nozzle) and
 * about ₹ at the day's price. Only shifts where someone was picked on a nozzle; nozzles nobody
 * was picked on add up under "Nobody picked". Readings not in yet are left out.
 */
export function whoSoldWhat(setup: DaySetup, data: ShiftData, day: Day, staff: { id: string; name: string }[]): ShiftPeopleSales[] {
  const out: ShiftPeopleSales[] = [];
  for (const shift of data.shifts) {
    const picks = (data.nozzlePeople ?? []).filter((p) => p.shiftId === shift.id);
    if (picks.length === 0) continue;
    const byPerson = new Map<string, PersonSale>();
    for (const n of inUseNozzles(setup)) {
      const line = data.lines.find((l) => l.shiftId === shift.id && l.nozzleId === n.id);
      const opening = openingOf(line);
      if (!line?.closing || !opening) continue;
      const tested = data.tests.filter((t) => t.shiftId === shift.id && t.nozzleId === n.id).reduce((s, t) => s.plus(t.litres), new Decimal(0));
      const sold = toDecimal(line.closing).minus(opening).minus(tested);
      // One person per nozzle for now (D121 allows more later, with handover readings).
      const staffId = picks.find((p) => p.nozzleId === n.id)?.staffId ?? null;
      const key = staffId ?? "";
      const person = byPerson.get(key) ?? { staffId, name: staffId ? (staff.find((s) => s.id === staffId)?.name ?? "Someone") : "Nobody picked", litres: {}, rupees: null };
      person.litres[n.product] = (person.litres[n.product] ?? new Decimal(0)).plus(sold);
      const price = day.prices[n.product];
      if (price) person.rupees = (person.rupees ?? new Decimal(0)).plus(sold.times(price));
      byPerson.set(key, person);
    }
    const people = [...byPerson.values()].sort((a, b) => (a.staffId === null ? 1 : b.staffId === null ? -1 : a.name.localeCompare(b.name)));
    if (people.length) out.push({ shift: shift.code, people });
  }
  return out;
}

/** Ways of payment that settle into the bank later (Paytm, PhonePe, XtraPower, cards), so "Not settled yet" applies (D103). Not bank transfers or deposits. */
export const settlesLater = (t: { kind: string; name: string }) => t.kind === "OTHER" && !t.name.toLowerCase().includes("bank");
