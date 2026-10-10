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
