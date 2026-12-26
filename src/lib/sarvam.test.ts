import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const image = new Uint8Array([1, 2, 3]);
let folder: string;
let sarvam: typeof import("./sarvam");
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const spent = () =>
  readFileSync(path.join(folder, "logs/spend.csv"), "utf8").trim().split("\n").slice(1).reduce((sum, line) => sum + Number(line.split(",")[2]), 0);

/** Every file the app has written, with what's in it. */
const written = () =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .map((file) => ({ file: path.relative(folder, file), text: readFileSync(file, "utf8") }));
const chatReply = (answer: unknown) => reply({ choices: [{ message: { content: JSON.stringify(answer) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } });
const sound = () => reply({ audios: [Buffer.from("sound").toString("base64")] });

beforeEach(async () => {
  folder = mkdtempSync(path.join(tmpdir(), "nipta-"));
  vi.spyOn(process, "cwd").mockReturnValue(folder);
  vi.stubEnv("SARVAM_MODE", "live");
  vi.stubEnv("SARVAM_API_KEY", "test-key");
  vi.stubEnv("VERCEL", "");
  vi.resetModules();
  sarvam = await import("./sarvam");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("doesn't pay for the same photo twice when a status check fails", async () => {
  let submitted = 0;
  let statusChecks = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.endsWith("/parse")) return submitted++, reply({ job_id: "job1" });
    if (url.endsWith("/status")) return statusChecks++ === 0 ? reply({}, 503) : reply({ status: "completed" });
    return reply({ documents: [{ pages: [{ blocks: [{ text: "Hello", reading_order: 1 }] }] }] });
  });
  await expect(sarvam.readText(image, "image/png")).rejects.toThrow("status 503");
  expect(await sarvam.readText(image, "image/png")).toBe("Hello");
  expect(submitted).toBe(1);
  expect(spent()).toBeCloseTo(0.59);
});

it("counts a chat call that never answers", async () => {
  vi.stubGlobal("fetch", async () => Promise.reject(new Error("network")));
  await expect(sarvam.extractFields("letter")).rejects.toThrow("sarvam");
  expect(spent()).toBeGreaterThan(0.05);
});

it("corrects the estimate from the reply, and drops it when the request is refused", async () => {
  vi.stubGlobal("fetch", async () =>
    reply({ choices: [{ message: { content: "not json" } }], usage: { prompt_tokens: 1000, completion_tokens: 100 } }),
  );
  await expect(sarvam.extractFields("letter")).rejects.toThrow("wrong shape");
  expect(spent()).toBeCloseTo(0.0148, 3);
  vi.stubGlobal("fetch", async () => reply({}, 429));
  await expect(sarvam.extractFields("another")).rejects.toThrow("status 429");
  expect(spent()).toBeCloseTo(0.0148, 3);
});

it("stops before the budget is passed", async () => {
  vi.stubEnv("SARVAM_BUDGET_INR", "0.01");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(sarvam.readText(image, "image/png")).rejects.toThrow("budget");
  expect(fetch).not.toHaveBeenCalled();
});

it("uses the other voice when the latest one fails, without an error", async () => {
  vi.stubEnv("SARVAM_TTS_BETA_MODEL", "latest-model");
  vi.spyOn(console, "error").mockImplementation(() => {});
  const models: string[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const { model } = JSON.parse(init.body as string);
    models.push(model);
    return model === "latest-model" ? reply({}, 503) : sound();
  });
  expect(Buffer.from(await sarvam.speak("Hello.", "en", { save: true }), "base64").toString()).toBe("sound");
  expect(models).toEqual(["latest-model", "bulbul:v4-flash"]);
  await sarvam.speak("Hello.", "en", { save: true }).catch(() => {});
  expect(models.filter((m) => m === "bulbul:v4-flash")).toHaveLength(1);
});

it("splits long text between sentences", () => {
  const parts = sarvam.splitText("One two. Three four. यह पाँच है। Six.", 20);
  expect(parts).toEqual(["One two. Three four.", "यह पाँच है। Six."]);
  expect(sarvam.splitText("a".repeat(45), 20).map((p) => p.length)).toEqual([20, 20, 5]);
  // A long sentence stays whole unless Sarvam couldn't take it.
  expect(sarvam.splitText(`Short one. ${"b".repeat(30)}. Last.`, 20, 50)).toEqual(["Short one.", `${"b".repeat(30)}.`, "Last."]);
});

it("counts an answer only when the words it relies on were really said", async () => {
  const judge = (verdict: string, quote: string | null, heard: string) => {
    vi.stubGlobal("fetch", async () =>
      reply({ choices: [{ message: { content: JSON.stringify({ verdict, quote }) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } }),
    );
    return sarvam.judgeAnswer("Which ID?", "Name the ID.", heard);
  };
  expect(await judge("does_it", "my passport", "I have My Passport, here.")).toBe("my passport");
  expect(await judge("does_it", "my voter ID", "I have something here.")).toBeNull();
  expect(await judge("does_it", null, "Passport.")).toBeNull();
  expect(await judge("opposite", "forgot it", "I forgot it.")).toBeNull();
});

it("can't listen, or spend, on the public site or in replay mode", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  vi.stubEnv("VERCEL", "1");
  await expect(sarvam.listen(image, "audio/webm", "en")).rejects.toThrow("no-saved-answer");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("SARVAM_MODE", "replay");
  await expect(sarvam.judgeAnswer("a", "b", "c")).rejects.toThrow("no-saved-answer");
  expect(fetch).not.toHaveBeenCalled();
});

describe("what is written to disk", () => {
  it("nothing a person says in the practice, spoken or typed", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
      url.endsWith("/speech-to-text") ? reply({ transcript: "Mera naam Asha hai, passport laayi hoon" }) : chatReply({ verdict: "does_it", quote: "passport laayi hoon" }),
    );
    const heard = await sarvam.listen(image, "audio/webm", "hi");
    expect(heard).toContain("Asha");
    await sarvam.judgeAnswer("Which ID?", "Name the ID.", heard);
    await sarvam.judgeAnswer("Which ID?", "Name the ID.", "I typed passport laayi hoon");
    expect(written().map(({ file }) => file)).toEqual(["logs/spend.csv"]);
    for (const { text } of written()) expect(text).not.toMatch(/asha|passport|hoon|does_it/i);
  });

  it("asks Sarvam again when the same thing is said twice, because nothing was kept", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async () => (calls++, reply({ transcript: "Yes" })));
    await sarvam.listen(image, "audio/webm", "en");
    await sarvam.listen(image, "audio/webm", "en");
    expect(calls).toBe(2);
  });

  const letter = "Dear Mrs. Asha Rao, your KYC is due.";
  const readIt = async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/parse")) return reply({ job_id: "job1" });
      if (url.endsWith("/status")) return reply({ status: "completed" });
      if (url.endsWith("/results")) return reply({ documents: [{ pages: [{ blocks: [{ text: letter, reading_order: 1 }] }] }] });
      if (url.endsWith("/text-to-speech")) return sound();
      return chatReply({ verdict: "no_signs", quotes: [] });
    });
    const text = await sarvam.readText(image, "image/png");
    expect(text).toBe(letter);
    await sarvam.secondOpinion(text);
    await sarvam.speak(`This letter says: ${text}`, "en");
  };
  it("nothing from a real letter, not even the audio of its explanation", async () => {
    await readIt();
    expect(written().map(({ file }) => file)).toEqual(["logs/spend.csv"]);
    for (const { text } of written()) expect(text).not.toMatch(/asha|kyc/i);
  });
  it("one of our own test letters is saved, so it isn't paid for twice", async () => {
    mkdirSync(path.join(folder, "tests/fixtures"), { recursive: true });
    const saved = { imageSha256: createHash("sha256").update(image).digest("hex"), ocrText: letter };
    writeFileSync(path.join(folder, "tests/fixtures/01.json"), JSON.stringify(saved));
    await readIt();
    const files = written().map(({ file }) => file.replace(/-[0-9a-f]{64}/, ""));
    expect(files.sort()).toEqual(["logs/cache/parse.json", "logs/cache/scam-opinion.json", "logs/spend.csv", "tests/fixtures/01.json"]);
  });
});

describe("translating the app's own text", () => {
  const translate = (text = "Take a photo") => sarvam.translateLine(text, "or");

  it("uses Sarvam Translate once for each text, with Sarvam's code for Odia, and logs the cost", async () => {
    const sent: unknown[] = [];
    vi.stubGlobal("fetch", async (url: string, { body }: { body: string }) => (sent.push([url, JSON.parse(body)]), reply({ translated_text: "ଫଟୋ ଉଠାନ୍ତୁ" })));
    expect([await translate(), await translate()]).toEqual(["ଫଟୋ ଉଠାନ୍ତୁ", "ଫଟୋ ଉଠାନ୍ତୁ"]);
    expect(sent).toEqual([
      ["https://api.sarvam.ai/translate", { input: "Take a photo", source_language_code: "en-IN", target_language_code: "od-IN", model: "sarvam-translate:v1" }],
    ]);
    expect(spent()).toBeCloseTo(12 * 0.00236, 3);
  });

  it("stops before ₹153.70, whatever was spent on other things", async () => {
    mkdirSync(path.join(folder, "logs"));
    const fetch = vi.fn(async () => reply({ translated_text: "ଫଟୋ" }));
    vi.stubGlobal("fetch", fetch);
    writeFileSync(path.join(folder, "logs/spend.csv"), "time,job,estimated_inr\n2026-12-25,speech,200\n2026-12-25,translate,153.69\n");
    await expect(translate()).rejects.toThrow("budget");
    expect(fetch).not.toHaveBeenCalled();
    writeFileSync(path.join(folder, "logs/spend.csv"), "time,job,estimated_inr\n2026-12-25,speech,200\n2026-12-25,translate,153.6\n");
    expect(await translate()).toBe("ଫଟୋ");
  });

  it("never happens on the website, or with saved answers", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubEnv("VERCEL", "1");
    await expect(translate()).rejects.toThrow("no-saved-answer");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("SARVAM_MODE", "replay");
    await expect(translate()).rejects.toThrow("no-saved-answer");
    expect(fetch).not.toHaveBeenCalled();
  });
});
