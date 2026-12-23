import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { friendlyError } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import type { AlertChange, OwnerAlert } from "./model";

const MISSING_TABLE = ["42P01", "PGRST205"];

/** The owner's latest 50 alerts, newest first. Managers get none (Row Level Security), so it doesn't ask for them. */
export function useOwnerAlerts(pumpId: string, isOwner: boolean) {
  return useQuery({
    queryKey: ["ownerAlerts", pumpId],
    enabled: isOwner,
    refetchInterval: 60 * 1000,
    queryFn: async (): Promise<OwnerAlert[]> => {
      const [alerts, members] = await Promise.all([
        supabase
          .from("owner_alerts")
          .select("id, day_id, changes, last_change_at, seen_at, created_by, business_days(business_date)")
          .eq("pump_id", pumpId)
          .order("last_change_at", { ascending: false })
          .limit(50),
        supabase.from("pump_members").select("user_id, full_name").eq("pump_id", pumpId),
      ]);
      // Migration 19 not pasted yet: no alerts, not an error.
      if (alerts.error && MISSING_TABLE.includes(alerts.error.code)) return [];
      if (alerts.error) throw alerts.error;
      const names = new Map((members.data ?? []).map((m) => [m.user_id as string, m.full_name as string]));
      type Row = {
        id: string;
        day_id: string;
        changes: AlertChange[];
        last_change_at: string;
        seen_at: string | null;
        created_by: string | null;
        business_days: { business_date: string };
      };
      return (alerts.data as unknown as Row[]).map((r) => ({
        id: r.id,
        dayId: r.day_id,
        businessDate: r.business_days.business_date,
        who: (r.created_by && names.get(r.created_by)) || "a manager",
        lastChangeAt: r.last_change_at,
        seenAt: r.seen_at,
        changes: r.changes,
      }));
    },
  });
}

export function useMarkAlertsSeen(pumpId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ["save", "alertsSeen"],
    mutationFn: async (alerts: Pick<OwnerAlert, "id" | "lastChangeAt">[]) => {
      for (const a of alerts) {
        // Only if nothing was added since it was shown: a newer change stays new.
        const { error } = await supabase
          .from("owner_alerts")
          .update({ seen_at: new Date().toISOString() })
          .eq("id", a.id)
          .eq("last_change_at", a.lastChangeAt);
        if (error) throw new Error(friendlyError(error, "Couldn't save. Try again."), { cause: error });
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["ownerAlerts", pumpId] }),
  });
}
