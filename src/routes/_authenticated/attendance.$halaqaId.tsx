import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { STATUS_LABELS, todayISO } from "@/lib/grading";
import type { Membership } from "@/lib/school";
import { saveOrQueue } from "@/lib/offline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AttendanceInsightDialog } from "@/components/AttendanceInsightDialog";

type Status = keyof typeof STATUS_LABELS;

export const Route = createFileRoute("/_authenticated/attendance/$halaqaId")({
  head: () => ({ meta: [{ title: "حضور الحلقة — دار القرآن الكريم" }, { name: "description", content: "سجّل حضور طلاب الحلقة بسرعة." }, { property: "og:title", content: "حضور الحلقة — دار القرآن الكريم" }, { property: "og:description", content: "سجّل حضور طلاب الحلقة بسرعة." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <AppShell title="حضور اليوم">{(m) => <Attendance m={m} />}</AppShell>,
});

const ORDER: Status[] = ["present", "absent", "late", "excused"];
const TONE: Record<Status, string> = {
  present: "bg-success text-primary-foreground border-success",
  absent: "bg-destructive text-destructive-foreground border-destructive",
  late: "bg-warning text-accent-foreground border-warning",
  excused: "bg-muted-foreground text-background border-muted-foreground",
};
type Filter = Status | "all" | "none";

function Attendance({ m }: { m: Membership }) {
  const { halaqaId } = Route.useParams();
  const qc = useQueryClient();
  const today = todayISO();
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [saved, setSaved] = useState<Record<string, Status>>({});
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["attendance", halaqaId, today],
    queryFn: async () => {
      const [h, s, a] = await Promise.all([
        supabase.from("halaqas").select("name").eq("id", halaqaId).single(),
        supabase.from("students").select("id, full_name, guardian_phone").eq("halaqa_id", halaqaId).order("full_name"),
        supabase.from("attendance").select("student_id, status").eq("halaqa_id", halaqaId).eq("date", today),
      ]);
      return { name: h.data?.name ?? "", students: s.data ?? [], existing: a.data ?? [] };
    },
  });
  useEffect(() => {
    if (!data) return;
    const init = Object.fromEntries(data.existing.map((x) => [x.student_id, x.status as Status]));
    setMarks(init); setSaved(init);
  }, [data]);

  const students = data?.students ?? [];
  const set = (id: string, s: Status) => setMarks((p) => ({ ...p, [id]: s }));
  const markRest = () => setMarks((p) => ({ ...Object.fromEntries(students.map((s) => [s.id, "present" as Status])), ...p }));
  const dirty = Object.keys(marks).some((k) => marks[k] !== saved[k]);
  const unmarked = students.filter((s) => !marks[s.id]).length;

  async function save() {
    setSaving(true);
    const rows = Object.entries(marks).map(([student_id, status]) => ({ student_id, status, date: today, halaqa_id: halaqaId, school_id: m.school_id }));
    const r = await saveOrQueue({ table: "attendance", rows, onConflict: "student_id,date" });
    setSaving(false);
    if (r === "error") { toast.error("تعذّر الحفظ، حاول مرة أخرى"); return; }
    setSaved(marks);
    toast.success(r === "queued" ? "لا يوجد اتصال: حُفظ على الجهاز وسيُرسل تلقائياً" : "حُفظ الحضور");
    qc.invalidateQueries({ queryKey: ["dashboard", m.school_id] });
  }

  const counts = useMemo(() => Object.fromEntries(ORDER.map((s) => [s, Object.values(marks).filter((x) => x === s).length])) as Record<Status, number>, [marks]);
  const shown = students.filter((s) => s.full_name.includes(q.trim()) && (filter === "all" || (filter === "none" ? !marks[s.id] : marks[s.id] === filter)));
  const chip = (f: Filter, label: string, n: number) => (
    <button key={f} onClick={() => setFilter(filter === f ? "all" : f)} aria-pressed={filter === f}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-bold ${filter === f ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
      {label} <span className="opacity-80">{n}</span>
    </button>
  );

  if (isLoading) return <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />)}</div>;

  return (
    <div className="space-y-4 pb-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="truncate text-xl font-bold">{data?.name}</h2>
        <Button variant="secondary" onClick={markRest} disabled={!unmarked} className="h-11 font-bold">الباقون حاضرون</Button>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chip("all", "الكل", students.length)}
        {chip("none", "لم يُسجَّل", unmarked)}
        {ORDER.map((s) => chip(s, STATUS_LABELS[s], counts[s]))}
      </div>

      {students.length > 8 && <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث عن طالب…" className="h-11 text-base" />}

      <div className="space-y-2">
        {shown.map((s) => {
          const st = marks[s.id];
          return (
            <div key={s.id} className={`rounded-2xl border bg-card p-3 ${st ? "" : "border-dashed"}`}>
              <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                <span className="truncate text-base font-bold">{s.full_name}</span>
                <div className="flex gap-1.5"><AttendanceInsightDialog studentId={s.id} name={s.full_name} phone={s.guardian_phone} /><Link to="/recite/$studentId" params={{ studentId: s.id }} className="rounded-full border bg-secondary px-3 py-1.5 text-xs font-bold text-secondary-foreground">تسميع ←</Link></div>
              </div>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={`حالة ${s.full_name}`}>
                {ORDER.map((o) => (
                  <button key={o} role="radio" aria-checked={st === o} onClick={() => set(s.id, o)}
                    className={`min-h-11 rounded-xl border text-sm font-bold transition-transform active:scale-95 ${st === o ? TONE[o] : "bg-background text-muted-foreground"}`}>
                    {STATUS_LABELS[o]}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {students.length === 0 && <p className="rounded-2xl border bg-card p-4 text-muted-foreground">لا يوجد طلاب في هذه الحلقة. أضفهم من صفحة الطلاب.</p>}
        {students.length > 0 && shown.length === 0 && <p className="p-4 text-center text-muted-foreground">لا يوجد طلاب بهذه الحالة.</p>}
      </div>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 rounded-2xl border bg-card/95 p-2 shadow-soft backdrop-blur">
        <p className="mb-1.5 text-center text-xs text-muted-foreground">
          {unmarked ? `بقي ${unmarked} دون تسجيل` : "سُجّل الجميع"}{dirty ? " · تغييرات غير محفوظة" : Object.keys(saved).length ? " · محفوظ" : ""}
        </p>
        <Button disabled={saving || !dirty} onClick={save} className="h-12 w-full text-lg font-bold">
          {saving ? "جارٍ الحفظ…" : "حفظ الحضور"}
        </Button>
      </div>
    </div>
  );
}
