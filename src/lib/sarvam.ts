import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import sample01 from "../data/samples/01.json";
import { NOBODY, takeOne } from "./daily-limits";
import { ReadProblem } from "./errors";
import { normalise } from "./dates";
import { isKycType } from "./doc-types";
import type { Language } from "./facts";
import { isTranslated, sarvamCode, type AppLanguage, type Translated } from "./languages";
import { ANSWER_PROMPT, answerSchema, CONSEQUENCE_PROMPT, consequenceSchema, EXTRACTION_PROMPT, extractionSchema, fieldsSchema, OPINION_PROMPT, opinionSchema, type Extraction, type Opinion } from "./extraction";
import { plainText } from "./plain-text";

const BASE = "https://api.sarvam.ai";
const CHAT_MODEL = "sarvam-105b";
const GST = 1.18;
const PARSE_PRICE = 0.5 * GST;
const INPUT_PRICE = (10 / 1_000_000) * GST;
const OUTPUT_PRICE = (25 / 1_000_000) * GST;

const SPEECH_PRICE = (2 / 1000) * GST;
// The latest model's price isn't public, so count it as twice the public one until the dashboard shows the real cost.
const LATEST_SPEECH_PRICE = 2 * SPEECH_PRICE;
const LATEST_SPEECH_LIMIT = 500;
// It is quicker to ask for a few short parts at the same time than for one long one. Measured: 1.8 seconds for 150 characters, 2.7 for 250.
const LATEST_SPEECH_PART = 170;

const TRANSLATE_PRICE = (2 / 1000) * GST;
/** The most that translating the app's own text may cost, in rupees: the ₹156.60 spent until 26 December, and the owner's ₹13 for the lines about complaining if the bank doesn't reply. */
const TRANSLATE_LIMIT = 169.6;

const root = /*turbopackIgnore: true*/ process.cwd();
const SPEND_FILE = path.join(root, "logs/spend.csv");
const CACHE_DIR = path.join(root, "logs/cache");
const FIXTURE_DIR = path.join(root, "tests/fixtures");

type Saved = { imageSha256: string; ocrText: string; extraction: unknown; opinion?: unknown };

const onVercel = () => Boolean(process.env.VERCEL);

/** Whether paid calls are allowed. On the public site only the real one, where daily limits count every use. Test copies of it use saved answers. */
export const isLive = () =>
  onVercel() ? process.env.VERCEL_ENV === "production" && Boolean(process.env.SARVAM_API_KEY) && process.env.SARVAM_MODE !== "replay" : process.env.SARVAM_MODE === "live";

/** The public site always answers its sample letters from saved answers, so they work even when the credit is gone. */
const savedAnswer = (part: "imageSha256" | "ocrText", value: string) => (isLive() && !onVercel() ? undefined : savedAnswers().find((letter) => letter[part] === value));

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

/** Counts one use on the public site, or stops here when there are none left. */
async function count(...use: Parameters<typeof takeOne>) {
  const { answer, giveBack } = await takeOne(...use);
  if (answer !== "ok") throw new ReadProblem(answer);
  return giveBack;
}

/** One of our 25 made-up test letters, by its photo or its text. */
const isTestLetter = (part: "imageSha256" | "ocrText", value: string) => savedAnswers().some((letter) => letter[part] === value);

function reserve(job: string, cost: number) {
  const lines = existsSync(SPEND_FILE) ? readFileSync(SPEND_FILE, "utf8").trim().split("\n").slice(1) : [];
  const check = (limit: number, counted: string[]) => {
    const spent = counted.reduce((sum, line) => sum + Number(line.split(",")[2]), 0);
    if (!(spent + cost <= limit)) throw new ReadProblem("budget", `spent ₹${spent.toFixed(2)} of ₹${limit}`);
  };
  check(Number(process.env.SARVAM_BUDGET_INR || 600), lines);
  if (job === "translate") check(TRANSLATE_LIMIT, lines.filter((line) => line.split(",")[1].startsWith("translate")));
}

function logSpend(job: string, cost: number) {
  mkdirSync(path.dirname(SPEND_FILE), { recursive: true });
  if (!existsSync(SPEND_FILE)) writeFileSync(SPEND_FILE, "time,job,estimated_inr\n");
  appendFileSync(SPEND_FILE, `${new Date().toISOString()},${job},${cost.toFixed(4)}\n`);
}

/** Logs the most a call could cost before sending it, so an unanswered call still counts, then corrects it. */
async function paid<T>(job: string, estimate: number, run: () => Promise<{ value: T; cost: number }>): Promise<T> {
  if (onVercel()) {
    // Files can't be kept there. The daily limits hold the spending down, and this line shows the cost in Vercel's log.
    const { value, cost } = await run();
    console.log(`sarvam ${job}: about ₹${cost.toFixed(3)}`);
    return value;
  }
  reserve(job, estimate);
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

/**
 * Saves a paid answer on this computer, so we don't pay for it twice. Off unless `save` is true, which is only for our own
 * fixed texts and the test letters. Nothing a person says, and nothing from a real letter, may ever be written down.
 */
async function cached<T>(save: boolean, key: string, run: () => Promise<T>): Promise<T> {
  if (!save || onVercel()) return run();
  const file = path.join(CACHE_DIR, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  const result = await run();
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(result));
  return result;
}

async function call(pathname: string, init: RequestInit = {}, { base = BASE, timeout = 40_000 } = {}): Promise<unknown> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new ReadProblem("no-key");
  let response: Response;
  try {
    response = await fetch(base + pathname, {
      ...init,
      headers: { ...init.headers, "api-subscription-key": key },
      signal: AbortSignal.timeout(timeout),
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

type Job = { id: string | null; paid: boolean; phone: string; freeTries: number };
/** Photos already sent, so "Try again" picks up the same paid job. In memory only: gone when the app stops. */
const jobs = new Map<string, Job>();
/** How often a phone can try its own paid photo again without being counted. Each try can still cost a few paise for the later steps. */
const FREE_TRIES = 3;

/** Counts a photo on the public site. Call it before reading. It returns what to do if the reading fails: the phone gets its photo back. */
export async function countPhoto(image: Uint8Array, visitor = NOBODY): Promise<() => Promise<void>> {
  const hash = sha256(image);
  if (!onVercel() || !isLive() || savedAnswer("imageSha256", hash)) return async () => {};
  const known = jobs.get(hash);
  if (known?.id && known.phone === visitor.phone && known.freeTries > 0) {
    known.freeTries--;
    return async () => {};
  }
  const giveBack = await count("photos", visitor);
  const job = { id: known?.id ?? null, paid: Boolean(known?.id), phone: visitor.phone, freeTries: FREE_TRIES };
  jobs.set(hash, job);
  return () => giveBack(job.paid);
}

/** The letter's text, from Document AI. On the public site, countPhoto must come first. */
export async function readText(image: Uint8Array, mimeType: string): Promise<string> {
  const hash = sha256(image);
  const saved = savedAnswer("imageSha256", hash);
  if (saved) return saved.ocrText;
  if (!isLive()) throw new ReadProblem("no-saved-answer");

  const raw = await cached(isTestLetter("imageSha256", hash), `parse-${hash}`, async () => {
    const job = jobs.get(hash) ?? { id: null, paid: false, phone: "", freeTries: 0 };
    jobs.set(hash, job);
    if (!job.id) {
      try {
        job.id = await paid("parse", PARSE_PRICE, async () => {
          const form = new FormData();
          form.append("file", new Blob([new Uint8Array(image)], { type: mimeType }), mimeType === "image/png" ? "letter.png" : "letter.jpg");
          form.append("output_format", "md");
          form.append("auto_orient", "true");
          const { job_id } = jobSchema.parse(await call("/doc-ai/v1/job/parse", { method: "POST", body: form }));
          return { value: job_id, cost: PARSE_PRICE };
        });
        job.paid = true;
      } catch (error) {
        // When Sarvam refuses a photo (status 4xx) it did no work. After a fault of its own, or no reply, we can't be sure, so it counts as paid.
        job.paid ||= !(error instanceof ReadProblem && error.refused);
        throw error;
      }
    }
    const jobId = job.id;

    const giveUpAt = Date.now() + 60_000;
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const { status } = statusSchema.parse(await call(`/doc-ai/v1/job/${jobId}/status`));
      if (status === "completed" || status === "partially_completed") break;
      if (status === "failed" || status === "rejected") {
        job.id = null;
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
export async function chat<T>(job: string, messages: Message[], schema: z.ZodType<T>, maxTokens: number, { save = false } = {}): Promise<T> {
  const body = JSON.stringify({
    model: CHAT_MODEL,
    temperature: 0,
    max_tokens: maxTokens,
    // Measured on the test letters: with reasoning on, the model often returns an empty answer.
    reasoning_effort: "none",
    messages,
    response_format: { type: "json_schema", json_schema: { name: job, strict: true, schema: z.toJSONSchema(schema) } },
  });

  return cached(save, `${job}-${sha256(body)}`, async () => {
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

/** Sarvam's view on whether the text is a scam. Null when there isn't one, which the app treats as "not sure". */
export async function secondOpinion(text: string): Promise<Opinion | null> {
  const saved = savedAnswer("ocrText", text)?.opinion;
  if (saved) return opinionSchema.parse(saved);
  if (!isLive()) return null;
  const messages: Message[] = [
    { role: "system", content: OPINION_PROMPT },
    { role: "user", content: text },
  ];
  return chat("scam-opinion", messages, opinionSchema, 500, { save: isTestLetter("ocrText", text) }).catch((error) => {
    console.error("second opinion failed:", error instanceof ReadProblem ? error.message : "unknown");
    return null;
  });
}

/** Nice to have: without it, the explanation just leaves the consequence out. */
export async function extractConsequence(ocrText: string): Promise<{ evidence: string | null }> {
  const messages: Message[] = [
    { role: "system", content: CONSEQUENCE_PROMPT },
    { role: "user", content: ocrText },
  ];
  return chat("consequence", messages, consequenceSchema, 400, { save: isTestLetter("ocrText", ocrText) }).catch(() => ({ evidence: null }));
}

/** The fields and the exact words they came from, from the chat model. Not yet checked. */
export async function extractFields(ocrText: string): Promise<Extraction> {
  const saved = savedAnswer("ocrText", ocrText);
  if (saved) return extractionSchema.parse(saved.extraction);
  if (!isLive()) throw new ReadProblem("no-saved-answer");
  const messages: Message[] = [
    { role: "system", content: EXTRACTION_PROMPT },
    { role: "user", content: ocrText },
  ];
  const fields = await chat("extract", messages, fieldsSchema, 2000, { save: isTestLetter("ocrText", ocrText) });
  if (!isKycType(fields.docType.value)) return fields;
  return { ...fields, consequence: await extractConsequence(ocrText) };
}

// Speech to text is billed by the second. We can't measure a clip here, so we log the longest one it accepts.
const LISTEN_PRICE = (0.49 / 2) * GST;
const transcriptSchema = z.object({ transcript: z.string().nullable() });

/** What the user said, as text. Clips must be 30 seconds or shorter. Neither the clip nor the text is saved. */
export async function listen(audio: Uint8Array, mimeType: string, language: "en" | "hi"): Promise<string> {
  if (!isLive()) throw new ReadProblem("no-saved-answer");
  return paid("listen", LISTEN_PRICE, async () => {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: mimeType }), `answer.${mimeType.split("/")[1]}`);
    form.append("model", "saaras:v4");
    form.append("mode", "transcribe");
    form.append("language_code", `${language}-IN`);
    const { transcript } = transcriptSchema.parse(await call("/speech-to-text", { method: "POST", body: form }, { timeout: 20_000 }));
    return { value: (transcript ?? "").trim(), cost: LISTEN_PRICE };
  });
}

/** The words that covered the point, or null if nothing did. They must really be in the answer. Nothing is saved. */
export async function judgeAnswer(question: string, good: string, answer: string): Promise<string | null> {
  if (!isLive()) throw new ReadProblem("no-saved-answer");
  const messages: Message[] = [
    { role: "system", content: ANSWER_PROMPT },
    { role: "user", content: JSON.stringify({ clerkQuestion: question, goodAnswer: good, spokenAnswer: answer }) },
  ];
  const { verdict, quote } = await chat("practice", messages, answerSchema, 200);
  const plain = (text: string) => normalise(text).replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  return verdict === "does_it" && quote && plain(quote) !== "" && plain(answer).includes(plain(quote)) ? quote : null;
}

/** Splits between sentences into parts of about `limit` characters. A sentence is only cut when it is longer than `longest`. */
export function splitText(text: string, limit: number, longest = limit): string[] {
  const parts: string[] = [];
  for (const sentence of text.match(/[^.!?।]+[.!?।]*\s*|[.!?।]+\s*/g) ?? []) {
    if (parts.length && (parts[parts.length - 1] + sentence).trimEnd().length <= limit) parts[parts.length - 1] += sentence;
    else for (let i = 0; i < sentence.length; i += longest) parts.push(sentence.slice(i, i + longest));
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

const speechSchema = z.object({ audios: z.array(z.string().min(1)).min(1) });
const READERS: Record<AppLanguage, string> = {
  en: "simran_en_customer",
  hi: "simran_hi_assistant",
  bn: "roopa_bn_conversational",
  gu: "pooja_gu_customer",
  kn: "sahana_kn_customer",
  ml: "sreejith_ml_customer",
  mr: "ritu_mr_insurance",
  or: "ipsita_or_customer",
  pa: "jaspal_pa_banking",
  ta: "nila_ta_customer",
  te: "bindu_te_customer",
};
/** The clerk speaks only the two languages of the voice practice. */
const CLERK: Record<Language, string> = { en: "simran_en_customer", hi: "ishita_hi_banking" };
type Voice = "reader" | "clerk";

async function speakWith(job: string, model: string, price: number, text: string, language: AppLanguage, voice: Voice, options?: { base?: string; timeout: number }) {
  const speaker = voice === "clerk" && !isTranslated(language) ? CLERK[language] : READERS[language];
  const body = JSON.stringify({ model, text, language_code: sarvamCode(language), speaker, output_audio_codec: "mp3" });
  return paid(job, text.length * price, async () => {
    const { audios } = speechSchema.parse(
      await call("/text-to-speech", { method: "POST", headers: { "Content-Type": "application/json" }, body }, options),
    );
    return { value: Buffer.concat(audios.map((a) => Buffer.from(a, "base64"))), cost: text.length * price };
  });
}

/**
 * An MP3 of the text as base64. Uses Sarvam's latest TTS model when it's set up and quick enough, otherwise Bulbul v4 Flash.
 * The nine translated languages always use Bulbul, whose voices for them are in Sarvam's documentation.
 * Save only our own fixed lines, such as the clerk's. The text read aloud on the site comes from someone's letter.
 * The public site does this a set number of times a day. After that the phone's own voice reads aloud.
 */
export async function speak(text: string, language: AppLanguage, { latestTimeout = 4000, voice = "reader" as Voice, save = false, visitor = NOBODY } = {}): Promise<string> {
  if (!isLive()) throw new ReadProblem("no-saved-answer");
  if (onVercel()) await count("readAloud", visitor);
  const latest = process.env.SARVAM_TTS_BETA_MODEL;
  const key = sha256(`${voice === "reader" ? "" : `${voice}|`}${language}|${text}`);
  if (latest && !isTranslated(language)) {
    try {
      return await cached(save, `speech-latest-${key}`, async () => {
        const options = { base: process.env.SARVAM_TTS_BETA_URL || undefined, timeout: latestTimeout };
        const parts = await Promise.all(
          splitText(text, LATEST_SPEECH_PART, LATEST_SPEECH_LIMIT).map((part) => speakWith("speech-latest", latest, LATEST_SPEECH_PRICE, part, language, voice, options)),
        );
        return Buffer.concat(parts).toString("base64");
      });
    } catch (error) {
      console.error("latest voice failed, using the other one:", error instanceof ReadProblem ? error.code : "unknown");
    }
  }
  return cached(save, `speech-${key}`, async () => (await speakWith("speech", "bulbul:v4-flash", SPEECH_PRICE, text, language, voice)).toString("base64"));
}

const translatedSchema = z.object({ translated_text: z.string().trim().min(1) });

/**
 * One line of the app's own English, translated by Sarvam Translate. Only for scripts/translate.ts, which saves the lines as fixed files.
 * Nothing is ever translated for a visitor, so on the website this refuses.
 */
export async function translateLine(english: string, language: Translated, beforePaying = async () => {}): Promise<string> {
  if (onVercel() || !isLive()) throw new ReadProblem("no-saved-answer");
  const body = JSON.stringify({ input: english, source_language_code: "en-IN", target_language_code: sarvamCode(language), model: "sarvam-translate:v1" });
  const cost = english.length * TRANSLATE_PRICE;
  return cached(true, `translate-${sha256(body)}`, async () => {
    await beforePaying();
    return paid("translate", cost, async () => {
      const reply = translatedSchema.parse(await call("/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body }));
      return { value: reply.translated_text, cost };
    });
  });
}
