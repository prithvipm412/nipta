import { createHash } from "node:crypto";
import { z } from "zod";
import savedAudio from "@/data/saved-audio.json";
import { ReadProblem } from "@/lib/errors";
import { speak } from "@/lib/sarvam";

export const maxDuration = 60;

const requestSchema = z.object({ text: z.string().trim().min(1).max(1200), language: z.enum(["en", "hi"]) });

/** Answers with something an audio player can open: a saved clip's address, or the clip itself. */
export async function POST(request: Request) {
  const input = requestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ message: "There is nothing to read aloud." }, { status: 400 });
  const { text, language } = input.data;

  const saved = (savedAudio as Record<string, string>)[createHash("sha256").update(`${language}|${text}`).digest("hex")];
  if (saved) return Response.json({ audio: saved });
  try {
    return Response.json({ audio: `data:audio/mpeg;base64,${await speak(text, language)}` });
  } catch (error) {
    // The page then uses the phone's own voice.
    console.error("speak failed:", error instanceof ReadProblem ? error.message : "unknown");
    return Response.json({ message: "No voice available" }, { status: error instanceof ReadProblem && error.code === "daily-limit" ? 429 : 503 });
  }
}
