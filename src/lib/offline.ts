import { supabase } from "@/integrations/supabase/client";

type Job = { table: "attendance" | "recitations"; rows: Record<string, unknown>[]; onConflict?: string; at: number };
const KEY = "taj-offline-queue";

function read(): Job[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Job[]; } catch { return []; }
}
function write(q: Job[]) { localStorage.setItem(KEY, JSON.stringify(q)); window.dispatchEvent(new Event("taj-queue")); }

export function pendingCount() { return typeof window === "undefined" ? 0 : read().length; }

async function send(job: Job) {
  const q = supabase.from(job.table) as unknown as { upsert: (r: unknown, o?: unknown) => Promise<{ error: unknown }>; insert: (r: unknown) => Promise<{ error: unknown }> };
  return job.onConflict ? q.upsert(job.rows, { onConflict: job.onConflict }) : q.insert(job.rows);
}

/** Saves now when online; otherwise queues on the device and returns "queued". Nothing is lost. */
export async function saveOrQueue(job: Omit<Job, "at">): Promise<"saved" | "queued" | "error"> {
  const full = { ...job, at: Date.now() };
  if (!navigator.onLine) { write([...read(), full]); return "queued"; }
  try {
    const { error } = await send(full);
    if (!error) return "saved";
    const msg = String((error as { message?: string }).message ?? "");
    if (/fetch|network/i.test(msg)) { write([...read(), full]); return "queued"; }
    return "error";
  } catch {
    write([...read(), full]); return "queued";
  }
}

let flushing = false;
export async function flushQueue() {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let sent = 0;
  try {
    const q = read();
    const left: Job[] = [];
    for (const j of q) {
      try { const { error } = await send(j); if (error) left.push(j); else sent++; } catch { left.push(j); }
    }
    write(left);
  } finally { flushing = false; }
  return sent;
}
