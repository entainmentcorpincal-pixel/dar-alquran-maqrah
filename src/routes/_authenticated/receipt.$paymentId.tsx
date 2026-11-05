import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDZD } from "@/lib/progress";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/receipt/$paymentId")({
  head: () => ({ meta: [{ title: "إيصال دفع — دار القرآن الكريم" }, { name: "description", content: "إيصال دفع قابل للطباعة." }, { property: "og:title", content: "إيصال دفع — دار القرآن الكريم" }, { property: "og:description", content: "إيصال دفع قابل للطباعة." }] }),
  component: Receipt,
});

function Receipt() {
  const { paymentId } = Route.useParams();
  const { data } = useQuery({
    queryKey: ["receipt", paymentId],
    queryFn: async () => {
      const { data } = await supabase.from("payments").select("*, invoice:invoices(title, amount, student:students(full_name)), school:schools(name)").eq("id", paymentId).single();
      return data as unknown as { receipt_no: number; amount: number; method: string; reference: string; created_at: string; school: { name: string }; invoice: { title: string; amount: number; student: { full_name: string } } } | null;
    },
  });
  if (!data) return <p className="p-6 text-muted-foreground">جارٍ التحميل…</p>;
  const rows = [["رقم الإيصال", String(data.receipt_no)], ["التاريخ", new Date(data.created_at).toLocaleDateString("ar-DZ")], ["الطالب", data.invoice.student.full_name], ["البيان", data.invoice.title], ["المبلغ المدفوع", formatDZD(Number(data.amount))], ["طريقة الدفع", data.method === "cash" ? "نقداً" : `تحويل ${data.reference}`]];
  return (
    <div className="mx-auto max-w-md p-6">
      <div className="rounded-2xl border-2 border-primary bg-card p-6">
        <img src="/favicon.svg" alt="" className="mx-auto h-14 w-14" />
        <h1 className="mt-2 text-center text-2xl font-extrabold text-primary">{data.school.name}</h1>
        <p className="text-center text-muted-foreground">إيصال استلام رقم {data.receipt_no}</p>
        <p className="mt-3 text-center text-3xl font-extrabold">{formatDZD(Number(data.amount))}</p>
        <dl className="mt-5 divide-y">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt className="text-muted-foreground">{k}</dt><dd className="font-bold">{v}</dd></div>)}
        </dl>
        {Number(data.invoice.amount) > Number(data.amount) && <p className="mt-3 rounded-lg bg-muted p-2 text-center text-sm">قيمة الفاتورة: {formatDZD(Number(data.invoice.amount))}</p>}
        <div className="mt-8 grid grid-cols-2 gap-6 text-center text-sm text-muted-foreground">
          <div><div className="mb-1 h-8 border-b border-dashed" />توقيع المستلم</div>
          <div><div className="mb-1 h-8 border-b border-dashed" />ختم المدرسة</div>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">جزاكم الله خيراً</p>
      </div>
      <Button onClick={() => window.print()} className="mt-4 w-full print:hidden">طباعة</Button>
    </div>
  );
}
