import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ERROR_CATEGORIES, generatePracticePlan, type ErrorCategory, type PracticePlan } from "@/lib/practice.functions";

type Props = {
  surahName: string; surahId: number; from: number; to: number; mistakes: number;
  words: string[]; teacherNote: string; onAppendNote: (text: string) => void;
};

export function planToText(p: PracticePlan) {
  return [
    `خطة المراجعة: ${p.analysis}`,
    ...p.days.map((d) => `اليوم ${d.day} (${d.focus}): ${d.tasks.join("؛ ")}`),
  ].join("\n");
}

export function PracticePlanCard(props: Props) {
  const gen = useServerFn(generatePracticePlan);
  const [cats, setCats] = useState<Set<ErrorCategory>>(new Set());
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<PracticePlan | null>(null);

  function toggle(c: ErrorCategory) {
    setCats((s) => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n; });
  }

  async function run() {
    setLoading(true); setPlan(null);
    try {
      const r = await gen({ data: { surahName: props.surahName, surahId: props.surahId, from: props.from, to: props.to, mistakes: props.mistakes, categories: [...cats], words: props.words, teacherNote: props.teacherNote } });
      if (r.error) toast.error(r.error); else setPlan(r.plan);
    } catch { toast.error("تعذّر الاتصال"); }
    finally { setLoading(false); }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h3 className="flex items-center gap-2 font-bold"><Sparkles className="h-5 w-5 text-accent" /> خطة تدريب ذكية</h3>
      <p className="text-sm text-muted-foreground">اختر أنواع الأخطاء ثم ولّد تمارين مراجعة وخطة لثلاثة أيام.</p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(ERROR_CATEGORIES) as ErrorCategory[]).map((c) => (
          <button key={c} onClick={() => toggle(c)} className={`rounded-full border px-3 py-1.5 text-sm ${cats.has(c) ? "border-primary bg-primary text-primary-foreground" : ""}`}>{ERROR_CATEGORIES[c]}</button>
        ))}
      </div>
      <Button onClick={run} disabled={loading} variant="outline" className="h-12 w-full font-bold">
        {loading ? "جارٍ التوليد…" : "توليد خطة التدريب"}
      </Button>
      {plan && (
        <div className="space-y-3 text-sm">
          <p className="leading-relaxed">{plan.analysis}</p>
          <div className="space-y-2">
            {plan.exercises.map((e, i) => (
              <div key={i} className="rounded-xl border bg-background p-3">
                <div className="flex justify-between font-bold"><span>{e.title}</span><span className="text-primary">×{e.repetitions}</span></div>
                <div className="text-xs text-muted-foreground">{e.reference}</div>
                <p className="mt-1">{e.instruction}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-2">
            {plan.days.map((d) => (
              <div key={d.day} className="rounded-xl bg-secondary p-3">
                <div className="font-bold">اليوم {d.day}: {d.focus}</div>
                <ul className="mt-1 list-disc pr-5">{d.tasks.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            ))}
          </div>
          {plan.teacherTip && <p className="rounded-xl border border-accent p-3">💡 {plan.teacherTip}</p>}
          <Button className="w-full" onClick={() => { props.onAppendNote(planToText(plan)); toast.success("أُضيفت الخطة إلى ملاحظة التسميع"); }}>إضافة الخطة إلى الملاحظة</Button>
        </div>
      )}
    </section>
  );
}
