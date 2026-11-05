import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { formatDZD } from "@/lib/progress";

export const Route = createFileRoute("/_authenticated/kpi")({
  head: () => ({ meta: [{ title: "مؤشرات الأداء — دار القرآن الكريم" }, { name: "description", content: "نسب الحضور والإنجاز والتحصيل لكل حلقة." }, { property: "og:title", content: "مؤشرات الأداء — دار القرآن الكريم" }, { property: "og:description", content: "نسب الحضور والإنجاز والتحصيل." }] }),
  component: () => <AppShell title="المؤشرات">{(m) => isManager(m.role) ? <Kpi m={m} /> : <p className="text-muted-foreground">للإدارة فقط.</p>}</AppShell>,
});

function Bar({ v, max, label }: { v: number; max: number; label: string }) {
  return <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted" title={label}><div className="h-full rounded-full bg-primary" style={{ width: `${max ? Math.min(100, (v / max) * 100) : 0}%` }} /></div>;
}

function Kpi({ m }: { m: Membership }) {
  const sid = m.school_id;
  const { data } = useQuery({
    queryKey: ["kpi", sid],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 864e5);
      const [h, st, a, r, inv, pay, ex] = await Promise.all([
        supabase.from("halaqas").select("id, name").eq("school_id", sid),
        supabase.from("students").select("id, halaqa_id").eq("school_id", sid),
        supabase.from("attendance").select("halaqa_id, status").eq("school_id", sid).gte("date", since.toISOString().slice(0, 10)),
        supabase.from("recitations").select("student_id, kind, from_ayah, to_ayah").eq("school_id", sid).gte("created_at", since.toISOString()),
        supabase.from("invoices").select("amount").eq("school_id", sid),
        supabase.from("payments").select("amount").eq("school_id", sid),
        supabase.from("exams").select("result").eq("school_id", sid),
      ]);
      const stu = st.data ?? [];
      const rows = (h.data ?? []).map((x) => {
        const att = (a.data ?? []).filter((y) => y.halaqa_id === x.id);
        const ids = new Set(stu.filter((s) => s.halaqa_id === x.id).map((s) => s.id));
        const ayahs = (r.data ?? []).filter((y) => ids.has(y.student_id) && y.kind === "sabq").reduce((acc, y) => acc + y.to_ayah - y.from_ayah + 1, 0);
        const rate = att.length ? Math.round((att.filter((y) => y.status === "present" || y.status === "late").length / att.length) * 100) : 0;
        return { id: x.id, name: x.name, students: ids.size, rate, ayahs, perStudent: ids.size ? Math.round(ayahs / ids.size) : 0 };
      });
      const due = (inv.data ?? []).reduce((acc, x) => acc + Number(x.amount), 0);
      const got = (pay.data ?? []).reduce((acc, x) => acc + Number(x.amount), 0);
      const exams = ex.data ?? [];
      const allAtt = a.data ?? [];
      return {
        rows,
        attendance: allAtt.length ? Math.round((allAtt.filter((y) => y.status !== "absent").length / allAtt.length) * 100) : 0,
        collection: due ? Math.round((got / due) * 100) : 0, due, got,
        passRate: exams.length ? Math.round((exams.filter((x) => x.result === "pass").length / exams.length) * 100) : 0,
        ayahs: rows.reduce((acc, x) => acc + x.ayahs, 0),
      };
    },
  });
  if (!data) return null;
  const maxAyah = Math.max(1, ...data.rows.map((r) => r.perStudent));
  const ranked = [...data.rows].sort((a, b) => (b.rate + (b.perStudent / maxAyah) * 100) - (a.rate + (a.perStudent / maxAyah) * 100));
  const best = ranked.find((r) => r.students > 0 && (r.rate > 0 || r.perStudent > 0));
  function printKpi() {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
    const w = window.open("", "_blank"); if (!w) return;
    const rows = ranked.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.students}</td><td>${r.rate}%</td><td>${r.perStudent}</td></tr>`).join("");
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تقرير المؤشرات</title><style>body{font-family:Tajawal,Arial,sans-serif;padding:24px;color:#222}header{display:flex;align-items:center;gap:12px;border-bottom:3px double #4b5a2a;padding-bottom:10px}header img{width:56px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:16px 0}.g div{border:1px solid #ccc;border-radius:8px;padding:8px;text-align:center}.g b{display:block;font-size:20px;color:#4b5a2a}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:6px;text-align:center}th{background:#eef0e4}.s{display:flex;justify-content:space-between;margin-top:48px}@page{size:A4;margin:14mm}</style></head><body><header><img src="/favicon.svg"><div><h2 style="margin:0">دار القرآن الكريم</h2><div>تقرير مؤشرات الأداء — آخر 30 يوماً — ${new Date().toLocaleDateString("ar-DZ")}</div></div></header><div class="g"><div><b>${data!.attendance}%</b>الحضور</div><div><b>${data!.ayahs}</b>آيات جديدة</div><div><b>${data!.collection}%</b>التحصيل</div><div><b>${data!.passRate}%</b>نجاح الاختبارات</div></div>${best ? `<p>🏆 حلقة الشهر: <b>${esc(best.name)}</b></p>` : ""}<table><thead><tr><th>الترتيب</th><th>الحلقة</th><th>الطلاب</th><th>الحضور</th><th>متوسط الآيات للطالب</th></tr></thead><tbody>${rows}</tbody></table><div class="s"><span>توقيع المشرف: ............</span><span>توقيع المدير والختم: ............</span></div><script>onload=()=>print()</script></body></html>`);
    w.document.close();
  }
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">آخر 30 يوماً</p>
        <button onClick={printKpi} className="min-h-11 rounded-xl border bg-card px-4 text-sm font-bold text-primary">طباعة / PDF</button>
      </div>
      {best && (
        <div className="rounded-2xl border-2 border-accent bg-accent/10 p-4">
          <div className="text-xs text-muted-foreground">🏆 حلقة الشهر</div>
          <div className="text-lg font-extrabold text-primary">{best.name}</div>
          <div className="text-xs text-muted-foreground">الحضور {best.rate}% · متوسط {best.perStudent} آية للطالب</div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        {[["نسبة الحضور", `${data.attendance}%`], ["آيات جديدة", data.ayahs], ["نسبة التحصيل", `${data.collection}%`], ["نجاح الاختبارات", `${data.passRate}%`]].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl border bg-card p-4 shadow-soft"><div className="text-2xl font-extrabold text-primary">{v}</div><div className="text-xs text-muted-foreground">{l}</div></div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">المحصّل {formatDZD(data.got)} من {formatDZD(data.due)}</p>
      <section className="space-y-3">
        <h3 className="font-bold">مقارنة الحلقات</h3>
        {ranked.map((r, i) => (
          <div key={r.id} className="space-y-2 rounded-2xl border bg-card p-4">
            <div className="flex justify-between"><span className="font-bold"><span className="ms-1 text-accent">#{i + 1}</span> {r.name}</span><span className="text-sm text-muted-foreground">{r.students} طالب</span></div>
            <div className="text-xs">الحضور {r.rate}%</div><Bar v={r.rate} max={100} label="الحضور" />
            <div className="text-xs">متوسط الآيات الجديدة للطالب: {r.perStudent}</div><Bar v={r.perStudent} max={maxAyah} label="الإنجاز" />
          </div>
        ))}
      </section>
    </div>
  );
}
