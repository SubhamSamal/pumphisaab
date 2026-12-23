import type { Decimal } from "@/lib/decimal";
import { View } from "react-native";
import { Button, Card, DifferenceValue, KeyValueRow, ScreenBody, StickyActionBar, Text } from "@/components/ui";
import type { Product } from "@/calc";
import { fmtLitres, fmtRupees } from "@/lib/format";

export type ShiftResult = { shouldHave: Decimal; received: Decimal; difference: Decimal; withinLimit: boolean; litres: Record<Product, Decimal> };

/** After "Shift done" when the money doesn't match (D130): the answer, and where to look first. A matched shift skips this. */
export function ResultStep({
  code,
  result,
  next,
  onFix,
  onNext,
  onToday,
}: {
  code: string;
  result: ShiftResult;
  /** The next shift not done, or null: finish the day. */
  next: string | null;
  onFix: () => void;
  onNext: (code: string | null) => void;
  onToday: () => void;
}) {
  const short = result.difference.isNegative();
  return (
    <ScreenBody
      sticky={
        <StickyActionBar>
          <Button label={next ? `Next: Shift ${next}` : "Finish the day"} onPress={() => onNext(next)} />
          <Button label="Back to Today" variant="ghost" onPress={onToday} />
        </StickyActionBar>
      }
    >
      <DifferenceValue value={result.difference} unit="rupees" look="big" withinLimit={result.withinLimit} />
      <Card>
        <KeyValueRow label="Should have" value={fmtRupees(result.shouldHave)} />
        <KeyValueRow label="Received" value={fmtRupees(result.received)} />
        <KeyValueRow label="Diesel sold" value={fmtLitres(result.litres.HSD)} />
        <KeyValueRow label="Petrol sold" value={fmtLitres(result.litres.MS)} />
      </Card>
      <View className="gap-8">
        <Text variant="heading">Check these first</Text>
        <Text variant="body" tone="secondary">
          {short ? "The cash count, then Paytm and PhonePe, then a credit slip not added yet." : "The cash count, then a slip or a payment added twice, then a meter typed too low."}
        </Text>
      </View>
      <Button label={`Fix a number in Shift ${code}`} icon="edit" variant="secondary" onPress={onFix} />
    </ScreenBody>
  );
}
