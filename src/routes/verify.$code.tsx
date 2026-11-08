import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, XCircle } from "lucide-react";
import { verifyCertificate } from "@/lib/verify.functions";

export const Route = createFileRoute("/verify/$code")({
  loader: ({ params }) => verifyCertificate({ data: { code: params.code } }),
  head: () => ({
    meta: [
      { title: "التحقق من شهادة — دار القرآن الكريم" },
      { name: "description", content: "تحقق من صحة شهادة صادرة عن مدرسة قرآنية." },
      { property: "og:title", content: "التحقق من شهادة — دار القرآن الكريم" },
      { property: "og:description", content: "تحقق من صحة شهادة صادرة عن مدرسة قرآنية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Verify,
});

function Verify() {
  const c = Route.useLoaderData();
  return (
    <div className="bg-hero pattern-star flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-soft">
        {c ? (
          <>
            <img src="/favicon.svg" alt="شعار دار القرآن الكريم" className="mx-auto mb-2 h-16 w-16" />
            <BadgeCheck className="mx-auto h-14 w-14 text-success" />
            <h1 className="mt-3 text-xl font-extrabold text-primary">شهادة صحيحة</h1>
            <p className="mt-4 text-2xl font-bold">{c.student_name}</p>
            <p className="mt-1">{c.title}</p>
            {c.description && <p className="text-muted-foreground">{c.description}</p>}
            <p className="mt-3 text-sm text-muted-foreground">{c.school_name} · {new Date(c.issued_at).toLocaleDateString("ar-DZ")}</p>
            <button onClick={() => window.print()} className="mt-4 rounded-full border px-4 py-2 text-sm text-primary print:hidden">طباعة / حفظ PDF</button>
          </>
        ) : (
          <>
            <XCircle className="mx-auto h-14 w-14 text-destructive" />
            <h1 className="mt-3 text-xl font-extrabold">لم نجد شهادة بهذا الرمز</h1>
          </>
        )}
      </div>
    </div>
  );
}
