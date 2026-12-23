import { useState } from "react";
import { View } from "react-native";
import { Button, Card, Text } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { alertByline, changeValue, foldChanges, type OwnerAlert } from "./model";

/** One alert: the day, who changed it and when, each number before → after, and what to do next. */
export function AlertCard({ alert, onOpen, onSeen, saving }: { alert: OwnerAlert; onOpen: () => void; onSeen?: () => void; saving?: boolean }) {
  const [all, setAll] = useState(false);
  const { shown, folded } = foldChanges(alert.changes);
  const isNew = !alert.seenAt;
  return (
    <Card>
      <View className="gap-4">
        <View className="flex-row flex-wrap items-center justify-between gap-8">
          <Text variant="heading" tone={isNew ? "primary" : "secondary"}>
            {fmtDate(alert.businessDate, "weekday")}
          </Text>
          <Text variant="label" weight="600" tone={isNew ? "primary" : "muted"}>
            {isNew ? "New" : "Seen"}
          </Text>
        </View>
        <Text variant="label" weight="400" tone="secondary">
          {alertByline(alert)}
        </Text>
      </View>
      {(all ? [...shown, ...folded] : shown).map((c) => (
        <View key={c.key}>
          <Text variant="label" weight="400" tone="secondary">
            {c.label}
          </Text>
          <Text variant="body" tone="secondary">
            {`${changeValue(c.old, c.unit)} → `}
            <Text variant="body" weight={isNew ? "600" : "400"} tone={isNew ? "primary" : "secondary"}>
              {changeValue(c.new, c.unit)}
            </Text>
          </Text>
        </View>
      ))}
      {folded.length > 0 && !all ? (
        <View className="-ml-16">
          <Button label={`Show ${folded.length} more changes`} size="M" variant="ghost" onPress={() => setAll(true)} />
        </View>
      ) : null}
      <View className={`flex-row flex-wrap gap-8 ${onSeen ? "" : "-ml-16"}`}>
        {onSeen ? <Button label="Mark as seen" size="M" variant="secondary" loading={saving} onPress={onSeen} /> : null}
        <Button label="Open this day" size="M" variant="ghost" onPress={onOpen} />
      </View>
    </Card>
  );
}
