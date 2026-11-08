import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { GRADE_LABELS, KIND_LABELS, todayISO } from "@/lib/grading";
import { isManager, type Membership } from "@/lib/school";
import { getPrayerTimes } from "@/lib/public.functions";
import { earlyWarning } from "@/lib/progress";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "لوحة المدرسة — دار القرآن الكريم" }, { name: "description", content: "ملخص اليوم: الطلاب والحضور والتسميع." }, { property: "og:title", content: "لوحة المدرسة — دار القرآن الكريم" }, { property: "og:description", content: "ملخص اليوم: الطلاب والحضور والتسميع." }] }),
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
  const { data: prayer } = useQuery({
    queryKey: ["prayer", m.school.city, m.school.country, todayISO()],
    staleTime: 6 * 3600_000,
    queryFn: () => getPrayerTimes({ data: { city: m.school.city, country: m.school.country } }),
  });
  const { data: warnings } = useQuery({
    queryKey: ["warnings", sid],
    queryFn: async () => {
      const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
      const [st, ab, rc] = await Promise.all([
        supabase.from("students").select("id, full_name, guardian_phone").eq("school_id", sid),
        supabase.from("attendance").select("student_id").eq("school_id", sid).eq("status", "absent").gte("date", since),
        supabase.from("recitations").select("student_id, created_at").eq("school_id", sid).gte("created_at", new Date(Date.now() - 60 * 864e5).toISOString()).order("created_at", { ascending: false }),
      ]);
      return (st.data ?? []).map((s) => {
        const abs = (ab.data ?? []).filter((a) => a.student_id === s.id).length;
        const last = (rc.data ?? []).find((r) => r.student_id === s.id);
        const days = last ? Math.floor((Date.now() - new Date(last.created_at).getTime()) / 864e5) : null;
        return { id: s.id, name: s.full_name, phone: (s as { guardian_phone?: string | null }).guardian_phone ?? null, msg: earlyWarning(abs, days) };
      }).filter((x) => x.msg).slice(0, 8);
    },
  });
  const ramadan = m.school.ramadan_mode || prayer?.hijriMonth === 9;
  return (
    <div className="space-y-6">
      {ramadan && <div className="rounded-2xl border-2 border-accent bg-accent/15 p-3 text-center font-bold">رمضان مبارك — وضع رمضان مفعّل: ركّزوا على المراجعة والختمات</div>}
      {prayer && (
        <div className="grid grid-cols-5 gap-1 rounded-2xl border bg-card p-3 text-center text-xs">
          {(() => {
            const list = [["الفجر", prayer.fajr], ["الظهر", prayer.dhuhr], ["العصر", prayer.asr], ["المغرب", prayer.maghrib], ["العشاء", prayer.isha]] as const;
            const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes();
            const toM = (t?: string) => { const [h, mm] = (t ?? "0:0").split(":").map(Number); return (h ?? 0) * 60 + (mm ?? 0); };
            const next = list.findIndex(([, t]) => toM(t) > mins);
            return list.map(([l, t], i) => {
              const left = i === next ? toM(t) - mins : null;
              return (
                <div key={l} className={i === next ? "rounded-xl bg-primary/10 py-1 ring-1 ring-primary" : "py-1"}>
                  <div className="text-muted-foreground">{l}</div>
                  <div className="mt-0.5 text-base font-bold text-primary" dir="ltr">{t}</div>
                  {left !== null && <div className="text-[10px] font-bold text-primary">بعد {left >= 60 ? `${Math.floor(left / 60)}س ` : ""}{left % 60}د</div>}
                </div>
              );
            });
          })()}
        </div>
      )}
      <StudentSearch sid={sid} />
      <div className="grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <div key={s.l} className="rounded-2xl border bg-card p-4 text-center shadow-soft">
            <div className="text-2xl font-extrabold text-primary">{s.v}</div>
            <div className="mt-1 text-xs text-muted-foreground">{s.l}</div>
          </div>
        ))}
      </div>
      {data && data.recorded > 0 && (
        <div className="rounded-2xl border bg-card p-3">
          <div className="mb-1 flex justify-between text-sm"><span className="font-bold">نسبة حضور اليوم</span><span className="font-bold text-primary">{Math.round((data.present / data.recorded) * 100)}٪</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(data.present / data.recorded) * 100}%` }} /></div>
        </div>
      )}
      {isManager(m.role) && (
        <div className="grid grid-cols-3 gap-2">
          <Link to="/admissions" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">القبول</Link>
          <Link to="/settings" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الإعدادات</Link>
          <Link to="/team" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الفريق</Link>
          <Link to="/timetable" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الجدول</Link>
          <Link to="/payroll" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الرواتب</Link>
          <Link to="/kpi" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">المؤشرات</Link>
          <Link to="/fees" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الرسوم</Link>
          <Link to="/certificates" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">الشهادات</Link>
          <Link to="/reports" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">التقارير</Link>
        </div>
      )}
      {!isManager(m.role) && (
        <div className="grid grid-cols-2 gap-2">
          <Link to="/timetable" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">جدولي</Link>
          <Link to="/payroll" className="rounded-2xl bg-secondary p-3 text-center font-bold text-secondary-foreground">راتبي</Link>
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
      {!!warnings?.length && (
        <section>
          <h2 className="mb-3 text-lg font-bold">يحتاجون متابعة</h2>
          <div className="divide-y rounded-2xl border border-warning bg-card">
            {warnings.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-2 p-3">
                <Link to="/student/$studentId" params={{ studentId: w.id }} className="min-w-0 flex-1"><span className="block font-bold">{w.name}</span><span className="text-sm text-muted-foreground">{w.msg}</span></Link>
                {w.phone && <a href={`https://wa.me/${waNum(w.phone)}?text=${encodeURIComponent(`السلام عليكم ورحمة الله، نود الاطمئنان على ${w.name}: ${w.msg}. دار القرآن الكريم`)}`} target="_blank" rel="noreferrer" className="shrink-0 rounded-xl bg-secondary px-3 py-2 text-sm font-bold text-secondary-foreground">واتساب</a>}
              </div>
            ))}
          </div>
        </section>
      )}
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

function waNum(p: string) {
  const d = p.replace(/\D/g, "");
  return d.startsWith("0") ? `213${d.slice(1)}` : d;
}

function StudentSearch({ sid }: { sid: string }) {
  const [q, setQ] = useState("");
  const { data: list } = useQuery({
    queryKey: ["dash-students", sid],
    queryFn: async () => (await supabase.from("students").select("id, full_name, guardian_phone").eq("school_id", sid).order("full_name")).data ?? [],
  });
  const term = q.trim();
  const hits = term ? (list ?? []).filter((s) => s.full_name.includes(term)).slice(0, 6) : [];
  return (
    <div className="space-y-2">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن طالب بالاسم…" className="h-12 rounded-2xl" />
      {term && (
        <div className="divide-y rounded-2xl border bg-card">
          {hits.length === 0 && <p className="p-3 text-sm text-muted-foreground">لا نتائج.</p>}
          {hits.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="font-bold">{s.full_name}</span>
              <div className="flex gap-2 text-sm font-bold">
                <Link to="/recite/$studentId" params={{ studentId: s.id }} className="rounded-xl bg-primary px-3 py-2 text-primary-foreground">تسميع</Link>
                <Link to="/student/$studentId" params={{ studentId: s.id }} className="rounded-xl bg-secondary px-3 py-2 text-secondary-foreground">الملف</Link>
                {s.guardian_phone && <a href={`https://wa.me/${waNum(s.guardian_phone)}`} target="_blank" rel="noreferrer" className="rounded-xl bg-secondary px-3 py-2 text-secondary-foreground">واتساب</a>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
