import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import sample from "../data/samples/01.json";
import { extractionSchema } from "./extraction";
import { checkExtraction, isInLetter, readLetter } from "./read-letter";

const today = "2026-12-24";
const found = extractionSchema.parse(sample.extraction);

it("reads letter 01 from its image", async () => {
  const image = readFileSync("test-letters/01-rekyc-advance-en.png");
  expect(await readLetter({ image, mimeType: "image/png", today })).toMatchObject({
    docType: "rekyc_advance_notice",
    sender: "Kesari Bank Ltd, Pune Camp Branch",
    deadline: "2027-01-31",
    daysLeft: 38,
    isScam: false,
    needsBetterPhoto: false,
  });
});

it("rejects a deadline that isn't in the letter", () => {
  const reading = checkExtraction(sample.ocrText, { ...found, deadline: { evidence: "15 March 2027" } }, today);
  expect(reading).toMatchObject({ deadline: null, daysLeft: null, needsBetterPhoto: true });
});

it("rejects a date cut out of a longer one", () => {
  expect(isInLetter(sample.ocrText, "31 January 2027")).toBe(true);
  expect(isInLetter(sample.ocrText, "1 January 2027")).toBe(false);
});

it("uses the letter's words when the model names a different bank", () => {
  const sender = { value: "Some Other Bank", evidence: found.sender.evidence };
  expect(checkExtraction(sample.ocrText, { ...found, sender }, today).sender).toContain("Kesari Bank Ltd, Pune Camp Branch");
});

it("refuses a letter with no saved answer instead of making one up", async () => {
  await expect(readLetter({ image: new Uint8Array([1]), mimeType: "image/png", today })).rejects.toThrow("no-saved-answer");
});

it("never uses test answers on the public site", async () => {
  vi.stubEnv("VERCEL", "1");
  const image = readFileSync("test-letters/15-scam-en.png");
  await expect(readLetter({ image, mimeType: "image/png", today })).rejects.toThrow("no-saved-answer");
  vi.unstubAllEnvs();
});
