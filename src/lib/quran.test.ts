import { describe, expect, it } from "vitest";
import { ayahText, ayahWords, surahAyahs, verifyQuranIntegrity } from "./quran";

describe("سلامة نص المصحف", () => {
  it("يحتوي 114 سورة و6236 آية كاملة غير فارغة", () => {
    expect(verifyQuranIntegrity()).toBe(true);
  });

  it("الفاتحة 1 تطابق النص العثماني الموثّق", () => {
    expect(ayahText(1, 1)).toBe("بِسمِ اللَّهِ الرَّحمٰنِ الرَّحيمِ");
  });

  it("عدد آيات البقرة 286 والناس 6", () => {
    expect(surahAyahs(2).length).toBe(286);
    expect(surahAyahs(114).length).toBe(6);
  });

  it("تقسيم الآية إلى كلمات قابلة للنقر", () => {
    expect(ayahWords(112, 1)).toEqual(["بِسمِ", "اللَّهِ", "الرَّحمٰنِ", "الرَّحيمِ", "قُل", "هُوَ", "اللَّهُ", "أَحَدٌ"]);
  });
});
