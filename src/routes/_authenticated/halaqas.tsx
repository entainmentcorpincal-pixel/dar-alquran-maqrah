import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/halaqas")({
  head: () => ({ meta: [{ title: "الحلقات — دار القرآن الكريم" }, { name: "description", content: "حلقات المدرسة ومحفّظوها." }, { property: "og:title", content: "الحلقات — دار القرآن الكريم" }, { property: "og:description", content: "حلقات المدرسة ومحفّظوها." }] }),
  component: () => <AppShell title="الحلقات">{(m) => <Halaqas m={m} />}</AppShell>,
});

function Halaqas({ m }: { m: Membership }) {
  const qc = useQueryClient();
  const sid = m.school_id;
  const [name, setName] = useState("");
  const { data } = useQuery({
    queryKey: ["halaqas", sid],
    queryFn: async () => {
      const [h, t, s] = await Promise.all([
        supabase.from("halaqas").select("*").eq("school_id", sid).order("created_at"),
        supabase.from("school_members").select("user_id, full_name, role").eq("school_id", sid).in("role", ["teacher", "admin", "supervisor"]),
        supabase.from("students").select("id, halaqa_id").eq("school_id", sid),
      ]);
      return { halaqas: h.data ?? [], teachers: t.data ?? [], students: s.data ?? [] };
    },
  });
  const manager = isManager(m.role);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("halaqas").insert({ school_id: sid, name });
    if (error) { toast.error("تعذّرت الإضافة"); return; }
    setName(""); qc.invalidateQueries({ queryKey: ["halaqas", sid] });
  }
  async function rename(id: string, current: string) {
    const n = window.prompt("الاسم الجديد للحلقة", current)?.trim();
    if (!n || n === current) return;
    const { error } = await supabase.from("halaqas").update({ name: n }).eq("id", id);
    if (error) { toast.error("تعذّر التعديل"); return; }
    toast.success("تم تعديل الاسم");
    qc.invalidateQueries({ queryKey: ["halaqas", sid] });
  }
  async function setTeacher(id: string, teacher_id: string) {
    await supabase.from("halaqas").update({ teacher_id: teacher_id || null }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["halaqas", sid] });
  }

  return (
    <div className="space-y-4">
      {manager && (
        <form onSubmit={add} className="flex gap-2">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="اسم حلقة جديدة" className="h-12 text-base" />
          <Button className="h-12 px-6 font-bold">إضافة</Button>
        </form>
      )}
      {data?.halaqas.map((h) => {
        const count = data.students.filter((s) => s.halaqa_id === h.id).length;
        return (
          <div key={h.id} className="rounded-2xl border bg-card p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">{h.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {count} طالب · {data.teachers.find((t) => t.user_id === h.teacher_id)?.full_name || "بلا محفّظ"}
                </p>
              </div>
              <div className="flex gap-2">
                {manager && <Button variant="outline" className="h-11" onClick={() => rename(h.id, h.name)}>تعديل</Button>}
                <Button asChild className="h-11"><Link to="/attendance/$halaqaId" params={{ halaqaId: h.id }}>الحضور والتسميع</Link></Button>
              </div>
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
    </div>
  );
}
