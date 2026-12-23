import { describe, expect, it } from "vitest";
import { alertByline, changeValue, foldChanges, splitAlerts, type OwnerAlert } from "./model";

const alert = (id: string, seenAt: string | null): OwnerAlert => ({
  id,
  dayId: "d",
  businessDate: "2026-12-20",
  who: "Ramesh",
  lastChangeAt: "2026-12-22T20:35:00Z",
  seenAt,
  changes: [],
});

describe("owner alerts (D127)", () => {
  it("shows each number in its own unit", () => {
    expect(changeValue("150490.00", "RS")).toBe("₹1,50,490.00");
    expect(changeValue("4.98", "L")).toBe("4.98 L");
    expect(changeValue("123.4", "CM")).toBe("123.4 cm");
    expect(changeValue("48210.50", "METER")).toBe("48,210.50");
    expect(changeValue("3", "COUNT")).toBe("3");
    expect(changeValue("Suresh", "TEXT")).toBe("Suresh");
  });

  it("says not entered when there was nothing, and never for zero", () => {
    expect(changeValue(null, "RS")).toBe("not entered");
    expect(changeValue("0.00", "RS")).toBe("₹0.00");
  });

  it("gives the time in India, also after midnight", () => {
    expect(alertByline(alert("a", null))).toBe("Changed by Ramesh, 23 Dec, 2:05 AM");
  });

  it("puts shifts in order, then the rest, and folds only when two or more would hide", () => {
    const c = (label: string) => ({ key: label, label, unit: "RS" as const, old: "1", new: "2" });
    const five = ["HSD-1 closing dip", "Shift C · Paytm", "Shift A · Paytm", "Shift A · Cash", "Shift B · Paytm"].map(c);
    expect(foldChanges(five).shown.map((x) => x.label)).toEqual(["Shift A · Paytm", "Shift A · Cash", "Shift B · Paytm", "Shift C · Paytm", "HSD-1 closing dip"]);
    expect(foldChanges(five).folded).toEqual([]);
    expect(foldChanges([...five, c("Tanker")]).folded.map((x) => x.label)).toEqual(["HSD-1 closing dip", "Tanker"]);
  });

  it("splits new from seen and keeps the order", () => {
    const { fresh, seen } = splitAlerts([alert("a", null), alert("b", "2026-12-23T00:00:00Z"), alert("c", null)]);
    expect(fresh.map((a) => a.id)).toEqual(["a", "c"]);
    expect(seen.map((a) => a.id)).toEqual(["b"]);
  });
});
