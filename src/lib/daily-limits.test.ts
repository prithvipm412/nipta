import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sample from "../data/samples/01.json";
import { DAILY_LIMITS, TRIES_PER_PRACTICE } from "./daily-limits";

const sampleConsequence = sample.extraction.consequence.evidence.replace(/\s+/g, " ").trim();
const STORE = "https://counter.example";
const SAMPLE = readFileSync("public/samples/01-rekyc-advance-en.png");
const PHOTO = Uint8Array.from([0xff, 0xd8, 0xff, 1, 2, 3]);
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A stand-in for Upstash, and for Sarvam. Every paid call is written down. */
function fakeServices({ counter = "works" as "works" | "down" | "refuses" | "nonsense" | "error", latestVoice = "works" as "works" | "fails" } = {}) {
  const data = new Map<string, number>();
  const expiry = new Map<string, number>();
  const paid: string[] = [];
  const run = ([command, key, value, , seconds]: [string, string, number, string, number]) => {
    if (command === "INCR") data.set(key, (data.get(key) ?? 0) + 1);
    if (command === "DECR") data.set(key, (data.get(key) ?? 0) - 1);
    if (command === "EXPIRE") return { result: expiry.set(key, value) ? 1 : 0 };
    if (command === "SET") return data.set(key, value), expiry.set(key, seconds), { result: "OK" };
    return { result: command === "GET" ? (data.has(key) ? String(data.get(key)) : null) : data.get(key) };
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.startsWith(STORE)) {
      if (counter === "down") throw new TypeError(`cannot reach ${STORE} with secret-token`);
      if (counter === "refuses") return reply({ error: "WRONGPASS" }, 401);
      if (counter === "nonsense") return reply({ hello: 1 });
      if (counter === "error") return reply([{ error: "ERR" }, { error: "ERR" }]);
      return reply(JSON.parse(init.body as string).map(run));
    }
    paid.push(new URL(url).pathname);
    if (url.endsWith("/parse")) return reply({ job_id: "job" });
    if (url.endsWith("/status")) return reply({ status: "completed" });
    if (url.endsWith("/results")) return reply({ documents: [{ pages: [{ blocks: [{ text: "Share your OTP to update KYC today", reading_order: 1 }] }] }] });
    if (url.endsWith("/text-to-speech")) return JSON.parse(init.body as string).model === "latest-model" && latestVoice === "fails" ? reply({}, 503) : reply({ audios: [Buffer.from("sound").toString("base64")] });
    if (url.endsWith("/speech-to-text")) return reply({ transcript: "My passport" });
    return reply({ choices: [{ message: { content: JSON.stringify({ verdict: "does_it", quote: "passport" }) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  });
  return { data, expiry, paid };
}

let folder: string;
const post = (fields: Record<string, string | Blob>) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return new Request("https://nipta.example/api", { method: "POST", body });
};
const readPhoto = async (photo: Uint8Array = PHOTO) => {
  const { POST } = await import("../app/api/read/route");
  return POST(post({ photo: new File([new Uint8Array(photo)], "letter") }));
};
const answer = async (practice?: string) => {
  const { POST } = await import("../app/api/practice/route");
  const response = await POST(post({ question: "id", language: "en", text: "My passport", ...(practice && { practice }) }));
  return { status: response.status, ...((await response.json()) as { practice: string | null; problem?: string; heard?: string }) };
};
const canPractise = async () => ((await (await (await import("../app/api/practice/route")).GET()).json()) as { listening: boolean }).listening;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "nipta-"));
  vi.spyOn(process, "cwd").mockReturnValue(folder);
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("SARVAM_API_KEY", "sarvam-secret");
  vi.stubEnv("SARVAM_MODE", undefined);
  vi.stubEnv("KV_REST_API_URL", STORE);
  vi.stubEnv("KV_REST_API_TOKEN", "secret-token");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void) => (run(), 0)) as unknown as typeof setTimeout);
  vi.resetModules();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("uses the limits from the plan", () => expect(DAILY_LIMITS).toEqual({ photos: 40, practices: 15, readAloud: 20 }));

describe("photos on the live site", () => {
  it("reads 40 a day, then pays for nothing more", async () => {
    const { paid } = fakeServices();
    for (let i = 0; i < 40; i++) expect((await readPhoto()).status).toBe(200);
    const before = paid.length;
    expect(before).toBeGreaterThanOrEqual(40);
    const refused = await readPhoto();
    expect(refused.status).toBe(429);
    expect(((await refused.json()) as { message: string }).message).toContain("sample letter");
    expect(paid).toHaveLength(before);
  });
  it("starts again the next day, by the clock in India", async () => {
    const { data, expiry } = fakeServices();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T18:29:00Z") });
    await readPhoto();
    vi.setSystemTime(new Date("2026-12-28T18:31:00Z"));
    await readPhoto();
    expect([...data]).toEqual([["nipta:photos:2026-12-28", 1], ["nipta:photos:2026-12-29", 1]]);
    expect(Math.min(...expiry.values())).toBeGreaterThan(24 * 3600);
  });
  it("always answers the sample letter, without counting or paying", async () => {
    const { data, paid } = fakeServices({ counter: "down" });
    const response = await readPhoto(SAMPLE);
    expect(await response.json()).toMatchObject({ reading: { deadline: "2027-01-31", scamResult: "no-signs" } });
    expect([...data, ...paid]).toEqual([]);
  });
});

describe("voice practice on the live site", () => {
  it("allows 15 a day, and a practice that has started can finish", async () => {
    const { paid } = fakeServices();
    const ids = [];
    for (let i = 0; i < 15; i++) ids.push((await answer()).practice!);
    expect(new Set(ids).size).toBe(15);
    expect(await canPractise()).toBe(false);
    const before = paid.length;
    expect(await answer()).toMatchObject({ status: 429, problem: "daily-limit", practice: null });
    expect(paid).toHaveLength(before);
    expect(await answer(ids[14])).toMatchObject({ status: 200, heard: "My passport", practice: ids[14] });
  });
  it("counts one practice once, and stops it after 12 tries", async () => {
    const { data, paid } = fakeServices();
    const { practice } = await answer();
    for (let i = 1; i < TRIES_PER_PRACTICE; i++) expect((await answer(practice!)).status).toBe(200);
    expect([...data.entries()].find(([key]) => key.startsWith("nipta:voice-practices:"))?.[1]).toBe(1);
    const before = paid.length;
    expect((await answer(practice!)).status).toBe(429);
    expect(paid).toHaveLength(before);
    expect(await canPractise()).toBe(true);
  });
  it("refuses a made-up practice number, which is forgotten within the hour", async () => {
    const { expiry, paid } = fakeServices();
    expect((await answer("6f1f3f5e-0d5c-4a55-9d0e-2f1d3a7b9c10")).status).toBe(429);
    expect((await answer("../../photos")).status).toBe(400);
    expect(paid).toEqual([]);
    expect([...expiry.values()]).toEqual([3600]);
  });
});

describe("when the counter can't be reached", () => {
  it.each(["down", "refuses", "nonsense", "error", "not set up"] as const)("%s: treats it as the limit, and pays for nothing", async (counter) => {
    if (counter === "not set up") vi.stubEnv("KV_REST_API_TOKEN", undefined);
    const { paid } = fakeServices({ counter: counter === "not set up" ? "works" : counter });
    expect((await readPhoto()).status).toBe(429);
    expect((await answer()).status).toBe(429);
    expect(await canPractise()).toBe(false);
    expect(paid).toEqual([]);
  });
  it("never logs the store's address or any key", async () => {
    fakeServices({ counter: "down" });
    await readPhoto();
    const logged = JSON.stringify([...vi.mocked(console.error).mock.calls, ...vi.mocked(console.log).mock.calls]);
    expect(logged).toContain("counter not reached");
    expect(logged).not.toMatch(/secret|counter\.example/);
  });
});

describe("reading a real letter aloud on the live site", () => {
  const readAloud = async (text = "This letter is from Ambar Bank.") => {
    const { POST } = await import("../app/api/speak/route");
    const response = await POST(new Request("https://nipta.example/api/speak", { method: "POST", body: JSON.stringify({ text, language: "en" }) }));
    return { status: response.status, ...((await response.json()) as { audio?: string }) };
  };
  it("does it 20 times a day, then pays for nothing and leaves it to the phone", async () => {
    const { paid } = fakeServices();
    for (let i = 0; i < 20; i++) expect((await readAloud()).audio).toMatch(/^data:audio/);
    expect(paid).toHaveLength(20);
    expect(await readAloud()).toMatchObject({ status: 429, message: "No voice available" });
    expect(paid).toHaveLength(20);
    expect((await readPhoto()).status).toBe(200);
  });
  it("plays the sample letter's saved voice without counting", async () => {
    const { data, paid } = fakeServices({ counter: "down" });
    const { explain } = await import("./explain");
    const { text } = explain({ sender: "Kesari Bank Ltd, Pune Camp Branch", deadline: "2027-01-31", docType: "rekyc_advance_notice", consequence: sampleConsequence, isJoint: false }, "en");
    expect((await readAloud(text)).audio).toBe("/audio/01-explanation-en.mp3");
    expect([...data, ...paid]).toEqual([]);
  });
  it("counts once when the latest voice fails and the other one takes over", async () => {
    vi.stubEnv("SARVAM_TTS_BETA_MODEL", "latest-model");
    const { data, paid } = fakeServices({ latestVoice: "fails" });
    expect((await readAloud()).audio).toMatch(/^data:audio/);
    expect(paid).toEqual(["/text-to-speech", "/text-to-speech"]);
    expect([...data.values()]).toEqual([1]);
  });
  it.each(["down", "refuses", "nonsense"] as const)("counter %s: leaves it to the phone", async (counter) => {
    const { paid } = fakeServices({ counter });
    expect((await readAloud()).status).toBe(429);
    expect(paid).toEqual([]);
  });
});

it("keeps nothing on disk, and logs only the kind of job and its cost", async () => {
  const { data } = fakeServices();
  await readPhoto();
  await answer();
  expect(readdirSync(folder)).toEqual([]);
  const logged = JSON.stringify(vi.mocked(console.log).mock.calls);
  expect(logged).toContain("sarvam parse: about ₹0.59");
  expect(logged).not.toMatch(/otp|passport/i);
  for (const key of data.keys()) expect(key).toMatch(/^nipta:(?:(?:photos|voice-practices|read-aloud):\d{4}-\d{2}-\d{2}|practice:[0-9a-f-]{36})$/);
});

it.each([{ VERCEL_ENV: "preview" }, { SARVAM_API_KEY: "" }, { SARVAM_MODE: "replay" }])("a test copy of the site pays for nothing: %o", async (settings) => {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  const { paid, data } = fakeServices();
  expect((await readPhoto()).status).toBe(503);
  expect((await answer()).status).toBe(503);
  expect((await readPhoto(SAMPLE)).status).toBe(200);
  expect([...paid, ...data]).toEqual([]);
});
