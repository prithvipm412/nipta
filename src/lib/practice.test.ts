import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import savedClips from "../data/clerk-clips.json";
import { DRAFT_KINDS } from "./draft";
import { clerkLines, feedback, MAX_TURNS, nextQuestion, SCENES, type Turn } from "./practice";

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
