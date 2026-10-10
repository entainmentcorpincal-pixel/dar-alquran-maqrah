import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSurahs } from "@/lib/school";
import { surahProgress } from "@/lib/progress";

const TONE = { none: "bg-muted text-muted-foreground", partial: "bg-accent/60 text-accent-foreground", done: "bg-primary text-primary-foreground" };

export function MushafMap({ studentId }: { studentId: string }) {
  const { data: surahs } = useSurahs();
  const { data: recs } = useQuery({
    queryKey: ["mushaf", studentId],
    queryFn: async () => {
      const { data } = await supabase.from("recitations").select("surah_id, from_ayah, to_ayah").eq("student_id", studentId).eq("kind", "sabq");
      return data ?? [];
    },
  });
  if (!surahs || !recs) return null;
  const states = surahs.map((s) => ({ s, p: surahProgress(recs.filter((r) => r.surah_id === s.id).map((r) => ({ from: r.from_ayah, to: r.to_ayah })), s.ayah_count) }));
  const done = states.filter((x) => x.p === "done").length;
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold">خريطة الحفظ</h3>
        <span className="text-sm text-muted-foreground">{done} سورة مكتملة · <span className="text-primary">■</span> مكتمل <span className="text-accent">■</span> جزئي</span>
      </div>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-10">
        {states.map(({ s, p }) => (
          <div key={s.id} title={`${s.name} (${s.ayah_count})`} className={`truncate rounded-md px-0.5 py-1.5 text-center text-[10px] font-medium ${TONE[p]}`}>{s.name}</div>
        ))}
      </div>
    </section>
  );
}
