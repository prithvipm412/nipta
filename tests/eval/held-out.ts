import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { z } from "zod";

/**
 * Messages the Builder hasn't seen. They live outside the repo, and nothing here
 * may print their wording, their answers, or why one failed. See tests/README.md.
 */
const HELD_OUT_FILE = path.join(homedir(), "nipta-heldout/messages.json");

const schema = z.object({
  messages: z.array(z.object({ id: z.string().regex(/^H\d\d$/), answer: z.enum(["scam", "genuine"]), text: z.string().min(1) })).min(1),
});
export type HeldOut = z.infer<typeof schema>["messages"];
export type HeldOutResult = { id: string; passed: boolean };

/** Returns null when this computer doesn't have the file. */
export function loadHeldOut(file = HELD_OUT_FILE): HeldOut | null {
  if (!existsSync(file)) return null;
  try {
    return schema.parse(JSON.parse(readFileSync(file, "utf8"))).messages;
  } catch {
    // The original error can quote the file, so it must not be shown.
    throw new Error("the held-out file is damaged");
  }
}

export async function runHeldOut(messages: HeldOut, isScam: (text: string) => Promise<boolean>): Promise<HeldOutResult[]> {
  const results: HeldOutResult[] = [];
  for (const { id, answer, text } of messages) {
    const passed = await isScam(text).then(
      (scam) => scam === (answer === "scam"),
      () => false,
    );
    results.push({ id, passed });
  }
  return results;
}
