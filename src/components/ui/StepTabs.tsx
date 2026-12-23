import { Pressable, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";

/** The parts of one job, always in sight at the top: "1 Meters · 2 Money" (D130). A finished part shows a green tick. */
export function StepTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly { value: T; label: string; done?: boolean }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View className="flex-row gap-4 rounded-md border border-border bg-surface p-4" accessibilityRole="tablist">
      {tabs.map((t, i) => {
        const on = t.value === value;
        return (
          <Pressable
            key={t.value}
            onPress={() => onChange(t.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${t.label}${t.done ? ", done" : ""}`}
            className={`h-tap flex-1 flex-row items-center justify-center gap-8 rounded-sm border-1.5 ${on ? "border-primary bg-bg" : "border-transparent"}`}
          >
            {t.done ? <Icon name="check" size="small" color="success" /> : null}
            <Text variant="body" weight="600" tone={on ? "accentStrong" : "secondary"}>
              {t.done ? t.label : `${i + 1} ${t.label}`}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
