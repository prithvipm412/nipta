import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import sample from "../data/samples/01.json";
import { extractionSchema } from "./extraction";
import { accountHolders, checkExtraction, isInLetter, readLetter, shortMessage, withOpinion, wordsInLetter } from "./read-letter";

const today = "2026-12-24";
const loadAll = () =>
  Array.from({ length: 30 }, (_, i) => {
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
  it("doesn't call a letter a scam on the model's word alone, but doesn't call it fine either", () => {
    const quotesTheLetter = { ...found, scamFlags: ["Periodic updation of KYC for your savings account"] };
    expect(checkExtraction(sample.ocrText, quotesTheLetter, today)).toMatchObject({ isScam: false, scamResult: "not-sure" });
    const onlyALabel = { ...found, docType: { value: "scam_message" as const, evidence: null } };
    expect(checkExtraction(sample.ocrText, onlyALabel, today)).toMatchObject({ isScam: false, scamResult: "not-sure", docType: null });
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

  it.each(loadAll())("letter $id: two holders only for letter 04 and its phone photo", ({ id, ocrText }) => {
    expect(accountHolders(ocrText).names.length > 1).toBe(["04", "29"].includes(id));
  });

  it("asks about a second name the letter doesn't join to the first, but not about a road", () => {
    expect(accountHolders("Mrs. Meena Patil\nMr. Suresh Patil\nPune")).toEqual({ names: ["Mrs. Meena Patil"], maybeMore: true });
    expect(accountHolders("Mr. Ramesh Kulkarni\nDr. Ambedkar Road, Pune").maybeMore).toBe(false);
  });
});

describe("when the model slips while copying the letter", () => {
  const saved = JSON.parse(readFileSync("tests/fixtures/30.json", "utf8")) as { ocrText: string; extraction: unknown };
  const phonePhoto = saved.ocrText;
  const good = extractionSchema.parse(saved.extraction);
  const right = { docType: "rekyc_advance_notice", sender: "सहयोग वैली बैंक, हज़रतगंज शाखा, लखनऊ", deadline: "2027-02-15", needsBetterPhoto: false };
  // Sarvam really gave the first four answers for the owner's photo of letter 05. The first two made the app ask for a better photo.
  it.each([
    ["another word for 'your'", { docType: { ...good.docType, evidence: "अपने बचत खाते का KYC अपडेट करना आवश्यक है." } }],
    ["an English h in a Hindi word", { sender: { value: "सहयोग वेली बैंक, हज़रतगंज शाखा, लखनऊ", evidence: "SV सहयोग वैली बैंक\nhज़रतगंज शाखा, लखनऊ" } }],
    ["the bank's name as misread in the signature", { sender: { value: "सहयोग वेली बैंक, हज़रतगंज शाखा, लखनऊ", evidence: "SV सहयोग वैली बैंक\nहज़रतगंज शाखा, लखनऊ · www.sahyogvalley.example" } }],
    ["the logo in the name", { sender: { value: "SV सहयोग वैली बैंक, हज़रतगंज शाखा, लखनऊ", evidence: "SV सहयोग वैली बैंक\nहज़रतगंज शाखा, लखनऊ" } }],
    ["a slip next to the date", { deadline: { evidence: "KYC 15 फ़रवरी 2027 तक अपडट होना है" } }],
  ])("%s: still reads everything, in the letter's own words", (_, slip) => {
    expect(checkExtraction(phonePhoto, { ...good, ...slip }, today)).toMatchObject(right);
  });

  it.each([
    ["one letter", "15 \u095Eरवरी 2027"],
    ["a letter and a dot", "15 फ\u093Cरवरी 2027"],
    ["no dot", "15 फरवरी 2027"],
    ["Hindi digits", "१५ फ़रवरी २०२७"],
    ["a mark that can't be seen", "15 फ़\u200Dरवरी\u00A02027"],
  ])("फ़ written as %s is the same", (_, evidence) => {
    expect(checkExtraction(phonePhoto, { ...good, deadline: { evidence } }, today)).toMatchObject(right);
    expect(checkExtraction(phonePhoto.replace("15 फ़रवरी 2027", evidence), good, today)).toMatchObject(right);
  });

  it("never lets a slip change a date or number", () => {
    const letter = "Kesari Bank Ltd\nDate: 1 June 2026\nPlease update the KYC details of your account on or before 15 July 2026.\nThe old due date was 15 May 2026.";
    const due = (evidence: string) => checkExtraction(letter, { ...found, noticeDate: { evidence: "1 June 2026" }, deadline: { evidence } }, "2026-06-02").deadline;
    expect(due("update the KYC detials of your account on or before 15 July 2026")).toBe("2026-07-15");
    expect(due("update the KYC details of your account on or before 15 June 2026")).toBeNull();
    expect(due("update the KYC details of your account on or before 16 July 2026")).toBeNull();
    expect(due("update the KYC details of your account on or before 5 July 2026")).toBeNull();
    expect(wordsInLetter(letter, "Please update the KYC details of your account on or before 15 July 2027.")).toBeNull();
  });

  it("doesn't accept words that are only a little like the letter's", () => {
    for (const quote of ["केसरी बैंक लिमिटेड\nहज़रतगंज शाखा, लखनऊ", "SV सहयोग वैली बैंक\nचौक शाखा, कानपुर", "आपका खाता कल बंद कर दिया जाएगा", "बैंक", "x"]) {
      const answer = wordsInLetter(phonePhoto, quote);
      expect(answer === null || isInLetter(phonePhoto, quote), quote).toBe(true);
    }
    expect(checkExtraction(phonePhoto, { ...good, sender: { value: "केसरी बैंक", evidence: "केसरी बैंक लिमिटेड\nहज़रतगंज शाखा, लखनऊ" } }, today)).toMatchObject({ sender: null, needsBetterPhoto: true });
  });

  it("still needs a scam warning's exact words", () => {
    const almost = "बैंक कभी भी कॉल, SMS, ईमेल या लिंक से आपका OTP, PIN, पासवर्ड या कार्ड की जानकारी नही मांगता";
    expect(wordsInLetter(phonePhoto, almost)).not.toBeNull();
    const reading = withOpinion(checkExtraction(phonePhoto, good, today), phonePhoto, good, { verdict: "likely_scam", quotes: [almost] });
    expect(reading).toMatchObject({ isScam: false, scamResult: "not-sure" });
  });
});

describe("putting the three checks together", () => {
  // The code rules find nothing in this one, so it is up to Sarvam's two answers.
  const trick = "Your KYC is on hold. A friend of the bank will sit with you and do the rest from your side.";
  const words = "do the rest from your side";
  const reader = (scamFlags: string[], label = false) => ({ ...found, scamFlags, docType: label ? { value: "scam_message" as const, evidence: null } : found.docType });
  const weigh = (text: string, extraction: typeof found, opinion: Parameters<typeof withOpinion>[3]) => withOpinion(checkExtraction(text, extraction, today), text, extraction, opinion);
  const likely = { verdict: "likely_scam" as const, quotes: [words] };
  const noSigns = { verdict: "no_signs" as const, quotes: [] };
  const notSure = { verdict: "not_sure" as const, quotes: [] };

  it.each([
    ["both warn, both with exact words", reader([words]), likely, "likely"],
    ["both warn, only the reader has exact words", reader([words]), { ...likely, quotes: ["send your OTP"] }, "likely"],
    ["both warn, only the second opinion has exact words", reader([], true), likely, "likely"],
    ["both warn, but neither has exact words", reader(["send your OTP"], true), { ...likely, quotes: ["send your OTP"] }, "not-sure"],
    ["the reader warns with exact words, the second opinion sees nothing", reader([words]), noSigns, "not-sure"],
    ["the reader only has a label, the second opinion sees nothing", reader([], true), noSigns, "not-sure"],
    ["the reader made up its words, the second opinion sees nothing", reader(["send your OTP"]), noSigns, "not-sure"],
    ["the reader made up its words, the second opinion warns", reader(["send your OTP"]), likely, "not-sure"],
    ["the reader quotes nothing at all, both see nothing", reader(["", " "]), noSigns, "no-signs"],
    ["the reader sees nothing, the second opinion warns", reader([]), likely, "not-sure"],
    ["the second opinion isn't sure", reader([]), notSure, "not-sure"],
    ["the reader warns and the second opinion isn't sure", reader([words]), notSure, "not-sure"],
    ["the reader warns with exact words and there is no second opinion", reader([words]), null, "likely"],
    ["the reader only has a label and there is no second opinion", reader([], true), null, "not-sure"],
    ["neither has an answer", reader([]), null, "not-sure"],
    ["both see nothing", reader([]), noSigns, "no-signs"],
  ])("%s", (_, extraction, opinion, expected) => {
    const reading = weigh(trick, extraction, opinion);
    expect(reading).toMatchObject({ scamResult: expected, isScam: expected === "likely" });
    if (expected === "likely") expect(reading).toMatchObject({ sender: null, deadline: null, scamFlags: [`It says: “${words}”`] });
  });

  it("a warning from the code rules is final", () => {
    const text = "Share your OTP to update KYC";
    expect(weigh(text, reader([]), noSigns)).toMatchObject({ scamResult: "likely", isScam: true });
  });
  it("counts exact words that look like advice", () => {
    const text = "Your KYC is on hold. Do not say your OTP loudly to others, hum tak pahunchana kaafi hai.";
    const quote = "Do not say your OTP loudly to others, hum tak pahunchana kaafi hai";
    expect(weigh(text, reader([quote]), { verdict: "likely_scam", quotes: [quote] })).toMatchObject({ scamResult: "likely", isScam: true });
  });
  it.each(["01", "10", "14", "19"])("letter %s: still no warning signs", (id) => {
    const letter = JSON.parse(readFileSync(`tests/fixtures/${id}.json`, "utf8"));
    expect(weigh(letter.ocrText, extractionSchema.parse(letter.extraction), letter.opinion).scamResult).toBe("no-signs");
  });

  it("asks Sarvam about a very short message, which is never called fine", () => {
    const text = "Sir, chhe number aaye kya?";
    expect(shortMessage(text, { verdict: "likely_scam", quotes: ["chhe number aaye kya"] })).toMatchObject({ scamResult: "likely", isScam: true });
    for (const opinion of [noSigns, notSure, likely, null]) expect(shortMessage(text, opinion)).toMatchObject({ scamResult: "not-sure", needsBetterPhoto: true });
  });
});
