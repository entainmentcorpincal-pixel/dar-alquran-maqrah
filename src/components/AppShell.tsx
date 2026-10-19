import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { flushQueue, pendingCount } from "@/lib/offline";
import { Home, Users, BookOpen, UserCog, LogOut, Library, WifiOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMembership, isManager, type Membership } from "@/lib/school";
import { dualDate } from "@/lib/grading";

export function AppShell({ title, children, staffOnly = true }: { title: string; children: (m: Membership) => ReactNode; staffOnly?: boolean }) {
  const { data: m, isLoading } = useMembership();
  const loc = useLocation();
  const qc = useQueryClient();
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const upd = () => setPending(pendingCount());
    const go = () => { setOnline(true); flushQueue().then((n) => { upd(); if (n) qc.invalidateQueries(); }).catch(() => upd()); };
    const off = () => setOnline(false);
    setOnline(navigator.onLine);
    upd(); go();
    window.addEventListener("online", go); window.addEventListener("offline", off); window.addEventListener("taj-queue", upd);
    return () => { window.removeEventListener("online", go); window.removeEventListener("offline", off); window.removeEventListener("taj-queue", upd); };
  }, [qc]);
  const navigate = useNavigate();
  const redirectTo = isLoading ? null : !m ? "/onboarding" : staffOnly && m.role === "parent" ? "/parent" : null;
  useEffect(() => {
    if (redirectTo) navigate({ to: redirectTo, replace: true });
  }, [redirectTo, navigate]);
  if (isLoading || redirectTo || !m) {
    return (
      <div className="mx-auto min-h-screen max-w-3xl" aria-busy="true">
        <div className="h-32 animate-pulse rounded-b-3xl bg-primary/20" />
        <div className="space-y-3 px-4 pt-5">
          {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />)}
          <p className="pt-2 text-center text-sm text-muted-foreground">جارٍ التحميل…</p>
        </div>
      </div>
    );
  }
  const { hijri, greg } = dualDate();
  const nav = m.role === "parent"
    ? [{ to: "/parent", label: "أبنائي", icon: Home }, { to: "/qiraat", label: "المصاحف", icon: Library }]
    : [
        { to: "/dashboard", label: "الرئيسية", icon: Home },
        { to: "/halaqas", label: "الحلقات", icon: BookOpen },
        { to: "/students", label: "الطلاب", icon: Users },
        { to: "/qiraat", label: "المصاحف", icon: Library },
        ...(isManager(m.role) ? [{ to: "/team", label: "الفريق", icon: UserCog }] : []),
      ];
  const signOut = () => { if (window.confirm("هل تريد تسجيل الخروج؟")) supabase.auth.signOut(); };
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <header className="bg-hero pattern-star rounded-b-3xl px-5 pb-6 pt-[max(1.25rem,env(safe-area-inset-top))] text-primary-foreground shadow-soft">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs opacity-80">{m.school.name}</p>
            <h1 className="truncate text-xl font-extrabold sm:text-2xl">{title}</h1>
          </div>
          <button aria-label="خروج" onClick={signOut} className="grid h-11 w-11 shrink-0 place-items-center rounded-full opacity-80 hover:bg-primary-foreground/10">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-sm opacity-85">{greg} · {hijri}</p>
        <div className="flex flex-wrap gap-2">
          {!online && <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-destructive px-3 py-1 text-xs font-bold text-destructive-foreground"><WifiOff className="h-3.5 w-3.5" /> لا يوجد اتصال — التسجيلات تُحفظ على الجهاز</p>}
          {pending > 0 && <p className="mt-2 inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">{pending} تسجيل بانتظار الاتصال</p>}
        </div>
      </header>
      <main className="px-4 pt-5">{children(m)}</main>
      <nav aria-label="التنقل الرئيسي" className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-3xl py-1.5" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => {
            const active = loc.pathname.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to} aria-current={active ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-xs font-medium transition-colors ${active ? "bg-primary/10 font-bold text-primary" : "text-muted-foreground"}`}>
                <n.icon className="h-5 w-5 shrink-0" />
                <span className="truncate">{n.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
