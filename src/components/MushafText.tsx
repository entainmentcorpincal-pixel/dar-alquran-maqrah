import { useMemo } from "react";
import { surahAyahs } from "@/lib/quran";

/**
 * مصحف تفاعلي: يعرض نص الآيات بالرسم العثماني (خط أميري) ويسمح للمعلّم
 * بالنقر على الكلمة التي أخطأ فيها الطالب لتحتسب خطأً، والنقر مجدداً يزيله.
 */
export function MushafText({
  surah,
  from,
  to,
  marked,
  onToggle,
}: {
  surah: number;
  from: number;
  to: number;
  /** مفاتيح الكلمات المعلّمة كأخطاء بصيغة "surah:ayah:wordIndex" */
  marked: Set<string>;
  onToggle: (key: string) => void;
}) {
  const ayahs = useMemo(() => surahAyahs(surah), [surah]);
  if (ayahs.length === 0) return null;
  const a1 = Math.max(1, Math.min(from, to));
  const a2 = Math.min(ayahs.length, Math.max(from, to));
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="mb-2 text-sm text-muted-foreground">انقر على الكلمة التي أخطأ فيها الطالب — النص بالرسم العثماني (مصحف مجمع الملك فهد)</p>
      <div className="space-y-3 leading-loose" style={{ fontFamily: "var(--font-quran)" }}>
        {ayahs.slice(a1 - 1, a2).map((text, i) => {
          const ayahNo = a1 + i;
          return (
            <p key={ayahNo} className="text-xl">
              <span className="ml-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-accent text-sm text-accent-foreground" style={{ fontFamily: "var(--font-sans)" }}>{ayahNo}</span>
              {text.split(/\s+/).filter(Boolean).map((word, wi) => {
                const key = `${surah}:${ayahNo}:${wi}`;
                const isMarked = marked.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggle(key)}
                    className={`rounded-md px-1 transition-colors ${isMarked ? "bg-destructive/20 text-destructive underline decoration-wavy" : "hover:bg-accent/40"}`}
                  >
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
