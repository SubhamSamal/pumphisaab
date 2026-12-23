import { useState } from "react";
import { View } from "react-native";
import { Banner, Button, FieldHint, SelectField, Text } from "@/components/ui";
import type { Product } from "@/calc";
import { inUseNozzles } from "@/features/day/model";
import { useSetNozzlePerson, type Day, type DaySetup, type NozzlePerson, type Shift } from "@/features/day/queries";
import type { StaffMember } from "@/features/setup/queries";
import { track } from "@/lib/analytics";

const FUELS: Product[] = ["HSD", "MS"];
const NOBODY = "nobody";

/**
 * Who was on each nozzle this shift (D115, D121): one tap per nozzle, from the people ticked above.
 * Optional; it lets the owner see which nozzle or person a short comes from.
 */
export function NozzlePeople({
  pumpId,
  setup,
  day,
  shift,
  ticked,
  picks,
  locked,
}: {
  pumpId: string;
  setup: DaySetup;
  day: Day;
  shift: Shift;
  ticked: StaffMember[];
  picks: NozzlePerson[];
  locked: boolean;
}) {
  const setPerson = useSetNozzlePerson(pumpId, day.id);
  const nozzles = FUELS.flatMap((f) => inUseNozzles(setup).filter((n) => n.product === f));
  // The pick shows at once; the save runs behind it.
  const [shown, setShown] = useState<Record<string, string>>({});
  const pickOf = (nozzleId: string) => shown[nozzleId] ?? picks.find((p) => p.nozzleId === nozzleId)?.staffId ?? NOBODY;

  const pick = (nozzleId: string, staffId: string) => {
    const before = pickOf(nozzleId);
    if (before === staffId) return;
    setShown((c) => ({ ...c, [nozzleId]: staffId }));
    setPerson.mutate(
      { shiftId: shift.id, nozzleId, staffId: staffId === NOBODY ? null : staffId },
      {
        onSuccess: () => track("field_autosaved", { section: `shift${shift.code}`, field: "nozzle_person" }),
        onError: () => setShown((c) => ({ ...c, [nozzleId]: before })),
      },
    );
  };

  const options = [...ticked.map((s) => ({ value: s.id, label: s.name })), { value: NOBODY, label: "Nobody picked" }];
  const onlyOne = ticked.length === 1 ? ticked[0] : null;
  const allSet = onlyOne ? nozzles.every((n) => pickOf(n.id) === onlyOne.id) : true;

  return (
    <View className="gap-12">
      <View className="gap-4">
        <Text variant="heading">Who was on each nozzle</Text>
        <Text variant="label" weight="400" tone="secondary">
          Optional. Helps find which nozzle or person a short comes from.
        </Text>
      </View>
      {ticked.length === 0 ? (
        <FieldHint>Tick who worked this shift (above) first.</FieldHint>
      ) : (
        <>
          {onlyOne && !allSet && !locked ? (
            <Button label={`Put ${onlyOne.name} on all nozzles`} size="M" variant="secondary" onPress={() => nozzles.forEach((n) => pick(n.id, onlyOne.id))} />
          ) : null}
          {nozzles.map((n) => (
            <SelectField
              key={n.id}
              label={n.label}
              title={`Who was on ${n.label}?`}
              value={pickOf(n.id)}
              options={options}
              disabled={locked}
              onChange={(v) => pick(n.id, v)}
            />
          ))}
        </>
      )}
      {setPerson.error ? <Banner tone="danger" title={setPerson.error.message} /> : null}
    </View>
  );
}
