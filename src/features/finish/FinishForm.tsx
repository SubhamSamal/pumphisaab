import { useRef, useState } from "react";
import { Pressable, View, type TextInput } from "react-native";
import {
  Banner,
  Button,
  Card,
  DifferenceValue,
  Divider,
  Fold,
  Icon,
  KeyValueRow,
  ListItem,
  RowInput,
  ScreenBody,
  SegmentedControl,
  StickyActionBar,
  SummaryGroup,
  Text,
} from "@/components/ui";
import { checkChart, dipToLitres } from "@/calc";
import { activeTanks, expenseTotals, settlesLater, whoSoldWhat, type TypedTank } from "@/features/day/model";
import { useSaveSettlement, useSaveTankReading, useSetDayAnswer, useSubmitDay, type SetupTank, type Settlement } from "@/features/day/queries";
import { dipLooksWrong, flagText, FUEL_WORD, leftToFinish, partOf, targetFor, type Target } from "@/features/day/steps";
import { useTyped, type SendBox } from "@/features/day/useTyped";
import { evaluateWhole, type WholeDay } from "@/features/day/useWholeDay";
import { track } from "@/lib/analytics";
import { addDays } from "@/lib/businessDay";
import { Decimal } from "@/lib/decimal";
import { fmtDate, fmtDip, fmtLitres, fmtRupees, MINUS } from "@/lib/format";
import { readTypedNumber } from "@/lib/numberInput";
import type { TypedDraft } from "@/lib/typed";

const secondsSince = (t: number) => Math.round((Date.now() - t) / 1000);

export type FinishFormProps = {
  pumpId: string;
  whole: WholeDay;
  staff: { id: string; name: string }[];
  settlements: Settlement[];
  draftKey: string;
  draft: TypedDraft | null;
  /** Numbers still on this phone, waiting for the internet. */
  waiting: number;
  onGo: (t: Target | { to: "newTanker" }) => void;
  onSent: (isMatched: boolean) => void;
  onBack: () => void;
};

/**
 * Finish the day (D130, PRD F9 + F12): tank dips, the tanker question, what the day came to, send.
 * One page instead of the closing dip and three review pages.
 */
export function FinishForm({ pumpId, whole, staff, settlements, draftKey, draft, waiting, onGo, onSent, onBack }: FinishFormProps) {
  const { setup, day, readings, receipts, fromYesterday, expenses, steps } = whole;
  const saveReading = useSaveTankReading(pumpId, day.id);
  const saveSettlement = useSaveSettlement(pumpId, day.id);
  const answer = useSetDayAnswer(pumpId, day.id);
  const submit = useSubmitDay(pumpId);
  const [problem, setProblem] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [openedAt] = useState(() => Date.now());

  const tanks = [...activeTanks(setup)].sort((a, b) => (a.product === b.product ? 0 : a.product === "HSD" ? -1 : 1));
  const readingOf = (tankId: string, type: "OPENING" | "CLOSING") => readings.find((r) => r.tankId === tankId && r.type === type);
  const laterTypes = whole.sales.setup.types.filter(settlesLater);
  const saved: Record<string, string> = {
    ...Object.fromEntries(tanks.map((t) => [`dip:${t.id}`, readingOf(t.id, "CLOSING")?.dipCm ?? ""])),
    ...Object.fromEntries(tanks.map((t) => [`iocl:${t.id}`, readingOf(t.id, "OPENING")?.bookStockLitres ?? ""])),
    ...Object.fromEntries(laterTypes.map((t) => [`later:${t.id}`, settlements.find((s) => s.typeId === t.id)?.amount ?? ""])),
  };
  const chartOf = (tank: SetupTank) => checkChart(setup.charts[tank.chartId] ?? []).chart;
  const litresOf = (tank: SetupTank, cm: string) => {
    const chart = chartOf(tank);
    return chart ? dipToLitres(chart, cm) : null;
  };

  const send: SendBox = (box, value, { failed }) => {
    const [kind, id] = box.split(":");
    const r = readTypedNumber(value, kind === "dip" ? 1 : 2);
    if (r.kind === "bad") return false;
    const number = r.kind === "ok" ? r.value : null;
    const tank = tanks.find((t) => t.id === id);
    // H3: a dip outside the tank's chart stays on the phone; the database would refuse it too.
    if (kind === "dip" && number && tank && !litresOf(tank, number)) return false;
    setProblem(null);
    const then = {
      onSuccess: () => track("field_autosaved", { section: "finish" }),
      onError: (e: Error) => {
        track("draft_save_failed", { section: "finish" });
        failed();
        setProblem(e.message);
      },
    };
    if (kind === "later") {
      saveSettlement.mutate({ typeId: id, amount: number && !new Decimal(number).isZero() ? number : null }, then);
      return true;
    }
    saveReading.mutate(kind === "dip" ? { tankId: id, type: "CLOSING", dipCm: number, bookStockLitres: null } : { tankId: id, type: "OPENING", bookStockLitres: number }, then);
    return true;
  };
  const boxes = useTyped(draftKey, draft, saved, send);

  const typed: Record<string, TypedTank> = Object.fromEntries(
    tanks.map((t) => {
      const r = readTypedNumber(boxes.value(`dip:${t.id}`), 1);
      return [t.id, { closingDipCm: r.kind === "ok" && litresOf(t, r.value) ? r.value : null }];
    }),
  );
  const result = evaluateWhole(whole, typed);
  const left = leftToFinish({ setup, day, readings, typed, steps, receipts, expenseCount: expenses.length });
  const fixes = result.hardErrors.filter((e) => e.code !== "H4" && e.code !== "H6");
  // Tank vs meters and each shift's money already stand in "Your day".
  const otherFlags = result.flags.filter((f) => !["S1", "S2", "R1"].includes(f.code));
  const ready = left.length === 0 && fixes.length === 0;
  const submitted = day.status !== "DRAFT";
  const doneCount = steps.filter((s) => s.done).length;
  const people = whoSoldWhat(setup, whole.shifts, day, staff);
  const nextMorning = addDays(day.businessDate, 1);
  const carried = fromYesterday.flatMap((r) => r.lines.flatMap((l) => l.chambers.filter((c) => c.nextDay))).reduce((t, c) => t.plus(c.litres), new Decimal(0));

  const refs = useRef<(TextInput | null)[]>([]);
  const dipError = (tank: SetupTank): string | undefined => {
    const r = readTypedNumber(boxes.value(`dip:${tank.id}`), 1);
    if (r.kind === "bad") return r.message;
    if (r.kind === "empty") return tried ? "Type the dip, like 46.4." : undefined;
    const chart = chartOf(tank);
    if (!chart || litresOf(tank, r.value)) return undefined;
    // A missed decimal point is the usual mistake: "464" for 46.4.
    const guess = new Decimal(r.value).div(10).toDecimalPlaces(1);
    return `This tank only goes up to ${chart.maxDipCm.toFixed(1)} cm.${guess.gt(0) && dipToLitres(chart, guess.toString()) ? ` Did you mean ${guess.toFixed(1)}?` : ""}`;
  };

  // Only once every shift's meters are in: before that the meters are the ones missing.
  const metersIn = steps.every((s) => s.saved === s.total);
  const wrongDip = (t: SetupTank) => (metersIn && typed[t.id].closingDipCm ? dipLooksWrong(result, t.product) : null);
  const doubtful = tanks.filter(wrongDip);

  const sendDay = async () => {
    setTried(true);
    if (!ready || sending) return;
    if (waiting > 0) return setProblem("Some numbers are still only on this phone. Send again when the internet is back.");
    setSending(true);
    setProblem(null);
    try {
      // The dips on screen go first, so the day is never sent without them.
      for (const t of tanks) {
        const dipCm = typed[t.id].closingDipCm;
        if (boxes.unsent.includes(`dip:${t.id}`) && dipCm) await saveReading.mutateAsync({ tankId: t.id, type: "CLOSING", dipCm, bookStockLitres: null });
      }
      const { isMatched } = await submit.mutateAsync(day.id);
      track("day_submitted", { is_matched: isMatched, total_entry_sec: secondsSince(openedAt), open_flags: result.flags.length });
      onSent(isMatched);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const tankName = (t: SetupTank) => (tanks.filter((x) => x.product === t.product).length > 1 ? `${FUEL_WORD[t.product]} tank ${t.label}` : `${FUEL_WORD[t.product]} tank`);

  return (
    <ScreenBody
      sticky={
        submitted ? (
          <StickyActionBar>
            <Button label="Back to Today" variant="secondary" onPress={onBack} />
          </StickyActionBar>
        ) : (
          <StickyActionBar
            note={
              left.length || fixes.length ? (
                <Text variant="label" tone={tried ? "danger" : "secondary"}>
                  {left.length ? `Left: ${left.join(", ")}` : "Fix the red lines first"}
                </Text>
              ) : doubtful.length ? (
                <Text variant="label" weight="600" tone="warning">
                  {`Check the ${doubtful.map((t) => FUEL_WORD[t.product].toLowerCase()).join(" and ")} dip before you send`}
                </Text>
              ) : undefined
            }
          >
            <Button label="Send to owner" icon="send" variant={ready ? "primary" : "secondary"} loading={sending} onPress={sendDay} />
          </StickyActionBar>
        )
      }
    >
      {problem ? <Banner tone="danger" title={problem} /> : null}
      {submitted ? <Banner tone="success" title="Day sent to the owner">You can still fix any number.</Banner> : null}

      <View>
        <Text variant="heading">{`Tank dips, ${fmtDate(nextMorning, "short")}, 6 AM`}</Text>
        <Text variant="label" weight="400" tone="secondary">
          After Shift C. The next day starts from these.
        </Text>
        {tanks.map((t, i) => {
          const box = `dip:${t.id}`;
          const opening = readingOf(t.id, "OPENING")?.dipCm;
          const cm = typed[t.id].closingDipCm;
          const litres = cm ? litresOf(t, cm) : null;
          return (
            <View key={t.id}>
              <RowInput
                label={tankName(t)}
                sub={[opening ? `${fmtDate(day.businessDate, "short")}, 6 AM: ${fmtDip(opening)}` : null, litres ? `Now ${fmtLitres(litres)}` : null].filter(Boolean).join("\n") || undefined}
                unit="cm"
                value={boxes.value(box)}
                onChangeText={(v) => boxes.set(box, v)}
                onFocus={() => boxes.enter(box)}
                onBlur={() => boxes.leave(box)}
                error={dipError(t)}
                warning={wrongDip(t) ?? undefined}
                a11y={`${tankName(t)} dip`}
                returnKeyType={i === tanks.length - 1 ? "done" : "next"}
                onSubmitEditing={i === tanks.length - 1 ? undefined : () => refs.current[i + 1]?.focus()}
                inputRef={(el) => {
                  refs.current[i] = el;
                }}
              />
            </View>
          );
        })}
        {tanks.some((t) => !readingOf(t.id, "OPENING")?.dipCm) ? (
          <View className="pt-12">
            <Banner tone="warning" title={`The ${fmtDate(day.businessDate, "short")} morning dip isn't there`} action={<Button label="Type it" size="M" variant="secondary" onPress={() => onGo({ to: "openingDip" })} />}>
              The day before has no closing dip to copy.
            </Banner>
          </View>
        ) : null}
      </View>

      <View className="gap-8">
        {receipts.length ? (
          <View>
            <Text variant="heading">Tanker</Text>
            {receipts.map((r) => (
              <ListItem key={r.id} title={r.vehicleNo} detail={r.lines.map((l) => `${FUEL_WORD[l.product]} ${fmtLitres(new Decimal(l.orderedLitres).minus(l.shortLitres))}`).join(" · ")} onPress={() => onGo({ to: "tanker" })} />
            ))}
          </View>
        ) : (
          <>
            <Text variant="heading">{`Did a tanker come on ${fmtDate(day.businessDate, "short")}?`}</Text>
            <SegmentedControl
              options={[
                { value: "NO", label: "No" },
                { value: "YES", label: "Yes, add it" },
              ]}
              value={day.noTanker ? "NO" : null}
              onChange={(a) => (a === "NO" ? answer.mutate({ field: "no_tanker", value: true }, { onError: (e) => setProblem(e.message) }) : onGo({ to: "newTanker" }))}
            />
            {tried && left.includes("tanker") ? (
              <Text variant="label" tone="danger">
                Tap No or Yes.
              </Text>
            ) : null}
          </>
        )}
        {carried.isZero() ? null : (
          <Text variant="label" weight="400" tone="secondary">{`${fmtLitres(carried)} from yesterday's tanker is counted today.`}</Text>
        )}
      </View>

      {expenses.length ? (
        <ListItem title="Expenses" detail={`${expenses.length} in the day`} right={fmtRupees(expenseTotals(expenses).total)} onPress={() => onGo({ to: "expenses" })} />
      ) : (
        <View className="gap-8">
          <Text variant="heading">Nothing paid out all day?</Text>
          <SegmentedControl
            options={[
              { value: "NONE", label: "No expenses" },
              { value: "ADD", label: "Add expense" },
            ]}
            value={day.noExpenses ? "NONE" : null}
            onChange={(a) => (a === "NONE" ? answer.mutate({ field: "no_expenses", value: true }, { onError: (e) => setProblem(e.message) }) : onGo({ to: "expenses" }))}
          />
        </View>
      )}

      <View className="gap-8">
        <View className="flex-row flex-wrap items-baseline justify-between gap-8">
          <Text variant="heading">Your day</Text>
          <Text variant="label" tone="secondary">{`${doneCount} of ${steps.length} shifts done`}</Text>
        </View>
        <View className="rounded-md border border-border px-12">
          {[...new Set(tanks.map((t) => t.product))].map((f) => {
            const p = result.products.find((x) => x.product === f);
            return (
              <View key={f} className="min-h-[56px] flex-row flex-wrap content-center items-center justify-between gap-8 border-b border-border py-8">
                <Text variant="body">{`${FUEL_WORD[f]}, tank and meters`}</Text>
                {!p || doneCount < steps.length ? (
                  <Text variant="label" weight="400" tone="secondary">
                    {doneCount < steps.length ? "After Shift C" : "Type the dip"}
                  </Text>
                ) : (
                  <DifferenceValue value={p.difference} unit="litres" look="inline" withinLimit={p.withinLimit} />
                )}
              </View>
            );
          })}
          {steps.map((s, i) => (
            <Pressable
              key={s.code}
              accessibilityRole="button"
              onPress={() => onGo({ to: "shift", code: s.code, part: partOf(s) })}
              className={`min-h-[56px] flex-row flex-wrap content-center items-center gap-8 py-8 active:bg-surface ${i === steps.length - 1 ? "" : "border-b border-border"}`}
            >
              <Text variant="body" className="min-w-0 flex-1">{`Shift ${s.code}, money`}</Text>
              {s.done && s.money ? (
                <DifferenceValue value={s.money.difference} unit="rupees" look="inline" withinLimit={s.money.withinLimit} />
              ) : (
                <Text variant="label" weight="600" tone="accent">
                  {s.metersDone ? "Money left" : `${s.total - s.saved || "People"} ${s.total - s.saved ? "meters left" : "not ticked"}`}
                </Text>
              )}
              <Icon name="chevronRight" color="text-secondary" />
            </Pressable>
          ))}
        </View>
      </View>

      <SummaryGroup tone="red" title="Fix these to send" lines={fixes.map((e, i) => ({ key: `${i}`, text: e.message, onPress: () => onGo(targetFor(e)) }))} />
      {ready || submitted ? (
        <SummaryGroup
          tone="yellow"
          title="The owner will also see"
          lines={otherFlags.map((f, i) => ({ key: `${i}`, text: flagText(f), onPress: () => onGo(targetFor(f)) }))}
        />
      ) : null}

      <View>
        {result.products.length ? (
          <Fold label="Tank and meters in litres">
            {result.products.map((p) => (
              <Card key={p.product}>
                <Text variant="heading">{FUEL_WORD[p.product]}</Text>
                <KeyValueRow label="Sold as per tank" value={fmtLitres(p.soldAsPerTank)} />
                <Text variant="label" weight="400" tone="secondary">
                  {`Morning ${fmtLitres(p.openingDipLitres)}${p.receivedLitres.isZero() ? "" : ` + tanker ${fmtLitres(p.receivedLitres)}`} ${MINUS} now ${fmtLitres(p.closingDipLitres)}`}
                </Text>
                <KeyValueRow label="Sold as per meters" value={fmtLitres(p.soldAsPerMeters)} />
                <Divider />
                <KeyValueRow label="Difference" value={<DifferenceValue value={p.difference} unit="litres" percentOf={p.soldAsPerTank} look="inline" withinLimit={p.withinLimit} />} />
              </Card>
            ))}
          </Fold>
        ) : null}
        {people.length ? (
          <Fold label="Who sold what">
            <Card>
              {people.map((s, i) => (
                <View key={s.shift} className="gap-4">
                  {i > 0 ? <Divider /> : null}
                  <Text variant="label" tone="secondary">{`Shift ${s.shift}`}</Text>
                  {s.people.map((p) => (
                    <KeyValueRow
                      key={p.staffId ?? "nobody"}
                      label={`${p.name} · ${(["HSD", "MS"] as const).flatMap((f) => (p.litres[f] ? [`${f} ${fmtLitres(p.litres[f])}`] : [])).join(" · ")}`}
                      value={p.rupees ? fmtRupees(p.rupees) : ""}
                    />
                  ))}
                </View>
              ))}
            </Card>
          </Fold>
        ) : null}
        <Fold label="More: IOCL stock, not settled yet, morning dip">
          <View>
            {tanks.map((t) => {
              const box = `iocl:${t.id}`;
              const r = readTypedNumber(boxes.value(box), 2);
              return (
                <RowInput
                  key={box}
                  label={`IOCL stock, ${FUEL_WORD[t.product].toLowerCase()}`}
                  sub="From the DSR, optional"
                  unit="L"
                  value={boxes.value(box)}
                  onChangeText={(v) => boxes.set(box, v)}
                  onFocus={() => boxes.enter(box)}
                  onBlur={() => boxes.leave(box)}
                  error={r.kind === "bad" ? r.message : undefined}
                  returnKeyType="done"
                />
              );
            })}
            {laterTypes.map((t) => {
              const box = `later:${t.id}`;
              const r = readTypedNumber(boxes.value(box), 2);
              return (
                <RowInput
                  key={box}
                  label={`${t.name} not settled yet`}
                  sub="Not in the bank yet, optional"
                  unit="₹"
                  value={boxes.value(box)}
                  onChangeText={(v) => boxes.set(box, v)}
                  onFocus={() => boxes.enter(box)}
                  onBlur={() => boxes.leave(box)}
                  error={r.kind === "bad" ? r.message : undefined}
                  returnKeyType="done"
                />
              );
            })}
          </View>
          <Button label="Change the morning dip" icon="edit" size="M" variant="ghost" onPress={() => onGo({ to: "openingDip" })} />
        </Fold>
      </View>
    </ScreenBody>
  );
}
