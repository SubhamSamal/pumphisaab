import { useRef, useState } from "react";
import { Platform, Pressable, TextInput, View, type TextInputProps } from "react-native";
import { fromShown, showTyped } from "@/lib/numberInput";
import { useTheme } from "@/theme/ThemeProvider";
import { fontFamilyForWeight, text as textTokens } from "@/theme/theme";
import { FieldError, typingText } from "./Field";
import { Icon } from "./Icon";
import { Text } from "./Text";

const numberStyle = { fontFamily: fontFamilyForWeight["600"], fontSize: textTokens.heading.fontSize, fontVariant: ["tabular-nums" as const] };

type TextBox = TextInput;

export type RowInputProps = {
  label: string;
  /** Small line under the label ("Opening 6,90,407.87"). */
  sub?: string;
  value: string;
  onChangeText: (v: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  /** ₹ sits before the number, L and cm after it. */
  unit?: "₹" | "L" | "cm";
  error?: string;
  /** Amber: probably wrong, but it can stay. */
  warning?: string;
  disabled?: boolean;
  /** Said by a screen reader when the label alone isn't enough ("HSD-3 closing meter"). */
  a11y?: string;
  inputRef?: (el: TextInput | null) => void;
  returnKeyType?: TextInputProps["returnKeyType"];
  onSubmitEditing?: () => void;
};

/**
 * One number per line: what it is on the left, one box on the right (D130). Used for meters, money
 * and dips, so every number in the app is typed the same way. Tapping the words also opens the box.
 */
export function RowInput({ label, sub, value, onChangeText, onFocus, onBlur, unit, error, warning, disabled, a11y, inputRef, returnKeyType = "next", onSubmitEditing }: RowInputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const box = useRef<TextBox | null>(null);
  const border = error ? "border-danger" : warning ? "border-warning" : focused ? "border-primary" : "border-border-strong";
  const unitText = unit ? (
    <Text variant="body" weight="500" tone="secondary">
      {unit}
    </Text>
  ) : null;
  return (
    <View className="gap-4 border-b border-border py-8">
      <View className="flex-row items-center gap-12">
        <Pressable className="min-h-tap min-w-0 flex-1 justify-center" onPress={() => box.current?.focus()} disabled={disabled} accessible={false}>
          <Text variant="body" weight="600">
            {label}
          </Text>
          {sub ? (
            <Text variant="label" weight="400" tone="secondary">
              {sub}
            </Text>
          ) : null}
        </Pressable>
        <View
          className={`h-tap w-[176px] flex-row items-center gap-8 rounded-sm border-1.5 px-[10px] ${border} ${disabled ? "bg-surface" : "bg-bg"}`}
          style={focused && !error ? { boxShadow: `0 0 0 3px ${colors["primary-subtle"]}` } : undefined}
        >
          {unit === "₹" ? unitText : null}
          <TextInput
            ref={(el) => {
              box.current = el;
              inputRef?.(el);
            }}
            accessibilityLabel={a11y ?? label}
            // Indian commas appear while typing; the number itself is kept without them.
            value={showTyped(value)}
            onChangeText={(t) => onChangeText(fromShown(t))}
            onFocus={() => {
              setFocused(true);
              onFocus?.();
            }}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            editable={!disabled}
            keyboardType="decimal-pad"
            inputMode="decimal"
            returnKeyType={returnKeyType}
            // "Next" moves to the next box; keeping the keyboard up stops it from flickering.
            submitBehavior={Platform.OS === "web" || returnKeyType !== "next" ? undefined : "submit"}
            onSubmitEditing={onSubmitEditing}
            selectionColor={colors.primary}
            style={[numberStyle, typingText, { color: colors["text-primary"], textAlign: "right" }]}
          />
          {unit !== "₹" ? unitText : null}
        </View>
      </View>
      {error ? (
        <FieldError message={error} />
      ) : warning ? (
        <View className="flex-row items-start gap-4" accessibilityLiveRegion="polite">
          <View className="mt-[2px]">
            <Icon name="warning" size="small" color="warning" />
          </View>
          <Text variant="label" weight="600" tone="warning" className="flex-1">
            {warning}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
