import { useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { Banner, Button, Card, Chip, ChipGroup, DifferenceValue, FieldHint, Fold, KeyValueRow, ListItem, RowInput, ScreenBody, StickyActionBar, Text } from "@/components/ui";
import { explainReceived } from "@/calc";
import { CASH_TO_BANK, customerPaymentInputs, evaluate, expenseInputs, shiftInputs, type SalesBundle } from "@/features/day/model";
import { useSalesDone, useSaveDrawerExpense, useSaveShiftPayment, useSetOpeningCash, type CustomerPaymentRow, type ExpenseRow, type PaidFrom, type Shift } from "@/features/day/queries";
import { drawerTypes, type ShiftStep } from "@/features/day/steps";
import { useTyped, type SendBox } from "@/features/day/useTyped";
import type { WholeDay } from "@/features/day/useWholeDay";
import { track } from "@/lib/analytics";
import { Decimal } from "@/lib/decimal";
import { fmtLitres, fmtRupees } from "@/lib/format";
import { readTypedNumber } from "@/lib/numberInput";
import type { TypedDraft } from "@/lib/typed";
import { idFrom } from "@/lib/uuid";
import { CustomerPaymentSheet } from "./CustomerPaymentSheet";
import type { ShiftResult } from "./ResultStep";

const noPaise = (v: string) => v.replace(/\.00$/, "");
const isBank = (name: string) => name.toLowerCase().includes("bank");

/** A box may be on its second or later id (see idOfBox). */
const OWN_IDS = Array.from({ length: 16 }, (_, n) => n);

export type MoneyStepProps = {
  pumpId: string;
  day: WholeDay;
  shift: Shift;
  step: ShiftStep;
  draftKey: string;
  draft: TypedDraft | null;
  tabs: React.ReactNode;
  onSlip: (id?: string) => void;
  onExpense: (p: { id?: string; typeId?: string }) => void;
  onMeters: () => void;
  /** null when the meters are still missing, so nothing could be matched. */
  onDone: (r: ShiftResult | null) => void;
};

/** Step 2 of a shift (D130, PRD F6): cash counted, Paytm, PhonePe, cards, tea and fooding, slips. Then "Shift done". */
export function MoneyStep({ pumpId, day: whole, shift, step, draftKey, draft, tabs, onSlip, onExpense, onMeters, onDone }: MoneyStepProps) {
  const { setup, day, shifts: shiftData, sales, expenses } = whole;
  const { setup: salesSetup, data } = sales;
  const savePayment = useSaveShiftPayment(pumpId, day.id);
  const saveExpense = useSaveDrawerExpense(pumpId, day.id);
  const setOpening = useSetOpeningCash(day.id);
  const done = useSalesDone(pumpId, day.id);
  const [problem, setProblem] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [paymentSheet, setPaymentSheet] = useState<CustomerPaymentRow | "new" | null>(null);

  const cashType = salesSetup.types.find((t) => t.kind === "CASH");
  const otherTypes = salesSetup.types.filter((t) => t.kind === "OTHER");
  const paidFrom = `SHIFT_${shift.code}` as PaidFrom;
  const quick = drawerTypes(setup.expenseTypes);
  const fromDrawer = expenses.filter((e) => e.paidFrom === paidFrom);
  // The row a tea or fooding box stands for: its own, or the only one typed another way.
  const rowOfBox = (typeId: string): ExpenseRow | undefined => {
    const rows = fromDrawer.filter((e) => e.typeId === typeId && !e.description);
    return rows.find((e) => OWN_IDS.some((n) => e.id === idFrom(shift.id, typeId, n))) ?? (rows.length === 1 ? rows[0] : undefined);
  };
  // Its own id, unless that row was moved elsewhere (say, to "Owner paid"): then the next free one.
  const idOfBox = (typeId: string): string => {
    const own = rowOfBox(typeId)?.id;
    if (own) return own;
    let n = 0;
    while (expenses.some((e) => e.id === idFrom(shift.id, typeId, n))) n += 1;
    return idFrom(shift.id, typeId, n);
  };
  const boxRows = quick.map((t) => rowOfBox(t.id)?.id);
  const otherExpenses = fromDrawer.filter((e) => !boxRows.includes(e.id));

  const paymentOf = (typeId?: string) => data.payments.find((p) => p.shiftId === shift.id && p.typeId === typeId);
  // Cash is one total (owner, 09 Oct). Old shifts counted note by note show their total.
  const savedCash = (() => {
    const row = paymentOf(cashType?.id);
    const notes = data.counts.filter((c) => c.shiftId === shift.id && c.count > 0);
    if (notes.length === 0) return row?.coins ? noPaise(row.coins) : "";
    const total = notes.reduce((t, c) => t.plus(new Decimal(salesSetup.notes.find((n) => n.id === c.noteId)?.value ?? "0").times(c.count)), new Decimal(row?.coins ?? "0"));
    return noPaise(total.toFixed(2));
  })();
  const saved: Record<string, string> = {
    cash: savedCash,
    opening: shift.openingCash ? noPaise(shift.openingCash) : "",
    ...Object.fromEntries(otherTypes.map((t) => [`pay:${t.id}`, noPaise(paymentOf(t.id)?.amount ?? "")])),
    ...Object.fromEntries(quick.map((t) => [`exp:${t.id}`, noPaise(rowOfBox(t.id)?.amount ?? "")])),
  };

  const send: SendBox = (box, value, { failed }) => {
    const r = readTypedNumber(value, 2);
    if (r.kind === "bad") return false;
    const number = r.kind === "ok" ? r.value : null;
    const [kind, id] = box.split(":");
    setProblem(null);
    const then = {
      onSuccess: () => track("field_autosaved", { section: "sales" }),
      onError: (e: Error) => {
        track("draft_save_failed", { section: "sales" });
        failed();
        setProblem(e.message);
      },
    };
    if (kind === "cash" && cashType) savePayment.mutate({ shiftId: shift.id, typeId: cashType.id, coins: number }, then);
    if (kind === "pay") savePayment.mutate({ shiftId: shift.id, typeId: id, amount: number }, then);
    if (kind === "opening") setOpening.mutate({ shiftId: shift.id, value: number }, then);
    if (kind === "exp") {
      const amount = number && !new Decimal(number).isZero() ? number : null;
      saveExpense.mutate({ id: idOfBox(id), typeId: id, paidFrom, amount }, then);
    }
    return true;
  };
  const boxes = useTyped(draftKey, draft, saved, send);
  const num = (box: string) => {
    const r = readTypedNumber(boxes.value(box), 2);
    return r.kind === "ok" ? r.value : null;
  };
  const badBox = Object.keys(saved).some((b) => readTypedNumber(boxes.value(b), 2).kind === "bad");
  const cash = num("cash");
  const openingTyped = num("opening");

  // The engine sees what's saved with what's typed laid on top, so Received moves as you type.
  const bundle: SalesBundle = {
    setup: salesSetup,
    data: {
      ...data,
      payments: [
        ...data.payments.filter((p) => p.shiftId !== shift.id),
        ...(cash !== null && cashType ? [{ id: "typed-cash", shiftId: shift.id, typeId: cashType.id, amount: null, coins: cash }] : []),
        ...otherTypes.flatMap((t) => {
          const amount = num(`pay:${t.id}`);
          return amount === null ? [] : [{ id: `typed-${t.id}`, shiftId: shift.id, typeId: t.id, amount, coins: null }];
        }),
      ],
      counts: data.counts.filter((c) => c.shiftId !== shift.id),
    },
  };
  const typedExpenses = [
    ...expenses.filter((e) => !boxRows.includes(e.id)),
    ...quick.flatMap((t): ExpenseRow[] => {
      const amount = num(`exp:${t.id}`);
      return amount === null ? [] : [{ id: `typed-${t.id}`, typeId: t.id, description: null, amount, paidFrom, customerId: null }];
    }),
  ];
  const withOpening = { ...shiftData, shifts: shiftData.shifts.map((s) => (s.id === shift.id ? { ...s, openingCash: openingTyped } : s)) };
  const result = evaluate(setup, day, [], shiftInputs(setup, withOpening, {}, bundle), [], customerPaymentInputs(shiftData.shifts, bundle), expenseInputs(setup, typedExpenses));
  const money = result.shifts.find((s) => s.shift === shift.code) ?? null;
  const metersIn = step.saved === step.total;
  const h9 = result.hardErrors.filter((e) => e.code === "H9" && e.where?.shift === shift.code);
  const noPrice = result.hardErrors.filter((e) => e.code === "H6");

  const before = shiftData.shifts[shiftData.shifts.findIndex((s) => s.id === shift.id) - 1];
  const autoOpening = data.money.find((m) => m.shiftId === shift.id)?.openingCash ?? "0";
  const slips = data.slips.filter((x) => x.shiftId === shift.id);
  const slipTotal = slips.reduce((s, x) => s.plus(x.rupees), new Decimal(0));
  // This shift's payments, plus the day's bank ones (they belong to no shift, D47).
  const payments = data.customerPayments.filter((p) => p.shiftId === shift.id || p.shiftId === null);
  const customerName = (id: string) => salesSetup.customers.find((c) => c.id === id)?.name ?? "";
  const typeName = (id: string) => salesSetup.types.find((t) => t.id === id)?.name ?? "";
  const expenseName = (e: ExpenseRow) => e.description ?? setup.expenseTypes.find((t) => t.id === e.typeId)?.name ?? "Expense";
  const oftenUsed = [...setup.expenseTypes]
    .filter((t) => t.uses > 0 && !quick.some((q) => q.id === t.id))
    .sort((a, b) => b.uses - a.uses)
    .slice(0, 3);

  // "Next" on the keyboard goes down the boxes in sight.
  const mainTypes = otherTypes.filter((t) => !isBank(t.name));
  const foldedTypes = otherTypes.filter((t) => isBank(t.name));
  const order = ["cash", ...mainTypes.map((t) => `pay:${t.id}`), ...quick.map((t) => `exp:${t.id}`)];
  const refs = useRef<Record<string, TextInput | null>>({});
  const rupeeBox = (box: string, label: string, sub?: string, error?: string) => {
    const r = readTypedNumber(boxes.value(box), 2);
    const i = order.indexOf(box);
    const last = i === -1 || i === order.length - 1;
    return (
      <RowInput
        key={box}
        label={label}
        sub={sub}
        unit="₹"
        value={boxes.value(box)}
        onChangeText={(v) => boxes.set(box, v)}
        onFocus={() => boxes.enter(box)}
        onBlur={() => boxes.leave(box)}
        error={r.kind === "bad" ? r.message : error}
        returnKeyType={last ? "done" : "next"}
        onSubmitEditing={last ? undefined : () => refs.current[order[i + 1]]?.focus()}
        inputRef={(el) => {
          refs.current[box] = el;
        }}
      />
    );
  };

  const finish = () => {
    setTried(true);
    if (!cashType || cash === null) return refs.current.cash?.focus();
    if (badBox) return;
    boxes.flushAll();
    done.mutate(
      {
        shiftId: shift.id,
        cashTypeId: cashType.id,
        cash: boxes.touched("cash") ? cash : null,
        others: otherTypes.filter((t) => boxes.touched(`pay:${t.id}`)).map((t) => ({ typeId: t.id, amount: num(`pay:${t.id}`) ?? "0" })),
        emptyTypeIds: otherTypes.filter((t) => !boxes.touched(`pay:${t.id}`)).map((t) => t.id),
        at: shift.salesDoneAt ?? new Date().toISOString(),
      },
      {
        onError: (e) => setProblem(e.message),
        onSuccess: () => {
          track("sales_done_tapped", { shift: shift.code, autofilled_types: otherTypes.filter((t) => num(`pay:${t.id}`) === null).length });
          onDone(money && metersIn ? { shouldHave: money.shouldHave, received: money.received, difference: money.difference, withinLimit: money.withinLimit, litres: money.litres } : null);
        },
      },
    );
  };

  return (
    <>
      <ScreenBody
        sticky={
          <StickyActionBar
            note={
              <View className="flex-row flex-wrap items-center justify-between gap-8">
                {money ? (
                  <Text variant="body" weight="600">{`Received ${fmtRupees(money.received)}`}</Text>
                ) : (
                  <Text variant="label" tone="secondary">
                    {cash === null ? "Type the cash first" : "Price missing"}
                  </Text>
                )}
                {!metersIn ? (
                  <Text variant="label" tone="warning">
                    {`${step.total - step.saved} meter${step.total - step.saved === 1 ? "" : "s"} left`}
                  </Text>
                ) : money ? (
                  <DifferenceValue value={money.difference} unit="rupees" look="inline" withinLimit={money.withinLimit} />
                ) : null}
              </View>
            }
          >
            <Button label={`Shift ${shift.code} done`} variant={cash !== null && !badBox ? "primary" : "secondary"} loading={done.isPending} onPress={finish} />
          </StickyActionBar>
        }
      >
        {tabs}
        {problem ? <Banner tone="danger" title={problem} /> : null}
        {noPrice.map((e) => (
          <Banner key={e.message} tone="warning" title={e.message} />
        ))}
        {!metersIn ? (
          <Banner tone="info" title={`${step.saved} of ${step.total} meters typed`} action={<Button label="Type the meters" size="M" variant="secondary" onPress={onMeters} />}>
            You can type the money now. Matched or short shows once all the meters are in.
          </Banner>
        ) : null}

        <View>
          {rupeeBox("cash", "Cash in the drawer", "Notes and coins, all of it", tried && cash === null ? "Type the cash you counted. If none, type 0." : undefined)}
          {mainTypes.map((t) => rupeeBox(`pay:${t.id}`, t.name))}
        </View>

        <View>
          <Text variant="heading">Paid out of the drawer</Text>
          {quick.map((t) => rupeeBox(`exp:${t.id}`, t.name))}
          {otherExpenses.map((e) => (
            <ListItem key={e.id} title={expenseName(e)} right={fmtRupees(e.amount)} onPress={() => onExpense({ id: e.id })} />
          ))}
          <View className="pt-12">
            <ChipGroup>
              {oftenUsed.map((t) => (
                <Chip key={t.id} label={`+ ${t.name}`} onPress={() => onExpense({ typeId: t.id })} />
              ))}
              <Chip label="+ Other expense" onPress={() => onExpense({})} />
            </ChipGroup>
          </View>
        </View>

        <Card>
          <View className="flex-row items-center justify-between gap-12">
            <View className="min-w-0 flex-1">
              <Text variant="heading">{`${slips.length} credit slip${slips.length === 1 ? "" : "s"}`}</Text>
              <Text variant="label" weight="400" tone="secondary">{`In Shift ${shift.code}`}</Text>
            </View>
            <Text variant="heading">{fmtRupees(slipTotal)}</Text>
          </View>
          {h9.map((e) => (
            <Banner key={e.message} tone="danger" title={e.message} />
          ))}
          <Button label="Credit slip" icon="plus" size="M" variant="secondary" onPress={() => onSlip()} />
          {slips.length ? (
            <Fold label="See or fix the slips">
              <View>
                {slips.map((x) => (
                  <ListItem
                    key={x.id}
                    title={customerName(x.customerId)}
                    detail={`${x.vehicleNo} · Slip ${x.slipNo} · ${x.product} ${fmtLitres(x.litres)}`}
                    slashedZeroDetail
                    right={fmtRupees(x.rupees)}
                    onPress={() => onSlip(x.id)}
                  />
                ))}
              </View>
            </Fold>
          ) : null}
        </Card>

        <View>
          {payments.map((p) => (
            <ListItem
              key={p.id}
              title={`${customerName(p.customerId)} paid old dues`}
              detail={p.shiftId ? typeName(p.typeId) : `${typeName(p.typeId)} · not in any shift`}
              right={fmtRupees(p.amount)}
              onPress={() => setPaymentSheet(p)}
            />
          ))}
          <Button label="Customer paid old dues" icon="plus" size="M" variant="ghost" onPress={() => setPaymentSheet("new")} />
        </View>

        <Fold label={`More: ${foldedTypes.length ? "bank transfer, cash put in the bank, " : ""}cash at start`} startOpen={foldedTypes.some((t) => new Decimal(num(`pay:${t.id}`) ?? "0").gt(0))}>
          <View>
            {foldedTypes.map((t) => rupeeBox(`pay:${t.id}`, t.name === CASH_TO_BANK ? "Cash put in the bank" : t.name))}
            {rupeeBox("opening", "Cash at start", `Leave empty to use ${before ? `Shift ${before.code}` : "last night"}'s count, ${fmtRupees(autoOpening)}`)}
          </View>
        </Fold>

        {money && metersIn ? (
          <Fold label="How Received is worked out">
            <Card tone="summary">
              <KeyValueRow label="Should have (by meters)" value={fmtRupees(money.shouldHave, "input")} />
              {explainReceived(money).map((l) => (
                <KeyValueRow key={l.label} label={l.label} value={l.amount} indent />
              ))}
              <KeyValueRow label="Received" big value={fmtRupees(money.received, "input")} />
            </Card>
          </Fold>
        ) : null}
        {shift.salesDoneAt ? <FieldHint>This shift is done. You can still fix a number.</FieldHint> : null}
      </ScreenBody>

      <CustomerPaymentSheet pumpId={pumpId} dayId={day.id} shift={shift} salesSetup={salesSetup} editing={paymentSheet} locked={false} onClose={() => setPaymentSheet(null)} />
    </>
  );
}
