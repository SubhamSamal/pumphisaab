import { useLocalSearchParams, useRouter } from "expo-router";
import { ErrorState, SaveIndicator, ScreenBody, ScreenHeader, Skeleton, useIsWide } from "@/components/ui";
import { useSettlements } from "@/features/day/queries";
import { useSaveState } from "@/features/day/saveState";
import { useSelectedDay } from "@/features/day/SelectedDay";
import { useDraftLoad } from "@/features/day/useDraft";
import { useWholeDay } from "@/features/day/useWholeDay";
import { FinishForm } from "@/features/finish/FinishForm";
import { useMembership } from "@/features/session/SessionProvider";
import { useStaff } from "@/features/setup/queries";
import { leaveTodayNote } from "@/features/shell/todayNote";
import { addDays } from "@/lib/businessDay";
import { draftKey } from "@/lib/drafts";
import { fmtDate } from "@/lib/format";
import type { TypedDraft } from "@/lib/typed";

/** The day's last step (D130): dips, tanker, the result, send to the owner. */
export default function FinishScreen() {
  const me = useMembership();
  const router = useRouter();
  const wide = useIsWide();
  const { date } = useLocalSearchParams<{ date: string }>();
  const { today, setDate } = useSelectedDay();
  const whole = useWholeDay(me.pump.id, date);
  const staff = useStaff(me.pump.id);
  const settlements = useSettlements(whole.model?.day.id);
  const save = useSaveState();
  const key = draftKey("finish", me.pump.id, date ?? "");
  const drafts = useDraftLoad<TypedDraft>(key);
  const m = whole.model;

  return (
    <>
      <ScreenHeader
        title="Finish the day"
        subtitle={date ? fmtDate(date, "weekday") : undefined}
        wide={wide}
        onBack={() => router.back()}
        right={m ? <SaveIndicator state={save.state} waiting={save.waiting} /> : undefined}
      />
      {whole.failed ? (
        <ScreenBody>
          <ErrorState title="Couldn't load the day" body="Check the internet and try again. Nothing you typed is lost." onRetry={whole.refetch} />
        </ScreenBody>
      ) : !m || !drafts.loaded || settlements.isPending ? (
        <ScreenBody>
          <Skeleton height={160} />
          <Skeleton height={96} />
          <Skeleton height={280} />
        </ScreenBody>
      ) : (
        <FinishForm
          pumpId={me.pump.id}
          whole={m}
          staff={staff.data ?? []}
          settlements={settlements.data ?? []}
          draftKey={key}
          draft={drafts.draft}
          waiting={save.waiting}
          onGo={(t) => {
            if (t.to === "shift") return router.push({ pathname: "/day/shift", params: { date, code: t.code, part: t.part } });
            if (t.to === "openingDip") return router.push({ pathname: "/day/opening-dip", params: { date } });
            if (t.to === "expenses") return router.push({ pathname: "/day/expenses", params: { date } });
            if (t.to === "newTanker") return router.push({ pathname: "/day/tanker", params: { date } });
            if (t.to === "tanker") return router.navigate("/tanker");
            if (t.to === "slips") return router.navigate("/slips");
          }}
          onSent={(isMatched) => {
            leaveTodayNote(`${fmtDate(m.day.businessDate, "short")} sent to the owner · ${isMatched ? "Matched" : "Not matched"}`);
            const next = addDays(m.day.businessDate, 1);
            if (next <= today) setDate(next);
            router.navigate("/");
          }}
          onBack={() => router.navigate("/")}
        />
      )}
    </>
  );
}
