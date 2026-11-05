import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { ROLE_LABELS } from "@/lib/grading";
import type { Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({ meta: [{ title: "فريق المدرسة — دار القرآن الكريم" }, { name: "description", content: "المحفّظون والمشرفون ودعواتهم." }, { property: "og:title", content: "فريق المدرسة — دار القرآن الكريم" }, { property: "og:description", content: "المحفّظون والمشرفون ودعواتهم." }] }),
  component: () => <AppShell title="الفريق">{(m) => <Team m={m} />}</AppShell>,
});

function Team({ m }: { m: Membership }) {
  const sid = m.school_id;
  const qc = useQueryClient();
  const [f, setF] = useState({ full_name: "", email: "", role: "teacher" as "teacher" | "supervisor" });
  const { data } = useQuery({
    queryKey: ["team", sid],
    queryFn: async () => {
      const [mem, inv] = await Promise.all([
        supabase.from("school_members").select("id, full_name, role").eq("school_id", sid).neq("role", "parent"),
        supabase.from("school_invites").select("*").eq("school_id", sid),
      ]);
      return { members: mem.data ?? [], invites: inv.data ?? [] };
    },
  });
  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("school_invites").insert({ school_id: sid, ...f, email: f.email.toLowerCase().trim() });
    if (error) { toast.error("تعذّرت الدعوة (ربما البريد مدعو مسبقاً)"); return; }
    toast.success("تمت الدعوة: يدخل بهذا البريد فينضم تلقائياً");
    setF({ ...f, full_name: "", email: "" });
    qc.invalidateQueries({ queryKey: ["team", sid] });
  }
  return (
    <div className="space-y-5">
      <form onSubmit={invite} className="space-y-3 rounded-2xl border bg-card p-4 shadow-soft">
        <h2 className="font-bold">دعوة محفّظ أو مشرف</h2>
        <Input required placeholder="الاسم" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} className="h-11" />
        <Input required dir="ltr" type="email" placeholder="email@example.com" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="h-11" />
        <div className="grid grid-cols-2 gap-2">
          {(["teacher", "supervisor"] as const).map((r) => (
            <button type="button" key={r} onClick={() => setF({ ...f, role: r })} className={`rounded-xl border p-2.5 font-medium ${f.role === r ? "border-primary bg-secondary text-primary" : ""}`}>{ROLE_LABELS[r]}</button>
          ))}
        </div>
        <Button className="h-11 w-full font-bold">إرسال الدعوة</Button>
      </form>
      <div className="divide-y rounded-2xl border bg-card">
        {data?.members.map((x) => (
          <div key={x.id} className="flex justify-between p-3"><span className="font-bold">{x.full_name || "—"}</span><span className="text-muted-foreground">{ROLE_LABELS[x.role]}</span></div>
        ))}
        {data?.invites.map((x) => (
          <div key={x.id} className="flex justify-between p-3"><span>{x.full_name} <span className="text-xs text-muted-foreground" dir="ltr">{x.email}</span></span><span className="flex items-center gap-2"><span className="text-warning text-sm">بانتظار الدخول</span><a target="_blank" rel="noreferrer" className="rounded-lg border px-2 py-1 text-xs font-bold text-primary" href={`https://wa.me/?text=${encodeURIComponent(`السلام عليكم ${x.full_name}، دعوتك إدارة دار القرآن الكريم للانضمام ${ROLE_LABELS[x.role as "teacher"] ?? ""}. ادخل إلى https://dar-alquran-maqrah.lovable.app/login بالبريد: ${x.email}`)}`}>واتساب</a></span></div>
        ))}
      </div>
    </div>
  );
}
