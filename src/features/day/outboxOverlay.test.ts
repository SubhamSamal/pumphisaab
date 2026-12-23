import { describe, expect, it } from "vitest";
import type { OutboxItem } from "@/lib/outbox";
import { overlayExpenses, overlayReadings, overlaySales, overlayShiftData } from "./outboxOverlay";
import type { SalesData, ShiftData } from "./queries";

const w = (kind: string, input: unknown, id = kind): OutboxItem => ({ id, kind, key: id, dayId: "d", input, at: 0 });

describe("waiting saves shown on top of loaded data (D70)", () => {
  it("dips: replaces the saved one, or adds a new one", () => {
    const saved = [{ id: "r1", tankId: "hsd", type: "OPENING" as const, dipCm: "120.0", bookStockLitres: null, version: 3 }];
    const out = overlayReadings(saved, [
      w("tankReading", { tankId: "hsd", type: "OPENING", dipCm: "121.5", bookStockLitres: "14000" }, "a"),
      w("tankReading", { tankId: "hsd", type: "CLOSING", dipCm: "99.9", bookStockLitres: "1" }, "b"),
    ]);
    expect(out).toEqual([
      { id: "r1", tankId: "hsd", type: "OPENING", dipCm: "121.5", bookStockLitres: "14000", version: 3 },
      { id: "waiting-b", tankId: "hsd", type: "CLOSING", dipCm: "99.9", bookStockLitres: null, version: 0 },
    ]);
  });

  it("IOCL stock alone keeps the dip", () => {
    const saved = [{ id: "r1", tankId: "hsd", type: "OPENING" as const, dipCm: "99.0", bookStockLitres: null, version: 3 }];
    expect(overlayReadings(saved, [w("tankReading", { tankId: "hsd", type: "OPENING", bookStockLitres: "14000" })])[0]).toMatchObject({ dipCm: "99.0", bookStockLitres: "14000" });
  });

  it("meters and drawer cash", () => {
    const line = { shiftId: "A", nozzleId: "n", readingId: null, version: null, opening: null, openingTyped: false, closing: null, meterChange: "NONE" as const, hasPrevious: true, previousClosing: "100" };
    const data: ShiftData = {
      shifts: [{ id: "A", code: "A", startsAt: "", endsAt: "", openingCash: null, salesDoneAt: null }],
      lines: [line],
      attendants: [],
      tests: [],
    };
    const out = overlayShiftData(data, [
      w("nozzleReading", { shiftId: "A", nozzleId: "n", closing: "150" }, "a"),
      w("openingCash", { shiftId: "A", value: "500" }, "b"),
    ]);
    expect(out.lines[0].closing).toBe("150");
    expect(out.shifts[0].openingCash).toBe("500");
    const typed = overlayShiftData(data, [w("nozzleReading", { shiftId: "A", nozzleId: "n", openingTyped: true, opening: "90" })]);
    expect([typed.lines[0].opening, typed.lines[0].openingTyped]).toEqual(["90", true]);
  });

  it("payments; a cash total replaces an old note count", () => {
    const data: SalesData = {
      payments: [{ id: "p", shiftId: "A", typeId: "paytm", amount: "100", coins: null }],
      counts: [{ id: "c", shiftId: "A", noteId: "n500", count: 7 }],
      slips: [],
      customerPayments: [],
      money: [],
    };
    const out = overlaySales(data, [w("shiftPayment", { shiftId: "A", typeId: "paytm", amount: "250" }, "a"), w("shiftPayment", { shiftId: "A", typeId: "cash", coins: "3600" }, "b")]);
    expect(out.payments.map((p) => [p.typeId, p.amount, p.coins])).toEqual([
      ["paytm", "250", null],
      ["cash", null, "3600"],
    ]);
    expect(out.counts).toEqual([]);
  });

  it("Shift done without internet: every payment and the done mark show at once (D130)", () => {
    const done = w("salesDone", { shiftId: "A", cashTypeId: "cash", cash: "0", others: [{ typeId: "paytm", amount: "500" }], emptyTypeIds: ["card"], at: "2026-12-23T09:00:00Z" });
    const sales = overlaySales({ payments: [], counts: [], slips: [], customerPayments: [], money: [] }, [done]);
    expect(sales.payments.map((p) => [p.typeId, p.amount ?? p.coins])).toEqual([
      ["cash", "0"],
      ["paytm", "500"],
    ]);
    const shifts = overlayShiftData({ shifts: [{ id: "A", code: "A", startsAt: "", endsAt: "", openingCash: null, salesDoneAt: null }], lines: [], attendants: [], tests: [] }, [done]);
    expect(shifts.shifts[0].salesDoneAt).toBe("2026-12-23T09:00:00Z");
  });

  it("tea and fooding: added, changed, and taken off when emptied", () => {
    const tea = (amount: string | null, id: string) => w("drawerExpense", { id, typeId: "tea", paidFrom: "SHIFT_A", amount }, id);
    const saved = [{ id: "t1", typeId: "tea", description: null, amount: "40", paidFrom: "SHIFT_A" as const, customerId: null }];
    expect(overlayExpenses(saved, [tea("60", "t1")])[0].amount).toBe("60");
    expect(overlayExpenses(saved, [tea(null, "t1")])).toEqual([]);
    expect(overlayExpenses([], [tea("30", "t2")])).toMatchObject([{ id: "t2", amount: "30", paidFrom: "SHIFT_A" }]);
  });
});
