import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { ROOT } from "./data";

/**
 * The only place the eval touches the app. If the Builder names things
 * differently, change this file, not the grading.
 */
export const APP_FILE = "src/lib/read-letter.ts";

const readingSchema = z.object({
  docType: z.string().nullable(),
  isScam: z.boolean(),
  scamFlags: z.array(z.string()),
  sender: z.string().nullable(),
  /** YYYY-MM-DD, or null when the app doesn't know. */
  deadline: z.iso.date().nullable(),
  daysLeft: z.number().int().nullable(),
  needsBetterPhoto: z.boolean(),
});
export type Reading = z.infer<typeof readingSchema>;

export type ReadLetter = (input: {
  image: Uint8Array;
  mimeType: string;
  /** YYYY-MM-DD */
  today: string;
}) => Promise<unknown>;

/** Returns null when the app has no reading step yet. */
export async function loadApp(): Promise<ReadLetter | null> {
  const file = path.join(ROOT, APP_FILE);
  if (!existsSync(file)) return null;
  const app = (await import(pathToFileURL(file).href)) as { readLetter?: ReadLetter };
  if (typeof app.readLetter !== "function") throw new Error(`${APP_FILE} doesn't export a readLetter function`);
  return app.readLetter;
}

export function parseReading(raw: unknown): Reading {
  const result = readingSchema.safeParse(raw);
  if (!result.success) throw new Error(`answer is in the wrong shape: ${z.prettifyError(result.error)}`);
  return result.data;
}
