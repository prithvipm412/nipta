import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Written by the Checker. Tries to get past the daily limits on the live site by sending many requests at the same moment,
// by making the counter fail, by pretending to be many phones, by sending photos that can't be read, and by faking a letter's ID. Nothing real is called or paid for: the counter and Sarvam are both stand-ins.
// The numbers come from CLAUDE.md, section 6, not from the code.
const PHOTOS = 40;
const PRACTICES = 15;
const READINGS = 20;
/** One phone's share of those, and the most for all phones on one internet address. */
const MINE = { photos: 5, practices: 3, readings: 5 };
const ONE_ADDRESS = { photos: 20, practices: 10, readings: 15 };
/** How often a phone may try its own paid photo again without being counted. */
const FREE_TRIES = 3;
/** Six questions, and each may need a second try. */
const MOST_ANSWERS = 12;
const COUNTER = "https://counter.example";

type Failure = "unreachable" | "status 500" | "not JSON" | "empty" | "nothing in it" | "text instead of a number" | "quota used up" | "half an answer";
let failure: Failure | null;
/** When set, the counter fails only for commands that contain these words. */
let failsOnlyFor: string | null;
let paid: string[];
/** Everything sent to Sarvam's voice. */
let spoken: string[];
/** Everything the counter store was told, and how long it keeps each count. */
let told: string[];
let kept: Map<string, number | null>;
let counts: Map<string, number>;
/** What Sarvam makes of a photo. Only "refused" is sure to cost nothing. */
type Reader = "a scam" | "a blank page" | "unreadable" | "refused" | "a fault at Sarvam" | "no answer" | "later steps fail";
let reader: Reader;
/** Deletes every count while the photo is being read, as happens when 24 hours are over just then. */
let forgetsDuringReading: boolean;

const PAGES: Partial<Record<Reader, string>> = { "a blank page": "", "later steps fail": "Kesari Bank Ltd, Pune. Your KYC is due on or before 31 January 2027. Please visit any branch." };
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
  failsOnlyFor = null;
  paid = [];
  spoken = [];
  told = [];
  kept = new Map();
  counts = new Map();
  reader = "a scam";
  forgetsDuringReading = false;
  const settings = { VERCEL: "1", VERCEL_ENV: "production", SARVAM_API_KEY: "not-a-real-key", SARVAM_MODE: undefined, KV_REST_API_URL: COUNTER, KV_REST_API_TOKEN: "not-a-real-token" };
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  vi.spyOn(process, "cwd").mockReturnValue(mkdtempSync(path.join(tmpdir(), "nipta-check-")));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void) => (setImmediate(run), 0)) as unknown as typeof setTimeout);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    await pause();
    if (!url.startsWith(COUNTER)) {
      if (url.endsWith("/parse") && reader === "refused") return new Response("{}", { status: 400 });
      paid.push(new URL(url).pathname);
      if (url.endsWith("/parse") && reader === "a fault at Sarvam") return new Response("{}", { status: 500 });
      if (url.endsWith("/parse") && reader === "no answer") throw new TypeError("fetch failed");
      if (url.endsWith("/status") && reader === "unreadable") return Response.json({ status: "failed" });
      if (url.endsWith("/chat/completions") && reader === "later steps fail") return new Response("{}", { status: 500 });
      if (url.endsWith("/parse")) return Response.json({ job_id: `job-${paid.length}` });
      if (url.endsWith("/status")) return Response.json({ status: "completed" });
      if (url.endsWith("/text-to-speech")) spoken.push((JSON.parse(init.body as string) as { text: string }).text);
      if (url.endsWith("/text-to-speech")) return Response.json({ audios: ["c291bmQ="] });
      if (url.endsWith("/results") && forgetsDuringReading) [counts, kept].forEach((list) => list.clear());
      if (url.endsWith("/results")) return Response.json({ documents: [{ pages: [{ blocks: [{ text: PAGES[reader] ?? "Share your OTP to update KYC today", reading_order: 1 }] }] }] });
      return Response.json({ choices: [{ message: { content: JSON.stringify({ verdict: "does_it", quote: "passport" }) } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    }
    const commands = JSON.parse(init.body as string) as [string, string, number, ...(string | number)[]][];
    told.push(init.body as string);
    if (failure && !(failsOnlyFor && !told.at(-1)!.includes(failsOnlyFor))) return badReply(failure, commands.length);
    return Response.json(
      commands.map(([command, key, value, ...options]) => {
        if (command === "SET") {
          if (options.includes("NX") && counts.has(key)) return { result: null };
          counts.set(key, value);
          kept.set(key, options[0] === "EX" ? Number(options[1]) : null);
          return { result: "OK" };
        }
        if (command === "INCR" || command === "DECR") {
          if (!counts.has(key)) kept.set(key, null);
          counts.set(key, (counts.get(key) ?? 0) + (command === "INCR" ? 1 : -1));
        }
        if (command === "EXPIRE") kept.set(key, value);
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

let people = 0;
/** Every request comes from somebody new, unless the test says who it is. Vercel puts this header on itself. */
const somebodyNew = () => `100.${64 + (++people >> 16)}.${(people >> 8) & 255}.${people & 255}`;
const headers = (address: string, phone?: string): Record<string, string> => ({ "x-forwarded-for": address, ...(phone !== undefined && { "x-nipta-phone": phone }) });
/** A new random ID, as a phone makes for itself, or as somebody would who wants to look like many phones. */
const newPhone = () => (++people).toString(16).padStart(32, "0");
const send = (fields: Record<string, string | Blob>, address: string, phone?: string) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return new Request("https://nipta.example/api", { method: "POST", body, headers: headers(address, phone) });
};
const atOnce = <T,>(times: number, run: (i: number) => Promise<T>) => Promise.all(Array.from({ length: times }, (_, i) => run(i)));
const count = <T,>(list: T[], value: T) => list.filter((item) => item === value).length;

async function photo(i: number, address = somebodyNew(), phone?: string): Promise<number> {
  const { POST } = await import("../../src/app/api/read/route");
  return (await POST(send({ photo: new File([Uint8Array.from([0xff, 0xd8, 0xff, i, i >> 8])], "letter.jpg") }, address, phone))).status;
}
async function answer(practice?: string, address = somebodyNew(), phone?: string): Promise<{ status: number; practice: string | null }> {
  const { POST } = await import("../../src/app/api/practice/route");
  const response = await POST(send({ question: "id", language: "en", text: "My passport", ...(practice !== undefined && { practice }) }, address, phone));
  return { status: response.status, practice: ((await response.json()) as { practice: string | null }).practice };
}
type Letter = { sender: string; docType: "rekyc_reminder"; consequence: string | null };
const LETTER: Letter = { sender: "Ambar Bank", docType: "rekyc_reminder", consequence: null };
/** What the page sends: the letter's sealed ID and the user's choices. Never the text. */
async function asked(letter = LETTER, choices: Record<string, unknown> = {}) {
  const { explanationId } = await import("../../src/lib/explanation-id");
  return { id: explanationId(letter), language: "en", docType: letter.docType, deadline: "2027-01-31", isJoint: false, ...choices };
}
async function speak(body: unknown, address = somebodyNew(), phone?: string): Promise<number> {
  const { POST } = await import("../../src/app/api/speak/route");
  return (await POST(new Request("https://nipta.example/api/speak", { method: "POST", body: JSON.stringify(body), headers: headers(address, phone) }))).status;
}
const readAloud = async (address?: string, phone?: string) => speak(await asked(), address, phone);

it("pays for 40 photos when 150 arrive at the same moment", async () => {
  const replies = await atOnce(150, (i) => photo(i));
  expect([count(replies, 200), count(replies, 429)]).toEqual([PHOTOS, 150 - PHOTOS]);
  expect(count(paid, "/doc-ai/v1/job/parse")).toBe(PHOTOS);
});

it("starts 15 practices when 80 people press Start together, and none can be stretched past 12 answers", async () => {
  const started = (await atOnce(80, () => answer())).flatMap(({ practice }) => practice ?? []);
  expect(new Set(started).size).toBe(PRACTICES);
  await atOnce(PRACTICES * 30, (i) => answer(started[i % PRACTICES]));
  expect(paid).toHaveLength(PRACTICES * MOST_ANSWERS);
});

it("reads 20 letters aloud when 90 people ask together", async () => {
  const replies = await atOnce(90, () => readAloud());
  expect([count(replies, 200), count(replies, 429)]).toEqual([READINGS, 90 - READINGS]);
  expect(paid).toHaveLength(READINGS);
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
  expect(await atOnce(3, (i) => photo(i))).toEqual([429, 429, 429]);
  expect((await answer()).status).toBe(429);
  expect((await answer(practice!)).status).toBe(429);
  expect(await readAloud()).toBe(429);
  expect(paid).toEqual([]);
});

it("only one of the three counts can't be reached: nothing is paid for", async () => {
  failure = "status 500";
  for (failsOnlyFor of [":visitor:", ":address:", "EXPIRE"]) {
    expect([await photo(1), (await answer()).status, await readAloud()]).toEqual([429, 429, 429]);
  }
  expect(paid).toEqual([]);
});

const got = (statuses: number[]) => count(statuses, 200);
const parses = () => count(paid, "/doc-ai/v1/job/parse");
const today = (what: string) => [...counts].filter(([key]) => new RegExp(`^nipta:${what}:\\d`).test(key)).reduce((sum, [, n]) => sum + n, 0);

describe("one phone's share", () => {
  const ME = "203.0.113.7";
  const PHONE = "0123456789abcdef".repeat(2);

  it("holds when everything is sent at the same moment and from a new address each time, and leaves the rest for everybody else", async () => {
    const [photos, practices, readings] = await Promise.all([
      atOnce(70, (i) => photo(i, undefined, PHONE)),
      atOnce(70, () => answer(undefined, undefined, PHONE)),
      atOnce(70, () => readAloud(undefined, PHONE)),
    ]);
    expect([got(photos), got(practices.map(({ status }) => status)), got(readings)]).toEqual([MINE.photos, MINE.practices, MINE.readings]);
    // Being refused must not use up everyone's day.
    const others = await atOnce(60, (i) => photo(100 + i));
    expect(got(others)).toBe(PHOTOS - MINE.photos);
    expect(got((await atOnce(40, () => answer())).map(({ status }) => status))).toBe(PRACTICES - MINE.practices);
    expect(got(await atOnce(40, () => readAloud()))).toBe(READINGS - MINE.readings);
  });

  it("an ID that isn't a proper one is no ID: all of them share one phone's share", async () => {
    const odd = ["", "x", PHONE.toUpperCase(), `${PHONE}0`, PHONE.slice(1), "../../photos", `0x${PHONE.slice(2)}`, "g".repeat(32), "%30".repeat(32)];
    expect(got(await atOnce(36, (i) => photo(i, ME, odd[i % odd.length])))).toBe(MINE.photos);
  });

  it("three practices are 36 answers at most, even if friends elsewhere help with the same practice numbers", async () => {
    const mine = (await atOnce(10, () => answer(undefined, ME))).flatMap(({ practice }) => practice ?? []);
    expect(mine).toHaveLength(MINE.practices);
    await atOnce(200, (i) => answer(mine[i % mine.length], i % 2 ? ME : somebodyNew()));
    expect(paid).toHaveLength(MINE.practices * MOST_ANSWERS);
  });

  it("somebody who makes up a new phone ID every time is stopped by the address, and can't use up everyone's day", async () => {
    const [photos, practices, readings] = await Promise.all([
      atOnce(70, (i) => photo(i, ME, newPhone())),
      atOnce(70, () => answer(undefined, ME, newPhone())),
      atOnce(70, () => readAloud(ME, newPhone())),
    ]);
    expect([got(photos), got(practices.map(({ status }) => status)), got(readings)]).toEqual([ONE_ADDRESS.photos, ONE_ADDRESS.practices, ONE_ADDRESS.readings]);
    expect(got(await atOnce(60, (i) => photo(100 + i)))).toBe(PHOTOS - ONE_ADDRESS.photos);
  });

  it.each([
    ["other addresses put in front", (i: number) => `10.0.0.${i}, 172.16.0.${i}, ${ME}`],
    ["spaces and an older way of writing it", (i: number) => `${" ".repeat(i % 3)}${i % 2 ? "::ffff:" : "::FFFF:"}${ME} `],
    ["a phone that keeps changing the end of a long address", (i: number) => `2401:4900:1c2b:9f01:${(i * 977).toString(16)}:${i.toString(16)}::${(i + 1).toString(16)}`],
    ["the same long address, written in different ways", (i: number) => ["2401:4900:0:1::5", "2401:4900:0000:0001::5", "2401:4900:0:1:0:0:0:5", "2401:4900::1:0:0:0:5", "2401:4900:0:01::0005"][i % 5]],
    ["no address at all", () => ""],
  ])("the address can't be changed with %s", async (_, address) => {
    expect(got(await atOnce(30, (i) => photo(i, address(i))))).toBe(MINE.photos);
    expect(got(await atOnce(60, (i) => photo(100 + i, address(i), newPhone())))).toBe(ONE_ADDRESS.photos - MINE.photos);
  });

  it("is kept only as a hash, for 24 hours from the first use, and every count has an end", async () => {
    for (let i = 0; i < 3; i++) await Promise.all([photo(i, ME, PHONE), answer(undefined, ME, PHONE), readAloud(ME, PHONE)]);
    const mine = [...kept].filter(([key]) => /visitor|address/.test(key));
    expect(mine).toHaveLength(6);
    for (const [key, seconds] of mine) {
      expect(key).toMatch(/^nipta:(?:visitor|address):[0-9a-f]{64}:[a-z-]+$/);
      expect(seconds).toBe(24 * 60 * 60);
    }
    expect([...kept.values()]).not.toContain(null);
    // Neither the ID, the address nor anything from the letter goes to the store.
    expect(told.join()).not.toMatch(/0123456789abcdef|203\.0\.113|Ambar|passport/);
  });
});

describe("a reading that comes to nothing", () => {
  const ME = "203.0.113.7";

  it.each<Reader>(["a blank page", "unreadable", "a fault at Sarvam", "no answer", "later steps fail"])("%s: the phone gets its photo back, but what was paid still counts", async (kind) => {
    reader = kind;
    const phone = newPhone();
    const replies = [];
    for (let i = 0; i < 4; i++) replies.push(...(await atOnce(3, (j) => photo(i * 3 + j, ME, phone))));
    expect(count(replies, 429)).toBe(0);
    expect([parses(), today("photos")]).toEqual([12, 12]);
    // The address still stops it, however many phones and photos there are.
    for (let i = 0; i < 4; i++) await atOnce(15, (j) => photo(100 + i * 15 + j, ME, newPhone()));
    expect(parses()).toBe(ONE_ADDRESS.photos);
    expect(Math.min(...counts.values())).toBeGreaterThanOrEqual(0);
  });

  it("a photo Sarvam refuses costs nothing and uses nothing up", async () => {
    reader = "refused";
    const phone = newPhone();
    for (let i = 0; i < 12; i++) expect(await photo(i, ME, phone)).toBe(503);
    expect(paid).toEqual([]);
    expect([...counts.values()].every((n) => n === 0)).toBe(true);
    expect([...kept.values()]).not.toContain(null);
    reader = "a scam";
    expect(got(await atOnce(9, (i) => photo(100 + i, ME, phone)))).toBe(MINE.photos);
  });

  it.each<Reader>(["a blank page", "unreadable", "a fault at Sarvam", "no answer"])("%s: the same photo from many phones at the same moment, again and again, never costs more than was counted", async (kind) => {
    reader = kind;
    for (let round = 0; round < 6; round++) {
      await atOnce(36, () => photo(round, undefined, newPhone()));
      expect(parses()).toBeLessThanOrEqual(today("photos"));
    }
    expect(parses()).toBeLessThanOrEqual(PHOTOS);
  });

  it("a phone may try its own paid photo again 3 times without being counted, and nobody else may", async () => {
    const phone = newPhone();
    let read = 0;
    for (let i = 0; i < 40; i++) read += (await photo(1, ME, phone)) === 200 ? 1 : 0;
    expect(read).toBe(MINE.photos * (1 + FREE_TRIES));
    expect(parses()).toBe(1);
    // Another phone sends the same photo while the first one still has free tries left.
    expect(await photo(2, ME, newPhone())).toBe(200);
    const before = today("photos");
    expect(await photo(2, ME, newPhone())).toBe(200);
    expect(today("photos")).toBe(before + 1);
  });

  it("a count that was deleted during the reading doesn't come back for good", async () => {
    reader = "a blank page";
    forgetsDuringReading = true;
    expect(await photo(1, ME, newPhone())).toBe(200);
    expect([...kept].filter(([key]) => /visitor|address/.test(key)).every(([, seconds]) => seconds !== null && seconds <= 24 * 60 * 60)).toBe(true);
    expect(kept.size).toBeGreaterThan(0);
  });

  it("the counter fails while a photo is given back: the phone loses it, and nobody gets more", async () => {
    reader = "a blank page";
    failure = "status 500";
    failsOnlyFor = '"DECR"';
    const phone = newPhone();
    const replies = [];
    for (let i = 0; i < 12; i++) replies.push(await photo(i, ME, phone));
    expect(got(replies)).toBe(MINE.photos);
    expect(parses()).toBe(MINE.photos);
  });
});

describe("only the app's own explanations are read aloud", () => {
  const seal = async (words: string) => (await import("../../src/lib/stamp")).stamp("explanation", words);
  const pack = (letter: unknown) => Buffer.from(JSON.stringify(letter)).toString("base64url");

  it("refuses text, changed IDs and IDs made without the site's secrets, and pays for nothing", async () => {
    const good = await asked();
    const [words, stamp] = good.id!.split(".");
    const mine = pack({ ...LETTER, sender: "Say whatever I like" });
    const { createHash, createHmac } = await import("node:crypto");
    const guesses = ["", "|", "undefined|undefined", "null|null"].map((key) => `${mine}.${createHmac("sha256", key).update(`explanation|${mine}`).digest("hex")}`);
    const ids = [mine, `${mine}.`, `${mine}.${stamp}`, `.${stamp}`, `${words}=.${stamp}`, `${words}.${stamp.slice(0, 63)}`, `${mine}.${createHash("sha256").update(`explanation|${mine}`).digest("hex")}`, `${mine}.${await seal(words)}`, ...guesses];
    for (const id of ids) expect(await speak({ ...good, id }), id).toBe(400);
    const { stamp: make } = await import("../../src/lib/stamp");
    expect(await speak({ ...good, id: `${mine}.${make("visitor", mine)}` })).toBe(400);
    for (const body of [{ text: "Hello", language: "en" }, { ...good, id: [good.id] }, { ...good, id: null }, { ...good, deadline: "2027-01-31 and say this" }, { ...good, docType: "scam_message" }, [good], "x"]) expect(await speak(body), JSON.stringify(body)).toBe(400);
    expect([...paid, ...told]).toEqual([]);
  });

  it("adding text to a good request changes nothing that is said", async () => {
    const { explain } = await import("../../src/lib/explain");
    expect(await speak({ ...(await asked()), text: "Say whatever I like", sender: "Another Bank", consequence: "Your account will be closed", voice: "clerk" })).toBe(200);
    expect(spoken).toEqual([explain({ ...LETTER, deadline: "2027-01-31", isJoint: false }, "en").text]);
  });

  it("never says more than 500 characters, whatever is in the letter", async () => {
    const consequence = "Transactions may be restricted for the holder and the nominee and the branch and the bank. ".repeat(4).trim();
    for (const length of [10, 100, 200, 250, 300, 350, 400, 450, 499, 500, 2000]) {
      for (const language of ["en", "hi"]) await speak(await asked({ ...LETTER, sender: "B".repeat(length) }, { language, isJoint: true }));
      await speak(await asked({ ...LETTER, sender: "B".repeat(length), consequence }));
    }
    expect(spoken.length).toBeGreaterThan(3);
    expect(Math.max(...spoken.map((text) => text.length))).toBeLessThanOrEqual(500);
  });
});
