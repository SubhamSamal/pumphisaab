import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";

/** Things not needed most days, behind one line that says what's inside ("More: bank transfer, cash taken out"). */
export function Fold({ label, children, startOpen = false }: { label: string; children: ReactNode; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <View className="gap-12">
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="min-h-tap flex-row items-center gap-8"
      >
        <Text variant="body" weight="600" tone="accent" className="min-w-0 flex-1">
          {label}
        </Text>
        <Icon name={open ? "chevronUp" : "chevronDown"} color="primary" />
      </Pressable>
      {open ? children : null}
    </View>
  );
}
