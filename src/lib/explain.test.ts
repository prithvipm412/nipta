import { describe, expect, it } from "vitest";
import { KYC_TYPES, type KycType } from "./doc-types";
import { explain, findUnsupported } from "./explain";
import { plainExplanation, type Facts } from "./facts";

const facts: Facts = {
  docType: "rekyc_advance_notice",
  sender: "Kesari Bank Ltd, Pune Camp Branch",
  deadline: "2027-01-31",
  consequence: "If KYC is not updated by the due date, some transactions in your account may be restricted.",
  isJoint: false,
};
const good = "Kesari Bank Ltd has written to you. Please update your KYC details by 31 January 2027. Otherwise some transactions may be restricted.";

it("accepts text that only uses known facts", () => expect(findUnsupported(good, facts, "en")).toBeNull());

it.each([
  ["a wrong date", good.replace("31 January", "30 January")],
  ["a date cut short", good.replace("31 January 2027", "1 January 2027")],
  ["a second date", `${good} You were first told on 10 December 2026.`],
  ["an amount", `${good} The fee is Rs 100.`],
  ["a phone number", `${good} Call 020-0000-4417.`],
  ["a period in words", `${good} The bank will confirm in two months.`],
  ["extra time", `${good} You can ask for more time.`],
  ["a link", `${good} Visit www.kesaribank.example.`],
  ["a document nobody asked for", `${good} Take your Aadhaar.`],
  ["no deadline at all", "Kesari Bank Ltd asks you to update your KYC details."],
  ["the wrong language", "Kesari Bank Ltd ने पत्र भेजा है। 31 January 2027 तक KYC अपडेट करें।"],
])("rejects %s", (_, text) => expect(findUnsupported(text, facts, "en")).not.toBeNull());

it("rejects a consequence the letter doesn't state", () => {
  const silent = { ...facts, consequence: null };
  expect(findUnsupported("Kesari Bank Ltd asks you to update your KYC details by 31 January 2027.", silent, "en")).toBeNull();
  expect(findUnsupported("Kesari Bank Ltd asks for your KYC by 31 January 2027. If nothing is done, the bank may take action.", silent, "en")).not.toBeNull();
  expect(findUnsupported("Kesari Bank Ltd चाहता है कि आप 31 जनवरी 2027 तक KYC अपडेट करें। अगर नहीं किया, तो बैंक कार्रवाई कर सकता है।", silent, "hi")).not.toBeNull();
});
it("rejects a consequence made to sound certain", () => {
  expect(findUnsupported(good.replace("may be restricted", "will stop"), facts, "en")).not.toBeNull();
});
it("rejects the wrong language around a Hindi or English bank name", () => {
  const hindiBank = { ...facts, sender: "केसरी बैंक, पुणे", consequence: null };
  expect(findUnsupported("This letter is from केसरी बैंक, पुणे. Please update your KYC details by 31 January 2027.", hindiBank, "en")).toBeNull();
  expect(findUnsupported("केसरी बैंक ने यह पत्र भेजा है। 31 January 2027 तक KYC अपडेट करें।", hindiBank, "en")).not.toBeNull();
  expect(findUnsupported("Kesari Bank Ltd चाहता है कि आप 31 जनवरी 2027 तक KYC अपडेट करें। इसका consequence यह है कि लेन-देन रुक सकता है।", facts, "hi")).not.toBeNull();
});
it("must tell joint holders that everyone has to act", () => {
  expect(findUnsupported(good, { ...facts, isJoint: true }, "en")).not.toBeNull();
  expect(findUnsupported(`${good} Every holder must do this.`, { ...facts, isJoint: true }, "en")).toBeNull();
});
it("rejects a respelt bank name", () => {
  expect(findUnsupported(good.replace("Kesari", "Kesri"), facts, "en")).not.toBeNull();
});

it("rejects any date when the deadline isn't known", () => {
  expect(findUnsupported(good, { ...facts, deadline: null }, "en")).not.toBeNull();
});

describe("fixed wording", () => {
  it.each(Object.keys(KYC_TYPES) as KycType[])("states the facts for %s in both languages", (docType) => {
    expect(plainExplanation({ ...facts, docType }, "en")).toContain("31 January 2027");
    expect(plainExplanation({ ...facts, docType }, "hi")).toContain("31 जनवरी 2027");
    expect(plainExplanation({ ...facts, docType, deadline: null }, "en")).toContain("ask your branch");
  });
});

it("always gives an explanation, even with no saved answer", async () => {
  const answer = await explain({ ...facts, sender: "Some Other Bank" }, "hi");
  expect(answer.from).toBe("template");
  expect(answer.text).toContain("Some Other Bank");
});
