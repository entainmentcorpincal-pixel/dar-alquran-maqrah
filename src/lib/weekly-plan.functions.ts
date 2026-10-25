import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type WeeklyPlan = {
  summary: string;
  days: { day: string; minutes: number; task: string; tip: string }[];
  parentTips: string[];
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "days", "parentTips"],
  properties: {
    summary: { type: "string" },
    days: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["day", "minutes", "task", "tip"],
        properties: { day: { type: "string" }, minutes: { type: "number" }, task: { type: "string" }, tip: { type: "string" } },
      },
    },
    parentTips: { type: "array", items: { type: "string" } },
  },
};

const SYSTEM = `أنت مشرف تربوي في مدرسة قرآنية مجانية بالجزائر. أعدّ خطة مراجعة منزلية أسبوعية لطفل يتابعها وليّ أمره.
- اعتمد على جلسات التسميع والحضور المرسلة فقط، وقدّم السور والمقاطع التي تكررت فيها الأخطاء أو ضعفت درجتها.
- لا تتجاوز الدقائق المتاحة يومياً، ولا تضع مراجعة إلا في الأيام المتاحة.
- لكل يوم: المهمة (اسم السورة وأرقام الآيات وعدد مرات التكرار) ونصيحة قصيرة للولي.
- لا تكتب أي نص قرآني إطلاقاً؛ أسماء السور وأرقام الآيات فقط.
- أسلوب لطيف مشجّع، دون عقوبات. أجب بالعربية بصيغة JSON.`;

const LABEL: Record<string, string> = { present: "حاضر", absent: "غائب", late: "متأخر", excused: "معذور" };

export const generateWeeklyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      studentId: z.string().uuid(),
      minutes: z.number().int().min(5).max(180),
      days: z.array(z.string().max(20)).min(1).max(7),
      goal: z.string().min(1).max(200),
      note: z.string().max(1000),
    }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ plan: WeeklyPlan | null; error: string | null }> => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { plan: null, error: "خدمة الذكاء الاصطناعي غير مُعدّة" };
    const { data: st } = await context.supabase.from("students").select("id").eq("id", data.studentId).maybeSingle();
    if (!st) return { plan: null, error: "لا تملك صلاحية على هذا الطالب" };
    const [rec, att] = await Promise.all([
      context.supabase.from("recitations").select("created_at, kind, from_ayah, to_ayah, grade, mistakes, note, surah:surahs(name)")
        .eq("student_id", data.studentId).order("created_at", { ascending: false }).limit(40),
      context.supabase.from("attendance").select("date, status").eq("student_id", data.studentId).order("date", { ascending: false }).limit(30),
    ]);
    const recLines = (rec.data ?? []).map((r) => {
      const x = r as unknown as { created_at: string; kind: string; from_ayah: number; to_ayah: number; grade: string; mistakes: number | null; note: string | null; surah: { name: string } | null };
      return `${x.created_at.slice(0, 10)} ${x.kind} ${x.surah?.name ?? ""} ${x.from_ayah}-${x.to_ayah} تقدير:${x.grade} أخطاء:${x.mistakes ?? 0}${x.note ? ` ملاحظة:${x.note}` : ""}`;
    });
    const attLines = (att.data ?? []).map((a) => `${a.date}: ${LABEL[a.status] ?? a.status}`);
    const user = `الوقت المتاح يومياً: ${data.minutes} دقيقة\nالأيام المتاحة: ${data.days.join("، ")}\nهدف المراجعة: ${data.goal}\nملاحظات الولي: ${data.note || "لا توجد"}\n\nجلسات التسميع (الأحدث أولاً):\n${recLines.join("\n") || "لا توجد"}\n\nالحضور:\n${attLines.join("\n") || "لا يوجد"}`;
    let res: Response | null = null;
    for (let i = 0; i < 3; i++) {
      res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, "X-Lovable-AIG-SDK": "fetch" },
        body: JSON.stringify({
          model: "openai/gpt-6-astra",
          reasoning_effort: "low",
          stream: true,
          messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
          response_format: { type: "json_schema", json_schema: { name: "weekly_plan", strict: true, schema: SCHEMA } },
        }),
      });
      if (res.status !== 429 && res.status < 500) break;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1) + Math.random() * 500));
    }
    if (!res || !res.ok || !res.body) {
      console.error("ai gateway", res?.status, await res?.text().catch(() => ""));
      if (res?.status === 402) return { plan: null, error: "نفد رصيد الذكاء الاصطناعي لهذا الشهر" };
      if (res?.status === 429 || (res?.status ?? 500) >= 500) return { plan: null, error: "الخدمة مشغولة، حاول بعد قليل" };
      return { plan: null, error: "تعذّر إعداد الخطة" };
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "", text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const parts = buf.split("\n");
      buf = parts.pop() ?? "";
      for (const line of parts) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const p = t.slice(5).trim();
        if (p === "[DONE]") continue;
        try { text += (JSON.parse(p) as { choices?: { delta?: { content?: string } }[] }).choices?.[0]?.delta?.content ?? ""; } catch { /* partial */ }
      }
    }
    try {
      const plan = JSON.parse(text) as WeeklyPlan;
      if (!Array.isArray(plan.days)) throw new Error("shape");
      return { plan, error: null };
    } catch {
      return { plan: null, error: "ردّ غير صالح، حاول مرة أخرى" };
    }
  });
