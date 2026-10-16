import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const ERROR_CATEGORIES = {
  hifz: "حفظ ونسيان",
  rabt: "ربط بين الآيات",
  tashkeel: "ضبط وتشكيل",
  ghunnah: "غنّة",
  idgham: "إدغام وإخفاء",
  madd: "مدود",
  qalqalah: "قلقلة",
  makharij: "مخارج الحروف",
} as const;
export type ErrorCategory = keyof typeof ERROR_CATEGORIES;

const Input = z.object({
  surahName: z.string().min(1).max(50),
  surahId: z.number().int().min(1).max(114),
  from: z.number().int().min(1),
  to: z.number().int().min(1),
  mistakes: z.number().int().min(0).max(200),
  categories: z.array(z.enum(Object.keys(ERROR_CATEGORIES) as [ErrorCategory, ...ErrorCategory[]])).max(8),
  words: z.array(z.string().max(60)).max(40),
  teacherNote: z.string().max(500),
});

export type PracticePlan = {
  analysis: string;
  exercises: { title: string; reference: string; instruction: string; repetitions: number }[];
  days: { day: number; focus: string; tasks: string[] }[];
  teacherTip: string;
};

const SYSTEM = `أنت مشرف تربوي خبير في تحفيظ القرآن الكريم وأحكام التجويد برواية حفص عن عاصم.
مهمتك: تحليل أخطاء تسميع طالب واقتراح تمارين مراجعة موجّهة وخطة تدريب لثلاثة أيام.
قواعد صارمة لا تُخالف:
- لا تكتب أي نص قرآني إطلاقاً، ولا جزءاً من آية، ولا تقتبس كلمات الآيات. استعمل الإحالات فقط: اسم السورة ورقم الآية (مثل: البقرة 5–7).
- إن ذُكرت كلمات أخطأ فيها الطالب فلا تُعِد كتابتها؛ أشر إليها بعبارة "الكلمات المعلَّمة".
- اكتب بالعربية الفصحى المبسّطة، بأسلوب تشجيعي موجّه للمعلّم.
- التمارين عملية: تكرار المقطع 5–10 مرات، ربط الآية بما قبلها وما بعدها، الاستماع لقارئ متقن، التسميع على زميل.
- أعد JSON فقط بالشكل: {"analysis":string,"exercises":[{"title":string,"reference":string,"instruction":string,"repetitions":number}],"days":[{"day":1,"focus":string,"tasks":[string]}],"teacherTip":string}
- 3 إلى 5 تمارين، و3 أيام بالضبط.`;

export const generatePracticePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ plan: PracticePlan | null; error: string | null }> => {
    const key = process.env["GEMINI_API_KEY"];
    if (!key) return { plan: null, error: "مفتاح Gemini غير مُعدّ" };
    const cats = data.categories.map((c) => ERROR_CATEGORIES[c]).join("، ") || "غير محدد";
    const user = `السورة: ${data.surahName} (رقم ${data.surahId})، الآيات ${data.from}–${data.to}.
عدد الأخطاء: ${data.mistakes}. أنواع الأخطاء: ${cats}.
عدد الكلمات المعلَّمة في المصحف: ${data.words.length}.
ملاحظة المعلّم: ${data.teacherNote || "لا توجد"}.`;
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } },
    });
    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body });
      if (res.status !== 503 && res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1) + Math.random() * 500));
    }
    if (!res || !res.ok) {
      console.error("gemini error", res?.status, await res?.text().catch(() => ""));
      if (res?.status === 429 || res?.status === 503) return { plan: null, error: "خدمة الذكاء الاصطناعي مشغولة حالياً، حاول بعد قليل" };
      return { plan: null, error: "تعذّر توليد الخطة" };
    }
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    try {
      const plan = JSON.parse(text) as PracticePlan;
      if (!Array.isArray(plan.exercises) || !Array.isArray(plan.days)) throw new Error("shape");
      return { plan, error: null };
    } catch {
      return { plan: null, error: "ردّ غير صالح من النموذج، حاول مرة أخرى" };
    }
  });

const PatternInput = z.object({
  studentId: z.string().uuid(),
  manualHistory: z.string().max(3000),
});

export type PatternReport = {
  summary: string;
  patterns: { title: string; evidence: string; severity: "عالية" | "متوسطة" | "منخفضة" }[];
  priorities: { rank: number; reference: string; reason: string; action: string }[];
  nextSessions: string[];
};

const PATTERN_SYSTEM = `أنت مشرف تربوي خبير في تحفيظ القرآن الكريم وأحكام التجويد برواية حفص عن عاصم.
ستتلقى سجل تسميع سابق لطالب (سور، آيات، عدد أخطاء، تقديرات، ملاحظات) وقد يضيف المعلّم سجلاً يدوياً.
مهمتك: استخراج الأنماط المتكررة في الأخطاء، وترتيب أولويات المراجعة القادمة.
قواعد صارمة:
- لا تكتب أي نص قرآني إطلاقاً ولا تقتبس كلمات الآيات؛ استعمل الإحالات فقط (اسم السورة وأرقام الآيات).
- إن وردت كلمات في الملاحظات فلا تُعِد كتابتها؛ قل "الكلمات المعلَّمة".
- اعتمد على البيانات المعطاة فقط، ولا تخترع جلسات.
- أعد JSON فقط: {"summary":string,"patterns":[{"title":string,"evidence":string,"severity":"عالية"|"متوسطة"|"منخفضة"}],"priorities":[{"rank":number,"reference":string,"reason":string,"action":string}],"nextSessions":[string]}
- 2 إلى 5 أنماط، و3 إلى 6 أولويات مرتبة، و3 توصيات للجلسات القادمة.`;

export const analyzeErrorPatterns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => PatternInput.parse(d))
  .handler(async ({ data, context }): Promise<{ report: PatternReport | null; error: string | null }> => {
    const key = process.env["GEMINI_API_KEY"];
    if (!key) return { report: null, error: "مفتاح Gemini غير مُعدّ" };
    const { data: rows } = await context.supabase
      .from("recitations")
      .select("kind, from_ayah, to_ayah, mistakes, grade, note, created_at, surah:surahs(id, name)")
      .eq("student_id", data.studentId)
      .order("created_at", { ascending: false })
      .limit(60);
    const lines = (rows ?? []).map((r) => {
      const s = (r as unknown as { surah: { id: number; name: string } | null }).surah;
      const note = (r.note ?? "").replace(/كلمات أخطأ فيها:[^\n]*/g, (m) => `كلمات معلَّمة (${m.split("،").length})`).slice(0, 200);
      return `${String(r.created_at).slice(0, 10)} | ${r.kind} | ${s?.name ?? "?"} ${r.from_ayah}-${r.to_ayah} | أخطاء ${r.mistakes} | ${r.grade}${note ? ` | ${note}` : ""}`;
    });
    if (lines.length === 0 && !data.manualHistory.trim()) return { report: null, error: "لا يوجد سجل لتحليله؛ أضف سجلاً يدوياً" };
    const user = `السجل المحفوظ (${lines.length} جلسة، الأحدث أولاً):\n${lines.join("\n") || "لا يوجد"}\n\nسجل يدوي من المعلّم:\n${data.manualHistory || "لا يوجد"}`;
    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: PATTERN_SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: "low" } },
    });
    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
    let res: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body });
      if (res.status !== 503 && res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1) + Math.random() * 500));
    }
    if (!res || !res.ok) {
      console.error("gemini error", res?.status, await res?.text().catch(() => ""));
      if (res?.status === 429 || res?.status === 503) return { report: null, error: "خدمة الذكاء الاصطناعي مشغولة حالياً، حاول بعد قليل" };
      return { report: null, error: "تعذّر التحليل" };
    }
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    try {
      const report = JSON.parse(text) as PatternReport;
      if (!Array.isArray(report.patterns) || !Array.isArray(report.priorities)) throw new Error("shape");
      return { report, error: null };
    } catch {
      return { report: null, error: "ردّ غير صالح من النموذج، حاول مرة أخرى" };
    }
  });
