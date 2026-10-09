export type Grade = "excellent" | "very_good" | "good" | "acceptable" | "repeat";

export const GRADE_LABELS: Record<Grade, string> = {
  excellent: "ممتاز",
  very_good: "جيد جداً",
  good: "جيد",
  acceptable: "مقبول",
  repeat: "يُعاد",
};

export const GRADES: Grade[] = ["excellent", "very_good", "good", "acceptable", "repeat"];

/** Suggested grade from the number of mistakes; the teacher can always override it. */
export function gradeFromMistakes(mistakes: number): Grade {
  if (mistakes <= 0) return "excellent";
  if (mistakes <= 2) return "very_good";
  if (mistakes <= 4) return "good";
  if (mistakes <= 6) return "acceptable";
  return "repeat";
}

export const KIND_LABELS = { sabq: "السبق (جديد)", sabqi: "السبقي (قريب)", manzil: "المنزل (مراجعة)" } as const;
export const STATUS_LABELS = { present: "حاضر", absent: "غائب", late: "متأخر", excused: "بعذر" } as const;
export const ROLE_LABELS = { admin: "مدير", supervisor: "مشرف", teacher: "محفّظ", parent: "ولي أمر" } as const;

export function todayISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function dualDate(d = new Date()) {
  const hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(d);
  const greg = new Intl.DateTimeFormat("ar-DZ", { weekday: "long", day: "numeric", month: "long" }).format(d);
  return { hijri, greg };
}
