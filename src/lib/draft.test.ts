import { describe, expect, it } from "vitest";
import savedDrafts from "../data/saved-drafts.json";
import { BLANK, DRAFT_KINDS, draftKind, draftLetter, draftShapes, ID_NAMES, savedDraftKey, type DraftDetails } from "./draft";
import { IDS } from "./rules";
import { findUnapproved } from "./safe-text";

const empty: DraftDetails = { name: "", last4: "", address: "", change: "", id: null, pan: null };
const base = { sender: "Kesari Bank Ltd, Pune Camp Branch", details: empty, today: "2026-12-25" };

describe.each(DRAFT_KINDS)("%s", (kind) => {
  it.each(["en", "hi"] as const)("has an approved saved letter with nothing left unfilled (%s)", (language) => {
    expect(findUnapproved((savedDrafts as Record<string, string>)[savedDraftKey(kind, language)] ?? "", draftShapes(kind, language))).toBeNull();
    for (const written of [undefined, "Something else."]) {
      const { text, from } = draftLetter({ ...base, kind, language }, written);
      expect(from).toBe(written ? "fixed" : "ai");
      expect(text).toContain(base.sender);
      expect(text).toContain(BLANK);
      expect(text).not.toMatch(/[{}]|undefined|null/);
    }
  });
});

const good = "I am writing in reply to your letter. I declare that {declaration}. Please update your records.";
it.each([
  "I will pay a fee of five hundred rupees.",
  "I am enclosing my birth certificate.",
  "Please close my account.",
  "I will visit on Monday.",
  "My OTP is attached.",
  "I agree to any penalty.",
  "I am enclosing {documents}.",
])("a bad sentence means the fixed letter is used: %s", (sentence) => {
  const { text, from } = draftLetter({ ...base, kind: "no_change", language: "en" }, `${good} ${sentence}`);
  expect(from).toBe("fixed");
  expect(text).not.toContain(sentence);
});

it("puts in only what the user typed or chose", () => {
  const details: DraftDetails = { name: "Ramesh Kulkarni", last4: "4417", address: "12 MG Road,\nPune 411001.", change: "", id: 0, pan: "form60" };
  const address = draftLetter({ ...base, details, kind: "address_only", language: "en" }).text;
  expect(address).toContain("my new address is: 12 MG Road, Pune 411001.");
  expect(address).toContain("Account: XXXX 4417");
  expect(address).toContain("Name: Ramesh Kulkarni");
  const other = draftLetter({ ...base, details, kind: "other_change", language: "en" }).text;
  expect(other).toContain("my ID (passport) and Form 60, as I do not have a PAN");
  expect(other).toContain(`changed as follows: ${BLANK}`);
  expect(draftLetter({ ...base, details, kind: "no_change", language: "en" }).text).not.toMatch(/passport|PAN|MG Road/);
});

it("only ever offers copies of an ID or PAN card, never the card itself", () => {
  for (const kind of DRAFT_KINDS) {
    for (const pan of [null, "pan", "form60"] as const) {
      for (const id of [null, 0]) {
        const details: DraftDetails = { ...empty, id, pan };
        const en = draftLetter({ ...base, details, kind, language: "en" }).text;
        expect(en.replace(/a copy of my (?:ID|PAN card)/g, "")).not.toMatch(/\bmy (?:ID|PAN)\b/);
        const hi = draftLetter({ ...base, details, kind, language: "hi" }).text;
        expect(hi.replace(/पहचान पत्र \([^)]*\) की कॉपी|PAN कार्ड की कॉपी/g, "")).not.toMatch(/मेर[ाे] (?:पहचान पत्र|PAN)/);
      }
    }
  }
});

describe("the Hindi letter's grammar", () => {
  const hindi = (kind: (typeof DRAFT_KINDS)[number], details: Partial<DraftDetails>, written?: string) =>
    draftLetter({ ...base, details: { ...empty, ...details }, kind, language: "hi" }, written).text;

  it.each([
    [undefined, "मेरी घोषणा है कि मेरी", "\n\nभवदीय,\n"],
    ["male", "मैं घोषणा करता हूँ कि मेरी", "\n\nभवदीय,\n"],
    ["female", "मैं घोषणा करती हूँ कि मेरी", "\n\nभवदीया,\n"],
  ] as const)("follows the writer, or fits anyone when it's skipped: %s", (writer, declaration, closing) => {
    // Both the saved letter and the fixed wording.
    for (const written of [undefined, "Something else."]) {
      const text = hindi("no_change", { writer }, written);
      expect(text).toContain(declaration);
      expect(text).toContain(closing);
      expect(text.match(/घोषणा/g)).toHaveLength(2); // the subject line, and once in the letter
    }
  });

  it("says हैं for several documents and है for one", () => {
    for (const id of [null, 2]) {
      for (const pan of [null, "pan", "form60"] as const) {
        for (const kind of ["other_change", "minor_to_major"] as const) expect(hindi(kind, { id, pan })).toMatch(/ संलग्न हैं।/);
        for (const kind of ["pan_missing", "deemed_ovd_followup"] as const) expect(hindi(kind, { id, pan })).toMatch(/ संलग्न है।/);
      }
    }
  });

  it("changes nothing in English", () => {
    const english = (writer?: "male" | "female") => draftLetter({ ...base, details: { ...empty, writer }, kind: "no_change", language: "en" }).text;
    expect(english("female")).toBe(english());
  });
});

it("offers the same IDs as the rules, in the same order", () => {
  expect(ID_NAMES.en).toHaveLength(IDS.length);
  expect(ID_NAMES.hi).toHaveLength(IDS.length);
  ID_NAMES.en.forEach((name, i) => expect(IDS[i].en.toLowerCase()).toContain(name.toLowerCase()));
});

it("needs the user's case for a KYC update only", () => {
  expect(draftKind("rekyc_reminder", null)).toBeNull();
  expect(draftKind("rekyc_reminder", "no_change")).toBe("no_change");
  expect(draftKind("pan_missing", null)).toBe("pan_missing");
});
