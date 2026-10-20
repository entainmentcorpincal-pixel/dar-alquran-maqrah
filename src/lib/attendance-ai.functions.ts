import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AttendanceInsight = {
  summary: string;
  pattern: string;
  level: "تنبيه مبكر" | "متابعة اعتيادية" | "تحفيز وتكريم";
  actions: string[];
  parentMessage: string;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "pattern", "level", "actions", "parentMessage"],
  properties: {
    summary: { type: "string" },
    pattern: { type: "string" },
    level: { type: "string", enum: ["تنبيه مبكر", "متابعة اعتيادية", "تحفيز وتكريم"] },
    actions: { type: "array", items: { type: "string" } },
    parentMessage: { type: "string" },
  },
};

const SYSTEM = `أنت مشرف تربوي في مدرسة قرآنية مجانية بالجزائر. حلّل سجل حضور طالب وملاحظات المعلّم.
- اعتمد على البيانات فقط ولا تخترع أياماً.
- اذكر النمط (أيام الأسبوع، تكرار الغياب أو التأخر، تحسّن أو تراجع).
- اقترح 3 إلى 5 خطوات عملية لطيفة للمعلّم.
- اكتب رسالة قصيرة مهذّبة لولي الأمر بأسلوب المدارس القرآنية، دون ذكر رسوم أو عقوبات.
- لا تكتب أي نص قرآني. أجب بالعربية بصيغة JSON.`;

const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const LABEL: Record<string, string> = { present: "حاضر", absent: "غائب", late: "متأخر", excused: "معذور" };

export const analyzeAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid(), note: z.string().max(1500) }).parse(d))
  .handler(async ({ data, context }): Promise<{ insight: AttendanceInsight | null; error: string | null }> => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { insight: null, error: "خدمة الذكاء الاصطناعي غير مُعدّة" };
    const { data: rows } = await context.supabase
      .from("attendance").select("date, status").eq("student_id", data.studentId)
      .order("date", { ascending: false }).limit(90);
    if (!rows?.length && !data.note.trim()) return { insight: null, error: "لا يوجد سجل حضور لتحليله" };
    const lines = (rows ?? []).map((r) => `${r.date} (${DAYS[new Date(r.date).getUTCDay()]}): ${LABEL[r.status] ?? r.status}`);
    const user = `سجل الحضور (${lines.length} يوماً، الأحدث أولاً):\n${lines.join("\n") || "لا يوجد"}\n\nملاحظات المعلّم:\n${data.note || "لا توجد"}`;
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
          response_format: { type: "json_schema", json_schema: { name: "attendance_insight", strict: true, schema: SCHEMA } },
        }),
      });
      if (res.status !== 429 && res.status < 500) break;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1) + Math.random() * 500));
    }
    if (!res || !res.ok || !res.body) {
      console.error("ai gateway", res?.status, await res?.text().catch(() => ""));
      if (res?.status === 402) return { insight: null, error: "نفد رصيد الذكاء الاصطناعي لهذا الشهر" };
      if (res?.status === 429 || (res?.status ?? 500) >= 500) return { insight: null, error: "الخدمة مشغولة، حاول بعد قليل" };
      return { insight: null, error: "تعذّر التحليل" };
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
      const insight = JSON.parse(text) as AttendanceInsight;
      if (!Array.isArray(insight.actions)) throw new Error("shape");
      return { insight, error: null };
    } catch {
      return { insight: null, error: "ردّ غير صالح، حاول مرة أخرى" };
    }
  });
