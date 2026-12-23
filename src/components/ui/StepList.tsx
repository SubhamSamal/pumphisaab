import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "./Icon";
import { Text } from "./Text";

export type Step = {
  key: string;
  title: string;
  /** What to do, or how far it is: "✓ Meters saved · Money left". */
  detail: string;
  /** Green words: something is safely saved. */
  detailSaved?: string;
  done: boolean;
  /** The one to do now: filled number and a "Next" mark. Only one step at a time. */
  next?: boolean;
  /** The result on the right (a DifferenceValue). */
  right?: ReactNode;
  onPress: () => void;
};

/** The day as a few connected steps (D130): a line joins the numbers, a finished one turns into a green tick. */
export function StepList({ steps }: { steps: Step[] }) {
  return (
    <View className="rounded-md border border-border bg-bg px-12">
      {steps.map((s, i) => (
        <Pressable
          key={s.key}
          onPress={s.onPress}
          accessibilityRole="button"
          accessibilityLabel={`${s.next ? "Next: " : ""}${s.title}. ${s.done ? "Done. " : ""}${[s.detailSaved, s.detail].filter(Boolean).join(". ")}`}
          className="flex-row items-stretch gap-12 active:bg-surface"
        >
          <View className="w-[28px] items-center">
            <View className={`w-[2px] flex-1 ${i === 0 ? "" : steps[i - 1].done ? "bg-success" : "bg-border"}`} />
            <View
              className={`h-[28px] w-[28px] items-center justify-center rounded-full border-2 ${
                s.done ? "border-success bg-success" : s.next ? "border-primary bg-primary" : "border-border-strong bg-bg"
              }`}
            >
              {s.done ? (
                <Icon name="check" size="small" color="on-success" />
              ) : (
                <Text variant="label" weight="600" tone={s.next ? "onPrimary" : "secondary"}>
                  {String(i + 1)}
                </Text>
              )}
            </View>
            <View className={`w-[2px] flex-1 ${i === steps.length - 1 ? "" : s.done ? "bg-success" : "bg-border"}`} />
          </View>
          <View className={`min-h-[72px] min-w-0 flex-1 flex-row items-center gap-8 py-12 ${i === steps.length - 1 ? "" : "border-b border-border"}`}>
            <View className="min-w-0 flex-1 gap-[2px]">
              <View className="flex-row flex-wrap items-center gap-8">
                <Text variant="heading">{s.title}</Text>
                {s.next ? (
                  <View className="rounded-full bg-primary-subtle px-8">
                    <Text variant="label" weight="600" tone="accentStrong">
                      Next
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="label" weight="400" tone="secondary">
                {s.detailSaved ? (
                  <Text variant="label" weight="600" tone="success">
                    {`✓ ${s.detailSaved}${s.detail ? " · " : ""}`}
                  </Text>
                ) : null}
                {s.detail}
              </Text>
            </View>
            {s.right}
            <Icon name="chevronRight" color="text-secondary" />
          </View>
        </Pressable>
      ))}
    </View>
  );
}
