import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Written by the Checker. Tries to get past the daily limits on the live site by sending many requests at the same moment,
// and by making the counter fail. Nothing real is called or paid for: the counter and Sarvam are both stand-ins.
// The numbers come from CLAUDE.md, section 6, not from the code.
const PHOTOS = 40;
const PRACTICES = 15;
const READINGS = 20;
/** Six questions, and each may need a second try. */
const MOST_ANSWERS = 12;
const COUNTER = "https://counter.example";

type Failure = "unreachable" | "status 500" | "not JSON" | "empty" | "nothing in it" | "text instead of a number" | "quota used up" | "half an answer";
let failure: Failure | null;
let paid: string[];

const pause = () => new Promise((resolve) => setImmediate(resolve));
function badReply(kind: Failure, size: number): Response {
  if (kind === "unreachable") throw new TypeError("fetch failed");
  if (kind === "status 500") return new Response("{}", { status: 500 });
  if (kind === "not JSON") return new Response("<html>");
  const item = { "nothing in it": { result: null }, "text instead of a number": { result: "1" }, "quota used up": { error: "ERR max requests limit exceeded" }, "half an answer": { result: 1 }, empty: null }[kind];
  return Response.json(item ? Array(kind === "half an answer" ? size - 1 : size).fill(item) : []);
}

beforeEach(() => {
  failure = null;
  paid = [];
  const counts = new Map<string, number>();
  const settings = { VERCEL: "1", VERCEL_ENV: "production", SARVAM_API_KEY: "not-a-real-key", SARVAM_MODE: undefined, KV_REST_API_URL: COUNTER, KV_REST_API_TOKEN: "not-a-real-token" };
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  vi.spyOn(process, "cwd").mockReturnValue(mkdtempSync(path.join(tmpdir(), "nipta-check-")));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void) => (setImmediate(run), 0)) as unknown as typeof setTimeout);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    await pause();
    if (!url.startsWith(COUNTER)) {
      paid.push(new URL(url).pathname);
      if (url.endsWith("/parse")) return Response.json({ job_id: `job-${paid.length}` });
      if (url.endsWith("/status")) return Response.json({ status: "completed" });
      if (url.endsWith("/text-to-speech")) return Response.json({ audios: ["c291bmQ="] });
      if (url.endsWith("/results")) return Response.json({ documents: [{ pages: [{ blocks: [{ text: "Share your OTP to update KYC today", reading_order: 1 }] }] }] });
      return Response.json({ choices: [{ message: { content: JSON.stringify({ verdict: "does_it", quote: "passport" }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    }
    const commands = JSON.parse(init.body as string) as [string, string, number][];
    if (failure) return badReply(failure, commands.length);
    return Response.json(
      commands.map(([command, key, value]) => {
        if (command === "SET") return counts.set(key, value), { result: "OK" };
        if (command === "INCR" || command === "DECR") counts.set(key, (counts.get(key) ?? 0) + (command === "INCR" ? 1 : -1));
        return { result: command === "EXPIRE" ? 1 : (counts.get(key) ?? null) };
      }),
    );
  });
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const send = (fields: Record<string, string | Blob>) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return new Request("https://nipta.example/api", { method: "POST", body });
};
const atOnce = <T,>(times: number, run: (i: number) => Promise<T>) => Promise.all(Array.from({ length: times }, (_, i) => run(i)));
const count = <T,>(list: T[], value: T) => list.filter((item) => item === value).length;

async function photo(i: number): Promise<number> {
  const { POST } = await import("../../src/app/api/read/route");
  return (await POST(send({ photo: new File([Uint8Array.from([0xff, 0xd8, 0xff, i, i >> 8])], "letter.jpg") }))).status;
}
async function answer(practice?: string): Promise<{ status: number; practice: string | null }> {
  const { POST } = await import("../../src/app/api/practice/route");
  const response = await POST(send({ question: "id", language: "en", text: "My passport", ...(practice !== undefined && { practice }) }));
  return { status: response.status, practice: ((await response.json()) as { practice: string | null }).practice };
}

async function readAloud(text = "This letter is from Ambar Bank."): Promise<number> {
  const { POST } = await import("../../src/app/api/speak/route");
  return (await POST(new Request("https://nipta.example/api/speak", { method: "POST", body: JSON.stringify({ text, language: "en" }) }))).status;
}

it("pays for 40 photos when 150 arrive at the same moment", async () => {
  const replies = await atOnce(150, photo);
  expect([count(replies, 200), count(replies, 429)]).toEqual([PHOTOS, 150 - PHOTOS]);
  expect(count(paid, "/doc-ai/v1/job/parse")).toBe(PHOTOS);
});

it("starts 15 practices when 80 people press Start together, and none can be stretched past 12 answers", async () => {
  const started = (await atOnce(80, () => answer())).flatMap(({ practice }) => practice ?? []);
  expect(new Set(started).size).toBe(PRACTICES);
  await atOnce(PRACTICES * 30, (i) => answer(started[i % PRACTICES]));
  expect(paid).toHaveLength(PRACTICES * MOST_ANSWERS);
});

it("reads 20 letters aloud when 90 people ask together, and one use can't turn into many letters", async () => {
  const replies = await atOnce(90, () => readAloud());
  expect([count(replies, 200), count(replies, 429)]).toEqual([READINGS, 90 - READINGS]);
  expect(paid).toHaveLength(READINGS);
  expect(await readAloud("A long text. ".repeat(100))).toBe(400);
  // Each limit is its own, so readings can't use up the photos.
  expect(await photo(1)).toBe(200);
});

it.each(["6f1f3f5e-0d5c-4a55-9d0e-2f1d3a7b9c10", "00000000-0000-0000-0000-000000000000", "", "null", "photos:2026-12-28"])("a made-up practice number gets nothing: '%s'", async (number) => {
  expect((await answer(number)).status).toBeGreaterThanOrEqual(400);
  expect(paid).toEqual([]);
});

it.each<Failure>(["unreachable", "status 500", "not JSON", "empty", "nothing in it", "text instead of a number", "quota used up", "half an answer"])("counter fails (%s): that means the limit is reached, even halfway through a practice", async (kind) => {
  const { practice } = await answer();
  paid = [];
  failure = kind;
  expect(await atOnce(3, photo)).toEqual([429, 429, 429]);
  expect((await answer()).status).toBe(429);
  expect((await answer(practice!)).status).toBe(429);
  expect(await readAloud()).toBe(429);
  expect(paid).toEqual([]);
});
