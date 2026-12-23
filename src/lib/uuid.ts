/**
 * A random id made on the phone for a new list row (a test, later slips and expenses), so that
 * sending the same save twice (a retry after a network drop) updates one row instead of making two.
 * Not used for anything secret.
 */
export function newId(): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } };
  if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * The same id every time for the same two ids (e.g. a shift and an expense type), so one box saved
 * from two phones, or sent twice, is still one row. `n` gives the next id when the first is already used for something else.
 */
export function idFrom(a: string, b: string, n = 0): string {
  const x = a.replace(/-/g, "");
  const y = b.replace(/-/g, "");
  const h = [...x].map((c, i) => (parseInt(c, 16) ^ parseInt(y[i], 16)).toString(16));
  h[12] = "8"; // "made by the app's own rule"
  h[16] = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  h[31] = (parseInt(h[31], 16) ^ (n & 0xf)).toString(16);
  const s = h.join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}
