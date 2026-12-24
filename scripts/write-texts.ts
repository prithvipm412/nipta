/**
 * Asks Sarvam to write the explanations, once, with placeholders instead of facts. Only approved text is saved.
 *   SARVAM_MODE=live npx tsx --env-file=.env.local scripts/write-texts.ts
 */
import { writeFileSync } from "node:fs";
import { z } from "zod";
import { KYC_TYPES, type KycType } from "../src/lib/doc-types";
import { explanationShapes, savedKey } from "../src/lib/explain";
import type { Language } from "../src/lib/facts";
import { findUnapproved } from "../src/lib/safe-text";
import { chat, type Message } from "../src/lib/sarvam";

const EXAMPLES: Record<Language, string> = {
  en: `"This letter is from {bank}." "The bank would like you to {request}." "Please {request}." "The last date for this is {deadline}." "Please complete this by {deadline}."`,
  hi: `"यह पत्र {bank} की ओर से आया है।" "{bank} ने आपको यह पत्र भेजा है।" "बैंक चाहता है कि आप {request}।" "कृपया {request}।" "इसकी आखिरी तारीख {deadline} है।" "कृपया यह काम {deadline} तक पूरा कर लें।"`,
};

async function write(docType: KycType, language: Language, hasDeadline: boolean): Promise<string | null> {
  const placeholders = hasDeadline ? "{bank}, {request} and {deadline}" : "{bank} and {request}";
  let problem = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const messages: Message[] = [
      {
        role: "system",
        content: `You explain bank letters to people in India, politely, as you would speak to an elderly neighbour. Write 2 or 3 short sentences in ${language === "en" ? "simple English" : "simple, everyday Hindi in Devanagari script"}.

First say who the letter is from, then what the bank asks for${hasDeadline ? ", then the last date" : ""}. Use the placeholders ${placeholders}, once each, exactly as written. Our program replaces them with the real facts. Never write a fact yourself: no dates, numbers, documents, fees, steps, consequences or advice.
Sentences must look like these: ${EXAMPLES[language]}
Return JSON with one field, "text".${problem && `\n\nYour last answer was rejected. ${problem}`}`,
      },
      { role: "user", content: `Write the explanation for this kind of letter: ${KYC_TYPES[docType]}` },
    ];
    const { text } = await chat("write-text", messages, z.object({ text: z.string() }), 300);
    const found = findUnapproved(text, explanationShapes(language, hasDeadline));
    if (!found) return text.trim();
    problem = found;
    console.log("rejected:", found);
  }
  return null;
}

const jobs = (Object.keys(KYC_TYPES) as KycType[]).flatMap((docType) =>
  (["en", "hi"] as const).flatMap((language) => [true, false].map((hasDeadline) => ({ docType, language, hasDeadline }))),
);
const saved: Record<string, string> = {};
async function work() {
  for (let job; (job = jobs.shift()); ) {
    const text = await write(job.docType, job.language, job.hasDeadline);
    const key = savedKey(job.docType, job.language, job.hasDeadline);
    if (text) saved[key] = text;
    else console.log("no approved text for", key);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
async function main() {
  await Promise.all([work(), work(), work()]);
  writeFileSync("src/data/saved-explanations.json", JSON.stringify(Object.fromEntries(Object.entries(saved).sort()), null, 2) + "\n");
  console.log(Object.entries(saved).sort().map(([key, text]) => `${key}: ${text}`).join("\n"));
}
void main();
