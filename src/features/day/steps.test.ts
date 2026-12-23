import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, type DayResult, type ProductResult } from "@/calc";
import { Decimal } from "@/lib/decimal";
import type { Day, DaySetup, ExpenseType, PastSlip, Receipt, TankReading } from "./queries";
import { dipLooksWrong, drawerTypes, leftToFinish, mainAction, nextSlipNo, shiftSteps, shiftWords, targetFor, vehicleMatches, type ShiftStep } from "./steps";

const day = (over: Partial<Day> = {}): Day => ({
  id: "d",
  businessDate: "2026-12-23",
  status: "DRAFT",
  isLocked: false,
  ownerOpened: false,
  prices: { MS: "110.07", HSD: "101.74" },
  noTanker: false,
  noExpenses: false,
  isMatched: null,
  submittedAt: null,
  version: 1,
  ...over,
});
const step = (code: "A" | "B" | "C", over: Partial<ShiftStep> = {}): ShiftStep => ({ code, saved: 0, total: 8, metersDone: false, done: false, money: null, ...over });
const metersIn = { saved: 8, metersDone: true };
const finished = { ...metersIn, done: true };

describe("the four steps on Today (D130)", () => {
  it("says how far a shift is, so it can be continued after the app was closed", () => {
    expect(shiftWords(step("A"))).toEqual({ detail: "Meters, then cash, Paytm, cards" });
    expect(shiftWords(step("A", { saved: 5 }))).toEqual({ saved: "5 of 8 meters saved", detail: "" });
    expect(shiftWords(step("A", { saved: 8 }))).toEqual({ saved: "Meters saved", detail: "Tap who worked" });
    expect(shiftWords(step("A", metersIn))).toEqual({ saved: "Meters saved", detail: "Money left" });
  });

  it("the big button names the next thing to do", () => {
    const label = (steps: ShiftStep[], late: string | null = null, d = day()) => mainAction(d, steps, late)?.label;
    expect(label([step("A"), step("B"), step("C")])).toBe("Fill Shift A");
    expect(label([step("A", { saved: 3 }), step("B"), step("C")])).toBe("Continue Shift A: meters");
    expect(label([step("A", metersIn), step("B"), step("C")])).toBe("Continue Shift A: money");
    expect(label([step("A", finished), step("B"), step("C")])).toBe("Fill Shift B");
    expect(label([step("A", finished), step("B", finished), step("C", finished)])).toBe("Finish the day");
    expect(label([step("A")], "2026-12-22")).toBe("Finish 22 Dec");
    expect(label([step("A", finished)], null, day({ status: "SUBMITTED" }))).toBeUndefined();
  });

  it("a shift is done only with its meters, its people and its money", () => {
    const setup = { nozzles: [{ id: "n", label: "HSD-3", product: "HSD", tankId: "t", inUse: true }] } as unknown as DaySetup;
    const shift = { id: "A", code: "A", startsAt: "", endsAt: "", openingCash: null, salesDoneAt: "x" };
    const line = { shiftId: "A", nozzleId: "n", readingId: "r", version: 1, opening: "10", openingTyped: false, closing: "20", meterChange: "NONE" as const, hasPrevious: true, previousClosing: "10" };
    const result = { shifts: [] } as unknown as DayResult;
    const person = { id: "p", shiftId: "A", staffId: "s" };
    expect(shiftSteps(setup, { shifts: [shift], lines: [line], attendants: [], tests: [] }, result)[0]).toMatchObject({ saved: 1, metersDone: false, done: false });
    expect(shiftSteps(setup, { shifts: [shift], lines: [line], attendants: [person], tests: [] }, result)[0]).toMatchObject({ metersDone: true, done: true });
  });
});

describe("finish the day", () => {
  const setup = {
    tanks: [
      { id: "hsd", label: "HSD-1", product: "HSD", chartId: "c", isActive: true },
      { id: "ms", label: "MS-1", product: "MS", chartId: "c", isActive: true },
    ],
    rules: DEFAULT_RULES,
  } as unknown as DaySetup;
  const dip = (tankId: string, type: "OPENING" | "CLOSING"): TankReading => ({ id: tankId + type, tankId, type, dipCm: "100", bookStockLitres: null, version: 1 });
  const opening = [dip("hsd", "OPENING"), dip("ms", "OPENING")];
  const steps = [step("A", finished), step("B", finished), step("C", finished)];

  it("lists what is left in plain words", () => {
    expect(leftToFinish({ setup, day: day(), readings: opening, steps: [steps[0], steps[1], step("C")], receipts: [], expenseCount: 0 })).toEqual([
      "diesel dip",
      "petrol dip",
      "tanker",
      "expenses",
      "Shift C",
    ]);
    expect(leftToFinish({ setup, day: day({ noTanker: true, prices: { HSD: "101.74" } }), readings: [], steps, receipts: [], expenseCount: 1 })).toEqual([
      "diesel opening dip",
      "petrol opening dip",
      "diesel dip",
      "petrol dip",
      "petrol price (owner)",
    ]);
  });

  it("counts a dip being typed, and one just emptied", () => {
    const args = { setup, day: day({ noTanker: true }), steps, receipts: [{ id: "r" }] as unknown as Receipt[], expenseCount: 1 };
    expect(leftToFinish({ ...args, readings: opening, typed: { hsd: { closingDipCm: "90" }, ms: { closingDipCm: "80" } } })).toEqual([]);
    expect(leftToFinish({ ...args, readings: [...opening, dip("hsd", "CLOSING"), dip("ms", "CLOSING")], typed: { hsd: { closingDipCm: null } } })).toEqual(["diesel dip"]);
  });

  it("questions a dip that is far off, not a normal small difference", () => {
    const D = (v: string) => new Decimal(v);
    const result = (difference: string, tank: string, withinLimit = false) =>
      ({ products: [{ product: "HSD", soldAsPerTank: D(tank), soldAsPerMeters: D("5000"), difference: D(difference), withinLimit } as unknown as ProductResult] }) as unknown as DayResult;
    expect(dipLooksWrong(result("-60", "5060"), "HSD")).toBeNull();
    expect(dipLooksWrong(result("-2000", "7000"), "HSD")).toBe("Tank and meters differ by 2,000 L. Look at the diesel dip again.");
    expect(dipLooksWrong(result("-2000", "7000"), "MS")).toBeNull();
  });

  it("sends each issue to the screen where it can be looked at", () => {
    const at = (code: string, shift?: "A") => targetFor({ code: code as never, severity: "soft", message: "", ...(shift ? { where: { shift } } : {}) });
    expect(at("S2", "A")).toEqual({ to: "shift", code: "A", part: "money" });
    expect(at("H1", "A")).toEqual({ to: "shift", code: "A", part: "meters" });
    expect(at("S7")).toEqual({ to: "openingDip" });
    expect(at("S6")).toEqual({ to: "tanker" });
    expect(at("S1")).toEqual({ to: "finish" });
  });
});

describe("tea and fooding boxes", () => {
  const types = (...names: string[]) => names.map((name) => ({ id: name, name })) as unknown as ExpenseType[];
  it("use the pump's own types, and stay away when there is none", () => {
    expect(drawerTypes(types("Salary", "Tiffin", "Staff food", "TEA", "Fooding Rudra")).map((t) => t.name)).toEqual(["TEA", "Staff food"]);
    expect(drawerTypes(types("Tiffin", "Tanker driver food")).map((t) => t.name)).toEqual(["Tiffin"]);
    expect(drawerTypes(types("Salary"))).toEqual([]);
  });
});

describe("credit slip helpers", () => {
  const slip = (vehicleNo: string, customerId: string, slipNo: string): PastSlip => ({ vehicleNo, customerId, slipNo, product: "HSD" });
  const past = [slip("OD19G4267", "k", "6300"), slip("OD35J5781", "m", "4471"), slip("OD19G4267", "k", "6299"), slip("OD42674X", "m", "4470")];

  it("finds a vehicle by its last 4 digits, once each, best match first", () => {
    expect(vehicleMatches(past, "4267").map((p) => p.vehicleNo)).toEqual(["OD19G4267", "OD42674X"]);
    expect(vehicleMatches(past, "od 35-j").map((p) => p.customerId)).toEqual(["m"]);
    expect(vehicleMatches(past, "4")).toEqual([]);
  });

  it("suggests the next number in the same company's book, never one already used", () => {
    expect(nextSlipNo(past, "k")).toBe("6301");
    expect(nextSlipNo(past, "m")).toBe("4472");
    expect(nextSlipNo(past, "new")).toBe("6301");
    expect(nextSlipNo([slip("X", "k", "0099"), slip("Y", "m", "100")], "k")).toBe("0100");
    expect(nextSlipNo([slip("X", "k", "99"), slip("Y", "m", "100")], "k")).toBe("101");
    expect(nextSlipNo([slip("X", "k", "A-12")], "k")).toBe("");
  });
});
