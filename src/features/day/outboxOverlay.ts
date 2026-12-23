/**
 * Saves waiting in the outbox (no internet, D70), laid over what was last loaded, so a box shows
 * what was typed even after leaving the screen and coming back. Pure functions (tested).
 * Types only from ./queries (no runtime import, so no import loop).
 */
import type { OutboxItem } from "@/lib/outbox";
import type { DrawerExpenseSave, ExpenseRow, NozzleReadingSave, SalesData, SalesDoneSave, ShiftData, ShiftPaymentSave, TankReading, TankReadingSave } from "./queries";

export function overlayReadings(readings: TankReading[], waiting: OutboxItem[]): TankReading[] {
  let out = [...readings];
  for (const w of waiting) {
    const i = w.input as TankReadingSave;
    const found = out.find((r) => r.tankId === i.tankId && r.type === i.type);
    const next: TankReading = {
      id: found?.id ?? `waiting-${w.id}`,
      tankId: i.tankId,
      type: i.type,
      dipCm: i.dipCm === undefined ? (found?.dipCm ?? null) : i.dipCm,
      bookStockLitres: i.type === "OPENING" ? i.bookStockLitres : null,
      version: found?.version ?? 0,
    };
    out = found ? out.map((r) => (r === found ? next : r)) : [...out, next];
  }
  return out;
}

export function overlayShiftData(data: ShiftData, waiting: OutboxItem[]): ShiftData {
  let { lines, shifts } = data;
  for (const w of waiting) {
    if (w.kind === "openingCash") {
      const i = w.input as { shiftId: string; value: string | null };
      shifts = shifts.map((s) => (s.id === i.shiftId ? { ...s, openingCash: i.value } : s));
      continue;
    }
    if (w.kind === "salesDone") {
      const i = w.input as SalesDoneSave;
      shifts = shifts.map((s) => (s.id === i.shiftId ? { ...s, salesDoneAt: i.at } : s));
      continue;
    }
    const i = w.input as NozzleReadingSave;
    lines = lines.map((l) => {
      if (l.shiftId !== i.shiftId || l.nozzleId !== i.nozzleId) return l;
      return {
        ...l,
        ...(i.closing !== undefined ? { closing: i.closing } : {}),
        ...(i.openingTyped !== undefined ? { openingTyped: i.openingTyped, opening: i.openingTyped ? (i.opening ?? null) : l.previousClosing } : {}),
      };
    });
  }
  return { ...data, lines, shifts };
}

/** "Shift done" holds every payment of the shift; laid over as if each box was saved on its own. */
const paymentsOf = (w: OutboxItem): OutboxItem[] => {
  if (w.kind !== "salesDone") return [w];
  const i = w.input as SalesDoneSave;
  const one = (input: ShiftPaymentSave): OutboxItem => ({ ...w, id: `${w.id}-${input.typeId}`, kind: "shiftPayment", input });
  return [...(i.cash === null ? [] : [one({ shiftId: i.shiftId, typeId: i.cashTypeId, coins: i.cash })]), ...i.others.map((o) => one({ shiftId: i.shiftId, typeId: o.typeId, amount: o.amount }))];
};

export function overlayExpenses(rows: ExpenseRow[], waiting: OutboxItem[]): ExpenseRow[] {
  let out = rows;
  for (const w of waiting) {
    const { id, typeId, paidFrom, amount } = w.input as DrawerExpenseSave;
    const found = out.some((r) => r.id === id);
    if (amount === null) out = out.filter((r) => r.id !== id);
    else if (found) out = out.map((r) => (r.id === id ? { ...r, amount } : r));
    else out = [...out, { id, typeId, paidFrom, amount, description: null, customerId: null }];
  }
  return out;
}

export function overlaySales(data: SalesData, waiting: OutboxItem[]): SalesData {
  let { payments, counts } = data;
  for (const w of [...waiting].sort((a, b) => a.at - b.at).flatMap(paymentsOf)) {
    const i = w.input as ShiftPaymentSave;
    if (i.coins !== undefined) counts = counts.filter((c) => c.shiftId !== i.shiftId); // one total replaces the notes
    const found = payments.find((p) => p.shiftId === i.shiftId && p.typeId === i.typeId);
    const patch = { ...(i.amount !== undefined ? { amount: i.amount } : {}), ...(i.coins !== undefined ? { coins: i.coins } : {}) };
    payments = found
      ? payments.map((p) => (p === found ? { ...p, ...patch } : p))
      : [...payments, { id: `waiting-${w.id}`, shiftId: i.shiftId, typeId: i.typeId, amount: null, coins: null, ...patch }];
  }
  return { ...data, payments, counts };
}
