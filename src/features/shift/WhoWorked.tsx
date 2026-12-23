import { useState } from "react";
import { View } from "react-native";
import { BottomSheet, Button, Card, CheckRow, FieldHint, Icon, Text } from "@/components/ui";
import { useSetAttendant, type Attendant } from "@/features/day/queries";
import type { StaffMember } from "@/features/setup/queries";

/** Who worked the shift (D115): one tap when it's the same people as yesterday, else a tick list. */
export function WhoWorked({
  pumpId,
  dayId,
  shiftId,
  staff,
  people,
  yesterday,
  onProblem,
}: {
  pumpId: string;
  dayId: string;
  shiftId: string;
  staff: StaffMember[];
  people: Attendant[];
  yesterday: string[];
  onProblem: (message: string) => void;
}) {
  const setAttendant = useSetAttendant(pumpId, dayId);
  const [picking, setPicking] = useState(false);
  // A tap shows at once; the save runs behind it (owner, 03 Oct: people tapped 2-3 times).
  const [now, setNow] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<Set<string>>(new Set());

  const isOn = (id: string) => now[id] ?? people.some((p) => p.staffId === id);
  const names = (ids: string[]) => ids.map((id) => staff.find((s) => s.id === id)?.name).filter(Boolean).join(", ");
  const working = staff.filter((s) => isOn(s.id)).map((s) => s.id);
  const same = yesterday.filter((id) => staff.some((s) => s.id === id && s.isActive));
  const shown = staff.filter((s) => s.isActive || isOn(s.id));

  const set = (staffId: string, on: boolean) => {
    const before = isOn(staffId);
    setNow((n) => ({ ...n, [staffId]: on }));
    setSaving((b) => new Set(b).add(staffId));
    setAttendant.mutate(
      { shiftId, staffId, on, attendantId: people.find((p) => p.staffId === staffId)?.id },
      {
        onError: (e) => {
          setNow((n) => ({ ...n, [staffId]: before }));
          onProblem(e.message);
        },
        onSettled: () =>
          setSaving((b) => {
            const n = new Set(b);
            n.delete(staffId);
            return n;
          }),
      },
    );
  };

  return (
    <Card>
      <View className="flex-row items-center gap-12">
        <View className="min-w-0 flex-1">
          <Text variant="label" weight="400" tone="secondary">
            {working.length ? "Who worked" : same.length ? "Who worked? Yesterday:" : "Who worked?"}
          </Text>
          <Text variant="body" weight="600">
            {names(working.length ? working : same) || (shown.length ? "Nobody ticked yet" : "No staff yet")}
          </Text>
        </View>
        {working.length ? <Icon name="check" color="success" /> : null}
        {working.length && shown.length ? <Button label="Change" size="M" variant="ghost" onPress={() => setPicking(true)} /> : null}
      </View>
      {shown.length === 0 ? <FieldHint>Add the attendants in Profile › Staff.</FieldHint> : null}
      {working.length === 0 && shown.length > 0 ? (
        <View className="flex-row flex-wrap gap-8">
          {same.length ? <Button label="Yes, same as yesterday" size="M" variant="secondary" onPress={() => same.forEach((id) => set(id, true))} /> : null}
          <Button label={same.length ? "Change" : "Tick who worked"} size="M" variant={same.length ? "ghost" : "secondary"} onPress={() => setPicking(true)} />
        </View>
      ) : null}

      <BottomSheet visible={picking} onClose={() => setPicking(false)}>
        <Text variant="heading">Who worked this shift?</Text>
        <View>
          {shown.map((s) => (
            <CheckRow key={s.id} label={s.name} checked={isOn(s.id)} busy={saving.has(s.id)} onPress={() => set(s.id, !isOn(s.id))} />
          ))}
        </View>
        <Button label="Done" onPress={() => setPicking(false)} />
      </BottomSheet>
    </Card>
  );
}
