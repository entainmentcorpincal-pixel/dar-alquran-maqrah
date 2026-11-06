import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isManager, type Membership } from "@/lib/school";
import { examResult } from "@/lib/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const RIWAYA = { hafs: "حفص عن عاصم", warsh: "ورش عن نافع", qalun: "قالون عن نافع" } as Record<string, string>;
const TEMPLATES = [
  { title: "سبر جزء عمّ", scope: "الجزء 30" },
  { title: "سبر خمسة أجزاء", scope: "5 أجزاء" },
  { title: "سبر نصف القرآن", scope: "15 جزءاً" },
  { title: "اختبار التجويد النظري", scope: "أحكام التجويد" },
  { title: "الاختبار النهائي — الختمة", scope: "القرآن كاملاً" },
];
const SITE = "https://dar-alquran-maqrah.lovable.app";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
function waNumber(p: string) { const d = p.replace(/\D/g, ""); return d.startsWith("0") ? "213" + d.slice(1) : d; }

function printDoc(title: string, body: string) {
  const w = window.open("", "_blank");
  if (!w) { toast.error("اسمح بالنوافذ المنبثقة للطباعة"); return; }
  w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>${esc(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&family=Amiri:wght@400;700&display=swap" rel="stylesheet">
<style>@page{size:A4;margin:14mm}body{font-family:Tajawal,sans-serif;color:#1f2a1a}h1,h2{font-family:Amiri,serif;color:#3f4f1f}
table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #c9b77a;padding:8px;text-align:right}th{background:#f4efdf}
.head{text-align:center;border-bottom:2px solid #b8963e;padding-bottom:10px}.sig{display:flex;justify-content:space-between;margin-top:60px}
.sig div{width:40%;border-top:1px dashed #555;padding-top:6px;text-align:center}.frame{border:6px double #b8963e;padding:30px;min-height:240mm}
.sanad{font-family:Amiri,serif;font-size:18px;line-height:2.1;white-space:pre-line;background:#faf7ec;padding:14px;border-radius:8px}</style></head>
<body>${body}<script>setTimeout(()=>print(),600)</script></body></html>`);
  w.document.close();
}

export function ExamsIjazah({ m, studentId }: { m: Membership; studentId: string }) {
  const qc = useQueryClient();
  const [ex, setEx] = useState({ title: "", scope: "", score: "", examiner: "" });
  const [ij, setIj] = useState({ sheikh_name: "", scope: "القرآن كاملاً", sanad: "" });
  const [showIj, setShowIj] = useState(false);
  const { data } = useQuery({
    queryKey: ["exams", studentId],
    queryFn: async () => {
      const [e, i, s] = await Promise.all([
        supabase.from("exams").select("*").eq("student_id", studentId).order("exam_date", { ascending: false }),
        supabase.from("ijazahs").select("*").eq("student_id", studentId).order("granted_at", { ascending: false }),
        supabase.from("students").select("full_name, guardian_phone").eq("id", studentId).maybeSingle(),
      ]);
      return { exams: e.data ?? [], ijazahs: i.data ?? [], student: s.data };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["exams", studentId] });
  const name = data?.student?.full_name ?? "";
  const phone = data?.student?.guardian_phone ?? "";
  const head = `<div class="head"><img src="${location.origin}/favicon.svg" width="70"/><h2>${esc(m.school.name)}</h2></div>`;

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
  async function issueCert(x: { title: string; scope: string; score: number }) {
    const { data: row, error } = await supabase.from("certificates").insert({
      school_id: m.school_id, student_id: studentId, title: `شهادة اجتياز ${x.title}`,
      description: `اجتاز الطالب ${x.title}${x.scope ? ` (${x.scope})` : ""} بدرجة ${x.score}/100`,
    }).select("id").single();
    if (error || !row) { toast.error("تعذّر إصدار الشهادة"); return; }
    toast.success("صدرت الشهادة", { action: { label: "فتح", onClick: () => window.open(`/certificate/${row.id}`, "_blank") } });
  }
  function waLink(x: { title: string; score: number; result: string }) {
    const msg = x.result === "pass"
      ? `السلام عليكم ورحمة الله، يسرّنا إبلاغكم أن ابنكم ${name} اجتاز ${x.title} بدرجة ${x.score}/100. بارك الله فيه. — ${m.school.name}`
      : `السلام عليكم ورحمة الله، نُعلمكم أن ابنكم ${name} لم يجتز ${x.title} (${x.score}/100)، ونرجو تشجيعه على المراجعة لإعادة الاختبار. — ${m.school.name}`;
    return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(msg)}`;
  }
  function printExams() {
    const rows = (data?.exams ?? []).map((e) => `<tr><td>${esc(e.exam_date)}</td><td>${esc(e.title)}</td><td>${esc(e.scope)}</td><td>${e.score}/100</td><td>${e.result === "pass" ? "ناجح" : "لم يجتز"}</td><td>${esc(e.examiner)}</td></tr>`).join("");
    printDoc(`كشف اختبارات ${name}`, `${head}<h1 style="text-align:center">كشف نتائج الاختبارات</h1><p>الطالب: <b>${esc(name)}</b></p>
<table><tr><th>التاريخ</th><th>الاختبار</th><th>المقرر</th><th>الدرجة</th><th>النتيجة</th><th>الممتحن</th></tr>${rows || `<tr><td colspan="6">لا توجد اختبارات</td></tr>`}</table>
<div class="sig"><div>لجنة الاختبارات</div><div>مدير المدرسة والختم</div></div>`);
  }
  function printIjazah(i: { riwaya: string; scope: string; sheikh_name: string; sanad: string; granted_at: string }) {
    printDoc(`إجازة ${name}`, `<div class="frame">${head}<h1 style="text-align:center;font-size:40px">إجازة قرآنية</h1>
<p style="font-size:18px;line-height:2;text-align:center">يشهد الشيخ <b>${esc(i.sheikh_name)}</b> بأنه أجاز الطالب <b>${esc(name)}</b><br/>بقراءة ${esc(i.scope)} برواية <b>${esc(RIWAYA[i.riwaya] ?? i.riwaya)}</b><br/>بتاريخ ${new Date(i.granted_at).toLocaleDateString("ar-DZ")}</p>
${i.sanad ? `<h2>السند المتصل</h2><div class="sanad">${esc(i.sanad)}</div>` : ""}
<div class="sig"><div>الشيخ المجيز</div><div>مدير المدرسة والختم</div></div></div>`);
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">الاختبارات والإجازات</h3>
        {!!data?.exams.length && <Button size="sm" variant="outline" onClick={printExams}>كشف PDF</Button>}
      </div>
      {data?.ijazahs.map((i) => (
        <div key={i.id} className="rounded-xl border-2 border-accent bg-accent/10 p-3">
          <div className="font-bold">إجازة برواية {RIWAYA[i.riwaya] ?? i.riwaya} — {i.scope}</div>
          <div className="text-sm">على الشيخ {i.sheikh_name} · {new Date(i.granted_at).toLocaleDateString("ar-DZ")}</div>
          {i.sanad && <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">السند: {i.sanad}</p>}
          <Button size="sm" variant="secondary" className="mt-2" onClick={() => printIjazah(i)}>طباعة وثيقة الإجازة</Button>
        </div>
      ))}
      <div className="divide-y">
        {data?.exams.map((e) => (
          <div key={e.id} className="space-y-2 py-2 text-sm">
            <div className="flex justify-between gap-2">
              <span>{e.title}{e.scope ? ` · ${e.scope}` : ""}{e.examiner ? ` · ${e.examiner}` : ""}</span>
              <span className={`shrink-0 font-bold ${e.result === "pass" ? "text-success" : "text-destructive"}`}>{e.score}/100 {e.result === "pass" ? "ناجح" : "لم يجتز"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {e.result === "pass" && isManager(m.role) && <Button size="sm" variant="outline" className="h-9" onClick={() => issueCert(e)}>إصدار شهادة نجاح 🎓</Button>}
              {phone && <a href={waLink(e)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-md border px-3 text-xs">واتساب الولي</a>}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={addExam} className="space-y-2 rounded-xl bg-muted p-3">
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button type="button" key={t.title} onClick={() => setEx({ ...ex, ...t })} className={`rounded-full border bg-background px-3 py-1.5 text-xs ${ex.title === t.title ? "border-primary text-primary" : ""}`}>{t.title}</button>
          ))}
        </div>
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
