import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { GRADES, GRADE_LABELS, KIND_LABELS, gradeFromMistakes, type Grade } from "@/lib/grading";
import { useSurahs, type Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";
import { MushafMap } from "@/components/MushafMap";
import { MushafText } from "@/components/MushafText";
import { ExamsIjazah } from "@/components/ExamsIjazah";
import { saveOrQueue } from "@/lib/offline";
import { PracticePlanCard } from "@/components/PracticePlanCard";
import { ErrorPatternsCard } from "@/components/ErrorPatternsCard";
import { RIWAYA_LABEL, type RiwayaId } from "@/lib/qiraat";

type Kind = keyof typeof KIND_LABELS;

export const Route = createFileRoute("/_authenticated/recite/$studentId")({
  head: () => ({ meta: [{ title: "تسميع الطالب — دار القرآن الكريم" }, { name: "description", content: "سجّل السبق والسبقي والمنزل للطالب." }, { property: "og:title", content: "تسميع الطالب — دار القرآن الكريم" }, { property: "og:description", content: "سجّل السبق والسبقي والمنزل للطالب." }] }),
  component: () => <AppShell title="التسميع">{(m) => <Recite m={m} />}</AppShell>,
});

function Recite({ m }: { m: Membership }) {
  const { studentId } = Route.useParams();
  const qc = useQueryClient();
  const { data: surahs } = useSurahs();
  const { data } = useQuery({
    queryKey: ["recite", studentId],
    queryFn: async () => {
      const [s, r] = await Promise.all([
        supabase.from("students").select("full_name, halaqa_id").eq("id", studentId).single(),
        supabase.from("recitations").select("*, surah:surahs(name)").eq("student_id", studentId).order("created_at", { ascending: false }).limit(15),
      ]);
      let mates: { id: string; full_name: string }[] = [];
      if (s.data?.halaqa_id) {
        const q = await supabase.from("students").select("id, full_name").eq("halaqa_id", s.data.halaqa_id).order("full_name");
        mates = q.data ?? [];
      }
      return { name: s.data?.full_name ?? "", history: r.data ?? [], mates };
    },
  });
  const last = data?.history[0];
  const [kind, setKind] = useState<Kind>("sabq");
  const [surahId, setSurahId] = useState<number | null>(null);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(5);
  const [mistakes, setMistakes] = useState(0);
  const [markedWords, setMarkedWords] = useState<Set<string>>(new Set());
  const [grade, setGrade] = useState<Grade | null>(null);
  const [note, setNote] = useState("");
  const [riwaya, setRiwaya] = useState<RiwayaId>("hafs");
  useEffect(() => { setSurahId(null); setFrom(1); setTo(5); setMistakes(0); setMarkedWords(new Set()); setGrade(null); setNote(""); }, [studentId]);
  const sid = surahId ?? last?.surah_id ?? 1;
  const max = surahs?.find((s) => s.id === sid)?.ayah_count ?? 286;
  const effGrade = grade ?? gradeFromMistakes(mistakes);

  function toggleWord(key: string) {
    setMarkedWords((prev) => {
      const next = new Set(prev);
      if (next.has(key)) { next.delete(key); setMistakes((n) => Math.max(0, n - 1)); }
      else { next.add(key); setMistakes((n) => n + 1); }
      return next;
    });
  }

  async function save() {
    if (from < 1 || to < from || to > max) { toast.error(`الآيات بين 1 و ${max}`); return; }
    const wordNote = markedWords.size > 0 ? `كلمات أخطأ فيها: ${[...markedWords].join("، ")}` : "";
    const r = await saveOrQueue({ table: "recitations", rows: [{ id: crypto.randomUUID(), school_id: m.school_id, student_id: studentId, kind, surah_id: sid, from_ayah: from, to_ayah: to, mistakes, grade: effGrade, note: [note, wordNote].filter(Boolean).join("\n") }] });
    if (r === "error") { toast.error("تعذّر الحفظ"); return; }
    toast.success(r === "queued" ? "لا يوجد اتصال: حُفظ على الجهاز وسيُرسل تلقائياً" : "سُجّل التسميع");
    setMistakes(0); setMarkedWords(new Set()); setGrade(null); setNote("");
    qc.invalidateQueries({ queryKey: ["recite", studentId] });
    qc.invalidateQueries({ queryKey: ["mushaf", studentId] });
    qc.invalidateQueries({ queryKey: ["dashboard", m.school_id] });
  }

  const idx = data?.mates.findIndex((x) => x.id === studentId) ?? -1;
  const prev = idx > 0 ? data?.mates[idx - 1] : undefined;
  const next = idx >= 0 ? data?.mates[idx + 1] : undefined;

  function continueFromLast() {
    if (!last) return;
    const lastMax = surahs?.find((s) => s.id === last.surah_id)?.ayah_count ?? 286;
    if (last.to_ayah >= lastMax) {
      const ns = Math.min(114, last.surah_id + 1);
      setSurahId(ns); setFrom(1); setTo(Math.min(5, surahs?.find((s) => s.id === ns)?.ayah_count ?? 5));
    } else {
      setSurahId(last.surah_id); setFrom(last.to_ayah + 1); setTo(Math.min(lastMax, last.to_ayah + 5));
    }
    setKind(last.kind as Kind);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        {prev ? <Link to="/recite/$studentId" params={{ studentId: prev.id }} className="flex min-h-12 items-center gap-1 rounded-xl border bg-card px-3 text-sm" aria-label={`السابق: ${prev.full_name}`}><ChevronRight className="h-5 w-5" /><span className="max-w-20 truncate">{prev.full_name}</span></Link> : <span />}
        <div className="text-center">
          <h2 className="text-2xl font-extrabold">{data?.name}</h2>
          {idx >= 0 && data && <p className="text-xs text-muted-foreground">{idx + 1} من {data.mates.length} في الحلقة</p>}
        </div>
        {next ? <Link to="/recite/$studentId" params={{ studentId: next.id }} className="flex min-h-12 items-center gap-1 rounded-xl border bg-card px-3 text-sm" aria-label={`التالي: ${next.full_name}`}><span className="max-w-20 truncate">{next.full_name}</span><ChevronLeft className="h-5 w-5" /></Link> : <span />}
      </div>
      {last && (
        <button onClick={continueFromLast} className="w-full rounded-xl border border-dashed border-primary bg-primary/5 p-3 text-sm font-bold text-primary">
          أكمل من آخر تسميع: {(last as unknown as { surah: { name: string } }).surah?.name} {last.to_ayah}
        </button>
      )}
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(KIND_LABELS) as Kind[]).map((k) => (
          <button key={k} onClick={() => setKind(k)} className={`rounded-xl border p-3 text-sm font-bold ${kind === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{KIND_LABELS[k]}</button>
        ))}
      </div>
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <label className="block text-sm font-medium">السورة
          <select value={sid} onChange={(e) => { setSurahId(Number(e.target.value)); setFrom(1); }} className="mt-1 w-full rounded-md border bg-background p-3 text-lg">
            {surahs?.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name} ({s.ayah_count})</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">من الآية<input type="number" min={1} max={max} value={from} onChange={(e) => setFrom(Number(e.target.value))} className="mt-1 w-full rounded-md border bg-background p-3 text-lg" /></label>
          <label className="text-sm font-medium">إلى الآية<input type="number" min={1} max={max} value={to} onChange={(e) => setTo(Number(e.target.value))} className="mt-1 w-full rounded-md border bg-background p-3 text-lg" /></label>
        </div>
        <div className="flex items-center justify-between">
          <span className="font-medium">عدد الأخطاء</span>
          <div className="flex items-center gap-3">
            <button aria-label="إنقاص" onClick={() => setMistakes(Math.max(0, mistakes - 1))} className="rounded-full border p-3"><Minus className="h-5 w-5" /></button>
            <span className="w-8 text-center text-2xl font-extrabold">{mistakes}</span>
            <button aria-label="زيادة" onClick={() => setMistakes(mistakes + 1)} className="rounded-full border p-3"><Plus className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {GRADES.map((g) => (
            <button key={g} onClick={() => setGrade(g)} className={`rounded-full border px-4 py-2 text-sm font-bold ${effGrade === g ? "border-accent bg-accent text-accent-foreground" : ""}`}>{GRADE_LABELS[g]}</button>
          ))}
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظة للولي (اختياري)" className="w-full rounded-md border bg-background p-3" />
      </div>
      <label className="block text-sm font-medium">رواية التسميع
        <select value={riwaya} onChange={(e) => { setRiwaya(e.target.value as RiwayaId); setMarkedWords(new Set()); setMistakes(0); }} className="mt-1 w-full rounded-md border bg-background p-3">
          {(Object.keys(RIWAYA_LABEL) as RiwayaId[]).map((r) => <option key={r} value={r}>{RIWAYA_LABEL[r]}</option>)}
        </select>
      </label>
      <MushafText riwaya={riwaya} surah={sid} from={from} to={to} marked={markedWords} onToggle={toggleWord} />
      <PracticePlanCard surahName={surahs?.find((s) => s.id === sid)?.name ?? ""} surahId={sid} from={from} to={to} mistakes={mistakes} words={[...markedWords]} teacherNote={note} onAppendNote={(t) => setNote((n) => [n, t].filter(Boolean).join("\n"))} />
      <Button onClick={save} className="h-14 w-full text-lg font-bold">حفظ التسميع</Button>
      <ErrorPatternsCard studentId={studentId} studentName={data?.name ?? ""} />
      <MushafMap studentId={studentId} />
      <ExamsIjazah m={m} studentId={studentId} />
      <section>
        <h3 className="mb-2 font-bold">السجل</h3>
        <div className="divide-y rounded-2xl border bg-card">
          {data?.history.map((r) => (
            <div key={r.id} className="flex justify-between p-3 text-sm">
              <span>{KIND_LABELS[r.kind]} · {(r as unknown as { surah: { name: string } }).surah?.name} {r.from_ayah}–{r.to_ayah} · {r.mistakes} أخطاء</span>
              <span className="font-bold text-primary">{GRADE_LABELS[r.grade]}</span>
            </div>
          ))}
          {data?.history.length === 0 && <p className="p-3 text-muted-foreground">لا يوجد سجل بعد.</p>}
        </div>
      </section>
    </div>
  );
}
