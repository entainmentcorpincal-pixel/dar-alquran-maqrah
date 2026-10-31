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

import { payslipTotal, timesOverlap } from "./progress";
describe("payslipTotal", () => {
  it("monthly pays the fixed rate", () => expect(payslipTotal("monthly", 30000, 5, 0, 0).total).toBe(30000));
  it("per session multiplies by sessions", () => expect(payslipTotal("per_session", 1000, 12, 2000, 500).total).toBe(13500));
  it("never negative", () => expect(payslipTotal("monthly", 1000, 0, 0, 5000).total).toBe(0));
});
describe("timesOverlap", () => {
  it("back-to-back slots do not overlap", () => expect(timesOverlap("08:00", "09:00", "09:00", "10:00")).toBe(false));
  it("intersecting slots overlap", () => expect(timesOverlap("08:00", "09:30", "09:00", "10:00")).toBe(true));
});

import { coveredAyahs } from "./progress";
import { describe as d2, it as i2, expect as e2 } from "vitest";
d2("coveredAyahs", () => {
  i2("counts overlapping ranges once", () => { e2(coveredAyahs([{ from: 1, to: 5 }, { from: 4, to: 7 }], 7)).toBe(7); });
  i2("clamps past surah end", () => { e2(coveredAyahs([{ from: 5, to: 20 }], 7)).toBe(3); });
});
