import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMembership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "إعداد المدرسة — دار القرآن الكريم" }, { name: "description", content: "أنشئ مدرستك وحلقاتها الأولى." }, { property: "og:title", content: "إعداد المدرسة — دار القرآن الكريم" }, { property: "og:description", content: "أنشئ مدرستك وحلقاتها الأولى." }] }),
  component: Onboarding,
});

const RIWAYAT = [{ v: "hafs", l: "حفص عن عاصم" }, { v: "warsh", l: "ورش عن نافع" }, { v: "qalun", l: "قالون عن نافع" }];

function Onboarding() {
  const { data: m, isLoading } = useMembership();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [me, setMe] = useState("");
  const [riwaya, setRiwaya] = useState("hafs");
  const [halaqas, setHalaqas] = useState("حلقة الفجر\nحلقة العصر");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!isLoading && m) nav({ to: "/dashboard", replace: true });
  }, [isLoading, m, nav]);
  if (isLoading || m) return null;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data: sid, error } = await supabase.rpc("create_school", { _name: name, _riwaya: riwaya, _full_name: me });
    if (error || !sid) { toast.error("تعذّر إنشاء المدرسة"); setBusy(false); return; }
    const rows = halaqas.split("\n").map((s) => s.trim()).filter(Boolean).map((n) => ({ school_id: sid, name: n }));
    if (rows.length) await supabase.from("halaqas").insert(rows);
    await qc.invalidateQueries({ queryKey: ["membership"] });
    toast.success("تم إنشاء المدرسة، بارك الله فيكم");
    nav({ to: "/dashboard" });
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-3xl font-extrabold text-primary">أهلاً بك 👋</h1>
      <p className="mt-2 text-muted-foreground">لنُعدّ مدرستك في دقيقة. إن كنت محفّظاً أو ولي أمر، اطلب من مدير المدرسة إضافة بريدك ثم أعد الدخول.</p>
      <form onSubmit={create} className="mt-6 space-y-5 rounded-3xl border bg-card p-5 shadow-soft">
        <div className="space-y-1.5"><Label>اسم المدرسة</Label><Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="دار القرآن الكريم" className="h-12 text-base" /></div>
        <div className="space-y-1.5"><Label>اسمك</Label><Input required value={me} onChange={(e) => setMe(e.target.value)} className="h-12 text-base" /></div>
        <div className="space-y-1.5">
          <Label>الرواية الأساسية</Label>
          <div className="grid grid-cols-3 gap-2">
            {RIWAYAT.map((r) => (
              <button type="button" key={r.v} onClick={() => setRiwaya(r.v)} className={`rounded-xl border p-3 text-sm font-medium ${riwaya === r.v ? "border-primary bg-secondary text-primary" : "bg-background"}`}>{r.l}</button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5"><Label>الحلقات (حلقة في كل سطر)</Label><textarea value={halaqas} onChange={(e) => setHalaqas(e.target.value)} rows={4} className="w-full rounded-md border bg-background p-3 text-base" /></div>
        <Button disabled={busy} className="h-12 w-full text-base font-bold">إنشاء المدرسة</Button>
      </form>
    </div>
  );
}
