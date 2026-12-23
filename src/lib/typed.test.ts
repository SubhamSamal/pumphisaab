import { describe, expect, it } from "vitest";
import { restoreTyped, sameValue, typeInto, unsentBoxes } from "./typed";
import { idFrom } from "./uuid";

describe("typed numbers kept on the phone (D130)", () => {
  it("knows the same number written two ways, and that empty isn't zero", () => {
    expect(sameValue("1200", "1200.00")).toBe(true);
    expect(sameValue("", "0")).toBe(false);
    expect(sameValue("12.", "12")).toBe(false);
  });

  it("keeps only what the server doesn't have yet", () => {
    const boxes = { a: { v: "100", was: "" }, b: { v: "200", was: "" }, c: { v: "", was: "5" } };
    expect(Object.keys(unsentBoxes(boxes, { a: "100.00", c: "5" }))).toEqual(["b", "c"]);
  });

  it("sends a number typed back to the old one while the wrong one is on its way", () => {
    expect(Object.keys(unsentBoxes({ a: { v: "5000", was: "5000", sent: "5500" } }, { a: "5000" }))).toEqual(["a"]);
  });

  it("brings typing back, unless another phone saved a newer number", () => {
    const draft = { boxes: { a: { v: "100", was: "" }, b: { v: "200", was: "150" }, c: { v: "7", was: "" } }, open: "a" };
    expect(restoreTyped(draft, { b: "150.00", c: "9" })).toEqual({ a: { v: "100", was: "" }, b: { v: "200", was: "150" } });
    expect(restoreTyped(null, {})).toEqual({});
  });
});

describe("correcting a number, then the app closes", () => {
  it("brings the correction back when the first number was saved", () => {
    const again = typeInto({ v: "5000", was: "" }, "5500", "5000.00");
    expect(restoreTyped({ boxes: { cash: again }, open: "cash" }, { cash: "5000.00" })).toEqual({ cash: { v: "5500", was: "5000.00" } });
  });
  it("also when the first number was still on its way", () => {
    const again = typeInto({ v: "5000", was: "", sent: "5000" }, "5500", "");
    expect(Object.keys(restoreTyped({ boxes: { cash: again }, open: "cash" }, { cash: "5000.00" }))).toEqual(["cash"]);
    expect(restoreTyped({ boxes: { cash: again }, open: "cash" }, { cash: "7000" })).toEqual({});
  });
});

describe("idFrom", () => {
  const a = "0b3f6c1e-8a55-4d0e-9c1a-2f6d1e7a9b10";
  const b = "f2a4d9c7-11e2-4b6f-8d3c-5a7e9012cdef";
  it("gives the same well-formed id for the same pair, another for another pair", () => {
    expect(idFrom(a, b)).toBe(idFrom(a, b));
    expect(idFrom(a, b)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(idFrom(a, b, 1)).not.toBe(idFrom(a, b));
    expect(idFrom(a, b)).not.toBe(idFrom(a, "f2a4d9c7-11e2-4b6f-8d3c-5a7e9012cdee"));
  });
});
