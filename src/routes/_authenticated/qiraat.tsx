import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useRiwayaAyahs } from "@/components/MushafText";
import { useSurahs } from "@/lib/school";
import { OFFICIAL_SITE, QURRA, RIWAYA_LABEL, type RiwayaId } from "@/lib/qiraat";

const TITLE = "مصاحف القراءات العشر — دار القرآن الكريم";
const DESC = "مكتبة القراءات العشر الصغرى والكبرى: القراء العشرة ورواتهم ومصاحف الروايات المعتمدة.";

export const Route = createFileRoute("/_authenticated/qiraat")({
  head: () => ({ meta: [{ title: TITLE }, { name: "description", content: DESC }, { property: "og:title", content: TITLE }, { property: "og:description", content: DESC }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <AppShell title="مصاحف القراءات" staffOnly={false}>{() => <Qiraat />}</AppShell>,
});

function Qiraat() {
  const [riwaya, setRiwaya] = useState<RiwayaId>("warsh");
  const [surah, setSurah] = useState(1);
  const { data: surahs } = useSurahs();
  const { ayahs, loading, error, font } = useRiwayaAyahs(riwaya, surah);
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold">القراء العشرة ورواتهم (العشر الصغرى)</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {QURRA.map((q) => (
            <div key={q.name} className="rounded-2xl border bg-card p-3">
              <p className="font-bold">{q.name} {q.city} <span className="text-xs text-muted-foreground">— {q.source}</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {q.rawis.map((r) => r.id ? (
                  <button key={r.name} onClick={() => setRiwaya(r.id!)} className={`rounded-full border px-3 py-1 text-sm font-bold ${riwaya === r.id ? "border-primary bg-primary text-primary-foreground" : ""}`}>{r.name}</button>
                ) : (
                  <a key={r.name} href={OFFICIAL_SITE} target="_blank" rel="noreferrer" className="rounded-full border border-dashed px-3 py-1 text-sm text-muted-foreground">{r.name} ↗</a>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">الروايات ذات الخط المتقطع ليس لها نص رقمي معتمد منشور بعد؛ الرابط يفتح موقع مجمع الملك فهد لمصاحفها المطبوعة.</p>
      </section>

      <section className="rounded-2xl border bg-card p-4 text-sm leading-relaxed">
        <h2 className="mb-1 text-lg font-extrabold">العشر الكبرى (طيبة النشر)</h2>
        يقرأ فيها القراء العشرة أنفسهم ورواتهم العشرون، لكن بطرق كثيرة تفرّعت من كتاب «النشر» لابن الجزري. لا يوجد نص رقمي معتمد لكل طريق منها، فلا نعرضه هنا حتى لا يُنشر نص غير موثّق. يُرجع فيها إلى المصاحف المطبوعة والشيخ المُجيز.
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">رواية {RIWAYA_LABEL[riwaya]}</span>
          <select value={surah} onChange={(e) => setSurah(Number(e.target.value))} className="rounded-md border bg-background p-2">
            {surahs?.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name}</option>)}
          </select>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          {loading ? <p className="text-muted-foreground">جارٍ تحميل المصحف والتحقق من سلامته…</p>
            : error ? <p className="text-destructive">تعذّر تحميل المصحف أو فشل التحقق من سلامته.</p>
            : <p className="text-2xl leading-loose" style={{ fontFamily: font }}>{ayahs.join(" ")}</p>}
        </div>
        <p className="text-xs text-muted-foreground">المصدر: مجمع الملك فهد لطباعة المصحف الشريف — النص مطابق للبصمة الرقمية المسجّلة.</p>
      </section>
    </div>
  );
}
