import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import type { Membership } from "@/lib/school";
import { RIWAYA_LABEL } from "@/lib/qiraat";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "إعدادات المدرسة — دار القرآن الكريم" }, { name: "description", content: "المدينة وأوقات الصلاة والرواية ووضع رمضان والنسخ الاحتياطي." }, { property: "og:title", content: "إعدادات المدرسة — دار القرآن الكريم" }, { property: "og:description", content: "إعدادات المدرسة." }] }),
  component: () => <AppShell title="الإعدادات">{(m) => m.role === "admin" ? <><Settings m={m} /><Backup m={m} /></> : <p className="text-muted-foreground">للمدير فقط.</p>}</AppShell>,
});

function Settings({ m }: { m: Membership }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["school", m.school_id], queryFn: async () => (await supabase.from("schools").select("*").eq("id", m.school_id).single()).data });
  const [f, setF] = useState({ name: "", city: "", country: "", riwaya: "hafs", ramadan_mode: false, admissions_open: true });
  useEffect(() => { if (data) setF({ name: data.name, city: data.city, country: data.country, riwaya: data.riwaya, ramadan_mode: data.ramadan_mode, admissions_open: data.admissions_open }); }, [data]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("schools").update(f).eq("id", m.school_id);
    if (error) { toast.error("تعذّر الحفظ"); return; }
    toast.success("حُفظت الإعدادات");
    qc.invalidateQueries({ queryKey: ["school", m.school_id] }); qc.invalidateQueries({ queryKey: ["membership"] });
  }
  return (
    <form onSubmit={save} className="space-y-4 rounded-2xl border bg-card p-4">
      <label className="block text-sm">اسم المدرسة<Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="mt-1" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm">المدينة (بالإنجليزية)<Input dir="ltr" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} className="mt-1" /></label>
        <label className="block text-sm">البلد<Input dir="ltr" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} className="mt-1" /></label>
      </div>
      <p className="text-xs text-muted-foreground">تُستعمل لحساب أوقات الصلاة (طريقة وزارة الشؤون الدينية الجزائرية).</p>
      <label className="block text-sm">الرواية المعتمدة في التعليم
        <select value={f.riwaya} onChange={(e) => setF({ ...f, riwaya: e.target.value })} className="mt-1 h-11 w-full rounded-md border bg-background px-3">
          {!(f.riwaya in RIWAYA_LABEL) && <option value={f.riwaya}>{f.riwaya}</option>}
          {Object.entries(RIWAYA_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="flex items-center justify-between"><span>وضع رمضان يدوياً<span className="block text-xs text-muted-foreground">يُفعَّل تلقائياً في شهر رمضان</span></span><Switch checked={f.ramadan_mode} onCheckedChange={(v) => setF({ ...f, ramadan_mode: v })} /></label>
      <label className="flex items-center justify-between"><span>استقبال طلبات التسجيل</span><Switch checked={f.admissions_open} onCheckedChange={(v) => setF({ ...f, admissions_open: v })} /></label>
      <Button className="w-full h-12 font-bold">حفظ</Button>
    </form>
  );
}

const TABLES = [
  ["students", "الطلاب"], ["halaqas", "الحلقات"], ["attendance", "الحضور"], ["recitations", "التسميع"],
  ["exams", "الاختبارات"], ["certificates", "الشهادات"], ["ijazahs", "الإجازات"], ["invoices", "الفواتير"], ["payments", "المدفوعات"],
] as const;

function Backup({ m }: { m: Membership }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      const out: Record<string, unknown> = { school: m.school.name, exported_at: new Date().toISOString() };
      for (const [t] of TABLES) {
        const { data, error } = await supabase.from(t).select("*").eq("school_id", m.school_id).limit(10000);
        if (error) throw error;
        out[t] = data;
      }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `نسخة-احتياطية-${new Date().toISOString().slice(0, 10)}.json`;
      a.click(); URL.revokeObjectURL(a.href);
      toast.success("تم تنزيل النسخة الاحتياطية");
    } catch { toast.error("تعذّر إنشاء النسخة"); } finally { setBusy(false); }
  }
  return (
    <section className="mt-4 space-y-2 rounded-2xl border bg-card p-4">
      <h2 className="font-bold">النسخ الاحتياطي</h2>
      <p className="text-xs text-muted-foreground">ينزّل ملفاً واحداً فيه: {TABLES.map(([, l]) => l).join("، ")}. احفظوه شهرياً في مكان آمن.</p>
      <Button type="button" variant="secondary" disabled={busy} onClick={run} className="w-full h-12 font-bold">{busy ? "جارٍ التجهيز…" : "تنزيل نسخة احتياطية"}</Button>
    </section>
  );
}
