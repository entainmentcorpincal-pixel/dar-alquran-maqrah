import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/certificate/$id")({
  head: () => ({ meta: [{ title: "شهادة — دار القرآن الكريم" }, { name: "description", content: "شهادة قابلة للطباعة مع رمز تحقق." }, { property: "og:title", content: "شهادة — دار القرآن الكريم" }, { property: "og:description", content: "شهادة قابلة للطباعة مع رمز تحقق." }] }),
  component: Certificate,
});

function Certificate() {
  const { id } = Route.useParams();
  const [qr, setQr] = useState("");
  const { data } = useQuery({
    queryKey: ["cert", id],
    queryFn: async () => {
      const { data } = await supabase.from("certificates").select("*, student:students(full_name), school:schools(name)").eq("id", id).single();
      return data as unknown as { title: string; description: string; code: string; issued_at: string; student: { full_name: string }; school: { name: string } } | null;
    },
  });
  useEffect(() => {
    if (data) QRCode.toDataURL(`${window.location.origin}/verify/${data.code}`, { margin: 1, width: 160 }).then(setQr);
  }, [data]);
  if (!data) return <p className="p-6 text-muted-foreground">جارٍ التحميل…</p>;
  return (
    <div className="mx-auto max-w-2xl p-4 print:max-w-none print:p-0">
      <div className="rounded-[2rem] border-2 border-primary bg-card p-2 print:break-inside-avoid">
      <div className="pattern-star rounded-3xl border-4 border-double border-accent bg-card p-8 text-center">
        <img src="/favicon.svg" alt="" className="mx-auto h-20 w-20" />
        <p className="mt-2 text-lg font-bold text-primary">{data.school.name}</p>
        <div className="mx-auto mt-3 h-px w-40 bg-accent" />
        <h1 className="mt-4 text-3xl font-extrabold text-primary">{data.title}</h1>
        <p className="mt-6 text-lg">تشهد إدارة المدرسة بأن الطالب</p>
        <p className="mt-2 text-3xl font-extrabold">{data.student.full_name}</p>
        {data.description && <p className="mt-4 text-lg">{data.description}</p>}
        <p className="mt-4 text-muted-foreground">بتاريخ {new Date(data.issued_at).toLocaleDateString("ar-DZ")} · {new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { dateStyle: "long" }).format(new Date(data.issued_at))}</p>
        <div className="mt-6 flex flex-col items-center gap-1">
          {qr && <img src={qr} alt="رمز التحقق" className="h-28 w-28" />}
          <span className="text-xs text-muted-foreground" dir="ltr">{data.code}</span>
          <span className="text-xs text-muted-foreground">امسح الرمز للتحقق من صحة الشهادة</span>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-8 text-sm text-muted-foreground">
          <div><div className="mb-1 h-10 border-b border-dashed" />المحفّظ</div>
          <div><div className="mb-1 h-10 border-b border-dashed" />مدير المدرسة والختم</div>
        </div>
      </div>
      </div>
      <Button onClick={() => window.print()} className="mt-4 w-full print:hidden">طباعة</Button>
    </div>
  );
}
