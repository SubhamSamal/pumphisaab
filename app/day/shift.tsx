import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ErrorState, SaveIndicator, ScreenBody, ScreenHeader, Skeleton, StepTabs, useIsWide } from "@/components/ui";
import { shiftHours } from "@/features/day/model";
import { useYesterdayPeople } from "@/features/day/queries";
import { useSaveState } from "@/features/day/saveState";
import type { ShiftPart } from "@/features/day/steps";
import { useDraftLoad } from "@/features/day/useDraft";
import { useWholeDay } from "@/features/day/useWholeDay";
import { useMembership } from "@/features/session/SessionProvider";
import { useStaff } from "@/features/setup/queries";
import { leaveTodayNote } from "@/features/shell/todayNote";
import { MetersStep } from "@/features/shift/MetersStep";
import { MoneyStep } from "@/features/shift/MoneyStep";
import { ResultStep, type ShiftResult } from "@/features/shift/ResultStep";
import { draftKey } from "@/lib/drafts";
import { loadError } from "@/lib/loadError";
import type { TypedDraft } from "@/lib/typed";

/** One shift, two steps in sight all the time (D130): 1 Meters, 2 Money. A short or excess then shows what to check. */
export default function ShiftScreen() {
  const me = useMembership();
  const router = useRouter();
  const wide = useIsWide();
  const { date, code, part: asked } = useLocalSearchParams<{ date: string; code: string; part?: ShiftPart }>();
  const pumpId = me.pump.id;
  const whole = useWholeDay(pumpId, date);
  const staff = useStaff(pumpId);
  const yesterday = useYesterdayPeople(pumpId, date, code);
  const save = useSaveState();
  const [part, setPart] = useState<ShiftPart>(asked === "money" ? "money" : "meters");
  const [result, setResult] = useState<ShiftResult | null>(null);
  // What was typed and not sent yet stays on the phone, one draft per step.
  const key = draftKey(part, pumpId, date ?? "", code ?? "");
  const drafts = useDraftLoad<TypedDraft>(key);

  const m = whole.model;
  const shift = m?.shifts.shifts.find((s) => s.code === code);
  const step = m?.steps.find((s) => s.code === code);
  const failed = whole.failed ?? loadError(staff);
  const ready = m && shift && step && staff.data && !yesterday.isPending && drafts.loaded;

  const go = (p: ShiftPart) => {
    setResult(null);
    setPart(p);
  };
  const tabs = step ? (
    <StepTabs
      tabs={[
        { value: "meters", label: "Meters", done: step.metersDone },
        { value: "money", label: "Money", done: Boolean(shift?.salesDoneAt) },
      ]}
      value={part}
      onChange={go}
    />
  ) : null;

  return (
    <>
      <ScreenHeader
        title={result ? `Shift ${code} done` : `Shift ${code}`}
        subtitle={shift ? shiftHours(shift) : undefined}
        wide={wide}
        onBack={() => (result ? setResult(null) : router.back())}
        right={ready ? <SaveIndicator state={save.state} waiting={save.waiting} /> : undefined}
      />
      {failed ? (
        <ScreenBody>
          <ErrorState title="Couldn't load the shift" body="Check the internet and try again. Nothing you typed is lost." onRetry={() => (whole.refetch(), staff.refetch())} />
        </ScreenBody>
      ) : !ready ? (
        <ScreenBody>
          <Skeleton height={56} />
          <Skeleton height={96} />
          <Skeleton height={320} />
        </ScreenBody>
      ) : result ? (
        <ResultStep
          code={shift.code}
          result={result}
          next={m.steps.find((s) => !s.done && s.code !== code)?.code ?? null}
          onFix={() => setResult(null)}
          onNext={(next) =>
            next ? router.replace({ pathname: "/day/shift", params: { date, code: next } }) : router.replace({ pathname: "/day/finish", params: { date } })
          }
          onToday={() => router.navigate("/")}
        />
      ) : part === "meters" ? (
        <MetersStep
          key={key}
          pumpId={pumpId}
          isOwner={me.role === "owner"}
          setup={m.setup}
          day={m.day}
          data={m.shifts}
          shift={shift}
          staff={staff.data}
          yesterday={yesterday.data ?? []}
          draftKey={key}
          draft={drafts.draft}
          waiting={save.waiting > 0}
          tabs={tabs}
          onNext={() => go("money")}
        />
      ) : (
        <MoneyStep
          key={key}
          pumpId={pumpId}
          day={m}
          shift={shift}
          step={step}
          draftKey={key}
          draft={drafts.draft}
          tabs={tabs}
          onSlip={(id) => router.push({ pathname: "/day/credit-slip", params: { date, code, ...(id ? { id } : {}) } })}
          onExpense={(p) => router.push({ pathname: "/day/expense", params: { date, code, ...p } })}
          onMeters={() => go("meters")}
          onDone={(r) => {
            if (r && !r.withinLimit) return setResult(r);
            leaveTodayNote(r ? `Shift ${code} done · Matched` : `Shift ${code} money saved. Its meters are still left.`);
            router.navigate("/");
          }}
        />
      )}
    </>
  );
}
