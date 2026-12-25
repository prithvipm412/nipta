import type { Language } from "@/lib/facts";

/** What Nipta stores about a visitor. Shown wherever a use is counted, so it must match src/lib/daily-limits.ts. */
export const COUNT_NOTE: Record<Language, string> = {
  en: "Each phone gets a daily share. To count it, Nipta keeps a random ID in your browser, and scrambled codes made from that ID and your internet (IP) address. The codes are deleted after 24 hours. Nipta stores nothing else about you.",
  hi: "हर फ़ोन के लिए रोज़ की एक सीमा है। इसे गिनने के लिए Nipta आपके ब्राउज़र में एक रैंडम ID रखता है, और उस ID और आपके इंटरनेट (IP) पते से बने गुप्त कोड रखता है। ये कोड 24 घंटे बाद मिटा दिए जाते हैं। Nipta आपके बारे में और कुछ सेव नहीं करता।",
};
