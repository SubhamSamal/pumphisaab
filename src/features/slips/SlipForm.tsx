import { useState } from "react";
import { Pressable, View } from "react-native";
import { Banner, BottomSheet, Button, FieldLabel, NumericInput, ScreenBody, SegmentedControl, StickyActionBar, Text, TextField, Toast } from "@/components/ui";
import { slipAmounts, type Product } from "@/calc";
import { CustomerPicker } from "@/features/day/CustomerPicker";
import { useDeleteSlip, useSaveSlip, type CreditSale, type Day, type DaySetup, type PastSlip, type SalesSetup, type Shift } from "@/features/day/queries";
import { FUEL_WORD, nextSlipNo, vehicleMatches } from "@/features/day/steps";
import { useKeepDraft } from "@/features/day/useDraft";
import { track } from "@/lib/analytics";
import { Decimal } from "@/lib/decimal";
import { fmtLitres, fmtRupees } from "@/lib/format";
import { readTypedNumber } from "@/lib/numberInput";
import { formSaveError } from "@/lib/outbox";
import { newId } from "@/lib/uuid";

const VEHICLE = /^[A-Z0-9]{4,12}$/;

/** slipNo "" = nobody typed one: the next number in the book is used. */
export type SlipDraft = { slipId: string; shiftCode: string; customerId: string | null; vehicle: string; slipNo: string; product: Product; by: "RUPEES" | "LITRES"; value: string };

export type SlipFormProps = {
  draftKey: string;
  draft: SlipDraft | null;
  pumpId: string;
  setup: DaySetup;
  day: Day;
  shifts: Shift[];
  startShift: string;
  salesSetup: SalesSetup;
  past: PastSlip[];
  existing?: CreditSale;
  /** "Slip 6300 saved in Shift C · ₹17,000" from the slip before. */
  note?: string | null;
  onHideNote?: () => void;
  onStartAgain: () => void;
  onSaved: (slip: PastSlip, shiftCode: string, note: string) => void;
  onRemoved: () => void;
};

/**
 * One credit slip (D130, PRD F7, D27): the last 4 digits find the vehicle and its company, then the
 * rupees. Fuel, slip number and shift are filled and stay in sight. Nothing is guessed about the
 * company until the vehicle matches.
 */
export function SlipForm({ draftKey, draft, pumpId, setup, day, shifts, startShift, salesSetup, past, existing, note, onHideNote, onStartAgain, onSaved, onRemoved }: SlipFormProps) {
  const save = useSaveSlip(pumpId, day.id);
  const remove = useDeleteSlip(day.id);
  // The slip as saved (or empty); a draft from the phone goes on top of it.
  const [base] = useState<SlipDraft>(() => ({
    slipId: existing?.id ?? newId(),
    shiftCode: startShift,
    customerId: existing?.customerId ?? null,
    vehicle: existing?.vehicleNo ?? "",
    slipNo: existing?.slipNo ?? "",
    product: existing?.product ?? "HSD",
    by: existing?.entryBy ?? "RUPEES",
    value: existing ? (existing.entryBy === "RUPEES" ? existing.rupees : existing.litres) : "",
  }));
  const [restored] = useState(Boolean(draft));
  const [f, setF] = useState<SlipDraft>(draft ?? base);
  const change = (c: Partial<SlipDraft>) => setF((x) => ({ ...x, ...c }));
  const discardDraft = useKeepDraft<SlipDraft>(draftKey, f, base);
  const [tried, setTried] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const fuels = [...new Set(setup.tanks.filter((t) => t.isActive).map((t) => t.product))].sort((a, b) => (a === b ? 0 : a === "HSD" ? -1 : 1));
  const matches = f.customerId ? [] : vehicleMatches(past, f.vehicle);
  const companyOf = (id: string) => salesSetup.customers.find((c) => c.id === id)?.name ?? "";
  const slipNo = f.slipNo || (existing ? "" : nextSlipNo(past, f.customerId));
  const shift = shifts.find((s) => s.code === f.shiftCode);

  const rate = day.prices[f.product];
  const v = readTypedNumber(f.value, 2);
  const amounts =
    rate && v.kind === "ok" && new Decimal(v.value).gt(0)
      ? slipAmounts(
          { slipNo, customer: "", vehicleNo: f.vehicle, product: f.product, entry: f.by === "RUPEES" ? { by: "rupees", rupees: v.value } : { by: "litres", litres: v.value } },
          new Decimal(rate),
          setup.rules,
        )
      : null;
  const word = f.by === "RUPEES" ? "rupees" : "litres";
  const vehicleOk = VEHICLE.test(f.vehicle);
  const left = [...(vehicleOk ? [] : ["vehicle"]), ...(f.customerId ? [] : ["company"]), ...(amounts ? [] : [word]), ...(slipNo.trim() ? [] : ["slip number"])];

  const pickVehicle = (p: PastSlip) => change({ vehicle: p.vehicleNo, customerId: p.customerId, product: p.product });
  const typeVehicle = (vehicle: string) => {
    // The whole number of a known vehicle fills its company too; any other change un-picks it.
    const known = past.find((p) => p.vehicleNo === vehicle);
    change({ vehicle, ...(known ? { customerId: known.customerId, product: known.product } : past.some((p) => p.vehicleNo === f.vehicle) ? { customerId: null } : {}) });
  };

  const submit = () => {
    setTried(true);
    if (left.length || !shift || !f.customerId || v.kind !== "ok" || !amounts) return;
    const customerId = f.customerId;
    // Keep the number shown: if the reply is lost and Save is tapped again, it must be the same slip.
    change({ slipNo });
    save.mutate(
      { id: f.slipId, shiftId: shift.id, customerId, vehicleNo: f.vehicle, slipNo, product: f.product, entryBy: f.by, value: v.value },
      {
        onSuccess: () => {
          if (!existing) track("credit_sale_added", { shift: f.shiftCode, product: f.product, entry_by: f.by });
          discardDraft();
          onSaved({ vehicleNo: f.vehicle, customerId, product: f.product, slipNo }, f.shiftCode, `Slip ${slipNo} saved in Shift ${f.shiftCode} · ${fmtRupees(amounts.rupees)}`);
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
              left.length ? (
                <Text variant="label" tone={tried ? "danger" : "secondary"}>
                  {`Left: ${left.join(", ")}`}
                </Text>
              ) : undefined
            }
          >
            <Button label={existing ? "Save slip" : "Save, next slip"} variant={left.length ? "secondary" : "primary"} loading={save.isPending} onPress={submit} />
          </StickyActionBar>
        }
      >
        {note ? <Toast message={note} onDismiss={onHideNote} /> : null}
        {restored ? (
          <Banner tone="info" icon="edit" title="Brought back what you typed" action={<Button label="Start again" size="M" variant="secondary" onPress={onStartAgain} />}>
            Not saved yet.
          </Banner>
        ) : null}
        {!rate ? <Banner tone="warning" title={`No ${FUEL_WORD[f.product].toLowerCase()} price is set`}>Ask the owner to add it in Profile › Fuel prices.</Banner> : null}
        {save.error ? <Banner tone="danger" title={formSaveError(save.error.message)} /> : null}

        <View className="gap-8">
          <TextField
            label="Vehicle number, last 4 digits"
            value={f.vehicle}
            onChangeText={typeVehicle}
            vehicle
            autoFocus={!existing && !restored}
            placeholder="e.g. 4267"
            error={tried && !vehicleOk ? "Type at least the last 4 digits." : undefined}
          />
          {matches.length ? (
            <View className="overflow-hidden rounded-sm border-1.5 border-border bg-bg">
              {matches.map((p, i) => (
                <Pressable
                  key={p.vehicleNo}
                  onPress={() => pickVehicle(p)}
                  accessibilityRole="button"
                  accessibilityLabel={`${p.vehicleNo}, ${companyOf(p.customerId)}`}
                  className={`min-h-[56px] justify-center px-12 py-8 active:bg-surface ${i < matches.length - 1 ? "border-b border-border" : ""}`}
                >
                  <Text variant="body" weight="600" slashedZero>
                    {p.vehicleNo}
                  </Text>
                  <Text variant="label" weight="400" tone="secondary">
                    {companyOf(p.customerId)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        {vehicleOk || f.customerId ? (
          <CustomerPicker
            pumpId={pumpId}
            customers={salesSetup.customers}
            value={f.customerId}
            onChange={(customerId) => change({ customerId })}
            byDefault={matches.length ? 0 : 3}
            error={tried && !f.customerId ? "Pick the company, or add it." : undefined}
          />
        ) : null}

        <View className="gap-8">
          <NumericInput
            label={f.by === "RUPEES" ? "Rupees on the slip" : "Litres on the slip"}
            value={f.value}
            onChangeText={(value) => change({ value })}
            unit={f.by === "RUPEES" ? "₹" : "L"}
            returnKeyType="done"
            error={v.kind === "bad" ? v.message : tried && !amounts && rate ? `Type the ${word} on the slip.` : undefined}
          />
          <View className="flex-row flex-wrap items-center justify-between gap-8">
            <Text variant="body" weight="600" tone="secondary" className="min-w-0 flex-1">
              {amounts ? `= ${f.by === "RUPEES" ? fmtLitres(amounts.litres) : fmtRupees(amounts.rupees, "input")} ${FUEL_WORD[f.product].toLowerCase()}` : ""}
            </Text>
            <Button
              label={f.by === "RUPEES" ? "Type litres instead" : "Type rupees instead"}
              size="M"
              variant="ghost"
              onPress={() => change({ by: f.by === "RUPEES" ? "LITRES" : "RUPEES", value: "" })}
            />
          </View>
          <SegmentedControl options={fuels.map((p) => ({ value: p, label: FUEL_WORD[p] }))} value={f.product} onChange={(product) => change({ product })} />
        </View>

        <View className="flex-row items-start gap-12">
          <View className="min-w-0 flex-1">
            <TextField label="Slip number" value={slipNo} onChangeText={(t) => change({ slipNo: t })} placeholder="e.g. 4471" error={tried && !slipNo.trim() ? "Type the slip number." : undefined} />
          </View>
          <View className="min-w-0 flex-1 gap-4">
            <FieldLabel>Shift</FieldLabel>
            <SegmentedControl options={shifts.map((s) => ({ value: s.code, label: s.code }))} value={f.shiftCode} onChange={(shiftCode) => change({ shiftCode })} />
          </View>
        </View>
        {existing ? <Button label="Remove this slip" variant="ghost" onPress={() => setConfirmRemove(true)} /> : null}
      </ScreenBody>

      <BottomSheet visible={confirmRemove} onClose={() => setConfirmRemove(false)}>
        <Text variant="heading">{`Remove slip ${slipNo}?`}</Text>
        <Text variant="body" tone="secondary">
          Only if it was added by mistake. The change is kept in the history.
        </Text>
        {remove.error ? <Banner tone="danger" title={remove.error.message} /> : null}
        <Button
          label="Remove slip"
          variant="destructive"
          loading={remove.isPending}
          onPress={() => existing && remove.mutate(existing.id, { onSuccess: () => (discardDraft(), setConfirmRemove(false), onRemoved()) })}
        />
        <Button label="Keep it" variant="secondary" onPress={() => setConfirmRemove(false)} />
      </BottomSheet>
    </>
  );
}
