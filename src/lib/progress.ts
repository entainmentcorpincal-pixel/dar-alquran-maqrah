export type InvoiceStatus = "unpaid" | "partial" | "paid";

/** Status of an invoice from its amount and the total paid. No late fees are ever added. */
export function invoiceStatus(amount: number, paid: number): InvoiceStatus {
  if (paid <= 0) return "unpaid";
  if (paid + 0.001 < amount) return "partial";
  return "paid";
}

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = { unpaid: "غير مدفوعة", partial: "مدفوعة جزئياً", paid: "مدفوعة" };

export function formatDZD(n: number) {
  return `${new Intl.NumberFormat("ar-DZ", { maximumFractionDigits: 2 }).format(n)} د.ج`;
}

export type SurahProgress = "none" | "partial" | "done";

/**
 * Memorization progress of one surah from its new-memorization (sabq) ranges.
 * "done" only when the union of ranges covers every ayah 1..ayahCount.
 */
export function surahProgress(ranges: { from: number; to: number }[], ayahCount: number): SurahProgress {
  if (!ranges.length) return "none";
  const covered = new Array<boolean>(ayahCount + 1).fill(false);
  for (const r of ranges) for (let a = Math.max(1, r.from); a <= Math.min(ayahCount, r.to); a++) covered[a] = true;
  let n = 0;
  for (let a = 1; a <= ayahCount; a++) if (covered[a]) n++;
  if (n === 0) return "none";
  return n === ayahCount ? "done" : "partial";
}

/** Exam pass mark is 60/100. */
export const PASS_MARK = 60;
export function examResult(score: number): "pass" | "fail" {
  return score >= PASS_MARK ? "pass" : "fail";
}

/** Early warning: 3+ absences in the last 14 days, or no recitation for 7+ days. */
export function earlyWarning(absencesLast14: number, daysSinceLastRecitation: number | null): string | null {
  if (absencesLast14 >= 3) return `غاب ${absencesLast14} مرات في أسبوعين`;
  if (daysSinceLastRecitation === null) return "لم يُسجَّل له تسميع بعد";
  if (daysSinceLastRecitation >= 7) return `لا تسميع منذ ${daysSinceLastRecitation} أيام`;
  return null;
}

/** Payslip total: monthly = rate; per_session = rate x sessions; plus bonus minus deduction, never below 0. */
export function payslipTotal(payType: "monthly" | "per_session", rate: number, sessions: number, bonus: number, deduction: number) {
  const base = payType === "monthly" ? rate : rate * sessions;
  return { base, total: Math.max(0, base + bonus - deduction) };
}

/** True when two time ranges on the same day overlap ("HH:MM" strings). */
export function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart < bEnd && bStart < aEnd;
}

/** Number of distinct ayahs covered by the given ranges, clamped to 1..ayahCount. */
export function coveredAyahs(ranges: { from: number; to: number }[], ayahCount: number): number {
  const covered = new Set<number>();
  for (const r of ranges) for (let a = Math.max(1, r.from); a <= Math.min(ayahCount, r.to); a++) covered.add(a);
  return covered.size;
}
