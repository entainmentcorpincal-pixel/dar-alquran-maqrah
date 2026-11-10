import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { getSchoolInfo, submitApplication } from "@/lib/public.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/apply/$schoolId")({
  loader: ({ params }) => getSchoolInfo({ data: { id: params.schoolId } }),
  head: ({ loaderData }) => {
    const t = loaderData ? `طلب تسجيل — ${loaderData.name}` : "طلب تسجيل";
    return { meta: [{ title: t }, { name: "description", content: "سجّل ابنك في الحلقات القرآنية." }, { property: "og:title", content: t }, { property: "og:description", content: "سجّل ابنك في الحلقات القرآنية." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: Apply,
});

function Apply() {
  const school = Route.useLoaderData();
  const { schoolId } = Route.useParams();
  const submit = useServerFn(submitApplication);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ student_name: "", birth_date: "", gender: "male" as "male" | "female", guardian_name: "", guardian_phone: "", guardian_email: "", prior: "", notes: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await submit({ data: { school: schoolId, ...f } });
      if (r.ok) setDone(true); else toast.error("تعذّر الإرسال، تأكد من البيانات");
    } catch { toast.error("تأكد من الاسم ورقم الهاتف"); }
    finally { setBusy(false); }
  }

  return (
    <div className="bg-hero pattern-star min-h-screen px-4 py-8">
      <div className="mx-auto max-w-md rounded-3xl bg-card p-6 shadow-soft">
        {!school ? <p className="text-center">المدرسة غير موجودة.</p> : !school.admissions_open ? <p className="text-center">التسجيل مغلق حالياً في {school.name}.</p> : done ? (
          <div className="text-center"><BadgeCheck className="mx-auto h-14 w-14 text-success" /><h1 className="mt-3 text-xl font-extrabold">وصل طلبكم، بارك الله فيكم</h1><p className="mt-2 text-muted-foreground">ستتواصل معكم إدارة {school.name} قريباً.</p><p className="mt-3 text-sm">اسم الطالب: <b>{f.student_name}</b> · {new Date().toLocaleDateString("ar-DZ")}</p></div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold text-primary">طلب تسجيل</h1>
            <p className="text-muted-foreground">{school.name}</p>
            <form onSubmit={send} className="mt-5 space-y-3">
              <div className="space-y-1"><Label>اسم الطالب</Label><Input required value={f.student_name} onChange={set("student_name")} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1"><Label>تاريخ الميلاد</Label><Input type="date" value={f.birth_date} onChange={set("birth_date")} /></div>
                <div className="space-y-1"><Label>الجنس</Label>
                  <div className="grid grid-cols-2 gap-1">{(["male", "female"] as const).map((g) => <button type="button" key={g} onClick={() => setF({ ...f, gender: g })} className={`rounded-md border p-2 text-sm ${f.gender === g ? "border-primary bg-secondary text-primary" : ""}`}>{g === "male" ? "ذكر" : "أنثى"}</button>)}</div>
                </div>
              </div>
              <div className="space-y-1"><Label>اسم الولي</Label><Input required value={f.guardian_name} onChange={set("guardian_name")} /></div>
              <div className="space-y-1"><Label>هاتف الولي</Label><Input required dir="ltr" value={f.guardian_phone} onChange={set("guardian_phone")} /></div>
              <div className="space-y-1"><Label>بريد الولي (اختياري، للمتابعة)</Label><Input dir="ltr" type="email" value={f.guardian_email} onChange={set("guardian_email")} /></div>
              <div className="space-y-1"><Label>المحفوظ سابقاً</Label><div className="flex flex-wrap gap-1">{["مبتدئ", "قصار السور", "جزء عمّ", "جزءان", "خمسة أجزاء فأكثر"].map((p) => <button type="button" key={p} onClick={() => setF({ ...f, prior: p })} className={`rounded-full border px-3 py-1.5 text-xs ${f.prior === p ? "border-primary bg-secondary text-primary" : ""}`}>{p}</button>)}</div><Input placeholder="أو اكتب المحفوظ بدقة" value={f.prior} onChange={set("prior")} /></div>
              <div className="space-y-1"><Label>ملاحظات</Label><Input value={f.notes} onChange={set("notes")} /></div>
              <Button disabled={busy} className="h-12 w-full text-base font-bold">إرسال الطلب</Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
