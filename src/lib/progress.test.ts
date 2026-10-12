import { describe, it, expect } from "vitest";
import { invoiceStatus, surahProgress } from "./progress";

describe("invoiceStatus", () => {
  it("nothing paid is unpaid", () => expect(invoiceStatus(2000, 0)).toBe("unpaid"));
  it("part paid is partial", () => expect(invoiceStatus(2000, 500)).toBe("partial"));
  it("full amount is paid", () => expect(invoiceStatus(2000, 2000)).toBe("paid"));
});

describe("surahProgress", () => {
  it("no ranges is none", () => expect(surahProgress([], 7)).toBe("none"));
  it("gaps stay partial", () => expect(surahProgress([{ from: 1, to: 3 }, { from: 5, to: 7 }], 7)).toBe("partial"));
  it("overlapping ranges covering all ayahs is done", () => expect(surahProgress([{ from: 1, to: 4 }, { from: 3, to: 7 }], 7)).toBe("done"));
});

import { examResult, earlyWarning } from "./progress";
describe("examResult", () => {
  it("60 passes", () => expect(examResult(60)).toBe("pass"));
  it("59 fails", () => expect(examResult(59)).toBe("fail"));
});
describe("earlyWarning", () => {
  it("3 absences in 14 days warns", () => expect(earlyWarning(3, 1)).not.toBeNull());
  it("7 days without recitation warns", () => expect(earlyWarning(0, 7)).not.toBeNull());
  it("regular student has no warning", () => expect(earlyWarning(2, 6)).toBeNull());
});
