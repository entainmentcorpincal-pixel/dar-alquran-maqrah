import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { GRADE_LABELS, KIND_LABELS, todayISO } from "@/lib/grading";
import { isManager, type Membership } from "@/lib/school";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "لوحة المدرسة — تاج الوقار" }, { name: "description", content: "ملخص اليوم: الطلاب والحضور والتسميع." }, { property: "og:title", content: "لوحة المدرسة — تاج الوقار" }, { property: "og:description", content: "ملخص اليوم: الطلاب والحضور والتسميع." }] }),
  component: () => <AppShell title="لوحة اليوم">{(m) => <Dashboard m={m} />}</AppShell>,
});

function Dashboard({ m }: { m: Membership }) {
  const sid = m.school_id;
  const { data } = useQuery({
    queryKey: ["dashboard", sid],
    queryFn: async () => {
      const today = todayISO();
      const [st, hq, att, rec] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }).eq("school_id", sid),
        supabase.from("halaqas").select("id, name").eq("school_id", sid).order("created_at"),
        supabase.from("attendance").select("status").eq("school_id", sid).eq("date", today),
        supabase.from("recitations").select("id, kind, grade, from_ayah, to_ayah, created_at, student:students(full_name), surah:surahs(name)").eq("school_id", sid).order("created_at", { ascending: false }).limit(8),
      ]);
      const a = att.data ?? [];
      return { students: st.count ?? 0, halaqas: hq.data ?? [], present: a.filter((x) => x.status === "present" || x.status === "late").length, recorded: a.length, recent: rec.data ?? [] };
    },
  });
  const stats = [
    { l: "الطلاب", v: data?.students ?? "—" },
    { l: "الحلقات", v: data?.halaqas.length ?? "—" },
    { l: "حاضرون اليوم", v: data ? `${data.present}/${data.recorded}` : "—" },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.l} className="rounded-2xl border bg-card p-4 text-center shadow-soft">
            <div className="text-2xl font-extrabold text-primary">{s.v}</div>
            <div className="mt-1 text-xs text-muted-foreground">{s.l}</div>
          </div>
        ))}
      </div>
      {isManager(m.role) && (
        <div className="grid grid-cols-3 gap-2">
          <Link to="/fees" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الرسوم</Link>
          <Link to="/certificates" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الشهادات</Link>
          <Link to="/reports" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">التقارير</Link>
        </div>
      )}
      <section>
        <h2 className="mb-3 text-lg font-bold">سجّل حضور حلقة</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {data?.halaqas.map((h) => (
            <Link key={h.id} to="/attendance/$halaqaId" params={{ halaqaId: h.id }} className="flex items-center justify-between rounded-2xl border bg-card p-4 font-bold hover:border-primary">
              {h.name}<span className="text-sm font-medium text-primary">الحضور ←</span>
            </Link>
          ))}
          {data && data.halaqas.length === 0 && <p className="text-muted-foreground">لا توجد حلقات بعد. <Link to="/halaqas" className="text-primary underline">أضف حلقة</Link></p>}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-lg font-bold">آخر التسميعات</h2>
        <div className="divide-y rounded-2xl border bg-card">
          {data?.recent.length === 0 && <p className="p-4 text-muted-foreground">لم يُسجَّل تسميع بعد.</p>}
          {data?.recent.map((r) => {
            const x = r as unknown as { id: string; kind: keyof typeof KIND_LABELS; grade: keyof typeof GRADE_LABELS; from_ayah: number; to_ayah: number; student: { full_name: string } | null; surah: { name: string } | null };
            return (
              <div key={x.id} className="flex items-center justify-between p-3">
                <div>
                  <div className="font-bold">{x.student?.full_name}</div>
                  <div className="text-sm text-muted-foreground">{KIND_LABELS[x.kind]} · {x.surah?.name} {x.from_ayah}–{x.to_ayah}</div>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-secondary-foreground">{GRADE_LABELS[x.grade]}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
