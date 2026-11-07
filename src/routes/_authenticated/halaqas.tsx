import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Printer, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { todayISO } from "@/lib/grading";
import { esc, printDoc } from "@/lib/print-doc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/halaqas")({
  head: () => ({ meta: [{ title: "الحلقات — دار القرآن الكريم" }, { name: "description", content: "حلقات المدرسة ومحفّظوها." }, { property: "og:title", content: "الحلقات — دار القرآن الكريم" }, { property: "og:description", content: "حلقات المدرسة ومحفّظوها." }] }),
  component: () => <AppShell title="الحلقات">{(m) => <Halaqas m={m} />}</AppShell>,
});

function waNumber(p: string) { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "213" + d.slice(1) : d; }

type Stu = { id: string; full_name: string; halaqa_id: string | null; guardian_phone: string };

function Halaqas({ m }: { m: Membership }) {
  const qc = useQueryClient();
  const sid = m.school_id;
  const [name, setName] = useState("");
  const [newTeacher, setNewTeacher] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["halaqas", sid],
    queryFn: async () => {
      const today = todayISO();
      const [h, t, s, a, r] = await Promise.all([
        supabase.from("halaqas").select("*").eq("school_id", sid).order("created_at"),
        supabase.from("school_members").select("user_id, full_name, role").eq("school_id", sid).in("role", ["teacher", "admin", "supervisor"]),
        supabase.from("students").select("id, full_name, halaqa_id, guardian_phone").eq("school_id", sid).order("full_name"),
        supabase.from("attendance").select("student_id, status").eq("school_id", sid).eq("date", today),
        supabase.from("recitations").select("student_id, from_ayah, to_ayah, created_at, surah:surahs(name)").eq("school_id", sid).order("created_at", { ascending: false }).limit(1000),
      ]);
      const last = new Map<string, { label: string; today: boolean }>();
      for (const x of r.data ?? []) if (!last.has(x.student_id)) last.set(x.student_id, { label: `${(x.surah as { name: string } | null)?.name ?? ""} ${x.from_ayah}–${x.to_ayah}`, today: x.created_at.slice(0, 10) === today });
      return { halaqas: h.data ?? [], teachers: t.data ?? [], students: (s.data ?? []) as Stu[], att: a.data ?? [], last };
    },
  });
  const manager = isManager(m.role);
  const refresh = () => qc.invalidateQueries({ queryKey: ["halaqas", sid] });

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("halaqas").insert({ school_id: sid, name, teacher_id: newTeacher || null });
    if (error) { toast.error("تعذّرت الإضافة"); return; }
    setName(""); setNewTeacher(""); refresh();
  }
  async function rename(id: string, current: string) {
    const n = window.prompt("الاسم الجديد للحلقة", current)?.trim();
    if (!n || n === current) return;
    const { error } = await supabase.from("halaqas").update({ name: n }).eq("id", id);
    if (error) { toast.error("تعذّر التعديل"); return; }
    toast.success("تم تعديل الاسم"); refresh();
  }
  async function setTeacher(id: string, teacher_id: string) {
    await supabase.from("halaqas").update({ teacher_id: teacher_id || null }).eq("id", id);
    refresh();
  }
  async function move(studentId: string, halaqa_id: string) {
    const { error } = await supabase.from("students").update({ halaqa_id: halaqa_id || null }).eq("id", studentId);
    if (error) { toast.error("تعذّر النقل"); return; }
    toast.success("تم نقل الطالب"); refresh();
  }
  const teacherName = (id: string | null) => data?.teachers.find((t) => t.user_id === id)?.full_name || "بلا محفّظ";

  function printSheet(hid: string) {
    if (!data) return;
    const h = data.halaqas.find((x) => x.id === hid)!;
    const list = data.students.filter((s) => s.halaqa_id === hid);
    const days = ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"];
    const body = `<table><thead><tr><th>#</th><th>اسم الطالب</th>${days.map((d) => `<th>${d}</th>`).join("")}<th>ملاحظات</th></tr></thead><tbody>${list.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s.full_name)}</td>${days.map(() => "<td></td>").join("")}<td style="width:25%"></td></tr>`).join("")}</tbody></table>`;
    printDoc(`كشف حلقة ${h.name}`, `المحفّظ: ${teacherName(h.teacher_id)} · ${list.length} طالب · ${new Date().toLocaleDateString("ar-DZ")}`, body, ["توقيع المحفّظ", "إدارة المدرسة والختم"]);
  }

  const current = data?.halaqas.find((h) => h.id === open);
  return (
    <div className="space-y-4">
      {manager && (
        <form onSubmit={add} className="space-y-2 rounded-2xl border bg-card p-3">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم حلقة جديدة" className="h-12 text-base" />
          <div className="flex gap-2">
            <select value={newTeacher} onChange={(e) => setNewTeacher(e.target.value)} className="h-12 flex-1 rounded-md border bg-background p-2 text-sm">
              <option value="">— المحفّظ (اختياري) —</option>
              {data?.teachers.map((t) => <option key={t.user_id} value={t.user_id}>{t.full_name || "بدون اسم"}</option>)}
            </select>
            <Button className="h-12 px-6 font-bold">إضافة</Button>
          </div>
        </form>
      )}
      {data?.halaqas.map((h) => {
        const list = data.students.filter((s) => s.halaqa_id === h.id);
        const ids = new Set(list.map((s) => s.id));
        const att = data.att.filter((a) => ids.has(a.student_id));
        const present = att.filter((a) => a.status === "present" || a.status === "late").length;
        const absent = att.filter((a) => a.status === "absent").length;
        const recited = list.filter((s) => data.last.get(s.id)?.today).length;
        return (
          <div key={h.id} className="rounded-2xl border bg-card p-4 shadow-soft">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold">{h.name}</h3>
                <p className="text-sm text-muted-foreground">{list.length} طالب · {teacherName(h.teacher_id)}</p>
              </div>
              {manager && <Button variant="outline" size="sm" onClick={() => rename(h.id, h.name)}>تعديل</Button>}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
              {[["حاضر", present, "text-primary"], ["غائب", absent, "text-destructive"], ["لم يُسجَّل", list.length - att.length, "text-muted-foreground"], ["سمّع اليوم", recited, "text-accent-foreground"]].map(([l, v, c]) => (
                <div key={l as string} className="rounded-xl bg-muted/60 p-2"><div className={`text-lg font-extrabold ${c}`}>{v}</div>{l}</div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Button asChild className="h-11 col-span-3"><Link to="/attendance/$halaqaId" params={{ halaqaId: h.id }}>الحضور والتسميع</Link></Button>
              <Button variant="outline" className="h-11 col-span-2" onClick={() => setOpen(h.id)}><Users className="size-4" /> كشف الطلاب</Button>
              <Button variant="outline" className="h-11" onClick={() => printSheet(h.id)} aria-label="طباعة كشف الحلقة"><Printer className="size-4" /> PDF</Button>
            </div>
            {manager && (
              <label className="mt-3 flex items-center gap-2 text-sm">
                المحفّظ:
                <select value={h.teacher_id ?? ""} onChange={(e) => setTeacher(h.id, e.target.value)} className="flex-1 rounded-md border bg-background p-2">
                  <option value="">— بلا محفّظ —</option>
                  {data.teachers.map((t) => <option key={t.user_id} value={t.user_id}>{t.full_name || "بدون اسم"}</option>)}
                </select>
              </label>
            )}
          </div>
        );
      })}
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto" dir="rtl">
          <DialogHeader><DialogTitle>طلاب {current?.name}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            {data?.students.filter((s) => s.halaqa_id === open).map((s) => (
              <div key={s.id} className="rounded-xl border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold">{s.full_name}</div>
                    <div className="truncate text-xs text-muted-foreground">آخر تسميع: {data.last.get(s.id)?.label ?? "—"}</div>
                  </div>
                  <Link to="/student/$studentId" params={{ studentId: s.id }} className="text-sm text-primary">الملف ←</Link>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline"><Link to="/recite/$studentId" params={{ studentId: s.id }}>تسميع</Link></Button>
                  {s.guardian_phone && <Button asChild size="sm" variant="outline"><a href={`https://wa.me/${waNumber(s.guardian_phone)}?text=${encodeURIComponent(`السلام عليكم ورحمة الله، معكم دار القرآن الكريم بخصوص الطالب ${s.full_name}.`)}`} target="_blank" rel="noreferrer">واتساب الولي</a></Button>}
                  {manager && (
                    <select value={s.halaqa_id ?? ""} onChange={(e) => move(s.id, e.target.value)} className="flex-1 rounded-md border bg-background p-1.5 text-sm" aria-label="نقل إلى حلقة">
                      {data.halaqas.map((x) => <option key={x.id} value={x.id}>{x.id === s.halaqa_id ? `الحلقة: ${x.name}` : `نقل إلى ${x.name}`}</option>)}
                      <option value="">— بلا حلقة —</option>
                    </select>
                  )}
                </div>
              </div>
            ))}
            {data?.students.filter((s) => s.halaqa_id === open).length === 0 && <p className="text-center text-sm text-muted-foreground">لا يوجد طلاب في هذه الحلقة.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
