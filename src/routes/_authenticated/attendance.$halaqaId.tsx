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
import { Printer } from "lucide-react";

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

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const PRINT_COLOR: Record<Status, string> = { present: "#2f7a3a", absent: "#b3261e", late: "#b8962e", excused: "#666" };

function printAttendance(halaqa: string, day: string, rows: { name: string; status: Status | undefined }[]) {
  const w = window.open("", "_blank");
  if (!w) { toast.error("اسمح بفتح النوافذ المنبثقة للطباعة"); return; }
  const date = new Date(day + "T12:00:00").toLocaleDateString("ar-DZ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const n = (s: Status) => rows.filter((r) => r.status === s).length;
  const marked = rows.filter((r) => r.status).length;
  const rate = marked ? Math.round(((n("present") + n("late")) / marked) * 100) : 0;
  const body = rows.map((r, i) => `<tr><td class="c">${i + 1}</td><td>${esc(r.name)}</td><td class="c" style="color:${r.status ? PRINT_COLOR[r.status] : "#999"};font-weight:700">${r.status ? esc(STATUS_LABELS[r.status]) : "لم يُسجَّل"}</td></tr>`).join("");
  const box = (l: string, v: string | number) => `<div class="b"><div class="v">${esc(v)}</div><div>${esc(l)}</div></div>`;
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>حضور ${esc(halaqa)} — ${esc(day)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:14mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Tajawal,sans-serif;color:#222;margin:0;padding:16px}
header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #4a5a2a;padding-bottom:10px;margin-bottom:14px}header img{width:60px;height:60px}h1{margin:0;color:#4a5a2a;font-size:22px}
.info{display:flex;justify-content:space-between;background:#f6f2e6;padding:8px 12px;border-radius:8px;margin-bottom:12px}
.stats{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:14px}.b{border:1px solid #ddd;border-radius:8px;text-align:center;padding:6px;font-size:12px}.v{font-size:20px;font-weight:800;color:#4a5a2a}
table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:7px}th{background:#4a5a2a;color:#fff}tr{break-inside:avoid}.c{text-align:center;width:90px}
.sig{display:flex;justify-content:space-between;margin-top:40px}.btn{position:fixed;top:10px;left:10px;padding:8px 16px;background:#4a5a2a;color:#fff;border:0;border-radius:6px;font-family:inherit}@media print{.btn{display:none}}</style></head><body>
<button class="btn" onclick="print()">طباعة / حفظ PDF</button>
<header><img src="/favicon.svg" alt=""><div><h1>دار القرآن الكريم</h1><div>تقرير حضور الحلقة</div></div></header>
<div class="info"><span>الحلقة: <b>${esc(halaqa)}</b></span><span>${esc(date)}</span></div>
<div class="stats">${box("الطلاب", rows.length)}${box("حاضر", n("present"))}${box("غائب", n("absent"))}${box("متأخر", n("late"))}${box("معذور", n("excused"))}${box("الالتزام", rate + "%")}</div>
<table><tr><th class="c">#</th><th>الطالب</th><th class="c">الحالة</th></tr>${body}</table>
<div class="sig"><span>توقيع المعلّم: ..................</span><span>ختم الإدارة: ..................</span></div>
<script>window.onload=()=>setTimeout(()=>print(),400)</script></body></html>`);
  w.document.close();
}

function Attendance({ m }: { m: Membership }) {
  const { halaqaId } = Route.useParams();
  const qc = useQueryClient();
  const [today, setDay] = useState(todayISO());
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
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <Input type="date" value={today} max={todayISO()} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="تاريخ الحضور" className="h-11 text-base" />
        <Button variant="outline" onClick={() => printAttendance(data?.name ?? "", today, students.map((s) => ({ name: s.full_name, status: saved[s.id] })))} className="h-11 font-bold">
          <Printer className="h-4 w-4" />تصدير PDF
        </Button>
      </div>
      {dirty && <p className="text-xs text-warning">التقرير يعرض الحضور المحفوظ فقط — احفظ أولاً.</p>}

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
