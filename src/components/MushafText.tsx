import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { surahAyahs } from "@/lib/quran";
import { loadRiwaya, RIWAYA_LABEL, type RiwayaId } from "@/lib/qiraat";

export function useRiwayaAyahs(riwaya: RiwayaId, surah: number) {
  const q = useQuery({
    queryKey: ["riwaya", riwaya],
    queryFn: () => loadRiwaya(riwaya as Exclude<RiwayaId, "hafs">),
    enabled: riwaya !== "hafs",
    staleTime: Infinity,
  });
  const hafs = useMemo(() => surahAyahs(surah), [surah]);
  if (riwaya === "hafs") return { ayahs: hafs, loading: false, error: false, font: "var(--font-quran)" };
  return { ayahs: q.data?.[String(surah)] ?? [], loading: q.isLoading, error: q.isError, font: `riwaya-${riwaya}` };
}

/**
 * مصحف تفاعلي: يعرض نص الآيات من المصدر الرسمي للرواية المختارة ويسمح للمعلّم
 * بالنقر على الكلمة التي أخطأ فيها الطالب لتحتسب خطأً، والنقر مجدداً يزيله.
 */
export function MushafText({
  surah, from, to, marked, onToggle, riwaya = "hafs",
}: {
  surah: number; from: number; to: number;
  marked: Set<string>;
  onToggle: (key: string) => void;
  riwaya?: RiwayaId;
}) {
  const { ayahs, loading, error, font } = useRiwayaAyahs(riwaya, surah);
  if (loading) return <div className="rounded-2xl border bg-card p-4 text-muted-foreground">جارٍ تحميل نص رواية {RIWAYA_LABEL[riwaya]}…</div>;
  if (error) return <div className="rounded-2xl border bg-card p-4 text-destructive">تعذّر تحميل نص الرواية أو فشل التحقق من سلامته.</div>;
  if (ayahs.length === 0) return null;
  const a1 = Math.max(1, Math.min(from, to));
  const a2 = Math.min(ayahs.length, Math.max(from, to));
  const rk = riwaya === "hafs" ? "" : `${riwaya}:`;
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="mb-2 text-sm text-muted-foreground">انقر على الكلمة التي أخطأ فيها الطالب — رواية {RIWAYA_LABEL[riwaya]} (مصدر مجمع الملك فهد)</p>
      <div className="space-y-3 leading-loose" style={{ fontFamily: font }}>
        {ayahs.slice(a1 - 1, a2).map((text, i) => {
          const ayahNo = a1 + i;
          return (
            <p key={ayahNo} className="text-2xl">
              {riwaya === "hafs" && <span className="ml-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-accent text-sm text-accent-foreground" style={{ fontFamily: "var(--font-sans)" }}>{ayahNo}</span>}
              {text.split(/\s+/).filter(Boolean).map((word, wi) => {
                const key = `${rk}${surah}:${ayahNo}:${wi}`;
                const isMarked = marked.has(key);
                return (
                  <button key={key} type="button" onClick={() => onToggle(key)}
                    className={`rounded-md px-1 transition-colors ${isMarked ? "bg-destructive/20 text-destructive underline decoration-wavy" : "hover:bg-accent/40"}`}>
                    {word}
                  </button>
                );
              })}
            </p>
          );
        })}
      </div>
    </div>
  );
}
