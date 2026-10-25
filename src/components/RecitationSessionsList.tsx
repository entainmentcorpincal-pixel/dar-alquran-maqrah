import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GRADE_LABELS, KIND_LABELS } from "@/lib/grading";

type Rec = {
  id: string;
  kind: string;
  grade: string;
  from_ayah: number;
  to_ayah: number;
  mistakes: number;
  note: string | null;
  created_at: string;
  surah?: { name: string } | null;
};

export function ayahCount(r: { from_ayah: number | null; to_ayah: number | null }) {
  return Math.max(0, (r.to_ayah ?? 0) - (r.from_ayah ?? 0) + 1);
}

export function RecitationSessionsList({ sessions }: { sessions: Rec[] }) {
  const [shown, setShown] = useState(8);
  const [open, setOpen] = useState<Rec | null>(null);
  const fmtDate = (d: string) => new Date(d).toLocaleDateString("ar-DZ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const fmtTime = (d: string) => new Date(d).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="mt-4">
      <h3 className="mb-2 font-bold">جلسات التسميع ({sessions.length})</h3>
      {sessions.length === 0 ? (
        <p className="py-2 text-muted-foreground">لا تسميع بعد.</p>
      ) : (
        <ul className="space-y-2">
          {sessions.slice(0, shown).map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setOpen(r)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border bg-background p-3 text-start transition-colors hover:bg-muted"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium">{r.surah?.name ?? "—"} · {r.from_ayah}–{r.to_ayah}</div>
                  <div className="text-xs text-muted-foreground">{fmtDate(r.created_at)} · {KIND_LABELS[r.kind as keyof typeof KIND_LABELS]}</div>
                </div>
                <div className="shrink-0 text-center">
                  <div className="text-lg font-extrabold text-primary">{ayahCount(r)}</div>
                  <div className="text-[10px] text-muted-foreground">آية</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {sessions.length > shown && (
        <button type="button" onClick={() => setShown((s) => s + 10)} className="mt-2 w-full rounded-xl border py-2.5 text-sm font-medium text-primary">
          عرض جلسات أقدم
        </button>
      )}

      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent dir="rtl" className="max-w-md">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>سجل جلسة التسميع</DialogTitle>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <Item label="التاريخ" value={fmtDate(open.created_at)} wide />
                <Item label="الوقت" value={fmtTime(open.created_at)} />
                <Item label="النوع" value={KIND_LABELS[open.kind as keyof typeof KIND_LABELS]} />
                <Item label="السورة" value={open.surah?.name ?? "—"} />
                <Item label="الآيات" value={`من ${open.from_ayah} إلى ${open.to_ayah}`} />
                <Item label="عدد الآيات" value={String(ayahCount(open))} />
                <Item label="عدد الأخطاء" value={String(open.mistakes)} />
                <Item label="التقدير" value={GRADE_LABELS[open.grade as keyof typeof GRADE_LABELS]} wide />
              </dl>
              <div className="rounded-xl bg-muted p-3 text-sm">
                <div className="mb-1 text-xs text-muted-foreground">ملاحظة المعلّم</div>
                <p className="whitespace-pre-wrap">{open.note?.trim() || "لا توجد ملاحظة."}</p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Item({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`rounded-xl bg-muted p-2.5 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  );
}
