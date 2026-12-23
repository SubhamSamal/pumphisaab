import { View } from "react-native";
import { Banner, Button, DifferenceValue, SaveIndicator, StepList, Text, type SaveState, type Step } from "@/components/ui";
import { FUEL_WORD, mainAction, partOf, shiftWords, type MainAction, type ShiftPart } from "@/features/day/steps";
import type { WholeDay } from "@/features/day/useWholeDay";
import { fmtDate, fmtRupees } from "@/lib/format";

/** What Today shows once the day has loaded (D130): one big button, a credit slip any time, the 4 steps. */
export function TodayBody({
  whole: m,
  date,
  isToday,
  isOwner,
  late,
  save,
  onOpenDay,
  onShift,
  onFinish,
  onSlip,
  onPrices,
}: {
  whole: WholeDay;
  date: string;
  isToday: boolean;
  isOwner: boolean;
  /** An earlier day still open (its date), or null. */
  late: string | null;
  save: { state: SaveState; waiting: number };
  onOpenDay: (date: string) => void;
  onShift: (code: string, part: ShiftPart) => void;
  onFinish: () => void;
  onSlip: () => void;
  onPrices: () => void;
}) {
  const action = mainAction(m.day, m.steps, late);
  const pendingMeter = m.shifts.lines.filter((l) => l.meterChange === "PENDING").map((l) => m.shifts.shifts.find((s) => s.id === l.shiftId)?.code ?? "");
  const run = (a: MainAction) => {
    if (a.go.to === "day") return onOpenDay(a.go.date);
    if (a.go.to === "finish") return onFinish();
    onShift(a.go.code, a.go.part);
  };

  const nextCode = m.steps.find((s) => !s.done)?.code;
  const steps: Step[] = [
        ...m.steps.map((s): Step => {
          const words = shiftWords(s);
          return {
            key: s.code,
            title: `Shift ${s.code}`,
            detail: s.done && s.money ? `${fmtRupees(s.money.received)} received` : words.detail,
            detailSaved: words.saved,
            done: s.done,
            next: m.day.status === "DRAFT" && s.code === nextCode,
            right: s.done && s.money ? <DifferenceValue value={s.money.difference} unit="rupees" look="inline" withinLimit={s.money.withinLimit} /> : undefined,
            onPress: () => onShift(s.code, partOf(s)),
          };
        }),
        {
          key: "finish",
          title: "Finish the day",
          detail: m.day.status === "DRAFT" ? "Tank dips, tanker, send" : `Sent to the owner · ${m.day.isMatched ? "Matched" : "Not matched"}`,
          done: m.day.status !== "DRAFT",
          next: m.day.status === "DRAFT" && !nextCode,
          onPress: onFinish,
        },
  ];
  const prices = (["HSD", "MS"] as const).filter((f) => m.day.prices[f]);
  const noPrice = [...new Set(m.setup.tanks.filter((t) => t.isActive).map((t) => t.product))].filter((f) => !m.day.prices[f]);

  return (
    <>
      {m.day.status !== "DRAFT" ? (
        <Banner tone="success" title="Day sent to the owner">
          {isOwner ? "If a manager changes a number, the bell shows you the old and the new one." : "You can still fix any number. The owner sees what you changed."}
        </Banner>
      ) : null}
      {isOwner && pendingMeter.length > 0 ? (
        <Banner
          tone="warning"
          icon="edit"
          title={pendingMeter.length === 1 ? "A meter reading needs your OK" : `${pendingMeter.length} meter readings need your OK`}
          action={<Button label={`Open Shift ${pendingMeter[0]}`} size="M" variant="secondary" onPress={() => onShift(pendingMeter[0], "meters")} />}
        >
          A new opening was typed after a meter repair or replacement. Check it and tap Approve.
        </Banner>
      ) : null}
      {noPrice.length > 0 ? (
        <Banner
          tone="warning"
          title={`No ${noPrice.map((f) => FUEL_WORD[f].toLowerCase()).join(" or ")} price for ${fmtDate(date, "short")}`}
          action={isOwner ? <Button label="Open Fuel prices" size="M" variant="secondary" onPress={onPrices} /> : undefined}
        >
          {isOwner ? "Add it with its start date, so the money can be matched." : "Ask the owner to add it. You can keep typing."}
        </Banner>
      ) : null}

      <View className="gap-8">
        {action ? <Button label={action.label} onPress={() => run(action)} /> : null}
        {late ? (
          <Text variant="label" weight="400" tone="secondary" className="text-center">
            {`${fmtDate(late, "short")} isn't sent yet. You can still fill today below.`}
          </Text>
        ) : null}
        <Button label="Credit slip" icon="plus" variant="secondary" onPress={onSlip} />
      </View>

      <View className="gap-8">
        <View className="flex-row items-center justify-between gap-12">
          <Text variant="heading">{`${isToday ? "Today" : fmtDate(date, "short")}, 4 steps`}</Text>
          <SaveIndicator state={save.state} waiting={save.waiting} />
        </View>
        <StepList steps={steps} />
      </View>

      {prices.length > 0 ? (
        <Text variant="label" weight="400" tone="secondary">
          {`Price ${isToday ? "today" : "that day"}: ${prices.map((f) => `${FUEL_WORD[f].toLowerCase()} ${fmtRupees(m.day.prices[f] as string, "input")}`).join(", ")}`}
        </Text>
      ) : null}
    </>
  );
}
