import { useRouter } from "expo-router";
import { View } from "react-native";
import { Button, EmptyState, ErrorState, ListItem, ScreenBody, Skeleton, StickyActionBar, Text } from "@/components/ui";
import { shiftNow } from "@/features/day/model";
import { useSelectedDay } from "@/features/day/SelectedDay";
import { useWholeDay } from "@/features/day/useWholeDay";
import { useMembership } from "@/features/session/SessionProvider";
import { MainHeader } from "@/features/shell/MainHeader";
import { Decimal } from "@/lib/decimal";
import { fmtDate, fmtLitres, fmtRupees } from "@/lib/format";

/** Slips tab (D130): the day's credit slips by shift. The money of a shift now lives inside the shift. */
export default function SlipsScreen() {
  const me = useMembership();
  const router = useRouter();
  const { date, serverKnown } = useSelectedDay();
  const whole = useWholeDay(me.pump.id, serverKnown ? date : undefined);
  const m = whole.model;
  const slips = m?.sales.data.slips ?? [];
  const total = (list: typeof slips) => fmtRupees(list.reduce((s, x) => s.plus(x.rupees), new Decimal(0)));
  const open = (code: string, id?: string) => router.push({ pathname: "/day/credit-slip", params: { date, code, ...(id ? { id } : {}) } });

  return (
    <>
      <MainHeader title="Credit slips" subtitle={fmtDate(date, "weekday")} />
      <ScreenBody
        sticky={
          m ? (
            <StickyActionBar>
              <Button label="Credit slip" icon="plus" onPress={() => open(shiftNow(m.shifts.shifts, Date.now()).slice(-1))} />
            </StickyActionBar>
          ) : undefined
        }
      >
        {whole.failed ? (
          <ErrorState title="Couldn't load the slips" body="Check the internet and try again. Nothing you typed is lost." onRetry={whole.refetch} />
        ) : !m ? (
          <View className="gap-8">
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : slips.length === 0 ? (
          <EmptyState icon="slip" title="No credit slips yet" body="Add one as soon as the vehicle leaves. It goes to the shift running now." />
        ) : (
          <>
            <View className="flex-row flex-wrap items-baseline justify-between gap-8">
              <Text variant="heading">{`${slips.length} slip${slips.length === 1 ? "" : "s"}`}</Text>
              <Text variant="heading">{total(slips)}</Text>
            </View>
            {m.shifts.shifts.map((s) => {
              const own = slips.filter((x) => x.shiftId === s.id);
              if (own.length === 0) return null;
              return (
                <View key={s.id}>
                  <View className="flex-row flex-wrap items-baseline justify-between gap-8">
                    <Text variant="label" tone="secondary">{`Shift ${s.code} · ${own.length}`}</Text>
                    <Text variant="label" tone="secondary">
                      {total(own)}
                    </Text>
                  </View>
                  {[...own].reverse().map((x) => (
                    <ListItem
                      key={x.id}
                      title={m.sales.setup.customers.find((c) => c.id === x.customerId)?.name ?? "Company"}
                      detail={`${x.vehicleNo} · Slip ${x.slipNo} · ${x.product} ${fmtLitres(x.litres)}`}
                      slashedZeroDetail
                      right={fmtRupees(x.rupees)}
                      onPress={() => open(s.code, x.id)}
                    />
                  ))}
                </View>
              );
            })}
          </>
        )}
      </ScreenBody>
    </>
  );
}
