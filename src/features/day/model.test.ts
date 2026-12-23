import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_RULES } from "@/calc";
import { customerPayMethods, customerPaymentInputs, daysNotSubmitted, evaluate, expenseInputs, expenseTotals, paidFromLabel, shiftNow, lastPrices, priceRowFor, openingOf, shiftInputs, shiftProgress, tankDays, tankerInputs, settlesLater, whoSoldWhat } from "./model";
import type { Day, DaySetup, ExpenseRow, NozzleLine, Receipt, SalesData, SalesSetup, ShiftData, TankReading } from "./queries";

const chart = (JSON.parse(readFileSync(join(__dirname, "../../../tests/golden/charts/iocl-20kl.json"), "utf8")).rows as [string, string][]).map(
  ([dipCm, litres]) => ({ dipCm, litres }),
);

const setup: DaySetup = {
  tanks: [
    { id: "ms", label: "MS-1", product: "MS", chartId: "c", isActive: true },
    { id: "hsd", label: "HSD-1", product: "HSD", chartId: "c", isActive: true },
  ],
  nozzles: [
    { id: "hsd3", label: "HSD-3", product: "HSD", tankId: "hsd", inUse: true },
    { id: "hsd4", label: "HSD-4", product: "HSD", tankId: "hsd", inUse: true },
    { id: "ms3", label: "MS-3", product: "MS", tankId: "ms", inUse: true },
    { id: "ms1", label: "MS-1", product: "MS", tankId: "ms", inUse: false },
  ],
  charts: { c: chart },
  prices: [
    { product: "MS", perLitre: "110.07", startsOn: "2026-09-15" },
    { product: "HSD", perLitre: "101.74", startsOn: "2026-09-15" },
  ],
  priceRows: [
    { id: "p1", product: "MS", perLitre: "110.07", startsOn: "2026-09-15", margin: null },
    { id: "p2", product: "HSD", perLitre: "101.74", startsOn: "2026-09-15", margin: "2.60" },
  ],
  expenseTypes: [
    { id: "tiffin", name: "Tiffin", defaultType: "VARIABLE", dailyCap: null, uses: 0 },
    { id: "salary", name: "Salary", defaultType: "FIXED", dailyCap: null, uses: 0 },
  ],
  rules: DEFAULT_RULES,
  firstBusinessDate: "2026-09-28",
};

const day = (over: Partial<Day> = {}): Day => ({
  id: "d",
  businessDate: "2026-10-01",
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

const reading = (tankId: string, dipCm: string | null, book: string | null = null): TankReading => ({
  id: tankId,
  tankId,
  type: "OPENING",
  dipCm,
  bookStockLitres: book,
  version: 1,
});

describe("dips", () => {
  it("uses what is typed over what is saved, and an emptied box as empty", () => {
    const saved = [reading("hsd", "59.8", "9700")];
    expect(tankDays(setup, saved, [], { hsd: { openingDipCm: "60" } })[0]).toMatchObject({ openingDipCm: "60", bookStockLitres: "9700" });
    expect(tankDays(setup, saved, [], { hsd: { openingDipCm: null } })).toEqual([]);
  });

});

describe("the day's price (D129)", () => {
  const sold = [{ code: "A" as const, nozzles: [{ nozzleId: "hsd3", label: "HSD-3", product: "HSD" as const, tankId: "hsd", inUse: true, opening: "0", closing: "10" }], tests: [], openingCash: "0", cash: { total: "0" }, otherPayments: [], creditSlips: [] }];
  it("uses the price that came with the day, so a submitted day keeps its own", () => {
    expect(evaluate(setup, day(), [], sold).shifts[0].shouldHave.toFixed(2)).toBe("1017.40");
    expect(evaluate(setup, day({ prices: { HSD: "90.00", MS: "100.00" } }), [], sold).shifts[0].shouldHave.toFixed(2)).toBe("900.00");
  });
  it("works out no money without a price, and says who adds it (H6)", () => {
    const r = evaluate(setup, day({ prices: { MS: "110.07" } }), [], sold);
    expect(r.shifts).toEqual([]);
    expect(r.hardErrors.map((e) => e.message)).toEqual([expect.stringContaining("Ask the owner to add it")]);
  });
});

describe("submit yesterday first (D3) and not-submitted warnings (D49)", () => {
  it("warns about yesterday and the day before if not submitted or never started", () => {
    expect(daysNotSubmitted("2026-10-01", "2026-09-28", [])).toEqual(["2026-09-30", "2026-09-29"]);
    expect(daysNotSubmitted("2026-10-01", "2026-09-28", [{ business_date: "2026-09-30", status: "SUBMITTED" }])).toEqual(["2026-09-29"]);
    expect(
      daysNotSubmitted("2026-10-01", "2026-09-28", [
        { business_date: "2026-09-30", status: "LOCKED" },
        { business_date: "2026-09-29", status: "SUBMITTED" },
      ]),
    ).toEqual([]);
  });

  it("never warns about days before the pump's first day in the app", () => {
    expect(daysNotSubmitted("2026-09-28", "2026-09-28", [])).toEqual([]);
    expect(daysNotSubmitted("2026-09-29", "2026-09-28", [])).toEqual(["2026-09-28"]);
  });
});

describe("shift meters (slice 4b)", () => {
  const shifts = [
    { id: "A", code: "A", startsAt: "2026-10-01T00:30:00Z", endsAt: "2026-10-01T08:30:00Z", openingCash: null, salesDoneAt: null },
    { id: "B", code: "B", startsAt: "2026-10-01T08:30:00Z", endsAt: "2026-10-01T16:30:00Z", openingCash: null, salesDoneAt: null },
    { id: "C", code: "C", startsAt: "2026-10-01T16:30:00Z", endsAt: "2026-10-02T00:30:00Z", openingCash: null, salesDoneAt: null },
  ];
  const line = (shiftId: string, nozzleId: string, over: Partial<NozzleLine> = {}): NozzleLine => ({
    shiftId,
    nozzleId,
    readingId: null,
    version: null,
    opening: null,
    openingTyped: false,
    closing: null,
    meterChange: "NONE",
    hasPrevious: true,
    previousClosing: null,
    ...over,
  });
  const data = (lines: NozzleLine[], extra: Partial<ShiftData> = {}): ShiftData => ({ shifts, lines, attendants: [], tests: [], ...extra });

  it("copies the opening from the previous closing until one is typed", () => {
    expect(openingOf(line("B", "hsd3", { previousClosing: "1100" }))).toBe("1100");
    expect(openingOf(line("B", "hsd3", { opening: "1300", openingTyped: true, previousClosing: "1100" }))).toBe("1300");
    expect(openingOf(line("B", "hsd3"))).toBeNull();
  });

  it("feeds the engine: sale = closing − opening, testing taken off, H2 when the opening moved", () => {
    const d = data(
      [
        line("A", "hsd3", { opening: "1000", closing: "1100", hasPrevious: false }),
        line("B", "hsd3", { opening: "1300", openingTyped: true, closing: "1400", previousClosing: "1100", meterChange: "PENDING" }),
      ],
      { tests: [{ id: "t", shiftId: "A", nozzleId: "hsd3", litres: "10", version: 1 }] },
    );
    const inputs = shiftInputs(setup, d);
    const result = evaluate(setup, day(), [], inputs);
    expect(result.hardErrors.filter((e) => e.code === "H2").map((e) => e.where?.shift)).toEqual(["B"]);
    expect(result.products.find((p) => p.product === "HSD")).toBeUndefined(); // no dips yet, so no tank match
    expect(inputs[0].tests).toEqual([{ nozzleId: "hsd3", litres: "10" }]);
    const approved = shiftInputs(setup, data([line("B", "hsd3", { opening: "1300", openingTyped: true, closing: "1400", previousClosing: "1100", meterChange: "APPROVED" })]));
    expect(evaluate(setup, day(), [], approved).hardErrors.filter((e) => e.code === "H2")).toEqual([]);
  });

  it("who sold what (D115): each person's nozzles, testing taken off, about ₹; unpicked nozzles under 'Nobody picked'", () => {
    const d = data(
      [
        line("A", "hsd3", { opening: "1000", closing: "1100", hasPrevious: false }),
        line("A", "hsd4", { opening: "5000", closing: "5040", hasPrevious: false }),
      ],
      {
        tests: [{ id: "t", shiftId: "A", nozzleId: "hsd3", litres: "5", measured: "5.25", version: 1 }],
        nozzlePeople: [{ id: "p", shiftId: "A", nozzleId: "hsd3", staffId: "ramesh" }],
      },
    );
    const sales = whoSoldWhat(setup, d, day(), [{ id: "ramesh", name: "Ramesh" }]);
    expect(sales).toHaveLength(1);
    expect(sales[0].shift).toBe("A");
    const [ramesh, nobody] = sales[0].people;
    expect(ramesh.name).toBe("Ramesh");
    expect(ramesh.litres.HSD?.toFixed(2)).toBe("95.00"); // 100 − 5 tested
    expect(ramesh.rupees?.toFixed(2)).toBe("9665.30"); // 95 × 101.74
    expect(nobody.name).toBe("Nobody picked");
    expect(nobody.litres.HSD?.toFixed(2)).toBe("40.00");
    // The 5 L measure goes to the engine as measuredLitres.
    expect(shiftInputs(setup, d)[0].tests).toEqual([{ nozzleId: "hsd3", litres: "5", measuredLitres: "5.25" }]);
    // No one picked on any nozzle: nothing to show.
    expect(whoSoldWhat(setup, data(d.lines), day(), [])).toEqual([]);
  });

  it("is done when every in-use nozzle has both readings and someone is ticked", () => {
    const lines = [
      line("A", "hsd3", { opening: "1000", closing: "1100" }),
      line("A", "hsd4", { opening: "2000", closing: "2050" }),
      line("A", "ms3", { opening: "500" }),
    ];
    const shift = shifts[0];
    expect(shiftProgress(shift, setup, data(lines))).toMatchObject({ typedCount: 2, total: 3, done: false, started: true });
    expect(shiftProgress(shift, setup, data(lines), { "A:ms3": "520" })).toMatchObject({ typedCount: 3, people: 0, done: false });
    // A closing below the opening (H1) is not "typed": the shift can't look done with it.
    expect(shiftProgress(shift, setup, data(lines), { "A:ms3": "5" }).typedCount).toBe(2);
    // A first opening typed on screen (not saved yet) counts too.
    const noOpening = [lines[0], lines[1], line("A", "ms3", { hasPrevious: false })];
    expect(shiftProgress(shift, setup, data(noOpening), { "open:A:ms3": "500", "A:ms3": "520" }).typedCount).toBe(3);
    const withPeople = data(lines, { attendants: [{ id: "x", shiftId: "A", staffId: "s" }] });
    expect(shiftProgress(shift, setup, withPeople, { "A:ms3": "520" }).done).toBe(true);
  });

});

describe("tanker (slice 4c)", () => {
  const receipt = (id: string, over: Partial<Receipt> = {}): Receipt => ({
    id,
    dayId: "d",
    businessDate: "2026-10-01",
    vehicleNo: "OD02CD9087",
    invoiceNo: null,
    invoiceDate: null,
    invoiceAmount: null,
    lines: [
      { id: `${id}-h`, product: "HSD", tankId: "hsd", orderedLitres: "14000.00", shortLitres: "28.00", pricePerLitre: "99.14", marginPerLitre: "2.60", dipBeforeCm: null, dipAfterCm: null, chambers: [] },
      { id: `${id}-m`, product: "MS", tankId: "ms", orderedLitres: "4000.00", shortLitres: "20.00", pricePerLitre: null, marginPerLitre: null, dipBeforeCm: null, dipAfterCm: null, chambers: [] },
    ],
    ...over,
  });

  it("feeds the engine: received = ordered − short, and S6 when the short is more than usual", () => {
    const result = evaluate(setup, day(), [], [], tankerInputs([receipt("t1")]));
    expect(result.tankers[0].lines.map((l) => l.receivedNetLitres.toFixed(2))).toEqual(["13972.00", "3980.00"]);
    expect(result.tankers[0].toPay).toBeNull(); // petrol has no price yet
    expect(result.flags.map((f) => `${f.code}:${f.where?.product}`)).toEqual(["S6:MS"]);
  });

  it("prefills price and margin from the last tanker of each fuel, never from the one being edited", () => {
    const newer = receipt("t2");
    const older = receipt("t1", {
      lines: [{ id: "x", product: "MS", tankId: "ms", orderedLitres: "4000", shortLitres: "0", pricePerLitre: "96.10", marginPerLitre: "4.90", dipBeforeCm: null, dipAfterCm: null, chambers: [] }],
    });
    expect(lastPrices([newer, older])).toEqual({ HSD: { price: "99.14", margin: "2.60" }, MS: { price: "96.10", margin: "4.90" } });
    expect(lastPrices([newer, older], "t2")).toEqual({ MS: { price: "96.10", margin: "4.90" } });
  });
});

describe("sales (slice 4d)", () => {
  const shiftA = { id: "A", code: "A", startsAt: "2026-10-01T00:30:00Z", endsAt: "2026-10-01T08:30:00Z", openingCash: null, salesDoneAt: null };
  const salesSetup: SalesSetup = {
    types: [
      { id: "cash", name: "Cash", kind: "CASH" },
      { id: "xp", name: "XtraPower", kind: "OTHER" },
      { id: "bank", name: "Bank transfer", kind: "OTHER" },
      { id: "credit", name: "Credit", kind: "CREDIT" },
    ],
    notes: [
      { id: "n500", value: "500.00" },
      { id: "n200", value: "200.00" },
    ],
    customers: [
      { id: "dord", name: "Dord Logistics", isActive: true, uses: 0 },
      { id: "maa", name: "Maa Bhawani Roadlines", isActive: true, uses: 0 },
    ],
  };
  // MS 100 L at ₹110.07 = ₹11,007 should have.
  const shiftData: ShiftData = {
    shifts: [shiftA],
    lines: [
      { shiftId: "A", nozzleId: "ms3", readingId: "r", version: 1, opening: "500", openingTyped: true, closing: "600", meterChange: "NONE", hasPrevious: false, previousClosing: null },
    ],
    attendants: [],
    tests: [],
  };
  const sales = (over: Partial<SalesData> = {}): SalesData => ({
    // Cash 10 × ₹500 + 5 × ₹200 + ₹7 coins = ₹6,007; XtraPower ₹8,000 of which ₹3,000 is Dord's dues.
    payments: [
      { id: "p1", shiftId: "A", typeId: "cash", amount: null, coins: "7" },
      { id: "p2", shiftId: "A", typeId: "xp", amount: "8000", coins: null },
    ],
    counts: [
      { id: "c1", shiftId: "A", noteId: "n500", count: 10 },
      { id: "c2", shiftId: "A", noteId: "n200", count: 5 },
    ],
    slips: [],
    customerPayments: [
      { id: "cp1", shiftId: "A", customerId: "dord", typeId: "xp", amount: "3000" },
      { id: "cp2", shiftId: null, customerId: "maa", typeId: "bank", amount: "50000" },
    ],
    money: [{ shiftId: "A", openingCash: "0" }],
    ...over,
  });

  const run = (data: SalesData, d = day()) => {
    const bundle = { setup: salesSetup, data };
    return evaluate(setup, d, [], shiftInputs(setup, shiftData, {}, bundle), [], customerPaymentInputs(shiftData.shifts, bundle));
  };

  it("works out Received the engine's way: cash notes + coins, XtraPower, less dues held in it; bank dues untouched (D47)", () => {
    const m = run(sales()).shifts[0];
    expect(m.shouldHave.toFixed(2)).toBe("11007.00");
    expect(m.receivedParts.cashCounted.toFixed(2)).toBe("6007.00");
    expect(m.receivedParts.customerPaymentsTakenOff.toFixed(2)).toBe("3000.00");
    expect(m.received.toFixed(2)).toBe("11007.00");
    expect(m.difference.isZero()).toBe(true);
  });

  it("takes off the drawer cash at the start (the database's D46 value, or the typed one)", () => {
    expect(run(sales({ money: [{ shiftId: "A", openingCash: "1000" }] })).shifts[0].difference.toFixed(2)).toBe("-1000.00");
  });

  it("works nothing out until the cash is counted", () => {
    expect(run(sales({ payments: [], counts: [] })).shifts).toEqual([]);
  });

  it("gives bank-transfer dues no shift", () => {
    const cps = customerPaymentInputs(shiftData.shifts, { setup: salesSetup, data: sales() });
    expect(cps).toEqual([
      { customer: "Dord Logistics", rupees: "3000", method: "XtraPower", shift: "A" },
      { customer: "Maa Bhawani Roadlines", rupees: "50000", method: "Bank transfer" },
    ]);
  });

});

describe("margin with the price (D64)", () => {
  it("uses the price row in force on the day, with the owner's margin", () => {
    expect(priceRowFor(setup, "HSD", "2026-10-01")).toMatchObject({ id: "p2", margin: "2.60" });
    expect(priceRowFor(setup, "MS", "2026-10-01")?.margin).toBeNull();
    expect(priceRowFor(setup, "HSD", "2026-09-01")).toBeNull();
    const later = { ...setup, priceRows: [...setup.priceRows, { id: "p3", product: "HSD" as const, perLitre: "102.00", startsOn: "2026-10-01", margin: null }] };
    expect(priceRowFor(later, "HSD", "2026-10-01")?.id).toBe("p3");
    expect(priceRowFor(later, "HSD", "2026-09-30")?.id).toBe("p2");
  });
});

describe("expenses (slice 4e)", () => {
  const rows: ExpenseRow[] = [
    { id: "e1", typeId: "tiffin", description: null, amount: "450", paidFrom: "SHIFT_B", customerId: null },
    { id: "e2", typeId: "salary", description: null, amount: "18000", paidFrom: "OWNER", customerId: null },
  ];

  it("gives the engine each expense with its type's name", () => {
    expect(expenseInputs(setup, rows)).toEqual([
      { id: "e1", type: "Tiffin", rupees: "450", paidFrom: "SHIFT_B" },
      { id: "e2", type: "Salary", rupees: "18000", paidFrom: "OWNER" },
    ]);
  });

  it("totals from shift cash and by owner or bank, and says where each came from", () => {
    const t = expenseTotals(rows);
    expect([t.fromShifts.toString(), t.byOwnerOrBank.toString(), t.total.toString()]).toEqual(["450", "18000", "18450"]);
    expect(rows.map((r) => paidFromLabel(r.paidFrom))).toEqual(["From Shift B cash", "Paid by owner"]);
    expect(paidFromLabel("BANK")).toBe("Paid by bank");
  });

  it("adds drawer expenses back to that shift's money", () => {
    const withCap = { ...setup, rules: { ...setup.rules, expenseDailyCaps: { Tiffin: "300" } } };
    const result = evaluate(withCap, day(), [], [], [], [], expenseInputs(setup, rows));
    expect(result.flags.map((f) => f.code)).toContain("S9");
  });

  it("picks the shift running now for Paid from", () => {
    const shifts = (["A", "B", "C"] as const).map((code, i) => ({
      id: code,
      code,
      startsAt: new Date(Date.UTC(2026, 9, 1, 0, 30) + i * 8 * 3600_000).toISOString(),
      endsAt: new Date(Date.UTC(2026, 9, 1, 8, 30) + i * 8 * 3600_000).toISOString(),
      openingCash: null,
      salesDoneAt: null,
    }));
    expect(shiftNow(shifts, Date.UTC(2026, 9, 1, 10))).toBe("SHIFT_B");
    expect(shiftNow(shifts, Date.UTC(2026, 9, 1, 20))).toBe("SHIFT_C");
    expect(shiftNow(shifts, Date.UTC(2026, 9, 3))).toBe("SHIFT_C");
    expect(shiftNow(shifts, Date.UTC(2026, 8, 1))).toBe("SHIFT_A");
  });
});

describe("tanker finished the next day (D97)", () => {
  const receipt = (nextDay: boolean): Receipt => ({
    id: "r",
    dayId: "d0",
    businessDate: "2026-09-30",
    vehicleNo: "OD02CD9087",
    invoiceNo: null,
    invoiceDate: null,
    invoiceAmount: null,
    lines: [
      {
        id: "l",
        product: "HSD",
        tankId: "hsd",
        orderedLitres: "6000",
        shortLitres: "0",
        pricePerLitre: null,
        marginPerLitre: null,
        dipBeforeCm: null,
        dipAfterCm: null,
        chambers: [
          { litres: "4000", dipBeforeCm: "50.0", dipAfterCm: "80.0", nextDay: false },
          { litres: "2000", dipBeforeCm: "80.0", dipAfterCm: "95.0", nextDay },
        ],
      },
    ],
  });

  it("passes the next-day chambers to the engine", () => {
    expect(tankerInputs([receipt(true)])[0].lines[0].chambers?.map((c) => Boolean(c.nextDay))).toEqual([false, true]);
  });

});

describe("customerPayMethods (D111)", () => {
  it("leaves out Credit and the drawer's bank deposit", () => {
    const types = ["Cash:CASH", "Paytm:OTHER", "PhonePe:OTHER", "Bank transfer:OTHER", "Cash deposited in bank:OTHER", "Credit:CREDIT"].map((x) => {
      const [name, kind] = x.split(":");
      return { name: name!, kind: kind! };
    });
    expect(customerPayMethods(types).map((t) => t.name)).toEqual(["Cash", "Paytm", "PhonePe", "Bank transfer"]);
  });
});

describe("not settled yet (D103)", () => {
  it("applies to Paytm, PhonePe, XtraPower and cards, not cash, credit, bank transfer or bank deposit", () => {
    const yes = ["Paytm", "PhonePe", "XtraPower", "Debit card", "Credit card"].map((name) => settlesLater({ kind: "OTHER", name }));
    expect(yes.every(Boolean)).toBe(true);
    expect(settlesLater({ kind: "OTHER", name: "Bank transfer" })).toBe(false);
    expect(settlesLater({ kind: "OTHER", name: "Cash deposited in bank" })).toBe(false);
    expect(settlesLater({ kind: "CASH", name: "Cash" })).toBe(false);
    expect(settlesLater({ kind: "CREDIT", name: "Credit" })).toBe(false);
  });
});
