import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const T = "تغيير كلمة المرور — دار القرآن الكريم";
const D = "اختر كلمة مرور جديدة لحسابك.";
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Reset,
});

function Reset() {
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { toast.error("انتهت صلاحية الرابط، اطلب رابطاً جديداً"); return; }
    toast.success("تم تغيير كلمة المرور"); nav({ to: "/dashboard" });
  }
  return (
    <div className="bg-hero pattern-star flex min-h-screen items-center justify-center px-4">
      <form onSubmit={save} className="w-full max-w-sm space-y-4 rounded-3xl bg-card p-6 shadow-soft">
        <h1 className="text-center text-2xl font-extrabold text-primary">كلمة مرور جديدة</h1>
        <Input dir="ltr" type="password" minLength={6} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className="h-12 text-base" />
        <Button disabled={busy} className="h-12 w-full text-base font-bold">حفظ</Button>
      </form>
    </div>
  );
}
