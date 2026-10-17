import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { flushQueue, pendingCount } from "@/lib/offline";
import { Home, Users, BookOpen, UserCog, LogOut, Library } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMembership, isManager, type Membership } from "@/lib/school";
import { dualDate } from "@/lib/grading";

export function AppShell({ title, children, staffOnly = true }: { title: string; children: (m: Membership) => ReactNode; staffOnly?: boolean }) {
  const { data: m, isLoading } = useMembership();
  const loc = useLocation();
  const qc = useQueryClient();
  const [pending, setPending] = useState(0);
  useEffect(() => {
    const upd = () => setPending(pendingCount());
    const go = () => { flushQueue().then((n) => { upd(); if (n) qc.invalidateQueries(); }); };
    upd(); go();
    window.addEventListener("online", go); window.addEventListener("taj-queue", upd);
    return () => { window.removeEventListener("online", go); window.removeEventListener("taj-queue", upd); };
  }, [qc]);
  const navigate = useNavigate();
  const redirectTo = isLoading ? null : !m ? "/onboarding" : staffOnly && m.role === "parent" ? "/parent" : null;
  useEffect(() => {
    if (redirectTo) navigate({ to: redirectTo, replace: true });
  }, [redirectTo, navigate]);
  if (isLoading || redirectTo || !m) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">جارٍ التحميل…</div>;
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
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="bg-hero pattern-star rounded-b-3xl px-5 pb-6 pt-5 text-primary-foreground shadow-soft">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs opacity-80">{m.school.name}</p>
            <h1 className="text-2xl font-extrabold">{title}</h1>
          </div>
          <button aria-label="خروج" onClick={() => supabase.auth.signOut()} className="rounded-full p-2 opacity-80 hover:bg-primary-foreground/10">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-sm opacity-85">{greg} · {hijri}</p>
        {pending > 0 && <p className="mt-2 inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">{pending} تسجيل بانتظار الاتصال</p>}
      </header>
      <main className="px-4 pt-5">{children(m)}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl justify-around py-2">
          {nav.map((n) => {
            const active = loc.pathname.startsWith(n.to);
            return (
              <Link key={n.to} to={n.to} className={`flex flex-col items-center gap-1 rounded-xl px-4 py-1.5 text-xs font-medium ${active ? "text-primary" : "text-muted-foreground"}`}>
                <n.icon className="h-5 w-5" />
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
