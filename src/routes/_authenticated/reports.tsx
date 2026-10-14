import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import type { Membership } from "@/lib/school";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "التقارير — دار القرآن الكريم" }, { name: "description", content: "تقرير شهري للحضور والتسميع مع التصدير." }, { property: "og:title", content: "التقارير — دار القرآن الكريم" }, { property: "og:description", content: "تقرير شهري للحضور والتسميع." }] }),
  component: () => <AppShell title="التقارير">{(m) => <Reports m={m} />}</AppShell>,
});

function Reports({ m }: { m: Membership }) {
  const sid = m.school_id;
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const { data } = useQuery({
    queryKey: ["report", sid, month],
    queryFn: async () => {
      const start = `${month}-01`;
      const d = new Date(start); d.setMonth(d.getMonth() + 1);
      const end = d.toISOString().slice(0, 10);
      const [s, h, a, r] = await Promise.all([
        supabase.from("students").select("id, full_name, halaqa_id").eq("school_id", sid).order("full_name"),
        supabase.from("halaqas").select("id, name").eq("school_id", sid),
        supabase.from("attendance").select("student_id, status").eq("school_id", sid).gte("date", start).lt("date", end),
        supabase.from("recitations").select("student_id, kind, to_ayah, from_ayah").eq("school_id", sid).gte("created_at", start).lt("created_at", end),
      ]);
      const rows = (s.data ?? []).map((st) => {
        const att = (a.data ?? []).filter((x) => x.student_id === st.id);
        const rec = (r.data ?? []).filter((x) => x.student_id === st.id);
        return {
          name: st.full_name,
          halaqa: h.data?.find((x) => x.id === st.halaqa_id)?.name ?? "",
          present: att.filter((x) => x.status === "present" || x.status === "late").length,
          absent: att.filter((x) => x.status === "absent").length,
          sessions: rec.length,
          newAyahs: rec.filter((x) => x.kind === "sabq").reduce((acc, x) => acc + (x.to_ayah - x.from_ayah + 1), 0),
        };
      });
      return rows;
    },
  });
  function exportCsv() {
    if (!data) return;
    const head = ["الطالب", "الحلقة", "حضور", "غياب", "جلسات تسميع", "آيات جديدة"];
    const cell = (v: unknown) => {
      let s = String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [head, ...data.map((r) => [r.name, r.halaqa, r.present, r.absent, r.sessions, r.newAyahs])].map((l) => l.map(cell).join(","));
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `report-${month}.csv`; a.click();
  }
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="flex-1 rounded-md border bg-card p-2.5" />
        <Button onClick={exportCsv} variant="secondary">تصدير Excel</Button>
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-muted-foreground"><tr>{["الطالب", "حضور", "غياب", "تسميع", "آيات جديدة"].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
          <tbody className="divide-y">
            {data?.map((r) => (
              <tr key={r.name + r.halaqa}><td className="p-2 font-bold">{r.name}<div className="text-xs font-normal text-muted-foreground">{r.halaqa}</div></td><td className="p-2">{r.present}</td><td className="p-2">{r.absent}</td><td className="p-2">{r.sessions}</td><td className="p-2 font-bold text-primary">{r.newAyahs}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
