import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const letterSchema = z.object({
  id: z.string(),
  file: z.string(),
  doc_type: z.string(),
  image_quality: z.enum(["clean", "blurry", "tilted", "dark", "low_quality", "cropped"]),
  is_kyc_related: z.boolean(),
  is_scam: z.boolean(),
  sender: z.string().optional(),
  claimed_sender: z.string().optional(),
  notice_date: z.string().optional(),
  deadline: z.string().nullish(),
  deadline_kind: z.enum(["explicit", "relative"]).nullish(),
  their_deadline: z.string().optional(),
  deadline_source_text: z.string().optional(),
});
export type Letter = z.infer<typeof letterSchema>;

export const answerKey = z
  .object({ reference_date: z.string(), letters: z.array(letterSchema) })
  .parse(JSON.parse(readFileSync(path.join(ROOT, "test-letters/answer-key.json"), "utf8")));

const evidenceOnly = z.object({ evidence: z.string().nullable() });
const valueAndEvidence = z.object({ value: z.string().nullable(), evidence: z.string().nullable() });

/** One saved Sarvam answer per letter. See tests/README.md. */
const fixtureSchema = z.object({
  letter: z.string(),
  imageSha256: z.string(),
  source: z.enum(["hand-written", "sarvam"]),
  recordedAt: z.string().nullable(),
  ocrText: z.string().min(1),
  // Loose, so a real recording may carry extra fields the app asks for.
  extraction: z.looseObject({
    docType: valueAndEvidence,
    sender: valueAndEvidence,
    noticeDate: evidenceOnly,
    deadline: evidenceOnly,
    scamFlags: z.array(z.string()),
  }),
});
export type Fixture = z.infer<typeof fixtureSchema>;

export function readImage(letter: Letter): Uint8Array {
  return readFileSync(path.join(ROOT, "test-letters", letter.file));
}

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Returns null when nothing has been saved for this letter yet. */
export function loadFixture(id: string): Fixture | null {
  const file = path.join(ROOT, "tests/fixtures", `${id}.json`);
  return existsSync(file) ? fixtureSchema.parse(JSON.parse(readFileSync(file, "utf8"))) : null;
}
