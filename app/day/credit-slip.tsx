import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ErrorState, ScreenBody, ScreenHeader, Skeleton, useIsWide } from "@/components/ui";
import { useDay, useDaySetup, usePastSlips, useSalesData, useSalesSetup, useShiftData, type PastSlip } from "@/features/day/queries";
import { useDraftLoad } from "@/features/day/useDraft";
import { useMembership } from "@/features/session/SessionProvider";
import { SlipForm, type SlipDraft } from "@/features/slips/SlipForm";
import { draftKey } from "@/lib/drafts";
import { loadError } from "@/lib/loadError";

/** Add credit slips one after the other, or fix one (D130). After "Save, next slip" an empty slip is ready. */
export default function CreditSlipScreen() {
  const me = useMembership();
  const router = useRouter();
  const wide = useIsWide();
  const pumpId = me.pump.id;
  const { date, code, id } = useLocalSearchParams<{ date: string; code: string; id?: string }>();
  const setup = useDaySetup(pumpId);
  const day = useDay(pumpId, date);
  const shifts = useShiftData(day.data?.id);
  const salesSetup = useSalesSetup(pumpId);
  const sales = useSalesData(day.data?.id);
  const past = usePastSlips(pumpId);
  // What was typed but not saved yet stays on the phone (owner, 28 Sep).
  const key = draftKey("slip", pumpId, date ?? "", id ?? "new");
  const drafts = useDraftLoad<SlipDraft>(key);
  const [formNo, setFormNo] = useState(0);
  // Slips saved a moment ago, before the list reloads, so the next number is right at once.
  const [justSaved, setJustSaved] = useState<PastSlip[]>([]);
  const [shiftCode, setShiftCode] = useState(code);
  const [note, setNote] = useState<string | null>(null);
  const hideNote = useCallback(() => setNote(null), []);

  const parts = [setup, day, shifts, salesSetup, sales, past];
  const failed = loadError(...parts);
  const existing = id ? sales.data?.slips.find((x) => x.id === id) : undefined;
  const freshForm = () => {
    drafts.forget();
    setFormNo((n) => n + 1);
  };

  return (
    <>
      <ScreenHeader title="Credit slip" subtitle={existing ? `Slip ${existing.slipNo}` : undefined} wide={wide} onBack={() => router.back()} />
      {failed ? (
        <ScreenBody>
          <ErrorState title="Couldn't load" body="Check the internet and try again." onRetry={() => parts.forEach((p) => p.refetch())} />
        </ScreenBody>
      ) : !setup.data || !day.data || !shifts.data || !salesSetup.data || !sales.data || !past.data || !drafts.loaded ? (
        <ScreenBody>
          <Skeleton height={420} />
        </ScreenBody>
      ) : id && !existing ? (
        <ScreenBody>
          <ErrorState title="This slip isn't there any more" body="It may have been removed on another phone." onRetry={() => router.back()} />
        </ScreenBody>
      ) : (
        <SlipForm
          key={formNo}
          draftKey={key}
          draft={drafts.draft}
          pumpId={pumpId}
          setup={setup.data}
          day={day.data}
          shifts={shifts.data.shifts}
          startShift={existing ? (shifts.data.shifts.find((s) => s.id === existing.shiftId)?.code ?? code) : shiftCode}
          salesSetup={salesSetup.data}
          past={[...justSaved, ...past.data]}
          existing={existing}
          note={note}
          onHideNote={hideNote}
          onStartAgain={freshForm}
          onSaved={(slip, savedIn, text) => {
            if (existing) return router.back();
            setJustSaved((l) => [slip, ...l]);
            setShiftCode(savedIn);
            setNote(text);
            freshForm();
          }}
          onRemoved={() => router.back()}
        />
      )}
    </>
  );
}
