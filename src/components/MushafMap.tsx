import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSurahs } from "@/lib/school";
import { surahProgress, coveredAyahs } from "@/lib/progress";

const TONE = { none: "bg-muted text-muted-foreground", partial: "bg-accent/60 text-accent-foreground", done: "bg-primary text-primary-foreground" };
const TOTAL_AYAHS = 6236;

export function useMushafProgress(studentId: string) {
  const { data: surahs } = useSurahs();
  const { data: recs } = useQuery({
    queryKey: ["mushaf", studentId],
    queryFn: async () => {
      const { data } = await supabase.from("recitations").select("surah_id, from_ayah, to_ayah").eq("student_id", studentId).eq("kind", "sabq");
      return data ?? [];
    },
  });
  if (!surahs || !recs) return null;
  const states = surahs.map((s) => {
    const ranges = recs.filter((r) => r.surah_id === s.id).map((r) => ({ from: r.from_ayah, to: r.to_ayah }));
    return { s, p: surahProgress(ranges, s.ayah_count), n: coveredAyahs(ranges, s.ayah_count) };
  });
  const ayahs = states.reduce((a, x) => a + x.n, 0);
  return { states, ayahs, pct: Math.round((ayahs / TOTAL_AYAHS) * 1000) / 10, done: states.filter((x) => x.p === "done").length, partial: states.filter((x) => x.p === "partial").length };
}

export function MushafMap({ studentId }: { studentId: string }) {
  const m = useMushafProgress(studentId);
  const [sel, setSel] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | "done" | "partial" | "none">("all");
  if (!m) return null;
  const picked = m.states.find((x) => x.s.id === sel);
  const shown = m.states.filter((x) => filter === "all" || x.p === filter);
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-bold">خريطة الحفظ</h3>
        <span className="text-sm font-bold text-primary">{m.pct}٪ من المصحف</span>
      </div>
      <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${Math.min(100, m.pct)}%` }} /></div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-secondary p-2"><div className="text-lg font-bold">{m.ayahs}</div>آية محفوظة</div>
        <div className="rounded-lg bg-secondary p-2"><div className="text-lg font-bold">{m.done}</div>سورة مكتملة</div>
        <div className="rounded-lg bg-secondary p-2"><div className="text-lg font-bold">{m.partial}</div>سورة جزئية</div>
      </div>
      <div className="mb-3 flex gap-1.5 overflow-x-auto">
        {([["all", "الكل"], ["done", "مكتمل"], ["partial", "جزئي"], ["none", "لم يبدأ"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs ${filter === k ? "border-primary bg-primary text-primary-foreground" : ""}`}>{l}</button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
        {shown.map(({ s, p }) => (
          <button key={s.id} onClick={() => setSel(s.id === sel ? null : s.id)} className={`truncate rounded-md px-0.5 py-2 text-center text-[10px] font-medium ${TONE[p]} ${sel === s.id ? "ring-2 ring-ring" : ""}`}>{s.name}</button>
        ))}
      </div>
      {picked && (
        <p className="mt-3 rounded-lg bg-muted p-2 text-sm">
          سورة {picked.s.name}: حُفظ {picked.n} من {picked.s.ayah_count} آية ({Math.round((picked.n / picked.s.ayah_count) * 100)}٪)
        </p>
      )}
    </section>
  );
}
