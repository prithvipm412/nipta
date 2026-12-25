import { createHash } from "node:crypto";
import savedAudio from "@/data/saved-audio.json";
import { visitorOf } from "@/lib/daily-limits";
import { ReadProblem } from "@/lib/errors";
import { explanationFor, explanationSchema } from "@/lib/explanation-id";
import { speak } from "@/lib/sarvam";

export const maxDuration = 60;

/** The app's own explanations are shorter than this. */
const LONGEST = 500;

/** Reads one of the app's own explanations aloud, never text that was sent in. Answers with a saved clip's address, or the clip itself. */
export async function POST(request: Request) {
  const input = explanationSchema.safeParse(await request.json().catch(() => null));
  const text = input.success ? explanationFor(input.data) : null;
  if (!input.success || !text || text.length > LONGEST) return Response.json({ message: "There is nothing to read aloud." }, { status: 400 });
  const { language } = input.data;

  const saved = (savedAudio as Record<string, string>)[createHash("sha256").update(`${language}|${text}`).digest("hex")];
  if (saved) return Response.json({ audio: saved });
  try {
    return Response.json({ audio: `data:audio/mpeg;base64,${await speak(text, language, { visitor: visitorOf(request) })}` });
  } catch (error) {
    // The page then uses the phone's own voice.
    console.error("speak failed:", error instanceof ReadProblem ? error.message : "unknown");
    const limit = error instanceof ReadProblem && (error.code === "daily-limit" || error.code === "visitor-limit");
    return Response.json({ message: "No voice available" }, { status: limit ? 429 : 503 });
  }
}
