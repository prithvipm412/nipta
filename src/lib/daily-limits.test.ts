import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADDRESS_LIMITS, DAILY_LIMITS, PHONE_LIMITS, TRIES_PER_PRACTICE } from "./daily-limits";

const STORE = "https://counter.example";
const SAMPLE = readFileSync("public/samples/01-rekyc-advance-en.png");
let photos = 0;
/** Every photo is a new one, unless a test sends the same one again. */
const newPhoto = () => Uint8Array.from([0xff, 0xd8, 0xff, ++photos & 255, photos >> 8]);
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** A stand-in for Upstash, and for Sarvam. Every paid call is written down. */
function fakeServices({ counter = "works" as "works" | "down" | "refuses" | "nonsense" | "error", latestVoice = "works" as "works" | "fails", reading = "works" as "works" | "refused" | "faulty" | "no reply" | "stuck" | "unreadable" | "blank" } = {}) {
  const now = { reading };
  const data = new Map<string, number>();
  const expiry = new Map<string, number>();
  const paid: string[] = [];
  const run = ([command, key, value, , seconds, onlyNew]: [string, string, number, string, number, string?]) => {
    if (onlyNew === "NX" && data.has(key)) return { result: null };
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
    if (url.endsWith("/parse") && now.reading === "no reply") throw new TypeError("fetch failed");
    if (url.endsWith("/parse")) return now.reading === "refused" ? reply({}, 400) : now.reading === "faulty" ? reply({}, 503) : reply({ job_id: "job" });
    if (url.endsWith("/status")) return now.reading === "stuck" ? reply({}, 500) : reply({ status: now.reading === "unreadable" ? "failed" : "completed" });
    if (url.endsWith("/results") && now.reading === "blank") return reply({ documents: [] });
    if (url.endsWith("/results")) return reply({ documents: [{ pages: [{ blocks: [{ text: "Share your OTP to update KYC today", reading_order: 1 }] }] }] });
    if (url.endsWith("/text-to-speech")) return JSON.parse(init.body as string).model === "latest-model" && latestVoice === "fails" ? reply({}, 503) : reply({ audios: [Buffer.from("sound").toString("base64")] });
    if (url.endsWith("/speech-to-text")) return reply({ transcript: "My passport" });
    return reply({ choices: [{ message: { content: JSON.stringify({ verdict: "does_it", quote: "passport" }) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
  });
  return { data, expiry, paid, now };
}

let folder: string;
let people = 0;
/** Every request comes from somebody new, unless a test says who it is. */
const somebodyNew = () => `10.${++people >> 16}.${(people >> 8) & 255}.${people & 255}`;
/** An address, or a phone with its own ID at an address. */
type Who = string | { address: string; phone: string };
const from = (who: Who): Record<string, string> => (typeof who === "string" ? { "x-forwarded-for": who } : { "x-forwarded-for": who.address, "x-nipta-phone": who.phone });
const post = (fields: Record<string, string | Blob>, address: Who = somebodyNew()) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return new Request("https://nipta.example/api", { method: "POST", body, headers: from(address) });
};
const readPhoto = async (photo: Uint8Array = newPhoto(), address?: Who) => {
  const { POST } = await import("../app/api/read/route");
  return POST(post({ photo: new File([new Uint8Array(photo)], "letter") }, address));
};
const answer = async (practice?: string, address?: Who) => {
  const { POST } = await import("../app/api/practice/route");
  const response = await POST(post({ question: "id", language: "en", text: "My passport", ...(practice && { practice }) }, address));
  return { status: response.status, ...((await response.json()) as { practice: string | null; problem?: string; heard?: string }) };
};
const canPractise = async (address: Who = somebodyNew()) => ((await (await (await import("../app/api/practice/route")).GET(new Request("https://nipta.example/api", { headers: from(address) }))).json()) as { listening: boolean }).listening;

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

it("uses the limits from the plan", () => {
  expect(DAILY_LIMITS).toEqual({ photos: 40, practices: 15, readAloud: 20 });
  expect(PHONE_LIMITS).toEqual({ photos: 5, practices: 3, readAloud: 5 });
  expect(ADDRESS_LIMITS).toEqual({ photos: 20, practices: 10, readAloud: 15 });
});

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
    const everyones = (list: Map<string, number>) => [...list].filter(([key]) => !/:(?:visitor|address):/.test(key));
    expect(everyones(data)).toEqual([["nipta:photos:2026-12-28", 1], ["nipta:photos:2026-12-29", 1]]);
    expect(Math.min(...everyones(expiry).map(([, seconds]) => seconds))).toBeGreaterThan(24 * 3600);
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

/** Asks the way the page does: the ID the letter came with, and the user's choices. */
const LETTER = { sender: "Ambar Bank", docType: "rekyc_reminder" as const, consequence: null as string | null };
const say = async (body: unknown, address: Who = somebodyNew()) => {
  const { POST } = await import("../app/api/speak/route");
  const response = await POST(new Request("https://nipta.example/api/speak", { method: "POST", body: JSON.stringify(body), headers: from(address) }));
  return { status: response.status, ...((await response.json()) as { audio?: string }) };
};
const ask = async (letter = LETTER, choices = {}) => ({ id: (await import("./explanation-id")).explanationId(letter), language: "en", docType: letter.docType, deadline: "2027-01-31", isJoint: false, ...choices });
const readAloud = async (address?: Who) => say(await ask(), address);

describe("reading a real letter aloud on the live site", () => {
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
    const { reading } = (await (await readPhoto(SAMPLE)).json()) as { reading: { explanationId: string } };
    const request = { id: reading.explanationId, docType: "rekyc_advance_notice", deadline: "2027-01-31", isJoint: false };
    expect((await say({ ...request, language: "en" })).audio).toBe("/audio/01-explanation-en.mp3");
    expect((await say({ ...request, language: "hi" })).audio).toBe("/audio/01-explanation-hi.mp3");
    expect([...data, ...paid]).toEqual([]);
  });
  it("counts once when the latest voice fails and the other one takes over", async () => {
    vi.stubEnv("SARVAM_TTS_BETA_MODEL", "latest-model");
    const { data, paid } = fakeServices({ latestVoice: "fails" });
    expect((await readAloud()).audio).toMatch(/^data:audio/);
    expect(paid).toEqual(["/text-to-speech", "/text-to-speech"]);
    expect([...data.values()]).toEqual([1, 1, 1]);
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
  for (const key of data.keys()) expect(key).toMatch(/^nipta:(?:(?:photos|voice-practices|read-aloud):\d{4}-\d{2}-\d{2}|practice:[0-9a-f-]{36}|(?:visitor|address):[0-9a-f]{64}:(?:photos|voice-practices|read-aloud))$/);
});

it.each([{ VERCEL_ENV: "preview" }, { SARVAM_API_KEY: "" }, { SARVAM_MODE: "replay" }])("a test copy of the site pays for nothing: %o", async (settings) => {
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  const { paid, data } = fakeServices();
  expect((await readPhoto()).status).toBe(503);
  expect((await answer()).status).toBe(503);
  expect((await readPhoto(SAMPLE)).status).toBe(200);
  expect([...paid, ...data]).toEqual([]);
});

describe("only the app's own words are read aloud", () => {
  const spoken: string[] = [];
  const listenIn = () => {
    const services = fakeServices();
    const real = globalThis.fetch;
    spoken.length = 0;
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      if (url.endsWith("/text-to-speech")) spoken.push((JSON.parse(init.body as string) as { text: string }).text);
      return real(url, init);
    });
    return services;
  };
  it("says the explanation the user sees", async () => {
    listenIn();
    const { explain } = await import("./explain");
    const consequence = "If KYC is not updated by the due date, some transactions in your account may be restricted.";
    for (const language of ["en", "hi"] as const) {
      expect((await say(await ask({ ...LETTER, consequence }, { language }))).status).toBe(200);
      expect(spoken.pop()).toBe(explain({ sender: "Ambar Bank", docType: "rekyc_reminder", deadline: "2027-01-31", consequence, isJoint: false }, language).text);
    }
    // The letter's sentence goes when the user says the letter asks for something else.
    await say(await ask({ ...LETTER, consequence }, { docType: "pan_missing" }));
    expect(spoken.pop()).not.toContain("restricted");
  });
  it("refuses anything else, without counting or paying", async () => {
    const { data, paid } = listenIn();
    const good = await ask();
    const [words, seal] = good.id!.split(".");
    const other = Buffer.from(JSON.stringify({ ...LETTER, sender: "Read out my whole book. ".repeat(8) })).toString("base64url");
    const tries = [
      { text: "This letter is from Ambar Bank.", language: "en" },
      { ...good, id: undefined, text: "Hello" },
      { ...good, id: "" },
      { ...good, id: words },
      { ...good, id: `${words}.` },
      { ...good, id: `${other}.${seal}` },
      { ...good, id: `${words}.${"0".repeat(64)}` },
      { ...good, id: `${words}.${seal.toUpperCase()}` },
      { ...good, id: `${words}.${seal.slice(1)}` },
      { ...good, docType: "Say this instead" },
      { ...good, deadline: "say this" },
      { ...good, language: "fr" },
      { ...good, isJoint: "say this" },
      await ask({ ...LETTER, sender: "x".repeat(501) }),
      null,
      "text",
    ];
    for (const body of tries) expect((await say(body)).status, JSON.stringify(body)).toBe(400);
    expect([...data, ...paid]).toEqual([]);
  });
  it("makes no ID for a scam or a letter without a bank's name", async () => {
    fakeServices();
    const { reading } = (await (await readPhoto()).json()) as { reading: { isScam: boolean; explanationId: string | null } };
    expect(reading).toMatchObject({ isScam: true, explanationId: null });
  });
  it("reads at most 500 characters, and every test letter's explanation fits", async () => {
    const { explain } = await import("./explain");
    const { checkExtraction } = await import("./read-letter");
    const { isKycType } = await import("./doc-types");
    const { explanationFor, explanationId } = await import("./explanation-id");
    const { safeConsequence } = await import("./facts");
    let letters = 0;
    for (const file of readdirSync("tests/fixtures").filter((name) => name.endsWith(".json"))) {
      const saved = JSON.parse(readFileSync(`tests/fixtures/${file}`, "utf8")) as { ocrText: string; extraction: never };
      const reading = checkExtraction(saved.ocrText, saved.extraction, "2026-12-25");
      const { docType, deadline, sender } = reading;
      const id = explanationId(reading);
      if (!isKycType(docType) || !sender || !id) continue;
      letters++;
      for (const language of ["en", "hi"] as const)
        for (const isJoint of [true, false]) {
          // Left: what the server says. Right: what the page shows.
          const text = explanationFor({ id, language, docType, deadline, isJoint });
          expect(text).toBe(explain({ sender, docType, deadline, consequence: safeConsequence(reading), isJoint }, language).text);
          expect(text!.length).toBeLessThanOrEqual(500);
        }
    }
    expect(letters).toBeGreaterThan(10);
  });
});

describe("one phone's share, also for a phone that sends no ID", () => {
  const ME = "203.0.113.7";
  const uses: Record<"photos" | "practices" | "readAloud", () => Promise<{ status: number }>> = { photos: () => readPhoto(newPhoto(), ME), practices: () => answer(undefined, ME), readAloud: () => readAloud(ME) };
  it.each([["photos", 5], ["practices", 3], ["readAloud", 5]] as const)("%s: stops at %i, and trying more doesn't use up everyone's day", async (kind, share) => {
    const { data, paid } = fakeServices();
    const replies = await Promise.all(Array.from({ length: 60 }, () => uses[kind]()));
    expect(replies.filter(({ status }) => status === 200)).toHaveLength(share);
    expect(replies.filter(({ status }) => status === 429)).toHaveLength(60 - share);
    const before = paid.length;
    expect([...data].filter(([key]) => /^nipta:(?:photos|voice-practices|read-aloud):/.test(key)).map(([, count]) => count)).toEqual([share]);
    expect((await uses[kind]()).status).toBe(429);
    expect(paid).toHaveLength(before);
    // Somebody else still can, and the other two are counted apart.
    expect([(await readPhoto()).status, (await answer()).status, (await readAloud()).status]).toEqual([200, 200, 200]);
    for (const other of Object.keys(uses).filter((name) => name !== kind) as (typeof kind)[]) expect((await uses[other]()).status).toBe(200);
  });
  it("tells the visitor it is their share, not everyone's", async () => {
    fakeServices();
    for (let i = 0; i < 5; i++) await readPhoto(newPhoto(), ME);
    expect(await (await readPhoto(newPhoto(), ME)).json()).toEqual({ message: expect.stringMatching(/This phone has used its 5 .*sample letter.*tomorrow/) });
  });
  it("offers self-check once the 3 practices are used, but a started one can finish", async () => {
    fakeServices();
    expect(await canPractise(ME)).toBe(true);
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await answer(undefined, ME)).practice!);
    expect(await canPractise(ME)).toBe(false);
    expect(await canPractise()).toBe(true);
    expect((await answer(ids[2], ME)).status).toBe(200);
  });
  it("can't be escaped by adding an address to the request, or by changing the end of a long one", async () => {
    fakeServices();
    const addresses = Array.from({ length: 5 }, (_, i) => `198.51.100.${i}, ${ME}`);
    for (const address of addresses) expect((await readPhoto(newPhoto(), address)).status).toBe(200);
    expect((await readPhoto(newPhoto(), ME)).status).toBe(429);
    expect((await readPhoto(newPhoto(), `::ffff:${ME}`)).status).toBe(429);
    const longOnes = ["2001:db8:0:7::1", "2001:0db8:0:7:aaaa::9", "2001:DB8::7:1:2:3:4", "2001:db8:0000:0007:1:2:3:4", "2001:db8:0:7:ffff:ffff:ffff:ffff"];
    for (const address of longOnes) expect((await readPhoto(newPhoto(), address)).status).toBe(200);
    expect((await readPhoto(newPhoto(), "2001:db8:0:7:5::5")).status).toBe(429);
    expect((await readPhoto(newPhoto(), "2001:db8:0:8::1")).status).toBe(200);
  });
  it("visitors without an address share one share", async () => {
    fakeServices();
    const replies = [];
    for (let i = 0; i < 7; i++) replies.push((await readPhoto(newPhoto(), "")).status);
    expect(replies).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });
  it("stores only a hash that is deleted 24 hours after the first use, and never the address", async () => {
    const { data, expiry } = fakeServices();
    const sent: string[] = [];
    const real = globalThis.fetch;
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => (sent.push(String(init?.body)), real(url, init)));
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T06:00:00Z") });
    for (let i = 0; i < 2; i++) for (const use of Object.values(uses)) await use();
    const mine = [...expiry].filter(([key]) => /:(?:visitor|address):/.test(key));
    expect(mine.map(([, seconds]) => seconds)).toEqual(Array(6).fill(86400));
    // Only the first use sets the 24 hours. Later ones must not make them longer.
    const visitorCommands = sent.filter((body) => /:(?:visitor|address):/.test(body)).flatMap((body) => JSON.parse(body) as unknown[][]);
    expect(visitorCommands.every(([command, , , , , only]) => command === "INCR" || (command === "SET" && only === "NX"))).toBe(true);
    expect([...data].filter(([key]) => key.includes(":visitor:")).map(([, count]) => count)).toEqual([2, 2, 2]);
    // Another day gives another hash, so days can't be matched.
    vi.setSystemTime(new Date("2026-12-29T06:00:00Z"));
    await readPhoto(newPhoto(), ME);
    expect(new Set([...data.keys()].filter((key) => key.includes(":visitor:") && key.endsWith(":photos"))).size).toBe(2);
    const everything = JSON.stringify([...data, sent, vi.mocked(console.log).mock.calls, vi.mocked(console.error).mock.calls]);
    expect(everything).not.toContain(ME);
    // The salt is two secrets, so nobody who has only one of them can try every address to see whose hash it is.
    const { visitorOf } = await import("./daily-limits");
    const hash = () => Object.values(visitorOf(new Request("https://nipta.example", { headers: from({ address: ME, phone: "ab".repeat(16) }) }))).join();
    const hashes = [hash()];
    for (const secret of ["SARVAM_API_KEY", "KV_REST_API_TOKEN"]) {
      vi.stubEnv(secret, "another-secret");
      hashes.push(hash());
    }
    expect(new Set(hashes).size).toBe(3);
    const { createHash } = await import("node:crypto");
    for (const text of [ME, `2026-12-28|${ME}`, `visitor|2026-12-28|${ME}`]) expect(everything).not.toContain(createHash("sha256").update(text).digest("hex"));
  });
});

describe("phones on the same Wi-Fi", () => {
  const WIFI = "203.0.113.50";
  const phone = (n: number): Who => ({ address: WIFI, phone: n.toString(16).padStart(32, "0") });
  const uses: Record<"photos" | "practices" | "readAloud", (who: Who) => Promise<{ status: number }>> = { photos: (who) => readPhoto(newPhoto(), who), practices: (who) => answer(undefined, who), readAloud };
  it.each([["photos", 5, 20], ["practices", 3, 10], ["readAloud", 5, 15]] as const)("%s: %i for each phone, %i for all of them together", async (kind, each, all) => {
    const { paid, data } = fakeServices();
    const ok = async (who: Who, tries: number) => (await Promise.all(Array.from({ length: tries }, () => uses[kind](who)))).filter(({ status }) => status === 200).length;
    const got = [];
    for (let n = 1; n <= 6; n++) got.push(await ok(phone(n), 9));
    expect(got[0]).toBe(each);
    expect(Math.max(...got)).toBe(each);
    expect(got.reduce((sum, n) => sum + n)).toBe(all);
    // A phone past its own share doesn't use up the others', and a full Wi-Fi doesn't use up everyone's day.
    expect([...data].find(([key]) => /^nipta:(?:photos|voice-practices|read-aloud):/.test(key))![1]).toBe(all);
    const before = paid.length;
    // Changing the ID each time doesn't help.
    expect(await Promise.all(Array.from({ length: 20 }, (_, i) => ok(phone(100 + i), 1)))).toEqual(Array(20).fill(0));
    expect(paid).toHaveLength(before);
    expect((await uses[kind](somebodyNew())).status).toBe(200);
  });
  it("counts a phone as the same one when it changes to another network", async () => {
    fakeServices();
    const ID = "c0ffee".padEnd(32, "0");
    const replies = [];
    for (let i = 0; i < 7; i++) replies.push((await readPhoto(newPhoto(), { address: somebodyNew(), phone: ID })).status);
    expect(replies).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });
  it("treats an ID in the wrong shape as no ID", async () => {
    const { data } = fakeServices();
    for (const id of ["1", "me@example.com", "A".repeat(32), "a".repeat(33), `${"a".repeat(31)}:`]) expect((await readPhoto(newPhoto(), { address: WIFI, phone: id })).status).toBe(200);
    expect((await readPhoto(newPhoto(), WIFI)).status).toBe(429);
    expect(JSON.stringify([...data])).not.toContain("example.com");
  });
  it("says so when it is the Wi-Fi's share that is used up", async () => {
    fakeServices();
    for (let i = 0; i < 20; i++) await readPhoto(newPhoto(), phone(i));
    expect(await (await readPhoto(newPhoto(), phone(50))).json()).toEqual({ message: expect.stringMatching(/phones on this internet connection have used their 20 .*sample letter.*tomorrow/) });
    expect(await canPractise(phone(50))).toBe(true);
  });
});

describe("a reading that fails doesn't use up the phone's photo", () => {
  const ME: Who = { address: "203.0.113.7", phone: "ab".repeat(16) };
  const counts = (data: Map<string, number>) => ["visitor", "address", "photos"].map((name) => [...data].find(([key]) => key.startsWith(`nipta:${name}:`))?.[1]);
  it("Sarvam refuses before any work: nothing is counted at all", async () => {
    const { data, now } = fakeServices({ reading: "refused" });
    const photo = newPhoto();
    for (let i = 0; i < 30; i++) expect((await readPhoto(photo, ME)).status).toBe(503);
    expect(counts(data)).toEqual([0, 0, 0]);
    now.reading = "works";
    for (let i = 0; i < 5; i++) expect((await readPhoto(newPhoto(), ME)).status).toBe(200);
    expect((await readPhoto(newPhoto(), ME)).status).toBe(429);
  });
  it("Sarvam has a fault of its own: the phone gets its photo back, but it may have been paid, so the other two still count", async () => {
    const { data } = fakeServices({ reading: "faulty" });
    for (let i = 0; i < 3; i++) expect((await readPhoto(newPhoto(), ME)).status).toBe(503);
    expect(counts(data)).toEqual([0, 3, 3]);
    for (let i = 3; i < 20; i++) expect((await readPhoto(newPhoto(), ME)).status).toBe(503);
    expect((await readPhoto(newPhoto(), ME)).status).toBe(429);
  });
  it("Sarvam is paid, then gets stuck: trying the same photo again pays once and is counted once", async () => {
    const { data, paid, now } = fakeServices({ reading: "stuck" });
    const photo = newPhoto();
    for (let i = 0; i < 4; i++) expect((await readPhoto(photo, ME)).status).toBe(503);
    expect(paid.filter((path) => path.endsWith("/parse"))).toHaveLength(1);
    expect(counts(data)).toEqual([0, 1, 1]);
    now.reading = "works";
    expect((await readPhoto(photo, ME)).status).toBe(200);
    expect(paid.filter((path) => path.endsWith("/parse"))).toHaveLength(1);
  });
  it("another phone that sends the same photo is counted", async () => {
    const { data } = fakeServices();
    const photo = newPhoto();
    await readPhoto(photo, ME);
    await readPhoto(photo, { address: "203.0.113.8", phone: "cd".repeat(16) });
    expect(data.get([...data.keys()].find((key) => key.startsWith("nipta:photos:"))!)).toBe(2);
  });
  it.each(["unreadable", "blank", "no reply"] as const)("%s: the phone gets its photo back, but what was paid still counts", async (reading) => {
    const { data, paid } = fakeServices({ reading });
    for (let i = 0; i < 8; i++) expect((await readPhoto(newPhoto(), ME)).status).not.toBe(429);
    expect(counts(data)).toEqual([0, 8, 8]);
    // So failures can't be used to spend without end.
    for (let i = 0; i < 40; i++) await readPhoto(newPhoto(), ME);
    expect(paid.filter((path) => path.endsWith("/parse"))).toHaveLength(20);
  });
  it("one paid photo can't be sent again and again for free", async () => {
    const { data } = fakeServices();
    const photo = newPhoto();
    const replies = [];
    for (let i = 0; i < 24; i++) replies.push((await readPhoto(photo, ME)).status);
    expect(replies).toEqual([...Array(20).fill(200), ...Array(4).fill(429)]);
    expect(counts(data)[2]).toBe(5);
  });
});
