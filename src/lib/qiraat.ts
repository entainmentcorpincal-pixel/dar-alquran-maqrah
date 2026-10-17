import warshJ from "@/assets/qiraat/warsh.json.asset.json";
import warshF from "@/assets/qiraat/warsh.woff2.asset.json";
import qaloonJ from "@/assets/qiraat/qaloon.json.asset.json";
import qaloonF from "@/assets/qiraat/qaloon.woff2.asset.json";
import dooriJ from "@/assets/qiraat/doori.json.asset.json";
import dooriF from "@/assets/qiraat/doori.woff2.asset.json";
import soosiJ from "@/assets/qiraat/soosi.json.asset.json";
import soosiF from "@/assets/qiraat/soosi.woff2.asset.json";
import shoubaJ from "@/assets/qiraat/shouba.json.asset.json";
import shoubaF from "@/assets/qiraat/shouba.woff2.asset.json";
import bazziJ from "@/assets/qiraat/bazzi.json.asset.json";
import bazziF from "@/assets/qiraat/bazzi.woff2.asset.json";
import qumbulJ from "@/assets/qiraat/qumbul.json.asset.json";
import qumbulF from "@/assets/qiraat/qumbul.woff2.asset.json";

/**
 * نصوص الروايات الرقمية الرسمية الصادرة عن مجمع الملك فهد لطباعة المصحف الشريف
 * (qurancomplex.gov.sa/techquran/dev) مع خطوطها الخاصة. لا يُكتب أي نص قرآني يدوياً؛
 * كل ملف مثبّت ببصمة SHA-256 ويُرفض عرضه إن لم تطابق.
 */
export type RiwayaId = "hafs" | "warsh" | "qaloon" | "doori" | "soosi" | "shouba" | "bazzi" | "qumbul";

export const DIGITAL: Record<Exclude<RiwayaId, "hafs">, { json: string; font: string; sha256: string }> = {
  warsh: { json: warshJ.url, font: warshF.url, sha256: "0716cefb80f35021f7aa93b21e6647fafd2d99c5ace7fb50247c14a46db005fe" },
  qaloon: { json: qaloonJ.url, font: qaloonF.url, sha256: "1198d2e779da87124583a1228025f43365c21a6fbca5e15cb31dcf7256f91438" },
  doori: { json: dooriJ.url, font: dooriF.url, sha256: "744c3546ea0cda3a15516ebeacd6c4b35f44489b3765515e0b2214fa47efaa93" },
  soosi: { json: soosiJ.url, font: soosiF.url, sha256: "7209de5b446faa80078bb9ae615f1cc01752df1e3b240d4d1d4b06c6c2a67299" },
  shouba: { json: shoubaJ.url, font: shoubaF.url, sha256: "d473ae7e6a8e0f98645fbd2f03195a237bb23cc43c697b4fd6656871fcda76eb" },
  bazzi: { json: bazziJ.url, font: bazziF.url, sha256: "bcbfc42be31cff65bb3f775e0b6d46afc405dec6b79e47a50eb454075aaee49c" },
  qumbul: { json: qumbulJ.url, font: qumbulF.url, sha256: "ce41857d2c1fa46f7c547c9d8c597fb60a11a3ec833c53c59afa4e34d86b5a38" },
};

export type Rawi = { name: string; id?: RiwayaId };
export type Qari = { name: string; city: string; rawis: [Rawi, Rawi]; source: "الشاطبية" | "الدرة" };

/** القراء العشرة ورواتهم (العشر الصغرى: الشاطبية + الدرة). */
export const QURRA: Qari[] = [
  { name: "نافع", city: "المدني", source: "الشاطبية", rawis: [{ name: "قالون", id: "qaloon" }, { name: "ورش", id: "warsh" }] },
  { name: "ابن كثير", city: "المكي", source: "الشاطبية", rawis: [{ name: "البزي", id: "bazzi" }, { name: "قنبل", id: "qumbul" }] },
  { name: "أبو عمرو", city: "البصري", source: "الشاطبية", rawis: [{ name: "الدوري", id: "doori" }, { name: "السوسي", id: "soosi" }] },
  { name: "ابن عامر", city: "الشامي", source: "الشاطبية", rawis: [{ name: "هشام" }, { name: "ابن ذكوان" }] },
  { name: "عاصم", city: "الكوفي", source: "الشاطبية", rawis: [{ name: "شعبة", id: "shouba" }, { name: "حفص", id: "hafs" }] },
  { name: "حمزة", city: "الكوفي", source: "الشاطبية", rawis: [{ name: "خلف" }, { name: "خلاد" }] },
  { name: "الكسائي", city: "الكوفي", source: "الشاطبية", rawis: [{ name: "أبو الحارث" }, { name: "دوري الكسائي" }] },
  { name: "أبو جعفر", city: "المدني", source: "الدرة", rawis: [{ name: "ابن وردان" }, { name: "ابن جماز" }] },
  { name: "يعقوب", city: "الحضرمي", source: "الدرة", rawis: [{ name: "رويس" }, { name: "روح" }] },
  { name: "خلف العاشر", city: "البغدادي", source: "الدرة", rawis: [{ name: "إسحاق" }, { name: "إدريس" }] },
];

export const RIWAYA_LABEL: Record<RiwayaId, string> = {
  hafs: "حفص عن عاصم", warsh: "ورش عن نافع", qaloon: "قالون عن نافع", doori: "الدوري عن أبي عمرو",
  soosi: "السوسي عن أبي عمرو", shouba: "شعبة عن عاصم", bazzi: "البزي عن ابن كثير", qumbul: "قنبل عن ابن كثير",
};

export const OFFICIAL_SITE = "https://qurancomplex.gov.sa/";

/** مصدر كل نص رقمي وإصداره وتاريخ آخر مطابقة لبصمته. */
export const SOURCE_INFO: Record<RiwayaId, { source: string; verifiedAt: string }> = {
  hafs: { source: "نص مصحف المدينة (Tanzil uthmani-min)", verifiedAt: "2026-10-09" },
  warsh: { source: "مجمع الملك فهد — الإصدار 10", verifiedAt: "2026-10-17" },
  qaloon: { source: "مجمع الملك فهد — الإصدار 10", verifiedAt: "2026-10-17" },
  doori: { source: "مجمع الملك فهد — الإصدار 9", verifiedAt: "2026-10-17" },
  soosi: { source: "مجمع الملك فهد — الإصدار 9", verifiedAt: "2026-10-17" },
  shouba: { source: "مجمع الملك فهد — الإصدار 8", verifiedAt: "2026-10-17" },
  bazzi: { source: "مجمع الملك فهد — الإصدار 7", verifiedAt: "2026-10-17" },
  qumbul: { source: "مجمع الملك فهد — الإصدار 7", verifiedAt: "2026-10-17" },
};

async function sha256Hex(buf: ArrayBuffer) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const cache = new Map<string, Promise<Record<string, string[]>>>();

/** يحمّل نص الرواية وخطّها ويتحقق من البصمة قبل الإرجاع. */
export function loadRiwaya(id: Exclude<RiwayaId, "hafs">) {
  if (!cache.has(id)) {
    const d = DIGITAL[id];
    const p = (async () => {
      const buf = await (await fetch(d.json)).arrayBuffer();
      if ((await sha256Hex(buf)) !== d.sha256) throw new Error("فشل التحقق من سلامة نص الرواية");
      const face = new FontFace(`riwaya-${id}`, `url(${d.font})`);
      await face.load();
      document.fonts.add(face);
      return JSON.parse(new TextDecoder().decode(buf)) as Record<string, string[]>;
    })();
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return cache.get(id)!;
}
