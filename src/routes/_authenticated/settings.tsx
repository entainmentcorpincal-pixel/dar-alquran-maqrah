import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import type { Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "إعدادات المدرسة — دار القرآن الكريم" }, { name: "description", content: "المدينة وأوقات الصلاة ووضع رمضان والتسجيل." }, { property: "og:title", content: "إعدادات المدرسة — دار القرآن الكريم" }, { property: "og:description", content: "إعدادات المدرسة." }] }),
  component: () => <AppShell title="الإعدادات">{(m) => m.role === "admin" ? <Settings m={m} /> : <p className="text-muted-foreground">للمدير فقط.</p>}</AppShell>,
});

function Settings({ m }: { m: Membership }) {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["school", m.school_id], queryFn: async () => (await supabase.from("schools").select("*").eq("id", m.school_id).single()).data });
  const [f, setF] = useState({ name: "", city: "", country: "", ramadan_mode: false, admissions_open: true });
  useEffect(() => { if (data) setF({ name: data.name, city: data.city, country: data.country, ramadan_mode: data.ramadan_mode, admissions_open: data.admissions_open }); }, [data]);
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
      <label className="flex items-center justify-between"><span>وضع رمضان يدوياً<span className="block text-xs text-muted-foreground">يُفعَّل تلقائياً في شهر رمضان</span></span><Switch checked={f.ramadan_mode} onCheckedChange={(v) => setF({ ...f, ramadan_mode: v })} /></label>
      <label className="flex items-center justify-between"><span>استقبال طلبات التسجيل</span><Switch checked={f.admissions_open} onCheckedChange={(v) => setF({ ...f, admissions_open: v })} /></label>
      <Button className="w-full font-bold">حفظ</Button>
    </form>
  );
}
