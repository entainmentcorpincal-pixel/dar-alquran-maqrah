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
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">آخر 30 يوماً</p>
      <div className="grid grid-cols-2 gap-3">
        {[["نسبة الحضور", `${data.attendance}%`], ["آيات جديدة", data.ayahs], ["نسبة التحصيل", `${data.collection}%`], ["نجاح الاختبارات", `${data.passRate}%`]].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl border bg-card p-4 shadow-soft"><div className="text-2xl font-extrabold text-primary">{v}</div><div className="text-xs text-muted-foreground">{l}</div></div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">المحصّل {formatDZD(data.got)} من {formatDZD(data.due)}</p>
      <section className="space-y-3">
        <h3 className="font-bold">مقارنة الحلقات</h3>
        {data.rows.map((r) => (
          <div key={r.id} className="space-y-2 rounded-2xl border bg-card p-4">
            <div className="flex justify-between"><span className="font-bold">{r.name}</span><span className="text-sm text-muted-foreground">{r.students} طالب</span></div>
            <div className="text-xs">الحضور {r.rate}%</div><Bar v={r.rate} max={100} label="الحضور" />
            <div className="text-xs">متوسط الآيات الجديدة للطالب: {r.perStudent}</div><Bar v={r.perStudent} max={maxAyah} label="الإنجاز" />
          </div>
        ))}
      </section>
    </div>
  );
}
