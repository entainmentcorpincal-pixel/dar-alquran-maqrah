import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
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

  return (
    <div className="space-y-5">
      {DAYS.map((d, i) => {
        const day = (data?.slots ?? []).filter((s) => s.weekday === i);
        if (!day.length) return null;
        return (
          <section key={d}>
            <h3 className={`mb-2 font-bold ${i === new Date().getDay() ? "text-primary" : ""}`}>{d}</h3>
            <div className="divide-y rounded-2xl border bg-card">
              {day.map((s) => (
                <div key={s.id} className="flex items-center justify-between p-3">
                  <div><span className="font-bold" dir="ltr">{t5(s.start_time)}–{t5(s.end_time)}</span> · {hName(s.halaqa_id)}<div className="text-xs text-muted-foreground">{rName(s.room_id)} {person(data!.halaqas.find((h) => h.id === s.halaqa_id)?.teacher_id ?? null)}</div></div>
                  {manager && <button aria-label="حذف" onClick={async () => { await supabase.from("timetable").delete().eq("id", s.id); refresh(); }}><Trash2 className="h-4 w-4 text-muted-foreground" /></button>}
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {data?.slots.length === 0 && <p className="text-muted-foreground">لا يوجد جدول بعد.</p>}
      {!!data?.subs.length && (
        <section><h3 className="mb-2 font-bold">البدائل القادمة</h3>
          <div className="divide-y rounded-2xl border border-warning bg-card">{data.subs.map((s) => <div key={s.id} className="p-3 text-sm">{new Date(s.date).toLocaleDateString("ar-DZ")} · {hName(s.halaqa_id)} ← {person(s.substitute_id)}{s.reason ? ` (${s.reason})` : ""}</div>)}</div>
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
          <form onSubmit={addSub} className="space-y-2 rounded-2xl border bg-card p-4">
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
