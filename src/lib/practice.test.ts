import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import savedClips from "../data/clerk-clips.json";
import type { KycType } from "./doc-types";
import { DRAFT_KINDS, ID_NAMES, type DraftKind } from "./draft";
import { CASE_DOCUMENTS, clerkLines, feedback, feedbackShapes, MAX_TURNS, nextQuestion, SCENES, type Turn } from "./practice";
import { planFor, type PlanCase } from "./rules";
import { findUnapproved } from "./safe-text";

function play(kind: (typeof DRAFT_KINDS)[number], answer: (turn: number) => boolean): Turn[] {
  const turns: Turn[] = [];
  for (let next; (next = nextQuestion(kind, turns)); ) {
    turns.push({ id: next.id, covered: answer(turns.length) });
    expect(turns.length).toBeLessThanOrEqual(MAX_TURNS);
  }
  return turns;
}

describe.each(DRAFT_KINDS)("%s", (kind) => {
  it("asks every question once when all answers are good, then gives two lines", () => {
    const turns = play(kind, () => true);
    expect(turns.map((turn) => turn.id)).toEqual(SCENES[kind]);
    expect(feedback(kind, turns, "en")[1]).toContain("didn't miss anything");
  });
  it.each(Array.from({ length: 64 }, (_, i) => i))("never passes six turns and never skips a question (pattern %i)", (pattern) => {
    const turns = play(kind, (turn) => Boolean((pattern >> turn) & 1));
    expect(new Set(turns.map((turn) => turn.id))).toEqual(new Set(SCENES[kind]));
    for (const language of ["en", "hi"] as const) {
      const lines = feedback(kind, turns, language);
      expect(lines).toHaveLength(2);
      for (const line of lines) expect(line).not.toMatch(/undefined|\n/);
    }
  });
});

it("asks again only once, then moves on", () => {
  const first: Turn = { id: "purpose", covered: false };
  expect(nextQuestion("no_change", [first])).toEqual({ id: "purpose", again: true });
  expect(nextQuestion("no_change", [first, first])).toEqual({ id: "nothing_changed", again: false });
});

it("counts a point covered on the second try, and names the first one missed", () => {
  const turns: Turn[] = [
    { id: "purpose", covered: false },
    { id: "purpose", covered: true },
    { id: "nothing_changed", covered: true },
    { id: "declaration", covered: false },
  ];
  const [well, next] = feedback("no_change", turns, "en");
  expect(well).toBe("You were clear about: why you came, that nothing has changed.");
  expect(next).toContain("signed self-declaration");
});

it("has a saved clip for every line, recorded from the words on the screen", () => {
  for (const { clip, text } of clerkLines()) {
    expect((savedClips as Record<string, string>)[clip], clip).toBe(text);
    expect(existsSync(`public/audio/clerk/${clip}.mp3`) && statSync(`public/audio/clerk/${clip}.mp3`).size > 5000, clip).toBe(true);
  }
});

it("never has the clerk ask for a secret, a payment or a date", () => {
  for (const { text } of clerkLines()) expect(text).not.toMatch(/otp|\bpin\b|cvv|password|fee|₹|ओटीपी|पासवर्ड|शुल्क/i);
});

describe("the feedback names only documents the rules list for that case", () => {
  /** Every document the practice can talk about, by its gap name, as people would see it. */
  const SEEN: Record<string, RegExp> = {
    selfDeclaration: /declaration|घोषणा/i,
    ids: new RegExp([...ID_NAMES.en, ...ID_NAMES.hi].join("|"), "i"),
    pan: /\bPAN\b/,
    form: /form 60|फ़ॉर्म 60/i,
    photo: /photo|फ़ोटो/i,
  };
  const planOf = (kind: DraftKind) => {
    const isCase = ["no_change", "address_only", "other_change"].includes(kind);
    return planFor({ docType: isCase ? "rekyc_reminder" : (kind as KycType), isJoint: false }, isCase ? (kind as PlanCase) : null)!;
  };

  it.each(DRAFT_KINDS)("%s: the list is the same as in the plan", (kind) => {
    const { steps, documents, ids } = planOf(kind);
    const plan = [...steps, ...documents, ...ids].flatMap(({ en, hi }) => [en, hi]).join("\n");
    // "You don't need new documents" and the ways to reach the bank aren't documents to bring.
    for (const [name, words] of Object.entries(SEEN)) expect(CASE_DOCUMENTS[kind].includes(name), name).toBe(words.test(plan));
  });

  it.each(DRAFT_KINDS)("%s: no other document is praised or suggested, whatever the answers and whichever ID was named", (kind) => {
    for (let pattern = 0; pattern < 64; pattern++) {
      for (const named of [undefined, ...ID_NAMES.en.keys()]) {
        const turns = play(kind, (turn) => Boolean((pattern >> turn) & 1)).map((turn) => (turn.id === "id" && turn.covered ? { ...turn, named } : turn));
        for (const language of ["en", "hi"] as const) {
          const lines = feedback(kind, turns, language).join(" ");
          for (const [name, words] of Object.entries(SEEN)) if (words.test(lines)) expect(CASE_DOCUMENTS[kind], lines).toContain(name);
          expect(lines).not.toMatch(/[{}]|bank's letter|बैंक का पत्र/);
        }
      }
    }
  });

  it("uses the explanation's check, so a document from another case or an invented one is refused", () => {
    const allowed = (kind: DraftKind, text: string) => findUnapproved(text, feedbackShapes(kind, "en")) === null;
    expect(allowed("other_change", "that you have your {id}")).toBe(true);
    expect(allowed("no_change", "that you have your {id}")).toBe(false);
    expect(allowed("pan_missing", "Say that you have brought {photo}.")).toBe(false);
    expect(allowed("minor_to_major", "Say that you have brought {photo}.")).toBe(true);
    expect(allowed("other_change", "that you have your ration card")).toBe(false);
    expect(allowed("other_change", "Say that you have brought {photo} and an electricity bill.")).toBe(false);
  });

  it("names the ID the person said, and praises the address only when that ID is one the bank accepts", () => {
    const turns = (named?: number): Turn[] => [
      { id: "purpose", covered: true },
      { id: "id", covered: named !== undefined, named },
      { id: "id_address", covered: true },
      { id: "ask_back", covered: true },
    ];
    expect(feedback("deemed_ovd_followup", turns(2), "en")[0]).toBe("You were clear about: why you came, that you have your Aadhaar, that your ID shows your current address, how you will know the work is done.");
    const [well, next] = feedback("deemed_ovd_followup", turns(), "en");
    expect(well).toBe("You were clear about: why you came, how you will know the work is done.");
    expect(next).toBe("Next time: Name the ID you will bring: passport, driving licence, Aadhaar, voter ID, NREGA job card or National Population Register letter.");
  });
});
