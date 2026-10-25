import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { generateWeeklyPlan, type WeeklyPlan } from "@/lib/weekly-plan.functions";

const DAYS = ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
const MINUTES = [15, 30, 45, 60];
const GOALS = ["تثبيت المحفوظ الجديد", "معالجة المواضع التي تكررت فيها الأخطاء", "مراجعة عامة لما سبق حفظه", "الاستعداد للاختبار"];

export function WeeklyPlanCard({ studentId, studentName }: { studentId: string; studentName: string }) {
  const run = useServerFn(generateWeeklyPlan);
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(30);
  const [days, setDays] = useState<string[]>(DAYS.slice(0, 6));
  const [goal, setGoal] = useState<string>(GOALS[1]!);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setLoading(true); setError(null); setPlan(null);
    try {
      const r = await run({ data: { studentId, minutes, days: DAYS.filter((d) => days.includes(d)), goal, note } });
      setPlan(r.plan); setError(r.error);
    } catch { setError("تعذّر إعداد الخطة"); }
    setLoading(false);
  };

  const print = () => {
    if (!plan) return;
    const w = window.open("", "_blank");
    if (!w) return;
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    w.document.write(`<html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>خطة مراجعة ${esc(studentName)}</title><style>body{font-family:Tajawal,Arial,sans-serif;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #999;padding:8px;text-align:right}th{background:#eee}</style></head><body><h2>دار القرآن الكريم — خطة المراجعة الأسبوعية</h2><p><b>${esc(studentName)}</b> · ${esc(goal ?? "")} · ${minutes} دقيقة يومياً</p><p>${esc(plan.summary)}</p><table><tr><th>اليوم</th><th>المهمة</th><th>الدقائق</th><th>نصيحة</th><th>✓</th></tr>${plan.days.map((d) => `<tr><td>${esc(d.day)}</td><td>${esc(d.task)}</td><td>${d.minutes}</td><td>${esc(d.tip)}</td><td></td></tr>`).join("")}</table><ul>${plan.parentTips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><script>window.print()</script></body></html>`);
    w.document.close();
  };

  if (!open) return <button onClick={() => setOpen(true)} className="mt-3 w-full rounded-2xl border border-primary/40 bg-primary/5 p-3 font-bold text-primary">خطة مراجعة أسبوعية ✦</button>;

  return (
    <div className="mt-3 space-y-3 rounded-2xl border bg-muted/40 p-3">
      <h3 className="font-extrabold">خطة مراجعة أسبوعية في البيت</h3>
      <div>
        <div className="mb-1 text-sm font-medium">الوقت المتاح يومياً</div>
        <div className="flex gap-2">{MINUTES.map((m) => <button key={m} onClick={() => setMinutes(m)} className={`flex-1 rounded-xl border p-2 text-sm ${minutes === m ? "bg-primary text-primary-foreground" : "bg-card"}`}>{m} د</button>)}</div>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium">الأيام المتاحة</div>
        <div className="flex flex-wrap gap-1.5">{DAYS.map((d) => <button key={d} onClick={() => setDays((s) => s.includes(d) ? s.filter((x) => x !== d) : [...s, d])} className={`rounded-xl border px-3 py-1.5 text-sm ${days.includes(d) ? "bg-primary text-primary-foreground" : "bg-card"}`}>{d}</button>)}</div>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium">هدف المراجعة</div>
        <select value={goal} onChange={(e) => setGoal(e.target.value)} className="w-full rounded-xl border bg-card p-2.5">{GOALS.map((g) => <option key={g}>{g}</option>)}</select>
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} placeholder="ملاحظات (اختياري): أيام امتحانات، سورة يحبها الطفل…" className="h-20 w-full rounded-xl border bg-card p-2.5 text-sm" />
      <button disabled={loading || !days.length} onClick={submit} className="w-full rounded-xl bg-primary p-3 font-bold text-primary-foreground disabled:opacity-50">{loading ? "جارٍ إعداد الخطة…" : "أعدّ الخطة"}</button>
      {error && <p className="rounded-xl bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}
      {plan && (
        <div className="space-y-2">
          <p className="text-sm">{plan.summary}</p>
          {plan.days.map((d, i) => (
            <div key={i} className="rounded-xl border bg-card p-2.5">
              <div className="flex justify-between font-bold"><span>{d.day}</span><span className="text-primary">{d.minutes} د</span></div>
              <div className="text-sm">{d.task}</div>
              <div className="text-xs text-muted-foreground">{d.tip}</div>
            </div>
          ))}
          {plan.parentTips.length > 0 && <ul className="list-disc pr-5 text-sm">{plan.parentTips.map((t, i) => <li key={i}>{t}</li>)}</ul>}
          <button onClick={print} className="w-full rounded-xl border p-2.5 font-bold">طباعة الجدول / PDF</button>
        </div>
      )}
    </div>
  );
}
