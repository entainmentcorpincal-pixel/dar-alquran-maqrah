import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import type { Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "التقارير — دار القرآن الكريم" }, { name: "description", content: "تقرير شهري للحضور والتسميع مع التصدير والطباعة." }, { property: "og:title", content: "التقارير — دار القرآن الكريم" }, { property: "og:description", content: "تقرير شهري للحضور والتسميع." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <AppShell title="التقارير">{(m) => <Reports m={m} />}</AppShell>,
});

type Row = { name: string; halaqaId: string | null; halaqa: string; present: number; absent: number; sessions: number; newAyahs: number; rate: number | null };
type SortKey = "name" | "rate" | "newAyahs" | "absent";

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function Reports({ m }: { m: Membership }) {
  const sid = m.school_id;
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [halaqa, setHalaqa] = useState("all");
  const [sort, setSort] = useState<SortKey>("name");
  const { data, isLoading } = useQuery({
    queryKey: ["report", sid, month],
    queryFn: async () => {
      const start = `${month}-01`;
      const d = new Date(start); d.setMonth(d.getMonth() + 1);
      const end = d.toISOString().slice(0, 10);
      const [s, h, a, r] = await Promise.all([
        supabase.from("students").select("id, full_name, halaqa_id").eq("school_id", sid).order("full_name"),
        supabase.from("halaqas").select("id, name").eq("school_id", sid).order("name"),
        supabase.from("attendance").select("student_id, status").eq("school_id", sid).gte("date", start).lt("date", end),
        supabase.from("recitations").select("student_id, kind, to_ayah, from_ayah").eq("school_id", sid).gte("created_at", start).lt("created_at", end),
      ]);
      const rows: Row[] = (s.data ?? []).map((st) => {
        const att = (a.data ?? []).filter((x) => x.student_id === st.id);
        const rec = (r.data ?? []).filter((x) => x.student_id === st.id);
        const present = att.filter((x) => x.status === "present" || x.status === "late").length;
        const absent = att.filter((x) => x.status === "absent").length;
        return {
          name: st.full_name,
          halaqaId: st.halaqa_id,
          halaqa: h.data?.find((x) => x.id === st.halaqa_id)?.name ?? "",
          present, absent,
          sessions: rec.length,
          newAyahs: rec.filter((x) => x.kind === "sabq").reduce((acc, x) => acc + (x.to_ayah - x.from_ayah + 1), 0),
          rate: present + absent ? Math.round((present / (present + absent)) * 100) : null,
        };
      });
      return { rows, halaqas: h.data ?? [] };
    },
  });

  const rows = useMemo(() => {
    const list = (data?.rows ?? []).filter((r) => halaqa === "all" || r.halaqaId === halaqa);
    return [...list].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name, "ar") :
      sort === "rate" ? (a.rate ?? -1) - (b.rate ?? -1) :
      sort === "absent" ? b.absent - a.absent : b.newAyahs - a.newAyahs);
  }, [data, halaqa, sort]);

  const totals = useMemo(() => {
    const p = rows.reduce((s, r) => s + r.present, 0), ab = rows.reduce((s, r) => s + r.absent, 0);
    return {
      students: rows.length,
      rate: p + ab ? Math.round((p / (p + ab)) * 100) : null,
      sessions: rows.reduce((s, r) => s + r.sessions, 0),
      ayahs: rows.reduce((s, r) => s + r.newAyahs, 0),
      inactive: rows.filter((r) => r.sessions === 0).length,
    };
  }, [rows]);
  const top = useMemo(() => [...rows].filter((r) => r.newAyahs > 0).sort((a, b) => b.newAyahs - a.newAyahs).slice(0, 3), [rows]);
  const halaqaName = halaqa === "all" ? "جميع الحلقات" : data?.halaqas.find((h) => h.id === halaqa)?.name ?? "";
  const monthLabel = new Date(`${month}-01`).toLocaleDateString("ar-DZ", { month: "long", year: "numeric" });

  function exportCsv() {
    const head = ["الطالب", "الحلقة", "حضور", "غياب", "نسبة الحضور", "جلسات تسميع", "آيات جديدة"];
    const cell = (v: unknown) => {
      let s = String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [head, ...rows.map((r) => [r.name, r.halaqa, r.present, r.absent, r.rate ?? "", r.sessions, r.newAyahs])].map((l) => l.map(cell).join(","));
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `report-${month}.csv`; a.click();
  }

  function printPdf() {
    const w = window.open("", "_blank");
    if (!w) return;
    const box = (l: string, v: unknown) => `<div class="b"><div class="v">${esc(v)}</div><div class="l">${l}</div></div>`;
    w.document.write(`<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>تقرير ${esc(monthLabel)}</title>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700;800&display=swap" rel="stylesheet">
<style>body{font-family:Tajawal,sans-serif;margin:24px;color:#222}header{display:flex;align-items:center;gap:12px;border-bottom:3px solid #4a5a2a;padding-bottom:10px}
header img{width:56px;height:56px}h1{margin:0;font-size:20px}.s{color:#666;font-size:13px}.g{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:16px 0}
.b{border:1px solid #ccc;border-radius:8px;padding:8px;text-align:center}.v{font-size:20px;font-weight:800;color:#4a5a2a}.l{font-size:11px;color:#666}
table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ccc;padding:5px;text-align:right}th{background:#f1eee2}.low{color:#b00;font-weight:700}
.sig{display:flex;justify-content:space-between;margin-top:40px;font-size:13px}@page{size:A4;margin:12mm}</style></head><body>
<header><img src="${location.origin}/favicon.svg"><div><h1>${esc(m.school.name)} — التقرير الشهري</h1><div class="s">${esc(monthLabel)} · ${esc(halaqaName)}</div></div></header>
<div class="g">${box("الطلاب", totals.students)}${box("نسبة الحضور", totals.rate == null ? "—" : totals.rate + "%")}${box("جلسات التسميع", totals.sessions)}${box("آيات جديدة", totals.ayahs)}${box("بلا تسميع", totals.inactive)}</div>
<table><thead><tr><th>#</th><th>الطالب</th><th>الحلقة</th><th>حضور</th><th>غياب</th><th>النسبة</th><th>تسميع</th><th>آيات جديدة</th></tr></thead><tbody>
${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.halaqa)}</td><td>${r.present}</td><td>${r.absent}</td><td class="${r.rate != null && r.rate < 75 ? "low" : ""}">${r.rate == null ? "—" : r.rate + "%"}</td><td>${r.sessions}</td><td>${r.newAyahs}</td></tr>`).join("")}
</tbody></table><div class="sig"><div>توقيع المشرف: ..................</div><div>ختم الإدارة: ..................</div></div>
<script>window.onload=()=>setTimeout(()=>window.print(),400)</script></body></html>`);
    w.document.close();
  }

  const stat = (l: string, v: unknown) => (
    <div className="rounded-2xl border bg-card p-3 text-center shadow-soft"><div className="text-xl font-extrabold text-primary">{String(v)}</div><div className="mt-1 text-xs text-muted-foreground">{l}</div></div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-12 rounded-md border bg-card px-3" />
        <select value={halaqa} onChange={(e) => setHalaqa(e.target.value)} className="h-12 rounded-md border bg-card px-3">
          <option value="all">جميع الحلقات</option>
          {data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stat("الطلاب", totals.students)}
        {stat("نسبة الحضور", totals.rate == null ? "—" : `${totals.rate}%`)}
        {stat("جلسات التسميع", totals.sessions)}
        {stat("آيات جديدة", totals.ayahs)}
      </div>
      {totals.inactive > 0 && <div className="rounded-2xl border border-warning bg-card p-3 text-sm"><b>{totals.inactive}</b> طالب لم يُسجَّل لهم أي تسميع هذا الشهر.</div>}
      {top.length > 0 && (
        <div className="rounded-2xl border bg-card p-3">
          <div className="mb-2 text-sm font-bold">الأكثر حفظًا هذا الشهر</div>
          <div className="flex flex-wrap gap-2">{top.map((r, i) => <span key={r.name} className="rounded-full bg-accent/20 px-3 py-1 text-sm">{i + 1}. {r.name} — {r.newAyahs} آية</span>)}</div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={printPdf} disabled={!rows.length} className="h-12">طباعة / PDF</Button>
        <Button onClick={exportCsv} disabled={!rows.length} variant="secondary" className="h-12">تصدير Excel</Button>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="text-muted-foreground">ترتيب:</span>
        {([["name", "الاسم"], ["rate", "الأقل حضورًا"], ["absent", "الأكثر غيابًا"], ["newAyahs", "الأكثر حفظًا"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setSort(k)} className={`rounded-full border px-3 py-1.5 ${sort === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{l}</button>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground"><tr>{["الطالب", "حضور", "غياب", "النسبة", "تسميع", "آيات"].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
          <tbody className="divide-y">
            {isLoading && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">جارٍ التحميل…</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">لا توجد بيانات لهذا الشهر.</td></tr>}
            {rows.map((r) => (
              <tr key={r.name + r.halaqa}>
                <td className="p-2 font-bold">{r.name}<div className="text-xs font-normal text-muted-foreground">{r.halaqa}</div></td>
                <td className="p-2">{r.present}</td><td className="p-2">{r.absent}</td>
                <td className={`p-2 ${r.rate != null && r.rate < 75 ? "font-bold text-destructive" : ""}`}>{r.rate == null ? "—" : `${r.rate}%`}</td>
                <td className="p-2">{r.sessions}</td><td className="p-2 font-bold text-primary">{r.newAyahs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
