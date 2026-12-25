import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { spoken } from "./explain";
import { factsSchema } from "./facts";
import { APP_LANGUAGES } from "./languages";
import type { Reading } from "./read-letter";
import { stamp } from "./stamp";

/** The words of a letter that can appear in its explanation, exactly as the app read them. */
const lettersWords = z.object({ sender: z.string(), docType: z.string().nullable(), consequence: z.string().nullable() });

/** What the phone sends to hear an explanation: the ID, and choices that can only be a date, a yes or no, or one from a list. */
export const explanationSchema = factsSchema.pick({ docType: true, deadline: true, isJoint: true }).extend({
  id: z.string().max(6000),
  language: z.enum(APP_LANGUAGES),
});

/**
 * The ID of a letter's explanation. It carries the letter's words, sealed so that a changed or made-up one is refused.
 * The phone keeps it, so the server doesn't have to store anything about the letter.
 */
export function explanationId({ sender, docType, consequence }: Pick<Reading, "sender" | "docType" | "consequence">): string | null {
  if (!sender) return null;
  const words = Buffer.from(JSON.stringify({ sender, docType, consequence })).toString("base64url");
  return `${words}.${stamp("explanation", words)}`;
}

/** The explanation to read aloud, put together again by the server. Null when this app didn't make the ID. */
export function explanationFor({ id, language, docType, deadline, isJoint }: z.infer<typeof explanationSchema>): string | null {
  const [words, seal = ""] = id.split(".");
  const expected = Buffer.from(stamp("explanation", words));
  const given = Buffer.from(seal);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const letter = lettersWords.parse(JSON.parse(Buffer.from(words, "base64url").toString()));
  // As on the confirm screen: the letter's sentence goes if the user says the letter asks for something else.
  const consequence = docType === letter.docType ? letter.consequence : null;
  return spoken({ sender: letter.sender, docType, deadline, consequence, isJoint }, language);
}
