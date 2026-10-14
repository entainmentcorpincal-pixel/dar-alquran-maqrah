import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { STATUS_LABELS, todayISO } from "@/lib/grading";
import type { Membership } from "@/lib/school";
import { saveOrQueue } from "@/lib/offline";
import { Button } from "@/components/ui/button";

type Status = keyof typeof STATUS_LABELS;

export const Route = createFileRoute("/_authenticated/attendance/$halaqaId")({
  head: () => ({ meta: [{ title: "حضور الحلقة — دار القرآن الكريم" }, { name: "description", content: "سجّل حضور طلاب الحلقة بسرعة." }, { property: "og:title", content: "حضور الحلقة — دار القرآن الكريم" }, { property: "og:description", content: "سجّل حضور طلاب الحلقة بسرعة." }] }),
  component: () => <AppShell title="حضور اليوم">{(m) => <Attendance m={m} />}</AppShell>,
});

const ORDER: Status[] = ["present", "absent", "late", "excused"];
const TONE: Record<Status, string> = {
  present: "bg-success text-primary-foreground",
  absent: "bg-destructive text-destructive-foreground",
  late: "bg-warning text-accent-foreground",
  excused: "bg-muted text-muted-foreground",
};

function Attendance({ m }: { m: Membership }) {
  const { halaqaId } = Route.useParams();
  const qc = useQueryClient();
  const today = todayISO();
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [saving, setSaving] = useState(false);
  const { data } = useQuery({
    queryKey: ["attendance", halaqaId, today],
    queryFn: async () => {
      const [h, s, a] = await Promise.all([
        supabase.from("halaqas").select("name").eq("id", halaqaId).single(),
        supabase.from("students").select("id, full_name").eq("halaqa_id", halaqaId).order("full_name"),
        supabase.from("attendance").select("student_id, status").eq("halaqa_id", halaqaId).eq("date", today),
      ]);
      return { name: h.data?.name ?? "", students: s.data ?? [], existing: a.data ?? [] };
    },
  });
  useEffect(() => {
    if (data) setMarks(Object.fromEntries(data.existing.map((x) => [x.student_id, x.status as Status])));
  }, [data]);

  const cycle = (id: string) => setMarks((p) => ({ ...p, [id]: ORDER[(ORDER.indexOf(p[id] ?? "absent") + 1) % ORDER.length] ?? "present" }));
  const allPresent = () => setMarks(Object.fromEntries((data?.students ?? []).map((s) => [s.id, "present" as Status])));

  async function save() {
    setSaving(true);
    const rows = Object.entries(marks).map(([student_id, status]) => ({ student_id, status, date: today, halaqa_id: halaqaId, school_id: m.school_id }));
    const r = await saveOrQueue({ table: "attendance", rows, onConflict: "student_id,date" });
    setSaving(false);
    if (r === "error") { toast.error("تعذّر الحفظ"); return; }
    toast.success(r === "queued" ? "لا يوجد اتصال: حُفظ على الجهاز وسيُرسل تلقائياً" : "حُفظ الحضور");
    qc.invalidateQueries({ queryKey: ["dashboard", m.school_id] });
  }

  const counts = ORDER.map((s) => [s, Object.values(marks).filter((x) => x === s).length] as const);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">{data?.name}</h2>
        <Button variant="secondary" onClick={allPresent} className="font-bold">الكل حاضر</Button>
      </div>
      <p className="text-sm text-muted-foreground">انقر على الطالب لتغيير حالته. {counts.map(([s, n]) => `${STATUS_LABELS[s]}: ${n}`).join(" · ")}</p>
      <div className="space-y-2">
        {data?.students.map((s) => {
          const st = marks[s.id];
          return (
            <div key={s.id} className="flex items-center gap-2">
              <button onClick={() => cycle(s.id)} className="flex flex-1 items-center justify-between rounded-2xl border bg-card p-4 text-start text-lg font-bold active:scale-[0.99]">
                {s.full_name}
                <span className={`rounded-full px-3 py-1 text-sm ${st ? TONE[st] : "border text-muted-foreground"}`}>{st ? STATUS_LABELS[st] : "لم يُسجَّل"}</span>
              </button>
              <Link to="/recite/$studentId" params={{ studentId: s.id }} className="rounded-2xl border bg-secondary px-3 py-4 text-sm font-bold text-secondary-foreground">تسميع</Link>
            </div>
          );
        })}
        {data?.students.length === 0 && <p className="text-muted-foreground">لا يوجد طلاب في هذه الحلقة. أضفهم من صفحة الطلاب.</p>}
      </div>
      <div className="sticky bottom-20">
        <Button disabled={saving || !Object.keys(marks).length} onClick={save} className="h-14 w-full text-lg font-bold shadow-soft">حفظ الحضور</Button>
      </div>
    </div>
  );
}
