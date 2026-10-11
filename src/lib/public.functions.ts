import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { makePublicClient } from "./public-client.server";

export const getSchoolInfo = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { data: rows, error } = await makePublicClient().rpc("public_school_info", { _id: data.id });
    if (error) { console.error(error); return null; }
    return rows?.[0] ?? null;
  });

const appSchema = z.object({
  school: z.string().uuid(),
  student_name: z.string().trim().min(2).max(120),
  birth_date: z.string().max(10).optional().default(""),
  gender: z.enum(["male", "female"]),
  guardian_name: z.string().trim().max(120),
  guardian_phone: z.string().trim().min(6).max(30),
  guardian_email: z.string().trim().email().max(200).or(z.literal("")),
  prior: z.string().max(300),
  notes: z.string().max(1000),
});

export const submitApplication = createServerFn({ method: "POST" })
  .inputValidator((d) => appSchema.parse(d))
  .handler(async ({ data }) => {
    const { data: ok, error } = await makePublicClient().rpc("submit_application", {
      _school: data.school, _student_name: data.student_name, _birth_date: (data.birth_date || null) as string,
      _gender: data.gender, _guardian_name: data.guardian_name, _guardian_phone: data.guardian_phone,
      _guardian_email: data.guardian_email, _prior: data.prior, _notes: data.notes,
    });
    if (error) { console.error(error); return { ok: false }; }
    return { ok: !!ok };
  });

export const getPrayerTimes = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ city: z.string().max(80), country: z.string().max(80) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(data.city)}&country=${encodeURIComponent(data.country)}&method=19`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const j = (await res.json()) as { data?: { timings: Record<string, string>; date: { hijri: { month: { number: number } } } } };
      if (!j.data) return null;
      const t = j.data.timings;
      return { fajr: t["Fajr"], dhuhr: t["Dhuhr"], asr: t["Asr"], maghrib: t["Maghrib"], isha: t["Isha"], hijriMonth: j.data.date.hijri.month.number };
    } catch (e) {
      console.error(e);
      return null;
    }
  });
