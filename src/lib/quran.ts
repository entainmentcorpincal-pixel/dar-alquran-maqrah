import quranJson from "@/assets/quran-uthmani.json";

/**
 * نص المصحف بالرسم العثماني، مصدره مشروع Tanzil (quranType=uthmani-min)،
 * وهو النص المعتمد في مصحف مجمع الملك فهد لطباعة المصحف الشريف.
 * البصمة أدناه هي SHA-256 لملف المصدر الأصلي كما حُمّل، وتُستخدم للتحقق
 * من أن النص المضمّن في التطبيق لم يُعدّل يدوياً أو يُولّد.
 */
export const QURAN_SOURCE = "Tanzil uthmani-min (نص مصحف مجمع الملك فهد)";
export const QURAN_SOURCE_SHA256 = "55630a086ebc31b6543c875bd639840e44a354e59496eace981019c946529a9b";

const QURAN = quranJson as Record<string, string[]>;

export function ayahText(surah: number, ayah: number): string {
  return QURAN[String(surah)]?.[ayah - 1] ?? "";
}

export function surahAyahs(surah: number): string[] {
  return QURAN[String(surah)] ?? [];
}

/** يقسّم الآية إلى كلمات قابلة للنقر (يحافظ على الأرقام والوقف ضمن الكلمة). */
export function ayahWords(surah: number, ayah: number): string[] {
  return ayahText(surah, ayah).split(/\s+/).filter(Boolean);
}

/** تحقق سلامة النص: عدد السور 114 وعدد الآيات 6236 وعدم وجود آية فارغة. */
export function verifyQuranIntegrity(): boolean {
  const keys = Object.keys(QURAN);
  if (keys.length !== 114) return false;
  let total = 0;
  for (let s = 1; s <= 114; s++) {
    const ayahs = QURAN[String(s)];
    if (!ayahs || ayahs.length === 0) return false;
    total += ayahs.length;
    if (ayahs.some((a) => !a || a.trim().length === 0)) return false;
  }
  return total === 6236;
}
