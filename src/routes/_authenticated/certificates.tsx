import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/certificates")({
  head: () => ({ meta: [{ title: "الشهادات — دار القرآن الكريم" }, { name: "description", content: "إصدار شهادات الطلاب مع رمز تحقق." }, { property: "og:title", content: "الشهادات — دار القرآن الكريم" }, { property: "og:description", content: "إصدار شهادات الطلاب مع رمز تحقق." }] }),
  component: () => <AppShell title="الشهادات">{(m) => <Certs m={m} />}</AppShell>,
});

function Certs({ m }: { m: Membership }) {
  const sid = m.school_id;
  const qc = useQueryClient();
  const [f, setF] = useState({ student_id: "", title: "شهادة إتمام حفظ جزء عمّ", description: "" });
  const { data } = useQuery({
    queryKey: ["certs", sid],
    queryFn: async () => {
      const [s, c] = await Promise.all([
        supabase.from("students").select("id, full_name").eq("school_id", sid).order("full_name"),
        supabase.from("certificates").select("id, title, code, issued_at, student:students(full_name)").eq("school_id", sid).order("issued_at", { ascending: false }),
      ]);
      return { students: s.data ?? [], certs: (c.data ?? []) as unknown as { id: string; title: string; code: string; issued_at: string; student: { full_name: string } }[] };
    },
  });
  async function issue(e: React.FormEvent) {
    e.preventDefault();
    if (!f.student_id) { toast.error("اختر الطالب"); return; }
    const { error } = await supabase.from("certificates").insert({ school_id: sid, ...f });
    if (error) { toast.error("تعذّر الإصدار"); return; }
    toast.success("صدرت الشهادة"); qc.invalidateQueries({ queryKey: ["certs", sid] });
  }
  return (
    <div className="space-y-5">
      {isManager(m.role) && (
        <form onSubmit={issue} className="space-y-2 rounded-2xl border bg-card p-4">
          <h2 className="font-bold">إصدار شهادة</h2>
          <select value={f.student_id} onChange={(e) => setF({ ...f, student_id: e.target.value })} className="w-full rounded-md border bg-background p-2.5">
            <option value="">— اختر الطالب —</option>
            {data?.students.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <div className="flex flex-wrap gap-2">
            {["شهادة إتمام حفظ جزء عمّ", "شهادة حفظ خمسة أجزاء", "شهادة حفظ القرآن الكريم كاملاً", "شهادة تفوّق في الاختبار", "شهادة حسن المواظبة"].map((t) => (
              <button type="button" key={t} onClick={() => setF({ ...f, title: t })} className={`rounded-full border px-3 py-1.5 text-xs ${f.title === t ? "border-primary bg-secondary text-primary" : ""}`}>{t}</button>
            ))}
          </div>
          <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
          <Input placeholder="تفاصيل (مثال: بتقدير ممتاز)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          <Button className="w-full font-bold">إصدار</Button>
        </form>
      )}
      <div className="divide-y rounded-2xl border bg-card">
        {data?.certs.map((c) => (
          <Link key={c.id} to="/certificate/$id" params={{ id: c.id }} className="flex justify-between p-3 hover:bg-muted">
            <div><div className="font-bold">{c.student?.full_name}</div><div className="text-sm text-muted-foreground">{c.title}</div></div>
            <span className="text-xs text-muted-foreground" dir="ltr">{c.code}</span>
          </Link>
        ))}
        {data?.certs.length === 0 && <p className="p-4 text-muted-foreground">لا شهادات بعد.</p>}
      </div>
    </div>
  );
}
