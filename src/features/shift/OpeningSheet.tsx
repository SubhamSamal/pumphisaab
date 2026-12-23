import { useState } from "react";
import { Banner, BottomSheet, Button, KeyValueRow, NumericInput, Text } from "@/components/ui";
import { useApproveMeterChange, useOwnerSetOpening, useSaveNozzleReading, type NozzleLine, type SetupNozzle, type Shift } from "@/features/day/queries";
import { track } from "@/lib/analytics";
import { Decimal } from "@/lib/decimal";
import { fmtMeter } from "@/lib/format";
import { readTypedNumber } from "@/lib/numberInput";

export type OpeningSheetState = { nozzle: SetupNozzle; line: NozzleLine | undefined } | null;

/** Tap on a locked opening: meter change (H2, no reason asked), the very first opening, or the owner's approval. */
export function OpeningSheet({
  pumpId,
  dayId,
  shift,
  before,
  state,
  isOwner,
  onClose,
}: {
  pumpId: string;
  dayId: string;
  shift: Shift;
  before?: Shift;
  state: OpeningSheetState;
  isOwner: boolean;
  onClose: () => void;
}) {
  const saveReading = useSaveNozzleReading(pumpId, dayId);
  const ownerSave = useOwnerSetOpening(pumpId, dayId);
  const approve = useApproveMeterChange(dayId);
  const [value, setValue] = useState("");
  const [last, setLast] = useState<OpeningSheetState>(null);
  if (state !== last) {
    setLast(state);
    setValue(state?.line?.openingTyped && state.line.opening ? state.line.opening : "");
  }
  const close = () => {
    saveReading.reset();
    ownerSave.reset();
    approve.reset();
    onClose();
  };
  if (!state) return <BottomSheet visible={false} onClose={close}>{null}</BottomSheet>;

  const { nozzle, line } = state;
  // Opened only from a copied (locked) opening, so the previous closing is known.
  const previous = line?.previousClosing ?? "";
  const earlier = before ? `Shift ${before.code}` : "Last night's shift";
  const r = readTypedNumber(value, 2);
  const pending = line?.meterChange === "PENDING";
  const problem = (saveReading.error ?? ownerSave.error ?? approve.error)?.message;
  const approved = line?.meterChange === "APPROVED" && line.openingTyped;

  const send = () => {
    if (r.kind !== "ok") return;
    if (isOwner) {
      // The owner's own change needs no approval round-trip: saved and approved together.
      ownerSave.mutate(
        { shiftId: shift.id, nozzleId: nozzle.id, opening: r.value },
        { onSuccess: () => (track("meter_change_approved", { shift: shift.code, by: "owner" }), close()) },
      );
      return;
    }
    saveReading.mutate(
      { shiftId: shift.id, nozzleId: nozzle.id, opening: r.value, openingTyped: true },
      {
        onSuccess: () => {
          if (!new Decimal(r.value).equals(previous)) track("meter_change_requested", { shift: shift.code });
          close();
        },
      },
    );
  };
  const keep = () =>
    saveReading.mutate({ shiftId: shift.id, nozzleId: nozzle.id, openingTyped: false }, { onSuccess: close });

  return (
    <BottomSheet visible onClose={close}>
      <Text variant="heading">{pending ? `Approve ${nozzle.label} opening?` : approved ? `${nozzle.label} opening (approved)` : `Change ${nozzle.label} opening?`}</Text>
      <KeyValueRow label={`${earlier} closed at`} value={fmtMeter(previous)} />
      <NumericInput label="New opening" value={value} onChangeText={setValue} error={r.kind === "bad" ? r.message : undefined} />
      <Text variant="body" tone="secondary">
        {isOwner
          ? "Only if the meter was replaced or repaired. Your change is approved straight away."
          : "Only if the meter was replaced or repaired. The owner approves it; keep working meanwhile."}
      </Text>
      {problem ? <Banner tone="danger" title={problem} /> : null}
      {isOwner && pending && line?.readingId ? (
        <Button
          label="Approve new opening"
          icon="check"
          loading={approve.isPending}
          onPress={() => approve.mutate(line.readingId as string, { onSuccess: () => (track("meter_change_approved", { shift: shift.code }), close()) })}
        />
      ) : null}
      <Button
        label={isOwner ? (pending ? "Save a different opening" : "Save new opening") : "Send to owner"}
        variant={isOwner && pending ? "secondary" : "primary"}
        loading={saveReading.isPending || ownerSave.isPending}
        disabled={r.kind !== "ok" || (pending && isOwner && r.kind === "ok" && line?.opening != null && new Decimal(r.value).equals(line.opening))}
        onPress={send}
      />
      {previous ? <Button label={`Keep ${fmtMeter(previous)}`} variant="ghost" onPress={keep} /> : null}
    </BottomSheet>
  );
}
