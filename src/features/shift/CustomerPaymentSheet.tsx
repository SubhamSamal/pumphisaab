import { useState } from "react";
import { Banner, BottomSheet, Button, FieldHint, NumericInput, SelectField, Text } from "@/components/ui";
import { CustomerPicker } from "@/features/day/CustomerPicker";
import { customerPayMethods } from "@/features/day/model";
import { useDeleteCustomerPayment, useSaveCustomerPayment, type CustomerPaymentRow, type SalesSetup, type Shift } from "@/features/day/queries";
import { Decimal } from "@/lib/decimal";
import { readTypedNumber } from "@/lib/numberInput";
import { newId } from "@/lib/uuid";

/** Add or fix a payment from a customer (D29, D47). Bank transfer → no shift. */
export function CustomerPaymentSheet({
  pumpId,
  dayId,
  shift,
  salesSetup,
  editing,
  locked,
  onClose,
}: {
  pumpId: string;
  dayId: string;
  shift: Shift;
  salesSetup: SalesSetup;
  editing: CustomerPaymentRow | "new" | null;
  locked: boolean;
  onClose: () => void;
}) {
  const save = useSaveCustomerPayment(pumpId, dayId);
  const remove = useDeleteCustomerPayment(dayId);
  const methods = customerPayMethods(salesSetup.types);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [typeId, setTypeId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [last, setLast] = useState<typeof editing>(null);
  if (editing !== last) {
    setLast(editing);
    const e = editing && editing !== "new" ? editing : null;
    setCustomerId(e?.customerId ?? null);
    setTypeId(e?.typeId ?? null);
    setAmount(e?.amount ?? "");
  }
  const close = () => {
    save.reset();
    remove.reset();
    onClose();
  };
  const a = readTypedNumber(amount, 2);
  const isBank = salesSetup.types.find((t) => t.id === typeId)?.name.toLowerCase().includes("bank") ?? false;
  const ok = customerId && typeId && a.kind === "ok" && new Decimal(a.value).gt(0);
  const existing = editing && editing !== "new" ? editing : null;

  return (
    <BottomSheet visible={editing !== null} onClose={close}>
      <Text variant="heading">{existing ? "Payment from customer" : "Add payment from customer"}</Text>
      <CustomerPicker pumpId={pumpId} customers={salesSetup.customers} value={customerId} onChange={setCustomerId} disabled={locked} />
      <NumericInput label="Amount" value={amount} onChangeText={setAmount} unit="₹" error={a.kind === "bad" ? a.message : undefined} />
      <SelectField
        label="How was it paid?"
        value={typeId}
        options={methods.map((t) => ({ value: t.id, label: t.name }))}
        onChange={setTypeId}
        disabled={locked}
      />
      {typeId ? (
        <FieldHint>
          {isBank
            ? "Bank transfers come outside the shifts, so this is only recorded (not taken off any shift)."
            : `This money is inside Shift ${shift.code}'s ${salesSetup.types.find((t) => t.id === typeId)?.name} total, so it is taken off Shift ${shift.code}.`}
        </FieldHint>
      ) : null}
      {(save.error ?? remove.error) ? <Banner tone="danger" title={(save.error ?? remove.error)!.message} /> : null}
      <Button
        label="Save payment"
        disabled={!ok}
        loading={save.isPending}
        onPress={() =>
          ok &&
          save.mutate(
            { id: existing?.id ?? newId(), shiftId: isBank ? null : shift.id, customerId: customerId!, typeId: typeId!, amount: (a as { value: string }).value },
            { onSuccess: close },
          )
        }
      />
      {existing ? <Button label="Remove" variant="ghost" loading={remove.isPending} onPress={() => remove.mutate(existing.id, { onSuccess: close })} /> : null}
    </BottomSheet>
  );
}
