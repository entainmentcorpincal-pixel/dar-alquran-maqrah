import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/admissions")({
  head: () => ({ meta: [{ title: "القبول والتسجيل — دار القرآن الكريم" }, { name: "description", content: "طلبات التسجيل وقائمة الانتظار." }, { property: "og:title", content: "القبول والتسجيل — دار القرآن الكريم" }, { property: "og:description", content: "طلبات التسجيل وقائمة الانتظار." }] }),
  component: () => <AppShell title="القبول">{(m) => isManager(m.role) ? <Admissions m={m} /> : <p className="text-muted-foreground">للإدارة فقط.</p>}</AppShell>,
});

const LABEL = { pending: "جديد", waitlist: "انتظار", accepted: "مقبول", rejected: "مرفوض" } as const;
type St = keyof typeof LABEL;

function Admissions({ m }: { m: Membership }) {
  const sid = m.school_id;
  const qc = useQueryClient();
  const [tab, setTab] = useState<St>("pending");
  const [halaqa, setHalaqa] = useState<Record<string, string>>({});
  const [level, setLevel] = useState<Record<string, string>>({});
  const { data } = useQuery({
    queryKey: ["apps", sid],
    queryFn: async () => {
      const [a, h] = await Promise.all([
        supabase.from("applications").select("*").eq("school_id", sid).order("created_at"),
        supabase.from("halaqas").select("id, name").eq("school_id", sid),
      ]);
      return { apps: a.data ?? [], halaqas: h.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["apps", sid] });
  // Always share the public published site: the preview domain requires a Lovable sign-in.
  const link = `https://dar-alquran-maqrah.lovable.app/apply/${sid}`;

  async function setStatus(id: string, status: St) {
    await supabase.from("applications").update(level[id] !== undefined ? { status, placement_level: level[id] } : { status }).eq("id", id);
    refresh();
  }
  async function accept(a: NonNullable<typeof data>["apps"][number]) {
    const { error } = await supabase.from("students").insert({ school_id: sid, full_name: a.student_name, birth_date: a.birth_date, gender: a.gender, guardian_name: a.guardian_name, guardian_phone: a.guardian_phone, guardian_email: a.guardian_email, halaqa_id: halaqa[a.id] || null, notes: [a.prior_memorization && `المحفوظ: ${a.prior_memorization}`, level[a.id] && `المستوى: ${level[a.id]}`].filter(Boolean).join(" · ") });
    if (error) { toast.error("تعذّر القبول"); return; }
    await setStatus(a.id, "accepted");
    toast.success("قُبل الطالب وأُضيف إلى السجل");
  }

  const [q, setQ] = useState("");
  const list = (data?.apps ?? []).filter((a) => a.status === tab && (!q || `${a.student_name} ${a.guardian_name} ${a.guardian_phone}`.includes(q.trim())));
  const wa = (p: string, name: string) => { const d = p.replace(/\D/g, ""); return `https://wa.me/${d.startsWith("0") ? "213" + d.slice(1) : d}?text=${encodeURIComponent(`السلام عليكم ورحمة الله، معكم دار القرآن الكريم بخصوص طلب تسجيل ${name}.`)}`; };
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-3 text-sm">
        رابط التسجيل للأولياء:
        <div className="mt-1 flex gap-2"><Input readOnly dir="ltr" value={link} className="text-xs" /><Button variant="secondary" onClick={() => { navigator.clipboard.writeText(link); toast.success("نُسخ الرابط"); }}>نسخ</Button></div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {(["pending", "waitlist", "accepted"] as St[]).map((s) => (
          <div key={s} className="rounded-2xl border bg-card p-3"><b className="block text-xl text-primary">{(data?.apps ?? []).filter((a) => a.status === s).length}</b><span className="text-xs text-muted-foreground">{LABEL[s]}</span></div>
        ))}
      </div>
      <Button variant="outline" className="w-full" onClick={() => {
        const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
        const rows = [["الطالب", "تاريخ الميلاد", "الولي", "الهاتف", "المحفوظ", "المستوى", "الحالة", "تاريخ التقديم"], ...(data?.apps ?? []).map((a) => [a.student_name, a.birth_date, a.guardian_name, a.guardian_phone, a.prior_memorization, a.placement_level, LABEL[a.status as St], new Date(a.created_at).toLocaleDateString("ar-DZ")])];
        const blob = new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
        const u = URL.createObjectURL(blob); const el = document.createElement("a"); el.href = u; el.download = "المتقدمون.csv"; el.click(); URL.revokeObjectURL(u);
      }}>تنزيل كشف المتقدمين (Excel)</Button>
      <div className="flex gap-2 overflow-x-auto">
        {(Object.keys(LABEL) as St[]).map((s) => (
          <button key={s} onClick={() => setTab(s)} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm ${tab === s ? "border-primary bg-secondary text-primary" : ""}`}>{LABEL[s]} ({(data?.apps ?? []).filter((a) => a.status === s).length})</button>
        ))}
      </div>
      <Input placeholder="ابحث باسم الطالب أو الولي أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} className="h-11" />
      {tab === "waitlist" && <p className="text-xs text-muted-foreground">مرتّبة حسب أسبقية التقديم.</p>}
      {list.map((a, i) => (
        <div key={a.id} className="space-y-2 rounded-2xl border bg-card p-4">
          <div className="flex justify-between"><h3 className="font-bold">{tab === "waitlist" ? `${i + 1}. ` : ""}{a.student_name}</h3><span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString("ar-DZ")}</span></div>
          <p className="text-sm text-muted-foreground">الولي: {a.guardian_name} · <span dir="ltr">{a.guardian_phone}</span>{a.prior_memorization ? ` · المحفوظ: ${a.prior_memorization}` : ""}</p>
          {a.notes && <p className="text-sm">{a.notes}</p>}
          {a.guardian_phone && tab !== "accepted" && <a href={wa(a.guardian_phone, a.student_name)} target="_blank" rel="noreferrer" className="inline-block rounded-full border px-3 py-1.5 text-xs text-primary">واتساب الولي (موعد الاختبار)</a>}
          {a.guardian_phone && tab === "accepted" && <a href={wa(a.guardian_phone, a.student_name).replace(/text=.*$/, "text=" + encodeURIComponent(`السلام عليكم ورحمة الله، يسرّ دار القرآن الكريم إبلاغكم بقبول ${a.student_name} في حلقاتها. بارك الله فيكم.`))} target="_blank" rel="noreferrer" className="inline-block rounded-full border px-3 py-1.5 text-xs text-primary">واتساب الولي (تهنئة بالقبول)</a>}
          {(tab === "pending" || tab === "waitlist") && (
            <>
              <Input placeholder="نتيجة اختبار تحديد المستوى (مثال: يحفظ حزبين، تلاوة جيدة)" value={level[a.id] ?? a.placement_level} onChange={(e) => setLevel({ ...level, [a.id]: e.target.value })} />
              <select value={halaqa[a.id] ?? ""} onChange={(e) => setHalaqa({ ...halaqa, [a.id]: e.target.value })} className="w-full rounded-md border bg-background p-2">
                <option value="">— الحلقة عند القبول —</option>
                {data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <Button onClick={() => accept(a)}>قبول</Button>
                {tab === "pending" && <Button variant="secondary" onClick={() => setStatus(a.id, "waitlist")}>انتظار</Button>}
                <Button variant="outline" onClick={() => setStatus(a.id, "rejected")}>اعتذار</Button>
              </div>
            </>
          )}
        </div>
      ))}
      {list.length === 0 && <p className="text-muted-foreground">لا توجد طلبات.</p>}
    </div>
  );
}
