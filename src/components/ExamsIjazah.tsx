import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isManager, type Membership } from "@/lib/school";
import { examResult } from "@/lib/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const RIWAYA = { hafs: "حفص عن عاصم", warsh: "ورش عن نافع", qalun: "قالون عن نافع" } as Record<string, string>;

export function ExamsIjazah({ m, studentId }: { m: Membership; studentId: string }) {
  const qc = useQueryClient();
  const [ex, setEx] = useState({ title: "", scope: "", score: "", examiner: "" });
  const [ij, setIj] = useState({ sheikh_name: "", scope: "القرآن كاملاً", sanad: "" });
  const [showIj, setShowIj] = useState(false);
  const { data } = useQuery({
    queryKey: ["exams", studentId],
    queryFn: async () => {
      const [e, i] = await Promise.all([
        supabase.from("exams").select("*").eq("student_id", studentId).order("exam_date", { ascending: false }),
        supabase.from("ijazahs").select("*").eq("student_id", studentId).order("granted_at", { ascending: false }),
      ]);
      return { exams: e.data ?? [], ijazahs: i.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["exams", studentId] });

  async function addExam(e: React.FormEvent) {
    e.preventDefault();
    const score = Number(ex.score);
    if (!(score >= 0 && score <= 100)) { toast.error("الدرجة من 0 إلى 100"); return; }
    const { error } = await supabase.from("exams").insert({ school_id: m.school_id, student_id: studentId, title: ex.title, scope: ex.scope, score, result: examResult(score), examiner: ex.examiner });
    if (error) { toast.error("تعذّر الحفظ"); return; }
    setEx({ title: "", scope: "", score: "", examiner: "" }); refresh(); toast.success("سُجّل الاختبار");
  }
  async function addIjazah(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("ijazahs").insert({ school_id: m.school_id, student_id: studentId, riwaya: m.school.riwaya, ...ij });
    if (error) { toast.error("تعذّر الحفظ"); return; }
    setShowIj(false); refresh(); toast.success("سُجّلت الإجازة، مبارك");
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h3 className="font-bold">الاختبارات والإجازات</h3>
      {data?.ijazahs.map((i) => (
        <div key={i.id} className="rounded-xl border-2 border-accent bg-accent/10 p-3">
          <div className="font-bold">إجازة برواية {RIWAYA[i.riwaya] ?? i.riwaya} — {i.scope}</div>
          <div className="text-sm">على الشيخ {i.sheikh_name} · {new Date(i.granted_at).toLocaleDateString("ar-DZ")}</div>
          {i.sanad && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">السند: {i.sanad}</p>}
        </div>
      ))}
      <div className="divide-y">
        {data?.exams.map((e) => (
          <div key={e.id} className="flex justify-between py-2 text-sm">
            <span>{e.title}{e.scope ? ` · ${e.scope}` : ""}{e.examiner ? ` · ${e.examiner}` : ""}</span>
            <span className={`font-bold ${e.result === "pass" ? "text-success" : "text-destructive"}`}>{e.score}/100 {e.result === "pass" ? "ناجح" : "لم يجتز"}</span>
          </div>
        ))}
      </div>
      <form onSubmit={addExam} className="space-y-2 rounded-xl bg-muted p-3">
        <div className="grid grid-cols-2 gap-2">
          <Input required placeholder="الاختبار (مثال: سبر الحزب 60)" value={ex.title} onChange={(e) => setEx({ ...ex, title: e.target.value })} className="bg-background" />
          <Input placeholder="المقرر" value={ex.scope} onChange={(e) => setEx({ ...ex, scope: e.target.value })} className="bg-background" />
          <Input required type="number" min={0} max={100} placeholder="الدرجة /100" value={ex.score} onChange={(e) => setEx({ ...ex, score: e.target.value })} className="bg-background" />
          <Input placeholder="الممتحن / اللجنة" value={ex.examiner} onChange={(e) => setEx({ ...ex, examiner: e.target.value })} className="bg-background" />
        </div>
        <Button className="w-full" variant="secondary">تسجيل اختبار</Button>
      </form>
      {isManager(m.role) && (showIj ? (
        <form onSubmit={addIjazah} className="space-y-2 rounded-xl border p-3">
          <Input required placeholder="اسم الشيخ المجيز" value={ij.sheikh_name} onChange={(e) => setIj({ ...ij, sheikh_name: e.target.value })} />
          <Input placeholder="نطاق الإجازة" value={ij.scope} onChange={(e) => setIj({ ...ij, scope: e.target.value })} />
          <textarea placeholder="السند المتصل (سطر لكل شيخ)" value={ij.sanad} onChange={(e) => setIj({ ...ij, sanad: e.target.value })} rows={4} className="w-full rounded-md border bg-background p-2 text-sm" />
          <Button className="w-full">حفظ الإجازة</Button>
        </form>
      ) : <Button variant="outline" className="w-full" onClick={() => setShowIj(true)}>منح إجازة</Button>)}
    </section>
  );
}
