import { useMemo } from "react";
import type { DayResult } from "@/calc";
import { loadError } from "@/lib/loadError";
import { customerPaymentInputs, evaluate, expenseInputs, shiftInputs, tankDays, tankerInputs, type SalesBundle, type TypedTank } from "./model";
import { useDay, useDaySetup, useExpenses, useSalesData, useSalesSetup, useShiftData, useTankers, useTankersFromYesterday, useTankReadings } from "./queries";
import type { Day, DaySetup, ExpenseRow, Receipt, ShiftData, TankReading, TankYesterday } from "./queries";
import { shiftSteps, type ShiftStep } from "./steps";

type DayParts = {
  setup: DaySetup;
  day: Day;
  readings: TankReading[];
  yesterday: TankYesterday[];
  shifts: ShiftData;
  receipts: Receipt[];
  fromYesterday: Receipt[];
  sales: SalesBundle;
  expenses: ExpenseRow[];
};

/** The whole day through the engine. `typedDips` = dips on screen, not saved yet. */
export function evaluateWhole(d: DayParts, typedDips: Record<string, TypedTank> = {}): DayResult {
  return evaluate(
    d.setup,
    d.day,
    tankDays(d.setup, d.readings, d.yesterday, typedDips),
    shiftInputs(d.setup, d.shifts, {}, d.sales),
    tankerInputs(d.receipts),
    customerPaymentInputs(d.shifts.shifts, d.sales),
    expenseInputs(d.setup, d.expenses),
    tankerInputs(d.fromYesterday),
  );
}

/**
 * Everything saved for one day, through the engine: what Today, Slips and Finish the day show.
 * `model` is null until every part has loaded.
 */
export function useWholeDay(pumpId: string, date: string | undefined) {
  const setup = useDaySetup(pumpId);
  const day = useDay(pumpId, date);
  const tanks = useTankReadings(day.data?.id);
  const shifts = useShiftData(day.data?.id);
  const tankers = useTankers(day.data?.id);
  const salesSetup = useSalesSetup(pumpId);
  const sales = useSalesData(day.data?.id);
  const expenses = useExpenses(day.data?.id);
  const fromYesterday = useTankersFromYesterday(pumpId, date);
  const parts = [setup, day, tanks, shifts, tankers, salesSetup, sales, expenses, fromYesterday];

  const model = useMemo((): WholeDay | null => {
    if (!setup.data || !day.data || !tanks.data || !shifts.data || !tankers.data || !salesSetup.data || !sales.data || !expenses.data || !fromYesterday.data) return null;
    const bundle: SalesBundle = { setup: salesSetup.data, data: sales.data };
    const parts = {
      setup: setup.data,
      day: day.data,
      readings: tanks.data.readings,
      yesterday: tanks.data.yesterday,
      shifts: shifts.data,
      receipts: tankers.data,
      fromYesterday: fromYesterday.data,
      sales: bundle,
      expenses: expenses.data,
    };
    const result = evaluateWhole(parts);
    return { ...parts, result, steps: shiftSteps(setup.data, shifts.data, result) };
  }, [setup.data, day.data, tanks.data, shifts.data, tankers.data, salesSetup.data, sales.data, expenses.data, fromYesterday.data]);

  return {
    model,
    failed: loadError(...parts),
    loading: parts.some((p) => p.isPending),
    refetch: () => parts.forEach((p) => p.refetch()),
    /** Only the day itself (its price and result); stays the same function between renders. */
    refetchDay: day.refetch,
  };
}
export type WholeDay = DayParts & { result: DayResult; steps: ShiftStep[] };
