import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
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

const savedText = (id: string) => (JSON.parse(readFileSync(`tests/fixtures/${id}.json`, "utf8")) as { ocrText: string }).ocrText;
const nothing = { value: null, evidence: null };
const emptyAnswer = { docType: nothing, sender: nothing, noticeDate: { evidence: null }, deadline: { evidence: null }, scamFlags: [] };

describe("when the model gets it wrong", () => {
  it.each(["15", "16", "17", "18"])("code still catches scam %s if the model sees nothing", (id) => {
    expect(checkExtraction(savedText(id), emptyAnswer, today)).toMatchObject({ isScam: true, docType: "scam_message", deadline: null });
  });
  it("rejects a deadline invented for the cropped letter", () => {
    const invented = { ...found, deadline: { evidence: "within 30 days of the date of this letter" } };
    expect(checkExtraction(savedText("25"), invented, today)).toMatchObject({ deadline: null, needsBetterPhoto: true });
  });
  it("doesn't show an old due date when the letter's own date is unknown", () => {
    const answer = { ...found, noticeDate: { evidence: null }, deadline: { evidence: "15 September 2026" } };
    expect(checkExtraction(savedText("09"), answer, today)).toMatchObject({ deadline: null, needsBetterPhoto: true });
  });
  it("ignores a fraud sign quoted from the bank's own safety advice", () => {
    const answer = { ...found, scamFlags: ["asks for your OTP, PIN, password or card details"] };
    expect(checkExtraction(sample.ocrText, answer, today).isScam).toBe(false);
  });
});

it.each([
  ["KB Kesari Bank Ltd", "Kesari Bank Ltd"],
  ["SV सहयोग वैली बैंक", "सहयोग वैली बैंक"],
  ["DCB Bank Ltd", "DCB Bank Ltd"],
  ["KB केसरी बैंक लिमिटेड", "केसरी बैंक लिमिटेड"],
  ["HDFC बैंक लिमिटेड", "HDFC बैंक लिमिटेड"],
  ["SBI बैंक, चौक शाखा", "SBI बैंक, चौक शाखा"],
  ["UCO बैंक", "UCO बैंक"],
  ["AU स्मॉल फाइनेंस बैंक", "AU स्मॉल फाइनेंस बैंक"],
])("cleans the logo from %s", (sender, expected) => {
  const answer = { ...found, sender: { value: sender, evidence: sender } };
  expect(checkExtraction(`${sender}\n${sample.ocrText}`, answer, today).sender).toBe(expected);
});
