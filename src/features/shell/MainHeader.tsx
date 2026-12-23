import { useRouter } from "expo-router";
import { BellButton, ScreenHeader, useIsWide } from "@/components/ui";
import { splitAlerts } from "@/features/alerts/model";
import { useOwnerAlerts } from "@/features/alerts/queries";
import { useMembership } from "@/features/session/SessionProvider";

/** Header for the main tabs: title (and optional subtitle) with the bell top right. */
export function MainHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const router = useRouter();
  const wide = useIsWide();
  const me = useMembership();
  const alerts = useOwnerAlerts(me.pump.id, me.role === "owner");
  return (
    <ScreenHeader
      title={title}
      subtitle={subtitle}
      wide={wide}
      right={<BellButton count={splitAlerts(alerts.data ?? []).fresh.length} onPress={() => router.push("/alerts")} />}
    />
  );
}
