import { useState } from "react";
import { View } from "react-native";
import { Banner, Card, Chip, ChipGroup, FieldError, FieldHint, Fold, NumericInput, SegmentedControl, Text } from "@/components/ui";
import { measureCheck, type Issue, type Product } from "@/calc";
import { inUseNozzles } from "@/features/day/model";
import { useDeleteTest, useSaveTest, type Day, type DaySetup, type Shift, type Test } from "@/features/day/queries";
import { FUEL_WORD } from "@/features/day/steps";
import { Decimal } from "@/lib/decimal";
import { fmtDifference, fmtLitres } from "@/lib/format";
import { readTypedNumber } from "@/lib/numberInput";
import { idFrom } from "@/lib/uuid";

type Answer = "ALL" | "NO" | "SOME";

/** The 5 L test (D130, D110): one question for all nozzles. The fuel goes back in the tank, so it is taken off the sale. */
export function TestingCard({ pumpId, setup, day, shift, tests, issues }: { pumpId: string; setup: DaySetup; day: Day; shift: Shift; tests: Test[]; issues: Issue[] }) {
  const saveTest = useSaveTest(pumpId, day.id);
  const deleteTest = useDeleteTest(day.id);
  const nozzles = inUseNozzles(setup);
  const tested = (nozzleId: string) => tests.some((t) => t.nozzleId === nozzleId);
  const fromSaved: Answer | null = tests.length === 0 ? null : nozzles.every((n) => tested(n.id)) ? "ALL" : "SOME";
  const [answered, setAnswered] = useState<Answer | null>(null);
  const answer = answered ?? fromSaved;
  const problem = (saveTest.error ?? deleteTest.error)?.message;
  const litres = setup.rules.testing.defaultLitres;

  // One id per shift and nozzle, so two quick taps (or two phones) never make two tests.
  const add = (nozzleId: string) => !tested(nozzleId) && saveTest.mutate({ id: idFrom(shift.id, nozzleId), shiftId: shift.id, nozzleId, litres });
  const remove = (nozzleId: string) => tests.filter((t) => t.nozzleId === nozzleId).forEach((t) => deleteTest.mutate(t.id));
  const choose = (a: Answer) => {
    setAnswered(a);
    if (a === "ALL") nozzles.forEach((n) => add(n.id));
    if (a === "NO") nozzles.forEach((n) => remove(n.id));
  };

  const takenOff = (["HSD", "MS"] as Product[])
    .map((f) => ({ f, l: tests.filter((t) => nozzles.find((n) => n.id === t.nozzleId)?.product === f).reduce((s, t) => s.plus(t.litres), new Decimal(0)) }))
    .filter((x) => !x.l.isZero());

  return (
    <Card>
      <View>
        <Text variant="heading">{`${litres} L test on every nozzle?`}</Text>
        <Text variant="label" weight="400" tone="secondary">
          Fuel poured back in the tank
        </Text>
      </View>
      <SegmentedControl
        options={[
          { value: "ALL", label: "Yes, all" },
          { value: "NO", label: "No" },
          { value: "SOME", label: "Some" },
        ]}
        value={answer}
        onChange={choose}
      />
      {answer === "SOME" ? (
        <ChipGroup>
          {nozzles.map((n) => (
            <Chip key={n.id} label={n.label} selected={tested(n.id)} onPress={() => (tested(n.id) ? remove(n.id) : add(n.id))} />
          ))}
        </ChipGroup>
      ) : null}
      {takenOff.length ? (
        <Text variant="label" weight="400" tone="secondary">
          {`Taken off the sale: ${takenOff.map((x) => `${FUEL_WORD[x.f].toLowerCase()} ${fmtLitres(x.l)}`).join(", ")}`}
        </Text>
      ) : null}
      {issues
        .filter((i) => i.code === "H8")
        .map((i) => (
          <FieldError key={i.message} message={i.message} />
        ))}
      {problem ? <Banner tone="danger" title={problem} /> : null}
      {tests.length ? (
        <Fold label="What the 5 L measure showed (optional)">
          {tests.map((t) => (
            <TestDetail key={t.id} test={t} label={nozzles.find((n) => n.id === t.nozzleId)?.label ?? "Nozzle"} setup={setup} onSave={(change) => saveTest.mutate({ id: t.id, shiftId: shift.id, nozzleId: t.nozzleId, litres: t.litres, ...change })} />
          ))}
        </Fold>
      ) : null}
    </Card>
  );
}

/** One nozzle's test: litres the meter ran, and (D110) what the measure really got. */
function TestDetail({ test, label, setup, onSave }: { test: Test; label: string; setup: DaySetup; onSave: (change: { litres?: string; measured?: string | null }) => void }) {
  const [litres, setLitres] = useState(test.litres);
  const [measured, setMeasured] = useState(test.measured ?? "");
  const l = readTypedNumber(litres, 2);
  const m = readTypedNumber(measured, 2);
  const zero = l.kind === "empty" || (l.kind === "ok" && new Decimal(l.value).isZero());
  const check = m.kind === "ok" && l.kind === "ok" && !zero ? measureCheck(l.value, m.value, setup.rules) : null;
  const saveLitres = () => l.kind === "ok" && !zero && !new Decimal(l.value).equals(test.litres) && onSave({ litres: l.value });
  const saveMeasured = () => {
    if (m.kind === "bad") return;
    const value = m.kind === "ok" ? m.value : null;
    const saved = test.measured ?? null;
    if (value === saved || (value && saved && new Decimal(value).equals(saved))) return;
    onSave({ measured: value });
  };
  return (
    <View className="gap-8 border-t border-border pt-12">
      <Text variant="body" weight="600">
        {label}
      </Text>
      <View className="flex-row gap-8">
        <View className="min-w-0 flex-1">
          <NumericInput label="Meter ran" value={litres} onChangeText={setLitres} onBlur={saveLitres} unit="L" compact error={l.kind === "bad" ? l.message : zero ? "Type the litres." : undefined} />
        </View>
        <View className="min-w-0 flex-1">
          <NumericInput
            label="Measure got"
            value={measured}
            onChangeText={setMeasured}
            onBlur={saveMeasured}
            unit="L"
            compact
            returnKeyType="done"
            error={m.kind === "bad" ? m.message : undefined}
            warning={check ? !check.withinLimit : false}
          />
        </View>
      </View>
      {check ? (
        check.withinLimit ? (
          <FieldHint>{`Measure OK: ${check.error.isZero() ? "same as the meter" : fmtDifference(check.error, "litres").text} (${check.errorPercent.toFixed(2)}%).`}</FieldHint>
        ) : (
          <Text variant="label" weight="600" tone={check.error.isPositive() ? "danger" : "warning"}>
            {check.error.isPositive()
              ? `Gives ${fmtLitres(check.error)} more than the meter shows (${check.errorPercent.abs().toFixed(2)}%). The owner will see this.`
              : `Gives ${fmtLitres(check.error.abs())} less than the meter shows (${check.errorPercent.abs().toFixed(2)}%): customers get less. The owner will see this.`}
          </Text>
        )
      ) : null}
    </View>
  );
}
