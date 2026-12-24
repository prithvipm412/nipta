/**
 * Records every line the clerk can say, once, into public/audio/clerk.
 *   SARVAM_MODE=live npx tsx --env-file=.env.local scripts/record-clerk.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { clerkLines } from "../src/lib/practice";
import { speak } from "../src/lib/sarvam";

async function main() {
  mkdirSync("public/audio/clerk", { recursive: true });
  const lines = [...new Map(clerkLines().map((line) => [line.clip, line])).values()];
  const saved: Record<string, string> = {};
  async function work() {
    for (let line; (line = lines.shift()); ) {
      const audio = await speak(line.text, line.language, { voice: "clerk", latestTimeout: 60_000, save: true });
      writeFileSync(`public/audio/clerk/${line.clip}.mp3`, Buffer.from(audio, "base64"));
      saved[line.clip] = line.text;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  await Promise.all([work(), work(), work()]);
  writeFileSync("src/data/clerk-clips.json", JSON.stringify(Object.fromEntries(Object.entries(saved).sort()), null, 2) + "\n");
  console.log(Object.keys(saved).length, "clips saved");
}
void main();
