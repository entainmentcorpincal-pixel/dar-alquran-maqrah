import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChevronRight, ChevronLeft, Minus, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRiwayaAyahs } from "@/components/MushafText";
import { useSurahs } from "@/lib/school";
import { OFFICIAL_SITE, QURRA, RIWAYA_LABEL, SOURCE_INFO, type RiwayaId } from "@/lib/qiraat";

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
  const [size, setSize] = useState(26);
  const [showList, setShowList] = useState(false);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem("qiraat-reader") || "{}"); if (v.riwaya && v.riwaya in RIWAYA_LABEL) setRiwaya(v.riwaya); if (v.surah) setSurah(v.surah); if (v.size) setSize(v.size); } catch { /* ignore */ }
  }, []);
  useEffect(() => { localStorage.setItem("qiraat-reader", JSON.stringify({ riwaya, surah, size })); }, [riwaya, surah, size]);
  const go = (d: number) => { setSurah((s) => Math.min(114, Math.max(1, s + d))); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const reader = (
      <section className="space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(Object.keys(RIWAYA_LABEL) as RiwayaId[]).filter((id) => id in SOURCE_INFO).map((id) => (
            <button key={id} onClick={() => setRiwaya(id)} className={`min-h-10 whitespace-nowrap rounded-full border px-4 text-sm ${riwaya === id ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{RIWAYA_LABEL[id]}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <select value={surah} onChange={(e) => setSurah(Number(e.target.value))} className="h-11 flex-1 rounded-md border bg-background px-2">
            {surahs?.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name}</option>)}
          </select>
          <button aria-label="تصغير الخط" onClick={() => setSize((v) => Math.max(18, v - 2))} className="grid h-11 w-11 place-items-center rounded-md border"><Minus className="h-4 w-4" /></button>
          <button aria-label="تكبير الخط" onClick={() => setSize((v) => Math.min(44, v + 2))} className="grid h-11 w-11 place-items-center rounded-md border"><Plus className="h-4 w-4" /></button>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          {loading ? <p className="text-muted-foreground">جارٍ تحميل المصحف والتحقق من سلامته…</p>
            : error ? <p className="text-destructive">تعذّر تحميل المصحف أو فشل التحقق من سلامته.</p>
            : <p className="leading-loose" style={{ fontFamily: font, fontSize: size }}>{ayahs.map((a, i) => <span key={i}>{a} <span className="text-base text-accent">﴿{(i + 1).toLocaleString("ar-EG")}﴾</span> </span>)}</p>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button disabled={surah <= 1} onClick={() => go(-1)} className="flex min-h-12 items-center justify-center gap-1 rounded-xl border bg-card disabled:opacity-40"><ChevronRight className="h-4 w-4" />السورة السابقة</button>
          <button disabled={surah >= 114} onClick={() => go(1)} className="flex min-h-12 items-center justify-center gap-1 rounded-xl border bg-card disabled:opacity-40">السورة التالية<ChevronLeft className="h-4 w-4" /></button>
        </div>
        <p className="text-xs text-muted-foreground">المصدر: مجمع الملك فهد لطباعة المصحف الشريف — النص مطابق للبصمة الرقمية المسجّلة. يُحفظ آخر موضع قراءة تلقائياً.</p>
      </section>
  );
  return (
    <div className="space-y-5">
      {reader}
      <button onClick={() => setShowList((v) => !v)} className="min-h-12 w-full rounded-xl border bg-card font-bold">{showList ? "إخفاء" : "عرض"} القراء العشرة ورواتهم ومصادر النصوص</button>
      {showList && <>
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold">القراء العشرة ورواتهم (العشر الصغرى)</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {QURRA.map((q) => (
            <div key={q.name} className="rounded-2xl border bg-card p-3">
              <p className="font-bold">{q.name} {q.city} <span className="text-xs text-muted-foreground">— {q.source}</span></p>
              <div className="mt-2 grid gap-2">
                {q.rawis.map((r) => r.id ? (
                  <button key={r.name} onClick={() => setRiwaya(r.id!)} className={`rounded-xl border p-3 text-right ${riwaya === r.id ? "border-primary bg-primary/10" : "bg-background"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{r.name}</span>
                      <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">نص رقمي متوفر</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">المصدر: {SOURCE_INFO[r.id].source}</p>
                    <p className="text-xs text-muted-foreground">آخر تحقق من البصمة: {SOURCE_INFO[r.id].verifiedAt}</p>
                  </button>
                ) : (
                  <a key={r.name} href={OFFICIAL_SITE} target="_blank" rel="noreferrer" className="block rounded-xl border border-dashed p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{r.name}</span>
                      <span className="rounded-full border border-accent px-2 py-0.5 text-xs">مرجع خارجي ↗</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">لا يوجد نص رقمي معتمد منشور</p>
                    <p className="text-xs text-muted-foreground">المرجع: المصحف المطبوع — موقع مجمع الملك فهد</p>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">البطاقات ذات الإطار المتقطع تفتح مرجعاً خارجياً لأن نصها الرقمي المعتمد غير منشور بعد.</p>
      </section>

      <section className="rounded-2xl border bg-card p-4 text-sm leading-relaxed">
        <h2 className="mb-1 text-lg font-extrabold">العشر الكبرى (طيبة النشر)</h2>
        يقرأ فيها القراء العشرة أنفسهم ورواتهم العشرون، لكن بطرق كثيرة تفرّعت من كتاب «النشر» لابن الجزري. لا يوجد نص رقمي معتمد لكل طريق منها، فلا نعرضه هنا حتى لا يُنشر نص غير موثّق. يُرجع فيها إلى المصاحف المطبوعة والشيخ المُجيز.
      </section>

      </>}
    </div>
  );
}
