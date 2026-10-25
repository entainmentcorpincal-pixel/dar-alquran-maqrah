import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { MushafMap } from "@/components/MushafMap";
import { WeeklyPlanCard } from "@/components/WeeklyPlanCard";
import { formatDZD } from "@/lib/progress";
import { GRADE_LABELS, KIND_LABELS, STATUS_LABELS } from "@/lib/grading";

export const Route = createFileRoute("/_authenticated/parent")({
  head: () => ({ meta: [{ title: "متابعة الأبناء — دار القرآن الكريم" }, { name: "description", content: "حضور أبنائك وإنجازهم اليومي في الحفظ." }, { property: "og:title", content: "متابعة الأبناء — دار القرآن الكريم" }, { property: "og:description", content: "حضور أبنائك وإنجازهم اليومي في الحفظ." }] }),
  component: () => <AppShell title="أبنائي" staffOnly={false}>{() => <Parent />}</AppShell>,
});

function Parent() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["parent"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data: kids } = await supabase.from("students").select("id, full_name").eq("guardian_user_id", u.user?.id ?? "");
      const ids = (kids ?? []).map((k) => k.id);
      if (!ids.length) return { kids: [], rec: [], att: [], inv: [], pay: [] };
      const [rec, att, inv, pay] = await Promise.all([
        supabase.from("recitations").select("*, surah:surahs(name)").in("student_id", ids).order("created_at", { ascending: false }).limit(30),
        supabase.from("attendance").select("student_id, date, status").in("student_id", ids).order("date", { ascending: false }).limit(60),
        supabase.from("invoices").select("id, student_id, amount").in("student_id", ids),
        supabase.from("payments").select("invoice_id, amount"),
      ]);
      return { kids: kids ?? [], rec: rec.data ?? [], att: att.data ?? [], inv: inv.data ?? [], pay: pay.data ?? [] };
    },
  });
  useEffect(() => {
    const t = setInterval(() => qc.invalidateQueries({ queryKey: ["parent"] }), 30000);
    return () => clearInterval(t);
  }, [qc]);

  if (data && !data.kids.length) return <p className="rounded-2xl border bg-card p-5 text-muted-foreground">لم يُربط بك أي طالب بعد. اطلب من المدرسة تسجيل بريدك كبريد ولي الأمر.</p>;
  return (
    <div className="space-y-6">
      {data?.kids.map((k) => {
        const att = data.att.filter((a) => a.student_id === k.id);
        const rec = data.rec.filter((r) => r.student_id === k.id);
        const present = att.filter((a) => a.status === "present" || a.status === "late").length;
        const weekAgo = Date.now() - 7 * 86400000;
        const weekRec = rec.filter((r) => new Date(r.created_at).getTime() >= weekAgo);
        const weekAyahs = weekRec.reduce((s, r) => s + Math.max(0, (r.to_ayah ?? 0) - (r.from_ayah ?? 0) + 1), 0);
        const weekAbsent = att.filter((a) => a.status === "absent" && new Date(a.date).getTime() >= weekAgo).length;
        const rate = att.length ? Math.round((present / att.length) * 100) : null;
        const strip = att.slice(0, 14).reverse();
        const dot: Record<string, string> = { present: "bg-primary", late: "bg-accent", absent: "bg-destructive", excused: "bg-muted-foreground" };
        return (
          <section key={k.id} className="rounded-3xl border bg-card p-4 shadow-soft">
            <h2 className="text-xl font-extrabold">{k.full_name}</h2>
            {weekAbsent >= 2 && (
              <p className="mt-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2.5 text-sm font-medium text-destructive">تنبيه: غاب {weekAbsent} أيام هذا الأسبوع. يُرجى التواصل مع المعلّم.</p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-muted p-2.5"><div className="text-2xl font-extrabold text-primary">{weekRec.length}</div><div className="text-xs text-muted-foreground">تسميع هذا الأسبوع</div></div>
              <div className="rounded-2xl bg-muted p-2.5"><div className="text-2xl font-extrabold text-primary">{weekAyahs}</div><div className="text-xs text-muted-foreground">آية هذا الأسبوع</div></div>
              <div className="rounded-2xl bg-muted p-2.5"><div className="text-2xl font-extrabold text-primary">{rate === null ? "—" : `${rate}%`}</div><div className="text-xs text-muted-foreground">نسبة الحضور</div></div>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">الحضور: {present} من {att.length} يوماً مسجَّلاً{att[0] ? ` · آخر يوم: ${STATUS_LABELS[att[0].status]}` : ""}</p>
            {strip.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="آخر أيام الحضور">
                {strip.map((a, i) => (
                  <span key={i} title={`${new Date(a.date).toLocaleDateString("ar-DZ")} · ${STATUS_LABELS[a.status]}`} className={`h-5 w-5 rounded-md ${dot[a.status] ?? "bg-muted"}`} />
                ))}
              </div>
            )}
            {(() => {
              const inv = data.inv.filter((i) => i.student_id === k.id);
              const due = inv.reduce((a, i) => a + Number(i.amount), 0) - data.pay.filter((p) => inv.some((i) => i.id === p.invoice_id)).reduce((a, p) => a + Number(p.amount), 0);
              return inv.length ? <p className="text-sm text-muted-foreground">الرسوم المتبقية: <span className="font-bold text-foreground">{formatDZD(due)}</span></p> : null;
            })()}
            <WeeklyPlanCard studentId={k.id} studentName={k.full_name} />
            <div className="mt-3"><MushafMap studentId={k.id} /></div>
            <div className="mt-3 divide-y">
              {rec.slice(0, 8).map((r) => (
                <div key={r.id} className="py-2.5">
                  <div className="flex justify-between">
                    <span className="font-medium">{KIND_LABELS[r.kind]} · {(r as unknown as { surah: { name: string } }).surah?.name} {r.from_ayah}–{r.to_ayah}</span>
                    <span className="font-bold text-primary">{GRADE_LABELS[r.grade]}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString("ar-DZ")}{r.note ? ` · ${r.note}` : ""}</div>
                </div>
              ))}
              {rec.length === 0 && <p className="py-2 text-muted-foreground">لا تسميع بعد.</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
