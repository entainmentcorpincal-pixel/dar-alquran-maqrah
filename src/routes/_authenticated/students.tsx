import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/students")({
  head: () => ({ meta: [{ title: "الطلاب — دار القرآن الكريم" }, { name: "description", content: "سجل طلاب المدرسة وأوليائهم." }, { property: "og:title", content: "الطلاب — دار القرآن الكريم" }, { property: "og:description", content: "سجل طلاب المدرسة وأوليائهم." }] }),
  component: () => <AppShell title="الطلاب">{(m) => <Students m={m} />}</AppShell>,
});

const empty = { full_name: "", gender: "male", guardian_name: "", guardian_phone: "", guardian_email: "", halaqa_id: "" };
// Algerian local numbers (0XXXXXXXXX) → international 213XXXXXXXXX for wa.me
function waNumber(p: string) {
  const d = p.replace(/\D/g, "");
  return d.startsWith("0") ? "213" + d.slice(1) : d;
}

function Students({ m }: { m: Membership }) {
  const sid = m.school_id;
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [hf, setHf] = useState("");
  const [edit, setEdit] = useState<(typeof empty & { id: string }) | null>(null);
  const { data } = useQuery({
    queryKey: ["students", sid],
    queryFn: async () => {
      const [s, h] = await Promise.all([
        supabase.from("students").select("*").eq("school_id", sid).order("full_name"),
        supabase.from("halaqas").select("id, name").eq("school_id", sid),
      ]);
      return { students: s.data ?? [], halaqas: h.data ?? [] };
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["students", sid] }); qc.invalidateQueries({ queryKey: ["dashboard", sid] }); };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("students").insert({ ...f, school_id: sid, halaqa_id: f.halaqa_id || null, guardian_email: f.guardian_email.trim().toLowerCase() || null });
    if (error) { toast.error("تعذّرت الإضافة"); return; }
    toast.success("أُضيف الطالب"); setF(empty); setOpen(false); refresh();
  }

  async function importExcel(file: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer());
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0] ?? ""]!);
    const byName = new Map((data?.halaqas ?? []).map((h) => [h.name.trim(), h.id]));
    const get = (r: Record<string, unknown>, ...keys: string[]) => { for (const k of keys) if (r[k] != null) return String(r[k]).trim(); return ""; };
    const payload = rows.map((r) => ({
      school_id: sid,
      full_name: get(r, "الاسم", "اسم الطالب", "name"),
      guardian_name: get(r, "الولي", "اسم الولي", "guardian"),
      guardian_phone: get(r, "الهاتف", "هاتف الولي", "phone"),
      guardian_email: get(r, "البريد", "بريد الولي", "email").toLowerCase() || null,
      gender: get(r, "الجنس", "gender") === "أنثى" ? "female" : "male",
      halaqa_id: byName.get(get(r, "الحلقة", "halaqa")) ?? null,
    })).filter((r) => r.full_name);
    if (!payload.length) { toast.error("لم نجد عمود «الاسم» في الملف"); return; }
    const { error } = await supabase.from("students").insert(payload);
    if (error) { toast.error("تعذّر الاستيراد"); return; }
    toast.success(`استُورد ${payload.length} طالباً`); refresh();
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault(); if (!edit) return;
    const { id, ...rest } = edit;
    const { error } = await supabase.from("students").update({ ...rest, halaqa_id: rest.halaqa_id || null, guardian_email: rest.guardian_email.trim().toLowerCase() || null }).eq("id", id);
    if (error) { toast.error("تعذّر الحفظ"); return; }
    toast.success("حُفظت التعديلات"); setEdit(null); refresh();
  }

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const rows = list.map((s) => ({ "الاسم": s.full_name, "الحلقة": hName(s.halaqa_id), "الولي": s.guardian_name ?? "", "الهاتف": s.guardian_phone ?? "", "البريد": s.guardian_email ?? "", "الجنس": s.gender === "female" ? "أنثى" : "ذكر" }));
    const ws = XLSX.utils.json_to_sheet(rows); ws["!views"] = [{ RTL: true }] as never;
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "الطلاب");
    XLSX.writeFile(wb, `الطلاب-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  const list = (data?.students ?? []).filter((s) => s.full_name.includes(q) && (!hf || (hf === "none" ? !s.halaqa_id : s.halaqa_id === hf)));
  const hName = (id: string | null) => data?.halaqas.find((h) => h.id === id)?.name ?? "بلا حلقة";

  return (
    <div className="space-y-4">
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الطالب…" className="h-12 text-base" />
      {isManager(m.role) && (
        <div className="flex gap-2">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button className="h-11 flex-1 font-bold">إضافة طالب</Button></DialogTrigger>
            <DialogContent dir="rtl">
              <DialogHeader><DialogTitle>طالب جديد</DialogTitle></DialogHeader>
              <form onSubmit={add} className="space-y-3">
                <Input required placeholder="اسم الطالب الكامل" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
                <div className="grid grid-cols-2 gap-2">
                  {([["male", "ذكر"], ["female", "أنثى"]] as const).map(([v, l]) => (
                    <button type="button" key={v} onClick={() => setF({ ...f, gender: v })} className={`rounded-lg border p-2 ${f.gender === v ? "border-primary bg-secondary text-primary" : ""}`}>{l}</button>
                  ))}
                </div>
                <select value={f.halaqa_id} onChange={(e) => setF({ ...f, halaqa_id: e.target.value })} className="w-full rounded-md border bg-background p-2.5">
                  <option value="">— اختر الحلقة —</option>
                  {data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
                <Input placeholder="اسم الولي" value={f.guardian_name} onChange={(e) => setF({ ...f, guardian_name: e.target.value })} />
                <Input dir="ltr" placeholder="هاتف الولي" value={f.guardian_phone} onChange={(e) => setF({ ...f, guardian_phone: e.target.value })} />
                <Input dir="ltr" type="email" placeholder="بريد الولي (ليتابع ابنه)" value={f.guardian_email} onChange={(e) => setF({ ...f, guardian_email: e.target.value })} />
                <Button className="w-full font-bold">حفظ</Button>
              </form>
            </DialogContent>
          </Dialog>
          <label className="flex h-11 cursor-pointer items-center rounded-md border bg-card px-4 text-sm font-medium">
            استيراد Excel
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) importExcel(file); e.target.value = ""; }} />
          </label>
        </div>
      )}
      <div className="flex gap-2">
        <select value={hf} onChange={(e) => setHf(e.target.value)} className="h-11 flex-1 rounded-md border bg-background px-2">
          <option value="">كل الحلقات</option>
          {data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          <option value="none">بلا حلقة</option>
        </select>
        <Button type="button" variant="outline" className="h-11" onClick={exportExcel} disabled={!list.length}>تصدير Excel ({list.length})</Button>
      </div>
      {isManager(m.role) && <p className="text-xs text-muted-foreground">أعمدة Excel: الاسم، الحلقة، الولي، الهاتف، البريد، الجنس.</p>}
      <div className="divide-y rounded-2xl border bg-card">
        {list.map((s) => (
          <div key={s.id} className="flex items-center gap-2 p-3 hover:bg-muted">
            <Link to="/student/$studentId" params={{ studentId: s.id }} className="flex flex-1 items-center justify-between">
              <div>
                <div className="font-bold">{s.full_name}</div>
                <div className="text-sm text-muted-foreground">{hName(s.halaqa_id)}{s.guardian_name ? ` · الولي: ${s.guardian_name}` : ""}</div>
              </div>
              <span className="text-sm text-primary">الملف ←</span>
            </Link>
            {s.guardian_phone && (
              <a
                href={`https://wa.me/${waNumber(s.guardian_phone)}?text=${encodeURIComponent(`السلام عليكم ورحمة الله، معكم دار القرآن الكريم بخصوص الطالب ${s.full_name}.`)}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border px-3 py-1 text-xs text-primary"
              >
                واتساب الولي
              </a>
            )}
            {isManager(m.role) && (
              <button onClick={() => setEdit({ id: s.id, full_name: s.full_name, gender: s.gender ?? "male", guardian_name: s.guardian_name ?? "", guardian_phone: s.guardian_phone ?? "", guardian_email: s.guardian_email ?? "", halaqa_id: s.halaqa_id ?? "" })} className="rounded-full border px-3 py-1 text-xs">تعديل</button>
            )}
          </div>
        ))}
        {list.length === 0 && <p className="p-4 text-muted-foreground">لا يوجد طلاب.</p>}
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent dir="rtl">
          <DialogHeader><DialogTitle>تعديل بيانات الطالب</DialogTitle></DialogHeader>
          {edit && (
            <form onSubmit={saveEdit} className="space-y-3">
              <Input required value={edit.full_name} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                {([["male", "ذكر"], ["female", "أنثى"]] as const).map(([v, l]) => (
                  <button type="button" key={v} onClick={() => setEdit({ ...edit, gender: v })} className={`rounded-lg border p-2 ${edit.gender === v ? "border-primary bg-secondary text-primary" : ""}`}>{l}</button>
                ))}
              </div>
              <select value={edit.halaqa_id} onChange={(e) => setEdit({ ...edit, halaqa_id: e.target.value })} className="w-full rounded-md border bg-background p-2.5">
                <option value="">— بلا حلقة —</option>
                {data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
              <Input placeholder="اسم الولي" value={edit.guardian_name} onChange={(e) => setEdit({ ...edit, guardian_name: e.target.value })} />
              <Input dir="ltr" placeholder="هاتف الولي" value={edit.guardian_phone} onChange={(e) => setEdit({ ...edit, guardian_phone: e.target.value })} />
              <Input dir="ltr" type="email" placeholder="بريد الولي" value={edit.guardian_email} onChange={(e) => setEdit({ ...edit, guardian_email: e.target.value })} />
              <Button className="w-full font-bold">حفظ التعديلات</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
