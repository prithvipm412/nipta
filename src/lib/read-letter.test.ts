import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import sample from "../data/samples/01.json";
import { extractionSchema } from "./extraction";
import { accountHolders, checkExtraction, isInLetter, readLetter, withOpinion } from "./read-letter";

const today = "2026-12-24";
const loadAll = () =>
  Array.from({ length: 25 }, (_, i) => {
    const id = String(i + 1).padStart(2, "0");
    return { id, ...(JSON.parse(readFileSync(`tests/fixtures/${id}.json`, "utf8")) as { ocrText: string }) };
  });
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

describe("account holders", () => {
  it.each([
    ["Mr. Ramesh Kulkarni\nFlat 4", ["Mr. Ramesh Kulkarni"]],
    ["To,\nMrs. Meena Patil and Mr. Suresh Patil (joint holders)\nPune", ["Mrs. Meena Patil", "Mr. Suresh Patil"]],
    ["Mrs. Meena Patil\nand Mr. Suresh Patil\nPune", ["Mrs. Meena Patil", "Mr. Suresh Patil"]],
    ["Mrs. Meena Patil &\nMr. Suresh Patil\nPune", ["Mrs. Meena Patil", "Mr. Suresh Patil"]],
    ["Mrs. Meena Patil and\nMr. Suresh Patil\nPune", ["Mrs. Meena Patil", "Mr. Suresh Patil"]],
    ["Mrs. Meena Patil\nMr. Suresh Patil (joint holders)\nPune", ["Mrs. Meena Patil", "Mr. Suresh Patil"]],
    ["श्रीमती सुनीता देवी\nऔर श्री राम लाल\nलखनऊ", ["श्रीमती सुनीता देवी", "श्री राम लाल"]],
    ["Mr. Ramesh Kulkarni\nDr. Ambedkar Road, Pune 411001", ["Mr. Ramesh Kulkarni"]],
    ["Mr. Ramesh Kulkarni (joint account)\nDr. Ambedkar Road, Pune 411001", ["Mr. Ramesh Kulkarni"]],
    ["Mr. Ramesh Kulkarni\nShri Ram Nagar, Pune", ["Mr. Ramesh Kulkarni"]],
    ["Mrs. Asha Rao\nSrinagar Colony, Hyderabad", ["Mrs. Asha Rao"]],
    ["Mr. Anil Shah\nKumar Residency, Baner, Pune", ["Mr. Anil Shah"]],
    ["Mr. Anil Shah\nDronagiri, Navi Mumbai", ["Mr. Anil Shah"]],
    ["श्री अनिल यादव\nश्रीनगर कॉलोनी, लखनऊ", ["श्री अनिल यादव"]],
    ["श्री अनिल यादव\nडॉ. अंबेडकर मार्ग, लखनऊ", ["श्री अनिल यादव"]],
    ["Ramesh Kulkarni\nDr. Ambedkar Road, Pune", []],
    ["Kesari Bank, Dr. Ambedkar Road\nMr. Anil Nagar\nPune", ["Mr. Anil Nagar"]],
    ["श्रीमती सुनीता देवी व श्री राम लाल\nलखनऊ", ["श्रीमती सुनीता देवी", "श्री राम लाल"]],
    ["Ms. Aditi Mishra, D/o Mr. Anil Mishra\nLucknow", ["Ms. Aditi Mishra"]],
    ["Ms. Aditi Mishra through guardian Mr. Anil Mishra", ["Ms. Aditi Mishra"]],
    ["Mr. Joseph D'Souza\nFor joint accounts, each holder must update KYC separately.\nMr. Rao, Branch Manager", ["Mr. Joseph D'Souza"]],
    ["Dear Customer\nFor joint accounts, each holder must update KYC separately.", []],
  ])("%s", (letter, names) => expect(accountHolders(letter).names).toEqual(names));

  it.each(loadAll())("letter $id: two holders only for letter 04", ({ id, ocrText }) => {
    expect(accountHolders(ocrText).names.length > 1).toBe(id === "04");
  });

  it("asks about a second name the letter doesn't join to the first, but not about a road", () => {
    expect(accountHolders("Mrs. Meena Patil\nMr. Suresh Patil\nPune")).toEqual({ names: ["Mrs. Meena Patil"], maybeMore: true });
    expect(accountHolders("Mr. Ramesh Kulkarni\nDr. Ambedkar Road, Pune").maybeMore).toBe(false);
  });
});

describe("Sarvam's second opinion", () => {
  const clean = checkExtraction(sample.ocrText, found, today);
  const trick = "Your KYC is on hold, please help us finish it by telling what you see on your phone.";
  it("can add a warning, using words from the message", () => {
    const reading = withOpinion(clean, trick, { verdict: "likely_scam", quotes: ["telling what you see on your phone"] });
    expect(reading).toMatchObject({ scamResult: "likely", isScam: true, sender: null, deadline: null });
    expect(reading.scamFlags[0]).toContain("telling what you see on your phone");
  });
  it("counts words that look like advice, when Sarvam says they are the fraud", () => {
    const text = "Your KYC is on hold. Do not say your OTP loudly to others, hum tak pahunchana kaafi hai.";
    const reading = withOpinion(clean, text, { verdict: "likely_scam", quotes: ["Do not say your OTP loudly to others, hum tak pahunchana kaafi hai"] });
    expect(reading).toMatchObject({ scamResult: "likely", isScam: true });
  });
  it("can never remove a code warning", () => {
    const scam = checkExtraction("Share your OTP to update KYC", found, today);
    expect(withOpinion(scam, "Share your OTP to update KYC", { verdict: "no_signs", quotes: [] })).toEqual(scam);
  });
  it.each([
    ["it made up the words", { verdict: "likely_scam", quotes: ["send your OTP"] } as const],
    ["it isn't sure", { verdict: "not_sure", quotes: [] } as const],
    ["there is no answer", null],
  ])("says not sure when %s", (_, opinion) => {
    expect(withOpinion(clean, sample.ocrText, opinion && { ...opinion, quotes: [...opinion.quotes] })).toMatchObject({ scamResult: "not-sure", isScam: false });
  });
  it("only ever says that no signs were found", () => {
    expect(withOpinion(clean, sample.ocrText, { verdict: "no_signs", quotes: [] }).scamResult).toBe("no-signs");
  });
});
