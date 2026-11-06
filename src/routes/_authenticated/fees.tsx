import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { formatDZD, invoiceStatus, INVOICE_STATUS_LABELS } from "@/lib/progress";
import { todayISO } from "@/lib/grading";
import { printDoc, esc } from "@/lib/print-doc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/fees")({
  head: () => ({ meta: [{ title: "الرسوم والتحصيل — دار القرآن الكريم" }, { name: "description", content: "فواتير الطلاب والتحصيل النقدي والتحويل والإيصالات." }, { property: "og:title", content: "الرسوم والتحصيل — دار القرآن الكريم" }, { property: "og:description", content: "فواتير الطلاب والتحصيل والإيصالات." }] }),
  component: () => <AppShell title="الرسوم">{(m) => isManager(m.role) ? <Fees m={m} /> : <p className="text-muted-foreground">هذه الصفحة للإدارة فقط.</p>}</AppShell>,
});

function Fees({ m }: { m: Membership }) {
  const sid = m.school_id;
  const qc = useQueryClient();
  const month = new Intl.DateTimeFormat("ar-DZ", { month: "long", year: "numeric" }).format(new Date());
  const [bulk, setBulk] = useState({ title: `رسوم شهر ${month}`, amount: "", halaqa: "" });
  const [open, setOpen] = useState<string | null>(null);
  const [pay, setPay] = useState({ amount: "", method: "cash" as "cash" | "transfer", reference: "" });
  const [filter, setFilter] = useState<"all" | "due">("due");
  const { data } = useQuery({
    queryKey: ["fees", sid],
    queryFn: async () => {
      const [s, h, i, p] = await Promise.all([
        supabase.from("students").select("id, full_name, halaqa_id, guardian_phone").eq("school_id", sid).order("full_name"),
        supabase.from("halaqas").select("id, name").eq("school_id", sid),
        supabase.from("invoices").select("*").eq("school_id", sid).order("due_date", { ascending: false }),
        supabase.from("payments").select("*").eq("school_id", sid).order("created_at", { ascending: false }),
      ]);
      return { students: s.data ?? [], halaqas: h.data ?? [], invoices: i.data ?? [], payments: p.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["fees", sid] });
  const paidOf = (id: string) => (data?.payments ?? []).filter((p) => p.invoice_id === id).reduce((a, p) => a + Number(p.amount), 0);

  async function issue(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(bulk.amount);
    if (!(amount > 0)) { toast.error("أدخل مبلغاً صحيحاً"); return; }
    const targets = (data?.students ?? []).filter((s) => !bulk.halaqa || s.halaqa_id === bulk.halaqa);
    if (!targets.length) { toast.error("لا يوجد طلاب"); return; }
    const { error } = await supabase.from("invoices").insert(targets.map((s) => ({ school_id: sid, student_id: s.id, title: bulk.title, amount, due_date: todayISO() })));
    if (error) { toast.error("تعذّر إصدار الفواتير"); return; }
    toast.success(`صدرت ${targets.length} فاتورة`); refresh();
  }

  async function record(invoiceId: string, remaining: number) {
    const amount = Number(pay.amount || remaining);
    if (!(amount > 0) || amount > remaining + 0.001) { toast.error("المبلغ أكبر من المتبقي"); return; }
    const { data: row, error } = await supabase.from("payments").insert({ school_id: sid, invoice_id: invoiceId, amount, method: pay.method, reference: pay.reference }).select("id").single();
    if (error || !row) { toast.error("تعذّر التسجيل"); return; }
    toast.success("سُجّل الدفع", { action: { label: "الإيصال", onClick: () => window.open(`/receipt/${row.id}`, "_blank") } });
    setPay({ amount: "", method: "cash", reference: "" }); setOpen(null); refresh();
  }

  const total = (data?.invoices ?? []).reduce((a, i) => a + Number(i.amount), 0);
  const collected = (data?.payments ?? []).reduce((a, p) => a + Number(p.amount), 0);
  const name = (id: string) => data?.students.find((s) => s.id === id)?.full_name ?? "";
  const invoices = (data?.invoices ?? []).filter((i) => filter === "all" || invoiceStatus(Number(i.amount), paidOf(i.id)) !== "paid");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 text-center">
        {[["المستحق", total], ["المحصّل", collected], ["المتبقي", total - collected]].map(([l, v]) => (
          <div key={l as string} className="rounded-2xl border bg-card p-3 shadow-soft"><div className="text-lg font-extrabold text-primary">{formatDZD(v as number)}</div><div className="text-xs text-muted-foreground">{l}</div></div>
        ))}
      </div>
      <Button variant="outline" className="w-full" onClick={() => {
        const rows = (data?.invoices ?? []).map((i) => { const p = paidOf(i.id); return `<tr><td>${esc(name(i.student_id))}</td><td>${esc(i.title)}</td><td>${esc(i.due_date)}</td><td>${formatDZD(Number(i.amount))}</td><td>${formatDZD(p)}</td><td>${INVOICE_STATUS_LABELS[invoiceStatus(Number(i.amount), p)]}</td></tr>`; }).join("");
        const rate = total ? Math.round((collected / total) * 100) : 0;
        printDoc("كشف التحصيل", `بتاريخ ${new Date().toLocaleDateString("ar-DZ")}`, `<div class="stats"><div><b>${formatDZD(total)}</b>المستحق</div><div><b>${formatDZD(collected)}</b>المحصّل</div><div><b>${formatDZD(total - collected)}</b>المتبقي</div><div><b>${rate}٪</b>نسبة التحصيل</div></div><table><tr><th>الطالب</th><th>الفاتورة</th><th>الاستحقاق</th><th>المبلغ</th><th>المدفوع</th><th>الحالة</th></tr>${rows}</table>`, ["أمين الصندوق", "ختم الإدارة"]);
      }}>تصدير كشف التحصيل (PDF)</Button>
      <form onSubmit={issue} className="space-y-2 rounded-2xl border bg-card p-4">
        <h2 className="font-bold">إصدار فواتير</h2>
        <Input value={bulk.title} onChange={(e) => setBulk({ ...bulk, title: e.target.value })} required />
        <div className="flex gap-2">
          <Input type="number" min={1} placeholder="المبلغ د.ج" value={bulk.amount} onChange={(e) => setBulk({ ...bulk, amount: e.target.value })} required />
          <select value={bulk.halaqa} onChange={(e) => setBulk({ ...bulk, halaqa: e.target.value })} className="rounded-md border bg-background px-2">
            <option value="">كل الطلاب</option>
            {data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </div>
        <Button className="w-full font-bold">إصدار</Button>
        <p className="text-xs text-muted-foreground">لا تُضاف غرامات تأخير. يمكن تسجيل دفع جزئي.</p>
      </form>
      <div className="flex gap-2">
        {(["due", "all"] as const).map((f) => <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-4 py-1.5 text-sm ${filter === f ? "border-primary bg-secondary text-primary" : ""}`}>{f === "due" ? "غير المسددة" : "الكل"}</button>)}
      </div>
      <div className="divide-y rounded-2xl border bg-card">
        {invoices.map((i) => {
          const paid = paidOf(i.id); const st = invoiceStatus(Number(i.amount), paid); const rem = Number(i.amount) - paid;
          const pays = data!.payments.filter((p) => p.invoice_id === i.id);
          return (
            <div key={i.id} className="p-3">
              <button onClick={() => setOpen(open === i.id ? null : i.id)} className="flex w-full items-center justify-between text-start">
                <div><div className="font-bold">{name(i.student_id)}</div><div className="text-sm text-muted-foreground">{i.title} · {formatDZD(Number(i.amount))}</div></div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${st === "paid" ? "bg-success text-primary-foreground" : st === "partial" ? "bg-warning text-accent-foreground" : "bg-muted"}`}>{INVOICE_STATUS_LABELS[st]}</span>
              </button>
              {open === i.id && (
                <div className="mt-3 space-y-2">
                  {pays.map((p) => <Link key={p.id} to="/receipt/$paymentId" params={{ paymentId: p.id }} className="block text-sm text-primary underline">إيصال رقم {p.receipt_no} · {formatDZD(Number(p.amount))}</Link>)}
                  {rem > 0 && (() => { const ph = data!.students.find((s) => s.id === i.student_id)?.guardian_phone; if (!ph) return null; const d = ph.replace(/\D/g, ""); const n = d.startsWith("0") ? "213" + d.slice(1) : d;
                    return <a target="_blank" rel="noreferrer" className="inline-block rounded-full border px-3 py-1 text-xs text-primary" href={`https://wa.me/${n}?text=${encodeURIComponent(`السلام عليكم ورحمة الله، نذكّركم بلطف بـ«${i.title}» للطالب ${name(i.student_id)}، المبلغ المتبقي ${formatDZD(rem)}. يمكن الدفع نقداً أو تحويلاً. جزاكم الله خيراً — دار القرآن الكريم.`)}`}>تذكير الولي عبر واتساب</a>; })()}
                  {rem > 0 && (
                    <div className="space-y-2 rounded-xl bg-muted p-3">
                      <div className="flex gap-2">
                        <Input type="number" placeholder={`المتبقي ${rem}`} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} className="bg-background" />
                        {(["cash", "transfer"] as const).map((mm) => <button key={mm} onClick={() => setPay({ ...pay, method: mm })} className={`rounded-md border px-3 text-sm ${pay.method === mm ? "border-primary bg-background text-primary" : ""}`}>{mm === "cash" ? "نقداً" : "تحويل"}</button>)}
                      </div>
                      {pay.method === "transfer" && <Input placeholder="مرجع التحويل" value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} className="bg-background" />}
                      <Button onClick={() => record(i.id, rem)} className="w-full">تسجيل الدفع</Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {invoices.length === 0 && <p className="p-4 text-muted-foreground">لا توجد فواتير.</p>}
      </div>
    </div>
  );
}
