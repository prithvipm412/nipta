import { z } from "zod";
import { checkAnswer } from "@/lib/check-answer";
import { ReadProblem } from "@/lib/errors";
import { QUESTIONS, type QuestionId } from "@/lib/practice";
import { isLive, judgeAnswer, listen } from "@/lib/sarvam";

export const maxDuration = 60;

const MAX_AUDIO_BYTES = 2_000_000;
const fieldsSchema = z.object({
  question: z.enum(Object.keys(QUESTIONS) as [QuestionId, ...QuestionId[]]),
  language: z.enum(["en", "hi"]),
  text: z.string().trim().max(500).optional(),
});

function audioType(bytes: Uint8Array): string | null {
  const text = String.fromCharCode(...bytes.slice(0, 12));
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "audio/webm";
  if (text.startsWith("OggS")) return "audio/ogg";
  if (text.slice(4, 8) === "ftyp") return "audio/mp4";
  if (text.startsWith("RIFF")) return "audio/wav";
  if (text.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return null;
}

/** Lets the page offer self-check from the start, before it asks for the microphone. */
export function GET() {
  return Response.json({ listening: isLive() });
}

/** Takes one spoken or typed answer. Replies with what was heard and whether it covered the point. Nothing is kept. */
export async function POST(request: Request) {
  const refuse = (problem: "unheard" | "unavailable" | "bad-request", status: number) => Response.json({ problem }, { status });
  if (!isLive()) return refuse("unavailable", 503);

  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  const fields = fieldsSchema.safeParse({ question: form?.get("question"), language: form?.get("language"), text: form?.get("text") ?? undefined });
  if (!fields.success) return refuse("bad-request", 400);
  const { question, language, text } = fields.data;

  try {
    let heard = text ?? "";
    if (audio instanceof File) {
      if (audio.size > MAX_AUDIO_BYTES) return refuse("bad-request", 413);
      const bytes = new Uint8Array(await audio.arrayBuffer());
      const type = audioType(bytes);
      if (!type) return refuse("bad-request", 415);
      heard = await listen(bytes, type, language);
    }
    if (!heard) return refuse("unheard", 422);
    const { ask, good } = QUESTIONS[question];
    return Response.json({ heard, ...checkAnswer(question, await judgeAnswer(ask[language], good.en, heard), heard) });
  } catch (error) {
    // Log the kind of problem only, never what was said.
    console.error("practice failed:", error instanceof ReadProblem ? error.message : "unknown");
    return refuse("unavailable", 503);
  }
}
