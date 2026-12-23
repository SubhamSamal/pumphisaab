import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { clearDraft, writeDraft } from "@/lib/drafts";
import { restoreTyped, typeInto, unsentBoxes, type TypedDraft, type TypedEntry } from "@/lib/typed";

/**
 * Sends one box. Return false when the number can't be
 * sent (half-typed, or refused by a check on screen); call `failed` if the server refuses it. `read` gives what another box shows now.
 */
export type SendBox = (box: string, value: string, how: { failed: () => void; read: (box: string) => string }) => boolean;

/**
 * Boxes that save by themselves (D130). Every letter is kept on the phone as it is typed. A box is
 * sent when it is left, when the screen closes, and when the app goes to the background, except
 * the box still being typed in: its number may be half-typed, so it stays on the phone until the
 * person comes back and leaves it. Load the draft first with useDraftLoad.
 */
export function useTyped(key: string, draft: TypedDraft | null, saved: Record<string, string>, send: SendBox) {
  const [boxes, setBoxes] = useState<Record<string, TypedEntry>>(() => restoreTyped(draft, saved));
  const [open, setOpen] = useState<string | null>(null);
  const [leftOpen, setLeftOpen] = useState(() => draft?.open ?? null);
  const unsent = unsentBoxes(boxes, saved);
  // Safely saved and not being typed in: forget it, so a later change from another phone shows here
  // and this older number is never sent again.
  if (Object.keys(boxes).some((k) => k !== open && !(k in unsent))) {
    setBoxes((b) => Object.fromEntries(Object.entries(b).filter(([k]) => k === open || k in unsent)));
  }

  // Kept on the phone, one write after the other so an old one never lands last.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const kept: TypedDraft = { boxes: unsent, open: open ?? leftOpen };
  const json = Object.keys(unsent).length ? JSON.stringify(kept) : "";
  useEffect(() => {
    queue.current = queue.current.then(() => (json ? writeDraft(AsyncStorage, key, JSON.parse(json) as TypedDraft) : clearDraft(AsyncStorage, key)));
  }, [key, json]);

  const value = (box: string) => boxes[box]?.v ?? saved[box] ?? "";

  // The number last sent per box, so leaving a box twice sends it once.
  const sent = useRef<Record<string, string>>({});
  const flush = (...skip: (string | null)[]) => {
    for (const [box, e] of Object.entries(unsent)) {
      if (skip.includes(box) || sent.current[box] === e.v) continue;
      const failed = () => {
        if (sent.current[box] === e.v) delete sent.current[box];
      };
      if (!send(box, e.v, { failed, read: value })) continue;
      sent.current[box] = e.v;
      setBoxes((b) => (b[box] ? { ...b, [box]: { ...b[box], sent: e.v } } : b));
    }
  };
  const now = useRef({ flush, open, leftOpen });
  useEffect(() => {
    now.current = { flush, open, leftOpen };
  });

  useEffect(() => {
    // Typing brought back from last time: send the finished numbers now.
    now.current.flush(now.current.leftOpen);
    const sub = AppState.addEventListener("change", (s) => s !== "active" && now.current.flush(now.current.open, now.current.leftOpen));
    return () => {
      sub.remove();
      // Leaving the screen is leaving the box. A half-typed one brought back and never touched still waits.
      now.current.flush(now.current.leftOpen);
    };
  }, []);

  return {
    value,
    set: (box: string, v: string) => {
      if (!(box in boxes)) delete sent.current[box];
      setBoxes((b) => ({ ...b, [box]: typeInto(b[box], v, saved[box] ?? "") }));
      if (leftOpen === box) setLeftOpen(null);
    },
    /** Props for a box: remember which one is open, and send it when it is left. */
    enter: (box: string) => setOpen(box),
    leave: (box: string) => {
      setOpen((o) => (o === box ? null : o));
      if (leftOpen === box) setLeftOpen(null);
      flush(leftOpen === box ? null : leftOpen);
    },
    /** Send everything typed so far (before "Shift done"). */
    flushAll: () => flush(),
    /** Typed on this phone and not known to be saved yet. */
    touched: (box: string) => box in boxes,
    unsent: Object.keys(unsent),
  };
}
export type Typed = ReturnType<typeof useTyped>;
