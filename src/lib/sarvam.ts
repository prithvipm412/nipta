import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import sample01 from "../data/samples/01.json";
import { ReadProblem } from "./errors";
import { EXTRACTION_PROMPT, extractionSchema, type Extraction } from "./extraction";

const BASE = "https://api.sarvam.ai";
const CHAT_MODEL = "sarvam-105b";
const GST = 1.18;
const PARSE_PRICE = 0.5 * GST;
const INPUT_PRICE = (10 / 1_000_000) * GST;
const OUTPUT_PRICE = (25 / 1_000_000) * GST;
const MAX_OUTPUT_TOKENS = 4000;

const root = /*turbopackIgnore: true*/ process.cwd();
const SPEND_FILE = path.join(root, "logs/spend.csv");
const CACHE_DIR = path.join(root, "logs/cache");
const FIXTURE_DIR = path.join(root, "tests/fixtures");

type Saved = { imageSha256: string; ocrText: string; extraction: unknown };

// The public site has no daily limit counter yet, so it may only use saved answers.
const isLive = () => process.env.SARVAM_MODE === "live" && !process.env.VERCEL;

const sha256 = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

function savedAnswers(): Saved[] {
  const fixtures = existsSync(FIXTURE_DIR)
    ? readdirSync(FIXTURE_DIR)
        .filter((f) => f.endsWith(".json"))
        .map((f) => JSON.parse(readFileSync(path.join(FIXTURE_DIR, f), "utf8")) as Saved)
    : [];
  return [...fixtures, sample01];
}

function reserve(cost: number) {
  const lines = existsSync(SPEND_FILE) ? readFileSync(SPEND_FILE, "utf8").trim().split("\n").slice(1) : [];
  const spent = lines.reduce((sum, line) => sum + Number(line.split(",")[2]), 0);
  const limit = Number(process.env.SARVAM_BUDGET_INR || 600);
  if (!(spent + cost <= limit)) throw new ReadProblem("budget", `spent ₹${spent.toFixed(2)} of ₹${limit}`);
}

function logSpend(job: string, cost: number) {
  mkdirSync(path.dirname(SPEND_FILE), { recursive: true });
  if (!existsSync(SPEND_FILE)) writeFileSync(SPEND_FILE, "time,job,estimated_inr\n");
  appendFileSync(SPEND_FILE, `${new Date().toISOString()},${job},${cost.toFixed(4)}\n`);
}

async function cached<T>(key: string, run: () => Promise<T>): Promise<T> {
  const file = path.join(CACHE_DIR, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  const result = await run();
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(result));
  return result;
}

async function call(pathname: string, init: RequestInit = {}): Promise<unknown> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new ReadProblem("no-key");
  let response: Response;
  try {
    response = await fetch(BASE + pathname, {
      ...init,
      headers: { ...init.headers, "api-subscription-key": key },
      signal: AbortSignal.timeout(40_000),
    });
  } catch (error) {
    const slow = error instanceof Error && error.name === "TimeoutError";
    throw new ReadProblem(slow ? "slow" : "sarvam", "no reply");
  }
  if (!response.ok) throw new ReadProblem("sarvam", `status ${response.status}`);
  return response.json();
}

const jobSchema = z.object({ job_id: z.string() });
const statusSchema = z.object({ status: z.string() });
const resultsSchema = z.object({
  documents: z.array(
    z.object({
      pages: z.array(z.object({ blocks: z.array(z.object({ text: z.string().nullish(), reading_order: z.number().nullish() })) })),
    }),
  ),
});

function plainText(html: string): string {
  return html
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<br\s*\/?>|<\/(tr|p|li|h\d)>/gi, "\n")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** The letter's text, from Document AI. */
export async function readText(image: Uint8Array, mimeType: string): Promise<string> {
  const hash = sha256(image);
  if (!isLive()) {
    const saved = savedAnswers().find((s) => s.imageSha256 === hash);
    if (!saved) throw new ReadProblem("no-saved-answer");
    return saved.ocrText;
  }

  return cached(`parse-${hash}`, async () => {
    reserve(PARSE_PRICE);
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(image)], { type: mimeType }), mimeType === "image/png" ? "letter.png" : "letter.jpg");
    form.append("output_format", "md");
    form.append("auto_orient", "true");
    const { job_id } = jobSchema.parse(await call("/doc-ai/v1/job/parse", { method: "POST", body: form }));
    logSpend("parse", PARSE_PRICE);

    const giveUpAt = Date.now() + 60_000;
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const { status } = statusSchema.parse(await call(`/doc-ai/v1/job/${job_id}/status`));
      if (status === "completed" || status === "partially_completed") break;
      if (status === "failed" || status === "rejected") throw new ReadProblem("unreadable", status);
      if (Date.now() > giveUpAt) throw new ReadProblem("slow", "parse");
    }

    const results = resultsSchema.parse(await call(`/doc-ai/v1/job/${job_id}/results`));
    return results.documents
      .flatMap((d) => d.pages)
      .flatMap((p) => [...p.blocks].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)))
      .map((b) => plainText(b.text ?? "").trim())
      .filter(Boolean)
      .join("\n");
  });
}

const chatSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }),
});

/** The fields and the exact words they came from, from the chat model. Not yet checked. */
export async function extractFields(ocrText: string): Promise<Extraction> {
  if (!isLive()) {
    const saved = savedAnswers().find((s) => s.ocrText === ocrText);
    if (!saved) throw new ReadProblem("no-saved-answer");
    return extractionSchema.parse(saved.extraction);
  }

  const body = JSON.stringify({
    model: CHAT_MODEL,
    temperature: 0,
    max_tokens: MAX_OUTPUT_TOKENS,
    reasoning_effort: "low",
    messages: [
      { role: "system", content: EXTRACTION_PROMPT },
      { role: "user", content: ocrText },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "letter", strict: true, schema: z.toJSONSchema(extractionSchema) },
    },
  });

  return cached(`extract-${sha256(body)}`, async () => {
    reserve(body.length * INPUT_PRICE + MAX_OUTPUT_TOKENS * OUTPUT_PRICE);
    const reply = chatSchema.parse(
      await call("/v2/chat/completions", { method: "POST", headers: { "Content-Type": "application/json" }, body }),
    );
    logSpend("extract", reply.usage.prompt_tokens * INPUT_PRICE + reply.usage.completion_tokens * OUTPUT_PRICE);
    try {
      return extractionSchema.parse(JSON.parse(reply.choices[0].message.content ?? ""));
    } catch {
      throw new ReadProblem("sarvam", "answer in the wrong shape");
    }
  });
}
