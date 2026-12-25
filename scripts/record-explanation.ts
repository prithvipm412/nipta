/**
 * Records the sample letter's explanation in the nine translated languages, once, into public/audio. English and Hindi are recorded already.
 *   npx tsx scripts/record-explanation.ts                                                   shows what it would cost
 *   SARVAM_MODE=live npx tsx --env-file=.env.local scripts/record-explanation.ts all        records
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { todayInIndia } from "../src/lib/dates";
import { spoken } from "../src/lib/explain";
import type { Facts } from "../src/lib/facts";
import { TRANSLATED_LANGUAGES, type AppLanguage } from "../src/lib/languages";
import { readLetter } from "../src/lib/read-letter";
import { speak } from "../src/lib/sarvam";

const FILE = "src/data/saved-audio.json";
const keyOf = (language: AppLanguage, text: string) => createHash("sha256").update(`${language}|${text}`).digest("hex");

async function main() {
  const live = process.env.SARVAM_MODE;
  process.env.SARVAM_MODE = "replay";
  const image = new Uint8Array(readFileSync("public/samples/01-rekyc-advance-en.png"));
  const { sender, docType, deadline, consequence, holders } = await readLetter({ image, mimeType: "image/png", today: todayInIndia() });
  process.env.SARVAM_MODE = live;
  const facts = { sender, docType, deadline, consequence, isJoint: holders.length > 1 } as Facts;
  const saved = JSON.parse(readFileSync(FILE, "utf8")) as Record<string, string>;
  // The English clip is found by the very words the app shows. If this doesn't find it, the new clips wouldn't be found either.
  if (!saved[keyOf("en", spoken(facts, "en"))]) throw new Error("The English recording doesn't fit the sample letter");
  let characters = 0;
  for (const language of TRANSLATED_LANGUAGES) {
    const text = spoken(facts, language);
    characters += text.length;
    console.log(`${language} ${text.length} ${text}`);
    if (process.argv[2] !== "all") continue;
    const address = `/audio/01-explanation-${language}.mp3`;
    writeFileSync(`public${address}`, Buffer.from(await speak(text, language, { save: true }), "base64"));
    saved[keyOf(language, text)] = address;
    writeFileSync(FILE, JSON.stringify(saved, null, 2) + "\n");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.log(`${characters} characters: ₹${(characters * 0.00236).toFixed(2)}`);
}
void main();
