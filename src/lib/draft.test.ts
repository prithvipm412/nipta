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
