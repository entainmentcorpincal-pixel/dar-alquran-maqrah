import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeErrorPatterns, type PatternReport } from "@/lib/practice.functions";

const SEV: Record<string, string> = { "عالية": "bg-destructive text-destructive-foreground", "متوسطة": "bg-accent text-accent-foreground", "منخفضة": "bg-muted text-muted-foreground" };

export function ErrorPatternsCard({ studentId }: { studentId: string }) {
  const run = useServerFn(analyzeErrorPatterns);
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<PatternReport | null>(null);

  async function analyze() {
    setLoading(true);
    try {
      const r = await run({ data: { studentId, manualHistory: manual } });
      if (r.error) toast.error(r.error);
      setReport(r.report);
    } catch { toast.error("تعذّر التحليل"); }
    finally { setLoading(false); }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h3 className="flex items-center gap-2 font-bold"><Sparkles className="h-5 w-5 text-accent" />أنماط الأخطاء وأولويات المراجعة</h3>
      <p className="text-sm text-muted-foreground">يُحلَّل سجل التسميع المحفوظ تلقائياً. أضف أخطاء سابقة غير مسجّلة (من الدفتر مثلاً) إن وُجدت.</p>
      <textarea value={manual} onChange={(e) => setManual(e.target.value)} maxLength={3000} rows={4} placeholder="مثال: البقرة 20–30 نسي الربط مرتين، أخطاء في المدود في آل عمران 1–10…" className="w-full rounded-md border bg-background p-3 text-sm" />
      <Button onClick={analyze} disabled={loading} variant="secondary" className="w-full">{loading ? "جارٍ التحليل…" : "حلّل السجل وحدّد الأولويات"}</Button>
      {report && (
        <div className="space-y-4 pt-2">
          <p className="text-sm leading-7">{report.summary}</p>
          <div className="space-y-2">
            <h4 className="font-bold">الأنماط المتكررة</h4>
            {report.patterns.map((p, i) => (
              <div key={i} className="rounded-xl border p-3 text-sm">
                <div className="flex items-center justify-between gap-2"><span className="font-bold">{p.title}</span><span className={`rounded-full px-2 py-0.5 text-xs ${SEV[p.severity] ?? SEV["منخفضة"]}`}>{p.severity}</span></div>
                <p className="mt-1 text-muted-foreground">{p.evidence}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h4 className="font-bold">أولويات المراجعة القادمة</h4>
            {[...report.priorities].sort((a, b) => a.rank - b.rank).map((p) => (
              <div key={p.rank} className="flex gap-3 rounded-xl border p-3 text-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{p.rank}</span>
                <div><p className="font-bold">{p.reference}</p><p className="text-muted-foreground">{p.reason}</p><p className="mt-1">{p.action}</p></div>
              </div>
            ))}
          </div>
          <div>
            <h4 className="mb-1 font-bold">للجلسات القادمة</h4>
            <ul className="list-disc space-y-1 pe-5 ps-5 text-sm">{report.nextSessions?.map((s, i) => <li key={i}>{s}</li>)}</ul>
          </div>
        </div>
      )}
    </section>
  );
}
