import { useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { Banner, Button, Card, Fold, RowInput, ScreenBody, StickyActionBar, Text } from "@/components/ui";
import { shiftLitres, type Product } from "@/calc";
import { evaluate, inUseNozzles, lineKey, openingKey, openingOf, shiftInputs, shiftProgress, type TypedClosings } from "@/features/day/model";
import { useApproveMeterChange, useSaveNozzleReading, type Day, type DaySetup, type NozzleLine, type SetupNozzle, type Shift, type ShiftData } from "@/features/day/queries";
import { FUEL_WORD } from "@/features/day/steps";
import { useTyped, type SendBox } from "@/features/day/useTyped";
import type { StaffMember } from "@/features/setup/queries";
import { track } from "@/lib/analytics";
import { Decimal } from "@/lib/decimal";
import { fmtClock, fmtDate, fmtLitres, fmtMeter, istDate } from "@/lib/format";
import { readTypedNumber } from "@/lib/numberInput";
import type { TypedDraft } from "@/lib/typed";
import { NozzlePeople } from "./NozzlePeople";
import { OpeningSheet, type OpeningSheetState } from "./OpeningSheet";
import { TestingCard } from "./TestingCard";
import { WhoWorked } from "./WhoWorked";

const FUELS: Product[] = ["HSD", "MS"];
const openBox = (nozzleId: string) => `open:${nozzleId}`;
/** Only where there's no earlier closing to copy (the first reading in the app). */
const typesOpening = (line: NozzleLine | undefined) => !line?.hasPrevious || !line.previousClosing;

export type MetersStepProps = {
  pumpId: string;
  isOwner: boolean;
  setup: DaySetup;
  day: Day;
  data: ShiftData;
  shift: Shift;
  staff: StaffMember[];
  /** Who worked this shift the day before. */
  yesterday: string[];
  draftKey: string;
  draft: TypedDraft | null;
  /** Numbers are waiting on the phone for the internet. */
  waiting: boolean;
  tabs: React.ReactNode;
  onNext: () => void;
};

/** Step 1 of a shift (D130, PRD F5): one closing meter per nozzle, who worked, the 5 L test. H1, H2, H8. */
export function MetersStep({ pumpId, isOwner, setup, day, data, shift, staff, yesterday, draftKey, draft, waiting, tabs, onNext }: MetersStepProps) {
  const saveReading = useSaveNozzleReading(pumpId, day.id);
  const approve = useApproveMeterChange(day.id);
  const [openedAt] = useState(() => Date.now());
  const [problem, setProblem] = useState<string | null>(null);
  const [sheet, setSheet] = useState<OpeningSheetState>(null);

  const nozzles = FUELS.flatMap((f) => inUseNozzles(setup).filter((n) => n.product === f));
  const lineOf = (nozzleId: string) => data.lines.find((l) => l.shiftId === shift.id && l.nozzleId === nozzleId);
  const saved = Object.fromEntries(
    nozzles.flatMap((n) => {
      const line = lineOf(n.id);
      return [[n.id, line?.closing ?? ""], ...(typesOpening(line) ? [[openBox(n.id), line?.openingTyped ? (line.opening ?? "") : ""]] : [])];
    }),
  ) as Record<string, string>;

  const send: SendBox = (box, value, { failed, read }) => {
    const isOpening = box.startsWith("open:");
    const nozzleId = isOpening ? box.slice(5) : box;
    const line = lineOf(nozzleId);
    const r = readTypedNumber(value, 2);
    if (r.kind === "bad") return false;
    const number = r.kind === "ok" ? r.value : null;
    const opening = typesOpening(line) ? readTypedNumber(read(openBox(nozzleId)), 2) : null;
    const from = opening ? (opening.kind === "ok" ? opening.value : null) : openingOf(line);
    if (!isOpening && number && from && new Decimal(number).lessThan(from)) {
      // H1: half-typed or wrong, so it stays on the phone; the database would refuse it too.
      track("hard_error_shown", { rule_code: "H1", section: `shift${shift.code}` });
      return false;
    }
    setProblem(null);
    saveReading.mutate(
      {
        shiftId: shift.id,
        nozzleId,
        ...(isOpening ? { opening: number, openingTyped: number !== null } : { closing: number }),
      },
      {
        onSuccess: () => track("field_autosaved", { section: `shift${shift.code}` }),
        onError: (e) => {
          track("draft_save_failed", { section: `shift${shift.code}` });
          failed();
          setProblem(e.message);
        },
      },
    );
    return true;
  };
  const boxes = useTyped(draftKey, draft, saved, send);

  // What the engine sees: whole, valid numbers only.
  const typed: TypedClosings = {};
  for (const n of nozzles) {
    const c = readTypedNumber(boxes.value(n.id), 2);
    typed[lineKey(shift.id, n.id)] = c.kind === "ok" ? c.value : null;
    if (typesOpening(lineOf(n.id))) {
      const o = readTypedNumber(boxes.value(openBox(n.id)), 2);
      typed[openingKey(shift.id, n.id)] = o.kind === "ok" ? o.value : null;
    }
  }
  const inputs = shiftInputs(setup, data, typed);
  const litres = shiftLitres(inputs[data.shifts.findIndex((s) => s.id === shift.id)]);
  const issues = evaluate(setup, day, [], inputs).hardErrors.filter((e) => e.where?.shift === shift.code);
  const progress = shiftProgress(shift, setup, data, typed);
  const people = data.attendants.filter((a) => a.shiftId === shift.id);
  const tests = data.tests.filter((t) => t.shiftId === shift.id);
  const index = data.shifts.findIndex((s) => s.id === shift.id);
  const before = index > 0 ? data.shifts[index - 1] : undefined;
  const wrong = issues.some((i) => i.code === "H1");
  const sold = litres.soldAsPerMeters.HSD.plus(litres.soldAsPerMeters.MS);
  // Saved = kept safely: on the server, or waiting on the phone for the internet.
  const kept = nozzles.filter((n) => typed[lineKey(shift.id, n.id)] && !boxes.unsent.includes(n.id)).length;

  const refs = useRef<Record<string, TextInput | null>>({});
  const focusNext = (after: string) => {
    const start = nozzles.findIndex((n) => n.id === after);
    const next = [...nozzles.slice(start + 1), ...nozzles.slice(0, start)].find((n) => !boxes.value(n.id));
    if (next) refs.current[next.id]?.focus();
    else refs.current[after]?.blur();
  };

  const next = () => {
    boxes.flushAll();
    if (progress.done) track("section_completed", { section: `shift${shift.code}`, duration_sec: Math.round((Date.now() - openedAt) / 1000) });
    onNext();
  };

  const row = (n: SetupNozzle) => {
    const line = lineOf(n.id);
    const firstReading = typesOpening(line);
    const opening = firstReading ? typed[openingKey(shift.id, n.id)] : openingOf(line);
    const closing = readTypedNumber(boxes.value(n.id), 2);
    const openingTyped = readTypedNumber(boxes.value(openBox(n.id)), 2);
    const h1 = issues.some((i) => i.code === "H1" && i.where?.nozzleId === n.id);
    const sale = opening && closing.kind === "ok" && !h1 ? new Decimal(closing.value).minus(opening) : null;
    const pending = line?.meterChange === "PENDING";
    const approved = line?.meterChange === "APPROVED" && line.openingTyped;
    return (
      <View key={n.id}>
        {firstReading ? (
          <RowInput
            label={`${n.label} opening`}
            sub={line?.hasPrevious ? `${before ? `Shift ${before.code}` : "Last night"} has no closing meter yet` : "Meter when the shift started"}
            value={boxes.value(openBox(n.id))}
            onChangeText={(v) => boxes.set(openBox(n.id), v)}
            onFocus={() => boxes.enter(openBox(n.id))}
            onBlur={() => boxes.leave(openBox(n.id))}
            error={openingTyped.kind === "bad" ? openingTyped.message : undefined}
            onSubmitEditing={() => refs.current[n.id]?.focus()}
            a11y={`${n.label} opening meter`}
          />
        ) : null}
        <RowInput
          label={n.label}
          sub={[firstReading ? null : `Opening ${opening ? fmtMeter(opening) : "—"}`, sale ? `Sold ${fmtLitres(sale)}` : null].filter(Boolean).join("\n") || undefined}
          value={boxes.value(n.id)}
          onChangeText={(v) => boxes.set(n.id, v)}
          onFocus={() => boxes.enter(n.id)}
          onBlur={() => boxes.leave(n.id)}
          error={closing.kind === "bad" ? closing.message : h1 ? `Less than the opening. Type ${opening ? fmtMeter(opening) : "the opening"} or more.` : undefined}
          inputRef={(el) => {
            refs.current[n.id] = el;
          }}
          onSubmitEditing={() => focusNext(n.id)}
          a11y={`${n.label} closing meter`}
        />
        {pending || approved ? (
          <View className="flex-row flex-wrap items-center gap-8 py-8">
            <Text variant="label" weight="400" tone={pending ? "warning" : "success"} className="min-w-0 flex-1">
              {pending
                ? isOwner
                  ? `New opening waits for your OK (last closing ${fmtMeter(line?.previousClosing ?? "0")}).`
                  : "New opening waits for the owner. Keep working."
                : `Meter change approved (last closing ${fmtMeter(line?.previousClosing ?? "0")}).`}
            </Text>
            {pending && isOwner && line?.readingId ? (
              <Button
                label="Approve"
                icon="check"
                size="M"
                loading={approve.isPending}
                onPress={() =>
                  approve.mutate(line.readingId as string, {
                    onSuccess: () => track("meter_change_approved", { shift: shift.code }),
                    onError: (e) => setProblem(e.message),
                  })
                }
              />
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const testing = <TestingCard pumpId={pumpId} setup={setup} day={day} shift={shift} tests={tests} issues={issues} />;
  // The 5 L test is done in the morning; in the other shifts it stays out of the way unless there was one.
  const testingUpFront = shift.code === "A" || tests.length > 0;
  const changeable = nozzles.filter((n) => !typesOpening(lineOf(n.id)));

  return (
    <>
      <ScreenBody
        sticky={
          <StickyActionBar
            note={
              <View className="flex-row flex-wrap items-center justify-between gap-8">
                <Text variant="label" weight="600" tone={wrong ? "danger" : kept > 0 ? "success" : "secondary"}>
                  {wrong
                    ? "Fix the red meter"
                    : kept === 0
                      ? `0 of ${progress.total} meters`
                      : `✓ ${kept === progress.total ? "All meters" : `${kept} of ${progress.total}`} saved${waiting ? " on this phone" : ""}`}
                </Text>
                {progress.typedCount > 0 ? <Text variant="number-inline">{`${fmtLitres(sold)} sold`}</Text> : null}
              </View>
            }
          >
            {progress.typedCount === progress.total && people.length === 0 ? (
              <Text variant="label" tone="warning" className="text-center">
                Tap who worked, at the top
              </Text>
            ) : null}
            <Button label="Next: money" variant={progress.done && !wrong ? "primary" : "secondary"} onPress={next} />
          </StickyActionBar>
        }
      >
        {tabs}
        {istDate(shift.endsAt) !== day.businessDate ? (
          <Text variant="label" weight="400" tone="secondary">
            {`Counts in ${fmtDate(day.businessDate, "short")}. Ends at ${fmtClock(shift.endsAt)} on ${fmtDate(istDate(shift.endsAt), "short")}.`}
          </Text>
        ) : null}
        {problem ? <Banner tone="danger" title={problem} /> : null}

        <WhoWorked pumpId={pumpId} dayId={day.id} shiftId={shift.id} staff={staff} people={people} yesterday={yesterday} onProblem={setProblem} />

        {FUELS.map((fuel) => {
          const own = nozzles.filter((n) => n.product === fuel);
          if (own.length === 0) return null;
          return (
            <View key={fuel}>
              <View className="flex-row items-end justify-between gap-12">
                <Text variant="heading" tone={fuel === "HSD" ? "hsd" : "ms"}>
                  {FUEL_WORD[fuel]}
                </Text>
                <Text variant="label" tone="secondary" className="w-[176px] text-right">
                  Closing meter now
                </Text>
              </View>
              {own.map(row)}
            </View>
          );
        })}

        {testingUpFront ? testing : null}

        <Fold label={testingUpFront ? "More: meter changed, who was on which nozzle" : "More: 5 L test, meter changed, who was on which nozzle"}>
          {testingUpFront ? null : testing}
          {changeable.length ? (
            <Card>
              <Text variant="heading">Meter changed or repaired?</Text>
              <Text variant="label" weight="400" tone="secondary">
                Tap the nozzle and type its new opening.
              </Text>
              <View className="flex-row flex-wrap gap-8">
                {changeable.map((n) => (
                  <Button key={n.id} label={n.label} size="M" variant="secondary" onPress={() => setSheet({ nozzle: n, line: lineOf(n.id) })} />
                ))}
              </View>
            </Card>
          ) : null}
          <Card>
            <NozzlePeople
              pumpId={pumpId}
              setup={setup}
              day={day}
              shift={shift}
              ticked={staff.filter((s) => people.some((p) => p.staffId === s.id))}
              picks={(data.nozzlePeople ?? []).filter((p) => p.shiftId === shift.id)}
              locked={false}
            />
          </Card>
        </Fold>
      </ScreenBody>

      <OpeningSheet pumpId={pumpId} dayId={day.id} shift={shift} before={before} state={sheet} isOwner={isOwner} onClose={() => setSheet(null)} />
    </>
  );
}
