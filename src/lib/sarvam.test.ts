import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const image = new Uint8Array([1, 2, 3]);
let folder: string;
let sarvam: typeof import("./sarvam");
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const spent = () =>
  readFileSync(path.join(folder, "logs/spend.csv"), "utf8").trim().split("\n").slice(1).reduce((sum, line) => sum + Number(line.split(",")[2]), 0);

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
    return model === "latest-model" ? reply({}, 503) : reply({ audios: [Buffer.from("sound").toString("base64")] });
  });
  expect(Buffer.from(await sarvam.speak("Hello.", "en"), "base64").toString()).toBe("sound");
  expect(models).toEqual(["latest-model", "bulbul:v4-flash"]);
  await sarvam.speak("Hello.", "en").catch(() => {});
  expect(models.filter((m) => m === "bulbul:v4-flash")).toHaveLength(1);
});

it("splits long text between sentences", () => {
  const parts = sarvam.splitText("One two. Three four. यह पाँच है। Six.", 20);
  expect(parts).toEqual(["One two. Three four.", "यह पाँच है। Six."]);
  expect(sarvam.splitText("a".repeat(45), 20).map((p) => p.length)).toEqual([20, 20, 5]);
});

it("counts an answer only when the words it relies on were really said", async () => {
  const judge = (verdict: string, quote: string | null, heard: string) => {
    vi.stubGlobal("fetch", async () =>
      reply({ choices: [{ message: { content: JSON.stringify({ verdict, quote }) } }], usage: { prompt_tokens: 10, completion_tokens: 10 } }),
    );
    return sarvam.judgeAnswer("Which ID?", "Name the ID.", heard);
  };
  expect(await judge("does_it", "my passport", "I have My Passport, here.")).toBe(true);
  expect(await judge("does_it", "my voter ID", "I have something here.")).toBe(false);
  expect(await judge("does_it", null, "Passport.")).toBe(false);
  expect(await judge("opposite", "forgot it", "I forgot it.")).toBe(false);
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
