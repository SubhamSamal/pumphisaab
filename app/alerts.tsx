import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Banner, Button, EmptyState, ErrorState, ScreenBody, ScreenHeader, Skeleton, useIsWide } from "@/components/ui";
import { AlertCard } from "@/features/alerts/AlertCard";
import { splitAlerts, type OwnerAlert } from "@/features/alerts/model";
import { useMarkAlertsSeen, useOwnerAlerts } from "@/features/alerts/queries";
import { useSelectedDay } from "@/features/day/SelectedDay";
import { useMembership } from "@/features/session/SessionProvider";
import { track } from "@/lib/analytics";

/** The bell. Owner: changes managers made to submitted days (D127). New ones first, seen ones folded. */
export default function AlertsScreen() {
  const router = useRouter();
  const wide = useIsWide();
  const me = useMembership();
  const isOwner = me.role === "owner";
  const { setDate } = useSelectedDay();
  const alerts = useOwnerAlerts(me.pump.id, isOwner);
  const seen = useMarkAlertsSeen(me.pump.id);
  const [showSeen, setShowSeen] = useState(false);

  useEffect(() => {
    track("alerts_opened");
  }, []);

  const lists = splitAlerts(alerts.data ?? []);
  const openDay = (a: OwnerAlert) => {
    setDate(a.businessDate);
    router.push({ pathname: "/day/finish", params: { date: a.businessDate } });
  };
  const markSeen = (list: OwnerAlert[]) => seen.mutate(list, { onSuccess: () => track("alerts_seen", { count: list.length }) });

  return (
    <>
      <ScreenHeader title="Alerts" wide={wide} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <ScreenBody>
        {seen.error ? <Banner tone="danger" title={seen.error.message} /> : null}
        {!isOwner ? (
          <EmptyState icon="bell" title="No alerts" body="Alerts for managers come later." />
        ) : alerts.isPending ? (
          <Skeleton height={200} />
        ) : alerts.isError ? (
          <ErrorState title="Couldn't load the alerts" body="Check the internet and try again." onRetry={() => alerts.refetch()} />
        ) : (
          <>
            {lists.fresh.length === 0 ? (
              <EmptyState icon="bell" title="Nothing new" body="When a manager changes a submitted day, you see it here with the old and new number." />
            ) : null}
            {lists.fresh.length > 1 ? (
              <Button label="Mark all as seen" size="M" variant="secondary" loading={seen.isPending} onPress={() => markSeen(lists.fresh)} />
            ) : null}
            {lists.fresh.map((a) => (
              <AlertCard key={a.id} alert={a} saving={seen.isPending} onSeen={() => markSeen([a])} onOpen={() => openDay(a)} />
            ))}
            {lists.seen.length > 0 ? (
              <Button
                label={showSeen ? "Hide seen alerts" : `Show seen alerts (${lists.seen.length})`}
                size="M"
                variant="ghost"
                icon={showSeen ? "chevronUp" : "chevronDown"}
                onPress={() => setShowSeen((v) => !v)}
              />
            ) : null}
            {showSeen ? lists.seen.map((a) => <AlertCard key={a.id} alert={a} onOpen={() => openDay(a)} />) : null}
          </>
        )}
      </ScreenBody>
    </>
  );
}
