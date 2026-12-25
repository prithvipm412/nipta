import { todayInIndia } from "@/lib/dates";
import { ADDRESS_LIMITS, PHONE_LIMITS, visitorOf } from "@/lib/daily-limits";
import { ReadProblem, type ProblemCode } from "@/lib/errors";
import { explanationId } from "@/lib/explanation-id";
import { MAX_UPLOAD_BYTES } from "@/lib/photo-check";
import { readLetter } from "@/lib/read-letter";

export const maxDuration = 180;

const MESSAGES: Record<ProblemCode, string> = {
  "no-saved-answer": "Nipta can only read the sample letter for now. Reading your own photos is coming soon. Please try the sample letter.",
  budget: "Nipta has reached its reading limit for now. Please try the sample letter.",
  "daily-limit": "Nipta has read as many letters as it can today. Please try the sample letter now, and come back tomorrow with your own.",
  "phone-limit": `This phone has used its ${PHONE_LIMITS.photos} letter readings for today. Please try the sample letter now, and come back tomorrow with your own.`,
  "address-limit": `The phones on this internet connection have used their ${ADDRESS_LIMITS.photos} letter readings for today. Please try the sample letter now, and come back tomorrow with your own.`,
  "no-key": "Letter reading isn't set up yet. Please try the sample letter.",
  slow: "Reading is taking longer than usual. Your photo is still here. Please try again.",
  sarvam: "We couldn't read the letter just now. Your photo is still here. Please try again.",
  unreadable: "We couldn't read this photo. Please take a new one in good light, with the whole letter in view.",
};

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
  if (!(photo instanceof File)) return refuse("Please choose a photo of your letter.", 400);
  if (photo.size > MAX_UPLOAD_BYTES) return refuse("That photo is too large. Please take a new one.", 413);

  const image = new Uint8Array(await photo.arrayBuffer());
  const mimeType = imageType(image);
  if (!mimeType) return refuse("Please use a photo (JPG or PNG).", 415);

  try {
    const reading = await readLetter({ image, mimeType, today: todayInIndia(), visitor: visitorOf(request) });
    return Response.json({ reading: { ...reading, explanationId: explanationId(reading) } });
  } catch (error) {
    // Log the kind of problem only, never anything from the letter.
    const code = error instanceof ReadProblem ? error.code : "sarvam";
    console.error("read failed:", error instanceof ReadProblem ? error.message : (error as Error)?.name);
    return refuse(MESSAGES[code], code === "unreadable" ? 422 : code.endsWith("-limit") ? 429 : 503);
  }
}
