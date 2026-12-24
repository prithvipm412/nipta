import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import sample01 from "../data/samples/01.json";
import { ReadProblem } from "./errors";
import { isKycType } from "./doc-types";
import { CONSEQUENCE_PROMPT, consequenceSchema, EXTRACTION_PROMPT, extractionSchema, fieldsSchema, type Extraction } from "./extraction";
import { plainText } from "./plain-text";

const BASE = "https://api.sarvam.ai";
const CHAT_MODEL = "sarvam-105b";
const GST = 1.18;
const PARSE_PRICE = 0.5 * GST;
const INPUT_PRICE = (10 / 1_000_000) * GST;
const OUTPUT_PRICE = (25 / 1_000_000) * GST;

const root = /*turbopackIgnore: true*/ process.cwd();
const SPEND_FILE = path.join(root, "logs/spend.csv");
const CACHE_DIR = path.join(root, "logs/cache");
const FIXTURE_DIR = path.join(root, "tests/fixtures");

type Saved = { imageSha256: string; ocrText: string; extraction: unknown };

// The public site has no daily limit counter yet, so it may only use saved answers.
export const isLive = () => process.env.SARVAM_MODE === "live" && !process.env.VERCEL;

const sha256 = (data: Uint8Array | string) => createHash("sha256").update(data).digest("hex");

function savedAnswers(): Saved[] {
  // Some test answers are wrong on purpose, so the public site must never use them.
  const fixtures = !process.env.VERCEL && existsSync(FIXTURE_DIR)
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

/** Logs the most a call could cost before sending it, so an unanswered call still counts, then corrects it. */
async function paid<T>(job: string, estimate: number, run: () => Promise<{ value: T; cost: number }>): Promise<T> {
  reserve(estimate);
  logSpend(job, estimate);
  try {
    const { value, cost } = await run();
    if (cost !== estimate) logSpend(`${job} correction`, cost - estimate);
    return value;
  } catch (error) {
    if (error instanceof ReadProblem && error.refused) logSpend(`${job} refused`, -estimate);
    throw error;
  }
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
  if (!response.ok) throw new ReadProblem("sarvam", `status ${response.status}`, response.status < 500);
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

/** The letter's text, from Document AI. */
export async function readText(image: Uint8Array, mimeType: string): Promise<string> {
  const hash = sha256(image);
  if (!isLive()) {
    const saved = savedAnswers().find((s) => s.imageSha256 === hash);
    if (!saved) throw new ReadProblem("no-saved-answer");
    return saved.ocrText;
  }

  const raw = await cached(`parse-${hash}`, async () => {
    // Remembering the job means "Try again" picks up the same paid job instead of starting another.
    const jobId = await cached(`job-${hash}`, () =>
      paid("parse", PARSE_PRICE, async () => {
        const form = new FormData();
        form.append("file", new Blob([new Uint8Array(image)], { type: mimeType }), mimeType === "image/png" ? "letter.png" : "letter.jpg");
        form.append("output_format", "md");
        form.append("auto_orient", "true");
        const { job_id } = jobSchema.parse(await call("/doc-ai/v1/job/parse", { method: "POST", body: form }));
        return { value: job_id, cost: PARSE_PRICE };
      }),
    );

    const giveUpAt = Date.now() + 60_000;
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const { status } = statusSchema.parse(await call(`/doc-ai/v1/job/${jobId}/status`));
      if (status === "completed" || status === "partially_completed") break;
      if (status === "failed" || status === "rejected") {
        rmSync(path.join(CACHE_DIR, `job-${hash}.json`), { force: true });
        throw new ReadProblem("unreadable", status);
      }
      if (Date.now() > giveUpAt) throw new ReadProblem("slow", "parse");
    }

    const results = resultsSchema.parse(await call(`/doc-ai/v1/job/${jobId}/results`));
    return results.documents
      .flatMap((d) => d.pages)
      .flatMap((p) => [...p.blocks].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)))
      .map((b) => (b.text ?? "").trim())
      .filter(Boolean)
      .join("\n");
  });
  return plainText(raw);
}

const chatSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number(), completion_tokens: z.number() }),
});

export type Message = { role: "system" | "user"; content: string };

/** One chat call that must answer in the given shape. */
export async function chat<T>(job: string, messages: Message[], schema: z.ZodType<T>, maxTokens: number): Promise<T> {
  const body = JSON.stringify({
    model: CHAT_MODEL,
    temperature: 0,
    max_tokens: maxTokens,
    // Measured on the test letters: with reasoning on, the model often returns an empty answer.
    reasoning_effort: "none",
    messages,
    response_format: { type: "json_schema", json_schema: { name: job, strict: true, schema: z.toJSONSchema(schema) } },
  });

  return cached(`${job}-${sha256(body)}`, async () => {
    const content = await paid(job, body.length * INPUT_PRICE + maxTokens * OUTPUT_PRICE, async () => {
      const reply = chatSchema.parse(
        await call("/v2/chat/completions", { method: "POST", headers: { "Content-Type": "application/json" }, body }),
      );
      const cost = reply.usage.prompt_tokens * INPUT_PRICE + reply.usage.completion_tokens * OUTPUT_PRICE;
      return { value: reply.choices[0].message.content ?? "", cost };
    });
    try {
      return schema.parse(JSON.parse(content));
    } catch {
      throw new ReadProblem("sarvam", "answer in the wrong shape");
    }
  });
}

/** Nice to have: without it, the explanation just leaves the consequence out. */
export async function extractConsequence(ocrText: string): Promise<{ evidence: string | null }> {
  const messages: Message[] = [
    { role: "system", content: CONSEQUENCE_PROMPT },
    { role: "user", content: ocrText },
  ];
  return chat("consequence", messages, consequenceSchema, 400).catch(() => ({ evidence: null }));
}

/** The fields and the exact words they came from, from the chat model. Not yet checked. */
export async function extractFields(ocrText: string): Promise<Extraction> {
  if (!isLive()) {
    const saved = savedAnswers().find((s) => s.ocrText === ocrText);
    if (!saved) throw new ReadProblem("no-saved-answer");
    return extractionSchema.parse(saved.extraction);
  }
  const messages: Message[] = [
    { role: "system", content: EXTRACTION_PROMPT },
    { role: "user", content: ocrText },
  ];
  const fields = await chat("extract", messages, fieldsSchema, 2000);
  if (!isKycType(fields.docType.value)) return fields;
  return { ...fields, consequence: await extractConsequence(ocrText) };
}
