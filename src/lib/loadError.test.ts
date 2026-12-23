import { describe, expect, it } from "vitest";
import { loadError } from "./loadError";

describe("loadError", () => {
  const error = new Error("No internet");
  it("is an error only when there is nothing to show", () => {
    expect(loadError({ error, data: undefined })).toBe(error);
    expect(loadError({ error, data: { a: 1 } }, { error: null, data: undefined })).toBeNull();
  });
});
