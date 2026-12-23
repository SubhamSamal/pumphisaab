/**
 * Developer only: the entry screens with made-up numbers, for looking at them without signing in
 * (design gate). Nothing here is real, and the buttons only move between samples.
 */

import { useRouter } from "expo-router";
import { DateStepper, ScreenBody, ScreenHeader, StepTabs, useIsWide } from "@/components/ui";
import { DEFAULT_RULES } from "@/calc";
import type { Day, DaySetup, PastSlip, SalesData, SalesSetup, ShiftData } from "@/features/day/queries";
import { shiftSteps } from "@/features/day/steps";
import { useDraftLoad } from "@/features/day/useDraft";
import { evaluateWhole, type WholeDay } from "@/features/day/useWholeDay";
import { FinishForm } from "@/features/finish/FinishForm";
import { MetersStep } from "@/features/shift/MetersStep";
import { MoneyStep } from "@/features/shift/MoneyStep";
import { ResultStep } from "@/features/shift/ResultStep";
import { SlipForm, type SlipDraft } from "@/features/slips/SlipForm";
import { TodayBody } from "@/features/today/TodayBody";
import { Decimal } from "@/lib/decimal";
import type { TypedDraft } from "@/lib/typed";

export const SAMPLE_SCREENS = ["today", "today-half", "today-late", "today-sent", "meters", "meters-half", "meters-wrong", "money", "money-short", "result", "slip", "slip-match", "slip-ready", "finish", "finish-ready", "finish-wrong-dip"] as const;

const NOZZLES = [
  ["HSD-3", "690407.87", 410],
  ["HSD-4", "1111218.79", 512.4],
  ["MS-3", "138091.42", 61.35],
  ["MS-4", "32027.26", 33.1],
] as const;
const setup: DaySetup = {
  tanks: [
    { id: "hsd", label: "HSD-1", product: "HSD", chartId: "c", isActive: true },
    { id: "ms", label: "MS-1", product: "MS", chartId: "c", isActive: true },
  ],
  nozzles: NOZZLES.map(([label]) => ({ id: label, label, product: label.startsWith("HSD") ? "HSD" : "MS", tankId: label.startsWith("HSD") ? "hsd" : "ms", inUse: true })),
  charts: { c: Array.from({ length: 22 }, (_, i) => ({ dipCm: String(i * 10), litres: String(i * 1000) })) },
  prices: [],
  priceRows: [],
  expenseTypes: [
    { id: "10000000-0000-4000-8000-000000000001", name: "Tea", defaultType: "VARIABLE", dailyCap: null, uses: 40 },
    { id: "10000000-0000-4000-8000-000000000002", name: "Fooding", defaultType: "VARIABLE", dailyCap: null, uses: 35 },
    { id: "10000000-0000-4000-8000-000000000003", name: "Tanker unloading", defaultType: "VARIABLE", dailyCap: null, uses: 9 },
    { id: "10000000-0000-4000-8000-000000000004", name: "Staff advance", defaultType: "VARIABLE", dailyCap: null, uses: 6 },
    { id: "10000000-0000-4000-8000-000000000005", name: "Bakshis", defaultType: "VARIABLE", dailyCap: null, uses: 4 },
  ],
  rules: DEFAULT_RULES,
  firstBusinessDate: "2026-10-01",
};
const day = (over: Partial<Day> = {}): Day => ({
  id: "day",
  businessDate: "2026-12-23",
  status: "DRAFT",
  isLocked: false,
  ownerOpened: false,
  prices: { HSD: "101.74", MS: "110.07" },
  noTanker: false,
  noExpenses: false,
  isMatched: null,
  submittedAt: null,
  version: 1,
  ...over,
});
const sid = (code: string) => `20000000-0000-4000-8000-00000000000${"ABC".indexOf(code) + 1}`;
const salesSetup: SalesSetup = {
  types: ["Cash", "Paytm", "PhonePe", "XtraPower", "Debit card", "Credit card", "Bank transfer", "Cash deposited in bank", "Credit"].map((name) => ({
    id: name,
    name,
    kind: name === "Cash" ? "CASH" : name === "Credit" ? "CREDIT" : "OTHER",
  })),
  notes: [],
  customers: ["Kalinga Roadways", "Mahanadi Transport and Logistics", "Sai Logistics"].map((name, i) => ({ id: name, name, isActive: true, uses: 30 - i * 10 })),
};
const staff = ["Ramesh", "Suresh", "Bikash"].map((name) => ({ id: name, name, isActive: true })) as Parameters<typeof MetersStep>[0]["staff"];

/** `meters` = closings typed per shift; `money` = short (−) or excess (+) per shift with money done. */
function sample({ meters, money = [], dips, noTanker, status, wrong }: { meters: [number, number, number]; money?: number[]; dips?: [string, string]; noTanker?: boolean; status?: Day["status"]; wrong?: boolean }): WholeDay {
  const codes = ["A", "B", "C"];
  const start = Date.UTC(2026, 11, 23, 0, 30);
  const shifts: ShiftData = {
    shifts: codes.map((code, i) => ({
      id: sid(code),
      code,
      startsAt: new Date(start + i * 8 * 3600_000).toISOString(),
      endsAt: new Date(start + (i + 1) * 8 * 3600_000).toISOString(),
      openingCash: null,
      salesDoneAt: money[i] === undefined ? null : "2026-12-23T09:00:00Z",
    })),
    lines: codes.flatMap((code, i) =>
      NOZZLES.map(([label, first, sold], k) => {
        const at = (n: number) => new Decimal(first).plus(new Decimal(sold).times(n)).toFixed(2);
        const typed = k < meters[i];
        return {
          shiftId: sid(code),
          nozzleId: label,
          readingId: typed ? `${code}${label}` : null,
          version: typed ? 1 : null,
          opening: typed ? at(i) : null,
          openingTyped: false,
          closing: typed ? (wrong && i === 0 && k === 1 ? "1111118.79" : at(i + 1)) : null,
          meterChange: "NONE" as const,
          hasPrevious: true,
          previousClosing: at(i),
        };
      }),
    ),
    attendants: codes.flatMap((code, i) => (meters[i] === NOZZLES.length ? staff.slice(0, 2).map((s) => ({ id: `${code}${s.id}`, shiftId: sid(code), staffId: s.id })) : [])),
    tests: meters[0] === NOZZLES.length ? NOZZLES.map(([label]) => ({ id: label, shiftId: sid("A"), nozzleId: label, litres: "5", measured: null, version: 1 })) : [],
    nozzlePeople: [],
  };
  const slip = (code: string, n: number, customerId: string, vehicleNo: string, rupees: string) => ({ id: `s${n}`, shiftId: sid(code), customerId, vehicleNo, slipNo: String(n), product: "HSD" as const, entryBy: "RUPEES" as const, rupees, litres: new Decimal(rupees).div("101.74").toFixed(2), rate: "101.74" });
  const data: SalesData = {
    payments: codes.flatMap((code, i) => (money[i] === undefined ? [] : [{ id: `p${code}`, shiftId: sid(code), typeId: "Paytm", amount: "33935.00", coins: null }])),
    counts: [],
    slips: [slip("A", 6299, "Kalinga Roadways", "OD19Z3404", "12000.00"), slip("A", 6300, "Mahanadi Transport and Logistics", "OD35J5781", "17000.00")],
    customerPayments: [],
    money: codes.map((code) => ({ shiftId: sid(code), openingCash: "0" })),
  };
  const tea = setup.expenseTypes[0].id;
  const parts = {
    setup,
    day: day({ noTanker: noTanker ?? false, status: status ?? "DRAFT", isMatched: status === "SUBMITTED" ? true : null }),
    readings: [
      { id: "1", tankId: "hsd", type: "OPENING" as const, dipCm: "114.8", bookStockLitres: null, version: 1 },
      { id: "2", tankId: "ms", type: "OPENING" as const, dipCm: "89.2", bookStockLitres: null, version: 1 },
      ...(dips ? dips.map((dipCm, i) => ({ id: `c${i}`, tankId: i ? "ms" : "hsd", type: "CLOSING" as const, dipCm, bookStockLitres: null, version: 1 })) : []),
    ],
    yesterday: [],
    shifts,
    receipts: [],
    fromYesterday: [],
    sales: { setup: salesSetup, data },
    expenses: money.length ? [{ id: "e1", typeId: tea, description: null, amount: "60.00", paidFrom: "SHIFT_A" as const, customerId: null }] : [],
  };
  // The cash that gives each shift the wanted result.
  money.forEach((off, i) => {
    const cash = { id: `c${i}`, shiftId: sid(codes[i]), typeId: "Cash", amount: null, coins: "0" };
    data.payments.push(cash);
    const now = evaluateWhole(parts).shifts.find((s) => s.shift === codes[i]);
    if (now) cash.coins = now.difference.negated().plus(off).toFixed(2);
  });
  const result = evaluateWhole(parts);
  return { ...parts, result, steps: shiftSteps(setup, shifts, result) };
}

const past: PastSlip[] = [
  { vehicleNo: "OD35J5781", customerId: "Mahanadi Transport and Logistics", product: "HSD", slipNo: "6300" },
  { vehicleNo: "OD19Z3404", customerId: "Kalinga Roadways", product: "HSD", slipNo: "6299" },
  { vehicleNo: "OD19G4267", customerId: "Kalinga Roadways", product: "HSD", slipNo: "6290" },
  { vehicleNo: "OD35H4267", customerId: "Mahanadi Transport and Logistics", product: "HSD", slipNo: "6281" },
];
const slipDraft = (over: Partial<SlipDraft>): SlipDraft => ({ slipId: "x", shiftCode: "B", customerId: null, vehicle: "", slipNo: "", product: "HSD", by: "RUPEES", value: "", ...over });
const nothing = () => {};

export function SampleScreen({ name }: { name: string }) {
  const router = useRouter();
  const wide = useIsWide();
  const back = () => router.replace("/gallery");
  // Like the real screens: what was typed and not sent comes back.
  const drafts = useDraftLoad<TypedDraft>(`gallery:${name}`);
  if (!drafts.loaded) return null;

  if (name.startsWith("today")) {
    const m =
      name === "today-half"
        ? sample({ meters: [4, 4, 0], money: [0] })
        : name === "today-sent"
          ? sample({ meters: [4, 4, 4], money: [0, -250, 0], status: "SUBMITTED" })
          : sample({ meters: [name === "today-late" ? 3 : 0, 0, 0] });
    return (
      <>
        <ScreenHeader title="Sample Filling Station" subtitle="Wed, 23 Dec 2026" wide={wide} />
        <ScreenBody>
          <DateStepper label="Wed, 23 Dec 2026" caption="Today" canPrevious canNext={false} />
          <TodayBody
            whole={m}
            date="2026-12-23"
            isToday
            isOwner={false}
            late={name === "today-late" ? "2026-12-22" : null}
            save={{ state: "saved", waiting: 0 }}
            onOpenDay={nothing}
            onShift={nothing}
            onFinish={nothing}
            onSlip={nothing}
            onPrices={nothing}
          />
        </ScreenBody>
      </>
    );
  }

  if (name.startsWith("meters") || name.startsWith("money")) {
    const metersTab = name.startsWith("meters");
    const m = metersTab ? sample({ meters: [name === "meters" ? 0 : name === "meters-half" ? 3 : 4, 0, 0], wrong: name === "meters-wrong" }) : sample({ meters: [4, 0, 0], money: name === "money-short" ? [-1250] : [] });
    const shift = m.shifts.shifts[0];
    const tabs = (
      <StepTabs
        tabs={[
          { value: "meters", label: "Meters", done: m.steps[0].metersDone },
          { value: "money", label: "Money", done: false },
        ]}
        value={metersTab ? "meters" : "money"}
        onChange={nothing}
      />
    );
    return (
      <>
        <ScreenHeader title="Shift A" subtitle="6 AM to 2 PM" wide={wide} onBack={back} />
        {metersTab ? (
          <MetersStep pumpId="sample" isOwner={false} setup={m.setup} day={m.day} data={m.shifts} shift={shift} staff={staff} yesterday={["Ramesh", "Suresh"]} draftKey={`gallery:${name}`} draft={drafts.draft} waiting={false} tabs={tabs} onNext={nothing} />
        ) : (
          <MoneyStep pumpId="sample" day={m} shift={{ ...shift, salesDoneAt: null }} step={m.steps[0]} draftKey={`gallery:${name}`} draft={drafts.draft} tabs={tabs} onSlip={nothing} onExpense={nothing} onMeters={nothing} onDone={nothing} />
        )}
      </>
    );
  }

  if (name === "result") {
    const r = sample({ meters: [4, 0, 0], money: [-1250] }).result.shifts[0];
    return (
      <>
        <ScreenHeader title="Shift A done" subtitle="6 AM to 2 PM" wide={wide} onBack={back} />
        <ResultStep code="A" result={r} next="B" onFix={nothing} onNext={nothing} onToday={nothing} />
      </>
    );
  }

  if (name.startsWith("slip")) {
    const m = sample({ meters: [4, 0, 0] });
    const draft =
      name === "slip-match" ? slipDraft({ vehicle: "4267" }) : name === "slip-ready" ? slipDraft({ vehicle: "OD35H4267", customerId: "Mahanadi Transport and Logistics", value: "17000" }) : null;
    return (
      <>
        <ScreenHeader title="Credit slip" wide={wide} onBack={back} />
        <SlipForm
          draftKey={`gallery:${name}`}
          draft={draft}
          pumpId="sample"
          setup={m.setup}
          day={m.day}
          shifts={m.shifts.shifts}
          startShift="B"
          salesSetup={salesSetup}
          past={past}
          note={name === "slip" ? "Slip 6300 saved in Shift B · ₹17,000" : null}
          onStartAgain={nothing}
          onSaved={nothing}
          onRemoved={nothing}
        />
      </>
    );
  }

  // Diesel sold 2,747.20 L in the sample day, petrol 263.35 L; the sample chart is 100 L a cm.
  const m =
    name === "finish"
      ? sample({ meters: [4, 4, 2], money: [0, -250] })
      : sample({ meters: [4, 4, 4], money: [0, -250, 40], dips: name === "finish-ready" ? ["87.3", "86.6"] : ["47.3", "86.6"], noTanker: true });
  return (
    <>
      <ScreenHeader title="Finish the day" subtitle="Wed, 23 Dec 2026" wide={wide} onBack={back} />
      <FinishForm pumpId="sample" whole={m} staff={staff} settlements={[]} draftKey={`gallery:${name}`} draft={drafts.draft} waiting={0} onGo={nothing} onSent={nothing} onBack={nothing} />
    </>
  );
}
