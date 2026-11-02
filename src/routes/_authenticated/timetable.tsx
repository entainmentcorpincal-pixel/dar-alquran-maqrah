import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { isManager, type Membership } from "@/lib/school";
import { timesOverlap } from "@/lib/progress";
import { todayISO } from "@/lib/grading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({ meta: [{ title: "الجدول والقاعات — دار القرآن الكريم" }, { name: "description", content: "الجدول الأسبوعي للحلقات والقاعات والبدائل." }, { property: "og:title", content: "الجدول والقاعات — دار القرآن الكريم" }, { property: "og:description", content: "الجدول الأسبوعي والقاعات والبدائل." }] }),
  component: () => <AppShell title="الجدول">{(m) => <Timetable m={m} />}</AppShell>,
});

const DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const t5 = (t: string) => t.slice(0, 5);

function Timetable({ m }: { m: Membership }) {
  const sid = m.school_id;
  const qc = useQueryClient();
  const manager = isManager(m.role);
  const [slot, setSlot] = useState({ halaqa_id: "", room_id: "", weekday: new Date().getDay(), start_time: "16:00", end_time: "17:30" });
  const [room, setRoom] = useState("");
  const [sub, setSub] = useState({ halaqa_id: "", date: todayISO(), substitute_id: "", reason: "" });
  const { data } = useQuery({
    queryKey: ["timetable", sid],
    queryFn: async () => {
      const [h, r, t, s, mem] = await Promise.all([
        supabase.from("halaqas").select("id, name, teacher_id").eq("school_id", sid),
        supabase.from("rooms").select("*").eq("school_id", sid).order("name"),
        supabase.from("timetable").select("*").eq("school_id", sid).order("start_time"),
        supabase.from("substitutions").select("*").eq("school_id", sid).gte("date", todayISO()).order("date"),
        supabase.from("school_members").select("user_id, full_name").eq("school_id", sid).neq("role", "parent"),
      ]);
      return { halaqas: h.data ?? [], rooms: r.data ?? [], slots: t.data ?? [], subs: s.data ?? [], staff: mem.data ?? [] };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["timetable", sid] });
  const hName = (id: string) => data?.halaqas.find((h) => h.id === id)?.name ?? "";
  const rName = (id: string | null) => data?.rooms.find((r) => r.id === id)?.name ?? "";
  const person = (uid: string | null) => data?.staff.find((s) => s.user_id === uid)?.full_name ?? "";

  async function addSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!slot.halaqa_id) { toast.error("اختر الحلقة"); return; }
    if (slot.end_time <= slot.start_time) { toast.error("وقت النهاية بعد البداية"); return; }
    const teacher = data?.halaqas.find((h) => h.id === slot.halaqa_id)?.teacher_id;
    const clash = data?.slots.find((s) => s.weekday === slot.weekday && timesOverlap(t5(s.start_time), t5(s.end_time), slot.start_time, slot.end_time) &&
      ((slot.room_id && s.room_id === slot.room_id) || (teacher && data.halaqas.find((h) => h.id === s.halaqa_id)?.teacher_id === teacher)));
    if (clash) { toast.error(`تعارض مع ${hName(clash.halaqa_id)} (${t5(clash.start_time)})`); return; }
    const { error } = await supabase.from("timetable").insert({ ...slot, school_id: sid, room_id: slot.room_id || null });
    if (error) { toast.error(error.message.includes("ROOM_CONFLICT") ? "القاعة مشغولة في هذا الوقت" : "تعذّرت الإضافة"); return; }
    refresh();
  }
  async function addRoom(e: React.FormEvent) {
    e.preventDefault();
    await supabase.from("rooms").insert({ school_id: sid, name: room }); setRoom(""); refresh();
  }
  async function addSub(e: React.FormEvent) {
    e.preventDefault();
    if (!sub.halaqa_id || !sub.substitute_id) { toast.error("اختر الحلقة والبديل"); return; }
    const { error } = await supabase.from("substitutions").upsert({ ...sub, school_id: sid }, { onConflict: "halaqa_id,date" });
    if (error) { toast.error("تعذّر الحفظ"); return; }
    toast.success("سُجّل البديل"); refresh();
  }

  function nextDateFor(weekday: number) {
    const d = new Date(); d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7));
    return d.toISOString().slice(0, 10);
  }
  async function cancelSub(id: string) {
    if (!window.confirm("إلغاء تكليف البديل؟")) return;
    const { error } = await supabase.from("substitutions").delete().eq("id", id);
    if (error) { toast.error("تعذّر الإلغاء"); return; }
    toast.success("أُلغي التكليف"); refresh();
  }
  function printWeek() {
    if (!data) return;
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
    const rows = DAYS.map((d, i) => {
      const ss = data.slots.filter((s) => s.weekday === i);
      if (!ss.length) return "";
      return `<tr><th>${d}</th><td>${ss.map((s) => `<div class="c"><b dir="ltr">${t5(s.start_time)}–${t5(s.end_time)}</b> ${esc(hName(s.halaqa_id))}<small>${esc(rName(s.room_id))} ${esc(person(data.halaqas.find((h) => h.id === s.halaqa_id)?.teacher_id ?? null))}</small></div>`).join("")}</td></tr>`;
    }).join("");
    const w = window.open("", "_blank"); if (!w) return;
    w.document.write(`<html dir="rtl" lang="ar"><head><title>الجدول الأسبوعي</title><style>body{font-family:Tajawal,Arial;padding:24px;color:#222}header{display:flex;align-items:center;gap:12px;border-bottom:3px solid #b8963e;padding-bottom:10px;margin-bottom:16px}header img{height:56px}h1{margin:0;color:#3d4a1f}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:8px;vertical-align:top}th{background:#f3efe2;width:90px}.c{display:inline-block;margin:3px;padding:6px 8px;border:1px solid #ddd;border-radius:6px}small{display:block;color:#666}@page{size:A4}</style></head><body><header><img src="${location.origin}/favicon.svg"/><div><h1>دار القرآن الكريم</h1><div>الجدول الأسبوعي للحلقات</div></div></header><table>${rows || "<tr><td>لا يوجد جدول</td></tr>"}</table><script>onload=()=>print()</script></body></html>`);
    w.document.close();
  }

  const today = new Date().getDay();
  const [day, setDay] = useState(today);
  const daySlots = (data?.slots ?? []).filter((s) => s.weekday === day);
  const todayISOStr = todayISO();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">الجدول الأسبوعي</h2>
        <Button size="sm" variant="outline" onClick={printWeek} className="gap-1"><Printer className="h-4 w-4" /> طباعة / PDF</Button>
      </div>
      <div className="-mx-1 flex gap-1 overflow-x-auto pb-1">
        {DAYS.map((d, i) => {
          const n = (data?.slots ?? []).filter((s) => s.weekday === i).length;
          return (
            <button key={d} onClick={() => setDay(i)} className={`min-h-12 shrink-0 rounded-xl border px-3 text-sm ${day === i ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>
              <div className="font-bold">{d}{i === today ? " •" : ""}</div><div className="text-xs opacity-80">{n} حصة</div>
            </button>
          );
        })}
      </div>
      <div className="space-y-2">
        {daySlots.map((s) => {
          const h = data!.halaqas.find((x) => x.id === s.halaqa_id);
          const date = nextDateFor(s.weekday);
          const subst = data!.subs.find((x) => x.halaqa_id === s.halaqa_id && x.date === date);
          return (
            <div key={s.id} className={`rounded-2xl border bg-card p-3 ${subst ? "border-warning" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold" dir="ltr">{t5(s.start_time)}–{t5(s.end_time)}</div>
                  <div className="font-bold text-primary">{hName(s.halaqa_id)}</div>
                  <div className="text-xs text-muted-foreground">{rName(s.room_id) || "بلا قاعة"} · {person(h?.teacher_id ?? null) || "بلا محفّظ"}</div>
                  {subst && <div className="mt-1 text-xs font-bold text-warning-foreground">البديل: {person(subst.substitute_id)}{subst.reason ? ` (${subst.reason})` : ""}</div>}
                </div>
                {manager && <button aria-label="حذف" className="p-2" onClick={async () => { if (!window.confirm("حذف الحصة؟")) return; await supabase.from("timetable").delete().eq("id", s.id); refresh(); }}><Trash2 className="h-4 w-4 text-muted-foreground" /></button>}
              </div>
              {manager && !subst && (
                <Button size="sm" variant="secondary" className="mt-2 w-full" onClick={() => { setSub({ ...sub, halaqa_id: s.halaqa_id, date }); document.getElementById("sub-form")?.scrollIntoView({ behavior: "smooth" }); }}>
                  تكليف بديل ({new Date(date).toLocaleDateString("ar-DZ")})
                </Button>
              )}
            </div>
          );
        })}
        {data && daySlots.length === 0 && <p className="rounded-2xl border border-dashed p-4 text-center text-muted-foreground">لا حصص في هذا اليوم.</p>}
      </div>
      {!!data?.subs.length && (
        <section><h3 className="mb-2 font-bold">البدائل القادمة</h3>
          <div className="divide-y rounded-2xl border border-warning bg-card">{data.subs.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2 p-3 text-sm">
              <div>{s.date === todayISOStr && <span className="ml-1 rounded bg-warning px-1.5 text-xs font-bold">اليوم</span>}{new Date(s.date).toLocaleDateString("ar-DZ")} · {hName(s.halaqa_id)} ← {person(s.substitute_id)}{s.reason ? ` (${s.reason})` : ""}</div>
              {manager && <Button size="sm" variant="ghost" onClick={() => cancelSub(s.id)}>إلغاء</Button>}
            </div>
          ))}</div>
        </section>
      )}
      {manager && (
        <>
          <form onSubmit={addSlot} className="space-y-2 rounded-2xl border bg-card p-4">
            <h3 className="font-bold">إضافة حصة</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={slot.halaqa_id} onChange={(e) => setSlot({ ...slot, halaqa_id: e.target.value })} className="rounded-md border bg-background p-2"><option value="">الحلقة</option>{data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
              <select value={slot.room_id} onChange={(e) => setSlot({ ...slot, room_id: e.target.value })} className="rounded-md border bg-background p-2"><option value="">بلا قاعة</option>{data?.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
              <select value={slot.weekday} onChange={(e) => setSlot({ ...slot, weekday: Number(e.target.value) })} className="rounded-md border bg-background p-2">{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select>
              <div className="flex gap-1"><Input type="time" value={slot.start_time} onChange={(e) => setSlot({ ...slot, start_time: e.target.value })} /><Input type="time" value={slot.end_time} onChange={(e) => setSlot({ ...slot, end_time: e.target.value })} /></div>
            </div>
            <Button className="w-full">إضافة</Button>
            <p className="text-xs text-muted-foreground">يمنع النظام تعارض القاعة أو المحفّظ في الوقت نفسه.</p>
          </form>
          <form id="sub-form" onSubmit={addSub} className="space-y-2 rounded-2xl border bg-card p-4">
            <h3 className="font-bold">تعيين بديل لغياب محفّظ</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={sub.halaqa_id} onChange={(e) => setSub({ ...sub, halaqa_id: e.target.value })} className="rounded-md border bg-background p-2"><option value="">الحلقة</option>{data?.halaqas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select>
              <Input type="date" value={sub.date} onChange={(e) => setSub({ ...sub, date: e.target.value })} />
              <select value={sub.substitute_id} onChange={(e) => setSub({ ...sub, substitute_id: e.target.value })} className="rounded-md border bg-background p-2"><option value="">البديل</option>{data?.staff.map((s) => <option key={s.user_id} value={s.user_id}>{s.full_name || "—"}</option>)}</select>
              <Input placeholder="السبب" value={sub.reason} onChange={(e) => setSub({ ...sub, reason: e.target.value })} />
            </div>
            <Button variant="secondary" className="w-full">حفظ</Button>
          </form>
          <form onSubmit={addRoom} className="flex gap-2"><Input required placeholder="قاعة جديدة" value={room} onChange={(e) => setRoom(e.target.value)} /><Button variant="outline">إضافة قاعة</Button></form>
        </>
      )}
    </div>
  );
}
