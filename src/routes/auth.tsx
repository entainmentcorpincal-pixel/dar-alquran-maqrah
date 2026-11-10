import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logoAsset from "@/assets/dar-alquran-logo.svg.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "الدخول — دار القرآن الكريم" },
      { name: "description", content: "سجّل الدخول أو أنشئ حساباً لإدارة مدرستك القرآنية." },
      { property: "og:title", content: "الدخول — دار القرآن الكريم" },
      { property: "og:description", content: "سجّل الدخول أو أنشئ حساباً لإدارة مدرستك القرآنية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => { if (data.session) nav({ to: "/dashboard", replace: true }); }); }, [nav]);

  async function forgot() {
    if (!email) { toast.error("اكتب بريدك أولاً"); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (error) toast.error("تعذّر الإرسال، حاول لاحقاً"); else toast.success("أرسلنا رابط تغيير كلمة المرور إلى بريدك.");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "up") {
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: name }, emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;
        if (!data.session) { toast.success("أرسلنا رابط تأكيد إلى بريدك، افتحه ثم سجّل الدخول."); setMode("in"); return; }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      nav({ to: "/dashboard" });
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      toast.error(m.includes("Invalid") ? "البريد أو كلمة المرور غير صحيحة" : m.includes("not confirmed") ? "لم يُؤكَّد البريد بعد — افتح رابط التأكيد في بريدك" : m.includes("already registered") ? "هذا البريد مسجّل، سجّل الدخول" : !navigator.onLine ? "لا يوجد اتصال بالإنترنت" : "تعذّر الإكمال، حاول مجدداً");
    } finally { setBusy(false); }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) { toast.error("تعذّر الدخول بحساب Google"); return; }
    if (r.redirected) return;
    nav({ to: "/dashboard" });
  }

  return (
    <div className="bg-hero pattern-star flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-soft">
        <img src={logoAsset.url} alt="شعار دار القرآن الكريم" className="mx-auto h-24 w-24 rounded-full object-contain" />
        <h1 className="mt-3 text-center text-2xl font-extrabold text-primary">دار القرآن الكريم</h1>
        <p className="mt-1 text-center text-muted-foreground">{mode === "in" ? "مرحباً بعودتك" : "أنشئ حسابك"}</p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === "up" && (
            <div className="space-y-1.5"><Label>الاسم الكامل</Label><Input required value={name} onChange={(e) => setName(e.target.value)} className="h-12 text-base" /></div>
          )}
          <div className="space-y-1.5"><Label>البريد الإلكتروني</Label><Input dir="ltr" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-base" /></div>
          <div className="space-y-1.5"><Label>كلمة المرور</Label><div className="relative"><Input dir="ltr" type={show ? "text" : "password"} minLength={6} required autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 pl-12 text-base" /><button type="button" aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} onClick={() => setShow(!show)} className="absolute left-1 top-1 grid h-10 w-10 place-items-center text-muted-foreground">{show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div>
            {mode === "in" && <button type="button" onClick={forgot} className="text-sm text-primary">نسيت كلمة المرور؟</button>}</div>
          <Button disabled={busy} className="h-12 w-full text-base font-bold">{busy ? "جارٍ…" : mode === "in" ? "دخول" : "إنشاء الحساب"}</Button>
        </form>
        <Button variant="outline" onClick={google} className="mt-3 h-12 w-full text-base">المتابعة بحساب Google</Button>
        <button onClick={() => setMode(mode === "in" ? "up" : "in")} className="mt-4 w-full text-sm text-primary underline-offset-4 hover:underline">
          {mode === "in" ? "ليس لديك حساب؟ أنشئ واحداً" : "لديك حساب؟ سجّل الدخول"}
        </button>
      </div>
    </div>
  );
}
