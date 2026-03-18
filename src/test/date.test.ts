import { describe, expect, it } from "vitest";
import { buildShowUrl, getIndiaDateCode, getNextRunDate } from "../date.js";

describe("date helpers", () => {
  it("builds the India date code from the current instant", () => {
    const now = new Date("2026-03-18T18:20:00.000Z");
    expect(getIndiaDateCode(now)).toBe("20260318");
  });

  it("builds the theatre URL for a date code", () => {
    expect(buildShowUrl("https://example.com/base", "20260319")).toBe("https://example.com/base/20260319");
  });

  it("returns the next India-local 4:44 AM run", () => {
    const beforeRun = new Date("2026-03-18T23:00:00.000Z");
    expect(getNextRunDate(beforeRun).toISOString()).toBe("2026-03-18T23:14:00.000Z");

    const afterRun = new Date("2026-03-18T23:20:00.000Z");
    expect(getNextRunDate(afterRun).toISOString()).toBe("2026-03-19T23:14:00.000Z");
  });
});
