import { View } from "react-native";
import { Card, Fold, KeyValueRow, Skeleton, Text } from "@/components/ui";
import { useWholeDay } from "@/features/day/useWholeDay";
import { Decimal } from "@/lib/decimal";
import { fmtDate, fmtRupees } from "@/lib/format";

/** The day's total for each way of payment, with the split by shift (owner; was "By type" in the Sales tab). */
export function MoneyByType({ pumpId, date }: { pumpId: string; date: string | undefined }) {
  const { model: m } = useWholeDay(pumpId, date);
  if (!date) return null;
  const rows = (m?.result.shifts ?? []).flatMap((s) => [
    { shift: s.shift, name: "Cash counted", amount: s.receivedParts.cashCounted },
    ...s.receivedParts.otherPayments.map((p) => ({ shift: s.shift, name: p.type, amount: new Decimal(p.amount) })),
    { shift: s.shift, name: "Credit slips", amount: s.receivedParts.creditSlips },
  ]);
  const names = [...new Set(rows.map((r) => r.name))].filter((n) => rows.some((r) => r.name === n && !r.amount.isZero()));
  return (
    <Fold label={`Money by type, ${fmtDate(date, "short")}`}>
      {!m ? (
        <Skeleton height={160} />
      ) : names.length === 0 ? (
        <Text variant="body" tone="secondary">
          No shift has its cash typed yet.
        </Text>
      ) : (
        <Card>
          {names.map((n) => {
            const own = rows.filter((r) => r.name === n);
            return (
              <View key={n}>
                <KeyValueRow label={n} value={fmtRupees(own.reduce((t, r) => t.plus(r.amount), new Decimal(0)))} />
                <Text variant="label" weight="400" tone="secondary">
                  {own.map((r) => `${r.shift} ${fmtRupees(r.amount)}`).join(" · ")}
                </Text>
              </View>
            );
          })}
        </Card>
      )}
    </Fold>
  );
}
