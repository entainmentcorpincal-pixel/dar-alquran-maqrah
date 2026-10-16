import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Printer, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeErrorPatterns, type PatternReport } from "@/lib/practice.functions";

const SEV: Record<string, string> = { "عالية": "bg-destructive text-destructive-foreground", "متوسطة": "bg-accent text-accent-foreground", "منخفضة": "bg-muted text-muted-foreground" };

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function printReport(report: PatternReport, studentName: string) {
  const w = window.open("", "_blank");
  if (!w) { toast.error("اسمح بفتح النوافذ المنبثقة للطباعة"); return; }
  const date = new Date().toLocaleDateString("ar-DZ", { year: "numeric", month: "long", day: "numeric" });
  const pats = report.patterns.map((p) => `<tr><td><b>${esc(p.title)}</b><div class="m">${esc(p.evidence)}</div></td><td class="c">${esc(p.severity)}</td></tr>`).join("");
  const pris = [...report.priorities].sort((a, b) => a.rank - b.rank).map((p) => `<tr><td class="c"><b>${esc(p.rank)}</b></td><td><b>${esc(p.reference)}</b><div class="m">${esc(p.reason)}</div><div>${esc(p.action)}</div></td></tr>`).join("");
  const next = (report.nextSessions ?? []).map((s) => `<li>${esc(s)}</li>`).join("");
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تقرير مراجعة — ${esc(studentName)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:16mm}body{font-family:Tajawal,sans-serif;color:#222;line-height:1.7;margin:0;padding:16px}
header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #4a5a2a;padding-bottom:10px;margin-bottom:14px}
header img{width:64px;height:64px}h1{margin:0;color:#4a5a2a;font-size:22px}h2{color:#4a5a2a;font-size:17px;border-right:4px solid #b8962e;padding-right:8px;margin-top:20px}
table{width:100%;border-collapse:collapse}td{border:1px solid #ccc;padding:8px;vertical-align:top}.c{text-align:center;width:70px}.m{color:#555;font-size:13px}
.info{display:flex;justify-content:space-between;background:#f6f2e6;padding:8px 12px;border-radius:8px}.sig{display:flex;justify-content:space-between;margin-top:40px}
.btn{position:fixed;top:10px;left:10px;padding:8px 16px;background:#4a5a2a;color:#fff;border:0;border-radius:6px;font-family:inherit}@media print{.btn{display:none}}</style></head><body>
<button class="btn" onclick="print()">طباعة / حفظ PDF</button>
<header><img src="/favicon.svg" alt=""><div><h1>دار القرآن الكريم</h1><div>تقرير أنماط الأخطاء وأولويات المراجعة</div></div></header>
<div class="info"><span>الطالب: <b>${esc(studentName)}</b></span><span>التاريخ: ${esc(date)}</span></div>
<h2>الملخص</h2><p>${esc(report.summary)}</p>
<h2>الأنماط المتكررة</h2><table><tr><td><b>النمط</b></td><td class="c"><b>الشدة</b></td></tr>${pats}</table>
<h2>أولويات المراجعة القادمة</h2><table>${pris}</table>
${next ? `<h2>توجيهات للجلسات القادمة</h2><ul>${next}</ul>` : ""}
<div class="sig"><span>توقيع المعلّم: ..................</span><span>اطّلاع الولي: ..................</span></div>
<script>window.onload=()=>setTimeout(()=>print(),400)</script></body></html>`);
  w.document.close();
}

export function ErrorPatternsCard({ studentId, studentName = "" }: { studentId: string; studentName?: string }) {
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
      {report && <Button onClick={() => printReport(report, studentName)} variant="outline" className="w-full"><Printer className="h-4 w-4" />تقرير PDF للولي (طباعة / مشاركة)</Button>}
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
