import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { ROLE_LABELS } from "@/lib/grading";
import { formatDZD, payslipTotal } from "@/lib/progress";
import type { Membership } from "@/lib/school";
import { printDoc, esc } from "@/lib/print-doc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => ({ meta: [{ title: "الموظفون والرواتب — دار القرآن الكريم" }, { name: "description", content: "عقود المحفّظين وكشوف الرواتب الشهرية." }, { property: "og:title", content: "الموظفون والرواتب — دار القرآن الكريم" }, { property: "og:description", content: "عقود المحفّظين وكشوف الرواتب." }] }),
  component: () => <AppShell title="الرواتب">{(m) => <Payroll m={m} />}</AppShell>,
});

function Payroll({ m }: { m: Membership }) {
  const sid = m.school_id;
  const admin = m.role === "admin";
  const qc = useQueryClient();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [adj, setAdj] = useState<Record<string, { bonus: string; deduction: string }>>({});
  const { data } = useQuery({
    queryKey: ["payroll", sid, month],
    queryFn: async () => {
      const start = `${month}-01`; const d = new Date(start); d.setMonth(d.getMonth() + 1); const end = d.toISOString().slice(0, 10);
      const [mem, c, p, h, a, s] = await Promise.all([
        supabase.from("school_members").select("id, user_id, full_name, role").eq("school_id", sid).neq("role", "parent"),
        supabase.from("staff_contracts").select("*").eq("school_id", sid),
        supabase.from("payslips").select("*").eq("school_id", sid).eq("month", month),
        supabase.from("halaqas").select("id, teacher_id").eq("school_id", sid),
        supabase.from("attendance").select("halaqa_id, date").eq("school_id", sid).gte("date", start).lt("date", end),
        supabase.from("substitutions").select("halaqa_id, date, substitute_id").eq("school_id", sid).gte("date", start).lt("date", end),
      ]);
      const subs = s.data ?? [];
      // A session = a distinct (halaqa, day) with recorded attendance; the substitute gets it instead of the teacher.
      const sessionKeys = new Set((a.data ?? []).map((x) => `${x.halaqa_id}|${x.date}`));
      const sessionsOf = (uid: string) => [...sessionKeys].filter((k) => {
        const [hid, date] = k.split("|");
        const sb = subs.find((x) => x.halaqa_id === hid && x.date === date);
        return sb ? sb.substitute_id === uid : (h.data ?? []).find((x) => x.id === hid)?.teacher_id === uid;
      }).length;
      return { members: (mem.data ?? []).map((x) => ({ ...x, sessions: sessionsOf(x.user_id) })), contracts: c.data ?? [], slips: p.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["payroll", sid, month] });

  async function saveContract(member_id: string, pay_type: "monthly" | "per_session", rate: number) {
    const { error } = await supabase.from("staff_contracts").upsert({ school_id: sid, member_id, pay_type, rate }, { onConflict: "member_id" });
    if (error) { toast.error("تعذّر الحفظ"); return; }
    refresh();
  }
  async function generate(memberId: string, sessions: number) {
    const c = data?.contracts.find((x) => x.member_id === memberId);
    if (!c) { toast.error("حدّد العقد أولاً"); return; }
    const bonus = Number(adj[memberId]?.bonus || 0), deduction = Number(adj[memberId]?.deduction || 0);
    const { base, total } = payslipTotal(c.pay_type, Number(c.rate), sessions, bonus, deduction);
    const { error } = await supabase.from("payslips").upsert({ school_id: sid, member_id: memberId, month, sessions, base, bonus, deduction, total }, { onConflict: "member_id,month" });
    if (error) { toast.error("تعذّر الإصدار"); return; }
    toast.success("صدر كشف الراتب"); refresh();
  }
  async function markPaid(id: string) { await supabase.from("payslips").update({ paid: true }).eq("id", id); refresh(); }

  if (!admin) {
    const mine = data?.slips ?? [];
    return <div className="space-y-2"><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full rounded-md border bg-card p-2.5" />{mine.length ? mine.map((s) => <div key={s.id} className="rounded-2xl border bg-card p-4"><div className="text-2xl font-extrabold text-primary">{formatDZD(Number(s.total))}</div><div className="text-sm text-muted-foreground">{s.sessions} حصة · {s.paid ? "مدفوع" : "قيد الدفع"}</div></div>) : <p className="text-muted-foreground">لا يوجد كشف لهذا الشهر.</p>}</div>;
  }
  const totalDue = (data?.slips ?? []).reduce((a, s) => a + Number(s.total), 0);
  const typeLabel = (t?: string) => (t === "per_session" ? "بالحصة" : "شهري");
  function printAll() {
    const rows = (data?.slips ?? []).map((s) => { const x = data!.members.find((k) => k.id === s.member_id); const c = data!.contracts.find((k) => k.member_id === s.member_id);
      return `<tr><td>${esc(x?.full_name || "—")}</td><td>${typeLabel(c?.pay_type)}</td><td>${s.sessions}</td><td>${formatDZD(Number(s.base))}</td><td>${formatDZD(Number(s.bonus))}</td><td>${formatDZD(Number(s.deduction))}</td><td><b>${formatDZD(Number(s.total))}</b></td><td>${s.paid ? "مدفوع" : "مستحق"}</td></tr>`; }).join("");
    printDoc("كشف الرواتب", `شهر ${month}`, `<div class="stats"><div><b>${data?.slips.length ?? 0}</b>كشوف صادرة</div><div><b>${formatDZD(totalDue)}</b>إجمالي الرواتب</div></div><table><tr><th>الاسم</th><th>العقد</th><th>الحصص</th><th>الأساس</th><th>مكافأة</th><th>خصم</th><th>الصافي</th><th>الحالة</th></tr>${rows || '<tr><td colspan="8">لا توجد كشوف</td></tr>'}</table>`, ["المحاسب", "مدير المدرسة والختم"]);
  }
  function printSlip(name: string, s: { sessions: number; base: number; bonus: number; deduction: number; total: number; paid: boolean }, payType?: string) {
    printDoc("قسيمة راتب", `${name} — شهر ${month}`, `<table><tr><th>البيان</th><th>القيمة</th></tr><tr><td>نوع العقد</td><td>${typeLabel(payType)}</td></tr><tr><td>عدد الحصص</td><td>${s.sessions}</td></tr><tr><td>الراتب الأساسي</td><td>${formatDZD(Number(s.base))}</td></tr><tr><td>المكافآت</td><td>${formatDZD(Number(s.bonus))}</td></tr><tr><td>الخصومات</td><td>${formatDZD(Number(s.deduction))}</td></tr><tr><th>الصافي</th><th>${formatDZD(Number(s.total))}</th></tr><tr><td>الحالة</td><td>${s.paid ? "مدفوع" : "مستحق"}</td></tr></table>`, [`توقيع المستلم: ${name}`, "مدير المدرسة والختم"]);
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="flex-1 rounded-md border bg-card p-2.5" /><span className="font-bold text-primary">{formatDZD(totalDue)}</span></div>
      <Button variant="outline" className="w-full" onClick={printAll}>طباعة كشف الرواتب (PDF)</Button>
      {data?.members.map((x) => {
        const c = data.contracts.find((k) => k.member_id === x.id);
        const slip = data.slips.find((s) => s.member_id === x.id);
        return (
          <div key={x.id} className="space-y-2 rounded-2xl border bg-card p-4">
            <div className="flex justify-between"><span className="font-bold">{x.full_name || "—"}</span><span className="text-sm text-muted-foreground">{ROLE_LABELS[x.role]} · {x.sessions} حصة هذا الشهر</span></div>
            <div className="flex gap-2">
              <select defaultValue={c?.pay_type ?? "monthly"} onChange={(e) => saveContract(x.id, e.target.value as "monthly" | "per_session", Number(c?.rate ?? 0))} className="rounded-md border bg-background p-2 text-sm"><option value="monthly">راتب شهري</option><option value="per_session">بالحصة</option></select>
              <Input type="number" min={0} defaultValue={c?.rate ?? ""} placeholder="المبلغ د.ج" onBlur={(e) => saveContract(x.id, (c?.pay_type ?? "monthly"), Number(e.target.value || 0))} />
            </div>
            {slip ? (
              <div className="flex items-center justify-between rounded-xl bg-muted p-3">
                <span className="text-sm">الأساس {formatDZD(Number(slip.base))} + {formatDZD(Number(slip.bonus))} − {formatDZD(Number(slip.deduction))} = <b>{formatDZD(Number(slip.total))}</b></span>
                <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => printSlip(x.full_name || "—", slip, c?.pay_type)}>قسيمة</Button>
                {slip.paid ? <span className="text-sm font-bold text-success">مدفوع</span> : <Button size="sm" onClick={() => markPaid(slip.id)}>تأكيد الدفع</Button>}</div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input type="number" placeholder="مكافأة" value={adj[x.id]?.bonus ?? ""} onChange={(e) => setAdj({ ...adj, [x.id]: { bonus: e.target.value, deduction: adj[x.id]?.deduction ?? "" } })} />
                <Input type="number" placeholder="خصم" value={adj[x.id]?.deduction ?? ""} onChange={(e) => setAdj({ ...adj, [x.id]: { deduction: e.target.value, bonus: adj[x.id]?.bonus ?? "" } })} />
                <Button variant="secondary" onClick={() => generate(x.id, x.sessions)}>إصدار</Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
