import { todayInIndia } from "@/lib/dates";
import { visitorOf } from "@/lib/daily-limits";
import { ReadProblem } from "@/lib/errors";
import { explanationId } from "@/lib/explanation-id";
import { MAX_UPLOAD_BYTES } from "@/lib/photo-check";
import { readLetter } from "@/lib/read-letter";
import { PHOTO_REFUSALS, READ_PROBLEMS } from "@/lib/read-messages";

export const maxDuration = 180;

function imageType(bytes: Uint8Array): string | null {
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (startsWith(0xff, 0xd8, 0xff)) return "image/jpeg";
  return null;
}

const refuse = (message: string, status: number) => Response.json({ message }, { status });

export async function POST(request: Request) {
  const photo = await request
    .formData()
    .then((form) => form.get("photo"))
    .catch(() => null);
  if (!(photo instanceof File)) return refuse(PHOTO_REFUSALS.none, 400);
  if (photo.size > MAX_UPLOAD_BYTES) return refuse(PHOTO_REFUSALS.tooLarge, 413);

  const image = new Uint8Array(await photo.arrayBuffer());
  const mimeType = imageType(image);
  if (!mimeType) return refuse(PHOTO_REFUSALS.notPhoto, 415);

  try {
    const reading = await readLetter({ image, mimeType, today: todayInIndia(), visitor: visitorOf(request) });
    return Response.json({ reading: { ...reading, explanationId: explanationId(reading) } });
  } catch (error) {
    // Log the kind of problem only, never anything from the letter.
    const code = error instanceof ReadProblem ? error.code : "sarvam";
    console.error("read failed:", error instanceof ReadProblem ? error.message : (error as Error)?.name);
    return refuse(READ_PROBLEMS[code], code === "unreadable" ? 422 : code.endsWith("-limit") ? 429 : 503);
  }
}
