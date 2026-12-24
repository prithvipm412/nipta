import { z } from "zod";
import { explain } from "@/lib/explain";
import { factsSchema } from "@/lib/facts";

export const maxDuration = 90;

const requestSchema = z.object({ facts: factsSchema, language: z.enum(["en", "hi"]) });

export async function POST(request: Request) {
  const input = requestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ message: "Please check the letter's details and try again." }, { status: 400 });
  const { text } = await explain(input.data.facts, input.data.language);
  return Response.json({ text });
}
