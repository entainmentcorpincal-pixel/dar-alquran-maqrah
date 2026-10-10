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
