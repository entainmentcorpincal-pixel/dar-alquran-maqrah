import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { analyzeAttendance, type AttendanceInsight } from "@/lib/attendance-ai.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function waNumber(p: string) {
  const d = p.replace(/\D/g, "");
  return d.startsWith("0") ? "213" + d.slice(1) : d;
}

export function AttendanceInsightDialog({ studentId, name, phone }: { studentId: string; name: string; phone?: string | null }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AttendanceInsight | null>(null);
  const run = useServerFn(analyzeAttendance);
  const { data: hist } = useQuery({
    enabled: open,
    queryKey: ["att-history", studentId],
    queryFn: async () => (await supabase.from("attendance").select("date, status").eq("student_id", studentId).order("date", { ascending: false }).limit(90)).data ?? [],
  });
  const c = (s: string) => (hist ?? []).filter((r) => r.status === s).length;
  const total = hist?.length ?? 0;
  const rate = total ? Math.round(((c("present") + c("late")) / total) * 100) : 0;

  async function analyze() {
    setBusy(true);
    try {
      const r = await run({ data: { studentId, note } });
      if (r.error) toast.error(r.error); else setRes(r.insight);
    } catch { toast.error("تعذّر التحليل"); }
    setBusy(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="rounded-full border bg-accent px-3 py-1.5 text-xs font-bold text-accent-foreground">متابعة ✦</button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>سجل حضور {name}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
          {[["الالتزام", `${rate}%`], ["حاضر", c("present")], ["غائب", c("absent")], ["متأخر", c("late")], ["معذور", c("excused")]].map(([l, v]) => (
            <div key={l} className="rounded-xl border bg-card p-2"><div className="text-base font-bold">{v}</div>{l}</div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">آخر {total} يوماً مسجّلاً.</p>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="ملاحظاتك: ظروف الطالب، ما قاله الولي، سلوكه في الحلقة…" rows={3} />
        <Button onClick={analyze} disabled={busy} className="h-11 font-bold">{busy ? "جارٍ التحليل…" : "حلّل نمط الحضور واقترح متابعة"}</Button>
        {res && (
          <div className="space-y-3 rounded-2xl border bg-card p-3 text-sm">
            <span className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">{res.level}</span>
            <p>{res.summary}</p>
            <div><b>النمط:</b> {res.pattern}</div>
            <div><b>خطوات المتابعة:</b><ul className="mr-5 list-disc">{res.actions.map((a, i) => <li key={i}>{a}</li>)}</ul></div>
            <div className="rounded-xl bg-muted p-2"><b>رسالة لولي الأمر:</b><p className="whitespace-pre-wrap">{res.parentMessage}</p></div>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => { navigator.clipboard.writeText(res.parentMessage); toast.success("نُسخت الرسالة"); }}>نسخ</Button>
              {phone && <Button asChild className="flex-1"><a href={`https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(res.parentMessage)}`} target="_blank" rel="noreferrer">واتساب الولي</a></Button>}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
