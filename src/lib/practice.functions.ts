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
