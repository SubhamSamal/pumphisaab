import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Banner, Button, DateStepper, ErrorState, ScreenBody, Skeleton, Toast } from "@/components/ui";
import { daysNotSubmitted, shiftNow } from "@/features/day/model";
import { useOutbox } from "@/features/day/Outbox";
import { useRecentDays } from "@/features/day/queries";
import { useSaveState } from "@/features/day/saveState";
import { useSelectedDay } from "@/features/day/SelectedDay";
import type { ShiftPart } from "@/features/day/steps";
import { useWholeDay } from "@/features/day/useWholeDay";
import { useMembership } from "@/features/session/SessionProvider";
import { MainHeader } from "@/features/shell/MainHeader";
import { takeTodayNote } from "@/features/shell/todayNote";
import { TodayBody } from "@/features/today/TodayBody";
import { track } from "@/lib/analytics";
import { addDays } from "@/lib/businessDay";
import { friendlyError } from "@/lib/errors";
import { fmtDate } from "@/lib/format";

/** How far back the owner can go; managers: the pump's first day in the app (D127). */
const OWNER_DAYS_BACK = 366;

function daysAgo(today: string, date: string): string {
  const n = Math.round((Date.parse(today) - Date.parse(date)) / 86_400_000);
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`;
}

/** Today (D130): one big button that says what's next, a credit slip any time, and the day as 4 steps. */
export default function TodayScreen() {
  const me = useMembership();
  const router = useRouter();
  const pumpId = me.pump.id;
  const { today, serverKnown, date, isToday, setDate } = useSelectedDay();
  const isOwner = me.role === "owner";

  const whole = useWholeDay(pumpId, serverKnown ? date : undefined);
  const recent = useRecentDays(pumpId, serverKnown ? today : undefined);
  const save = useSaveState();
  const outbox = useOutbox();
  const [note, setNote] = useState<string | null>(null);
  const m = whole.model;

  const dayId = m?.day.id;
  useEffect(() => {
    if (dayId) track("day_opened", { date, is_today: isToday });
  }, [dayId, date, isToday]);

  // Read again on coming back: a submitted day's "Matched" is worked out by the database (D127),
  // and the owner may have set a new price (D129).
  const refetch = whole.refetchDay;
  useFocusEffect(
    useCallback(() => {
      const left = takeTodayNote();
      if (left) setNote(left);
      if (dayId) refetch();
    }, [dayId, refetch]),
  );
  const hideNote = useCallback(() => setNote(null), []);

  const minDate = isOwner ? addDays(today, -OWNER_DAYS_BACK) : (m?.setup.firstBusinessDate ?? today);
  // Yesterday or the day before, still open: the oldest first, because days are sent in order (D3).
  const late = isToday && m && recent.data ? (daysNotSubmitted(today, m.setup.firstBusinessDate, recent.data).at(-1) ?? null) : null;

  const openShift = (code: string, part: ShiftPart) => {
    track("section_opened", { section: `shift${code}` });
    router.push({ pathname: "/day/shift", params: { date, code, part } });
  };
  const openFinish = () => {
    track("section_opened", { section: "finish" });
    router.push({ pathname: "/day/finish", params: { date } });
  };

  return (
    <>
      <MainHeader title={me.pump.name} subtitle={fmtDate(date, "weekday")} />
      <ScreenBody>
        <DateStepper
          label={fmtDate(date, "weekday")}
          caption={daysAgo(today, date)}
          canPrevious={date > minDate}
          canNext={!isToday}
          onPrevious={() => setDate(addDays(date, -1))}
          onNext={() => setDate(addDays(date, 1))}
        />
        {note ? <Toast message={note} onDismiss={hideNote} /> : null}

        {outbox && outbox.dropped.length > 0 ? (
          <Banner
            tone="danger"
            title={`${outbox.dropped.length} entr${outbox.dropped.length === 1 ? "y" : "ies"} typed without internet couldn't be saved`}
            action={<Button label="OK" size="M" variant="secondary" onPress={outbox.dismissDropped} />}
          >
            {`${outbox.dropped[0].message} Check the numbers and type them again.`}
          </Banner>
        ) : null}

        {whole.failed ? (
          <ErrorState
            title="Couldn't open the day"
            body={friendlyError(whole.failed, "Couldn't reach the server. Check the internet and try again. Nothing you typed is lost.")}
            onRetry={whole.refetch}
          />
        ) : !m ? (
          <View className="gap-16">
            <Skeleton height={56} />
            <Skeleton height={56} />
            <Skeleton height={288} />
          </View>
        ) : (
          <TodayBody
            whole={m}
            date={date}
            isToday={isToday}
            isOwner={isOwner}
            late={late}
            save={save}
            onOpenDay={setDate}
            onShift={openShift}
            onFinish={openFinish}
            onSlip={() => router.push({ pathname: "/day/credit-slip", params: { date, code: shiftNow(m.shifts.shifts, Date.now()).slice(-1) } })}
            onPrices={() => router.push("/profile/prices")}
          />
        )}
      </ScreenBody>
    </>
  );
}
