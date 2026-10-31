import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { MushafMap, useMushafProgress } from "@/components/MushafMap";
import { GRADE_LABELS } from "@/lib/grading";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

export const Route = createFileRoute("/_authenticated/student/$studentId")({
  head: () => ({ meta: [{ title: "ملف الطالب — دار القرآن الكريم" }, { name: "description", content: "ملف الطالب الشامل: الحفظ والحضور والاختبارات." }, { property: "og:title", content: "ملف الطالب — دار القرآن الكريم" }, { property: "og:description", content: "ملف الطالب الشامل: الحفظ والحضور والاختبارات." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <AppShell title="ملف الطالب">{() => <Profile />}</AppShell>,
});

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function Profile() {
  const { studentId } = Route.useParams();
  const prog = useMushafProgress(studentId);
  const { data } = useQuery({
    queryKey: ["profile", studentId],
    queryFn: async () => {
      const [s, a, r, e] = await Promise.all([
        supabase.from("students").select("*, halaqa:halaqas(name)").eq("id", studentId).single(),
        supabase.from("attendance").select("status").eq("student_id", studentId).limit(1000),
        supabase.from("recitations").select("created_at, kind, grade, from_ayah, to_ayah, surah:surahs(name)").eq("student_id", studentId).order("created_at", { ascending: false }).limit(10),
        supabase.from("exams").select("title, exam_date, score, result, scope").eq("student_id", studentId).order("exam_date", { ascending: false }),
      ]);
      const att = a.data ?? [];
      const present = att.filter((x) => x.status === "present" || x.status === "late").length;
      return {
        s: s.data as (typeof s.data & { halaqa: { name: string } | null }) | null,
        rate: att.length ? Math.round((present / att.length) * 100) : null,
        absent: att.filter((x) => x.status === "absent").length,
        recs: (r.data ?? []) as unknown as { created_at: string; kind: string; grade: keyof typeof GRADE_LABELS; from_ayah: number; to_ayah: number; surah: { name: string } | null }[],
        exams: e.data ?? [],
      };
    },
  });
  if (!data?.s) return <p className="text-muted-foreground">جارٍ التحميل…</p>;
  const { s } = data;

  function print() {
    if (!prog || !data) return;
    const w = window.open("", "_blank");
    if (!w) return;
    const surahs = prog.states.filter((x) => x.n > 0).map((x) => `<tr><td>${esc(x.s.name)}</td><td>${x.n} / ${x.s.ayah_count}</td><td>${x.p === "done" ? "مكتملة" : "جزئية"}</td></tr>`).join("");
    const exams = data.exams.map((x) => `<tr><td>${esc(x.title)}</td><td>${esc(x.exam_date)}</td><td>${x.score}</td><td>${x.result === "pass" ? "ناجح" : "يُعاد"}</td></tr>`).join("");
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>ملف ${esc(s.full_name)}</title>
<style>body{font-family:Tajawal,Arial,sans-serif;padding:24px;color:#222}h1{margin:0}table{width:100%;border-collapse:collapse;margin:8px 0 18px}td,th{border:1px solid #ccc;padding:6px;text-align:right}th{background:#eef0e6}.g{display:flex;gap:8px;margin:16px 0}.g div{flex:1;border:1px solid #ccc;border-radius:8px;padding:8px;text-align:center}.g b{display:block;font-size:20px}.sig{display:flex;justify-content:space-between;margin-top:40px}</style></head><body>
<div style="display:flex;align-items:center;gap:12px"><img src="/favicon.svg" width="56"><div><h1>دار القرآن الكريم</h1><div>ملف إنجاز الطالب</div></div></div>
<h2>${esc(s.full_name)}</h2><div>الحلقة: ${esc(s.halaqa?.name ?? "—")} · التاريخ: ${new Date().toLocaleDateString("ar-DZ")}</div>
<div class="g"><div><b>${prog.pct}%</b>من المصحف</div><div><b>${prog.ayahs}</b>آية محفوظة</div><div><b>${prog.done}</b>سورة مكتملة</div><div><b>${data.rate ?? "—"}${data.rate == null ? "" : "%"}</b>الحضور</div></div>
<h3>السور المحفوظة</h3><table><tr><th>السورة</th><th>الآيات</th><th>الحالة</th></tr>${surahs || "<tr><td colspan=3>لا يوجد بعد</td></tr>"}</table>
<h3>الاختبارات</h3><table><tr><th>الاختبار</th><th>التاريخ</th><th>الدرجة</th><th>النتيجة</th></tr>${exams || "<tr><td colspan=4>لا يوجد</td></tr>"}</table>
<div class="sig"><span>توقيع المعلم: ..............</span><span>توقيع الولي: ..............</span></div>
<script>onload=()=>print()</script></body></html>`);
    w.document.close();
  }

  const stat = (l: string, v: string | number) => <div className="rounded-xl bg-secondary p-3 text-center"><div className="text-xl font-bold">{v}</div><div className="text-xs text-muted-foreground">{l}</div></div>;
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border bg-card p-4">
        <h2 className="text-xl font-bold">{s.full_name}</h2>
        <p className="text-sm text-muted-foreground">{s.halaqa?.name ?? "بلا حلقة"}{s.guardian_name ? ` · الولي: ${s.guardian_name}` : ""}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {stat("الحضور", data.rate == null ? "—" : `${data.rate}٪`)}
          {stat("الغيابات", data.absent)}
          {stat("الاختبارات", data.exams.length)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button asChild className="h-11 font-bold"><Link to="/recite/$studentId" params={{ studentId }}>تسميع</Link></Button>
          <Button variant="outline" onClick={print} className="h-11 font-bold"><Printer className="ml-1 size-4" />ملف PDF</Button>
        </div>
      </section>
      <MushafMap studentId={studentId} />
      <section className="rounded-2xl border bg-card p-4">
        <h3 className="mb-2 font-bold">آخر جلسات التسميع</h3>
        {data.recs.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد جلسات.</p> : (
          <ul className="divide-y text-sm">
            {data.recs.map((r, i) => (
              <li key={i} className="flex justify-between py-2"><span>{r.surah?.name} {r.from_ayah}–{r.to_ayah}</span><span className="text-muted-foreground">{GRADE_LABELS[r.grade]} · {new Date(r.created_at).toLocaleDateString("ar-DZ")}</span></li>
            ))}
          </ul>
        )}
      </section>
      <section className="rounded-2xl border bg-card p-4">
        <h3 className="mb-2 font-bold">سجل الاختبارات</h3>
        {data.exams.length === 0 ? <p className="text-sm text-muted-foreground">لا توجد اختبارات.</p> : (
          <ul className="divide-y text-sm">
            {data.exams.map((x, i) => (
              <li key={i} className="flex justify-between py-2"><span>{x.title}</span><span className={x.result === "pass" ? "text-primary" : "text-destructive"}>{x.score}/100 · {x.exam_date}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
