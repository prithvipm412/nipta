import { expect, it } from "vitest";
import { loadHeldOut, runHeldOut } from "./held-out";

const messages = [
  { id: "H01", answer: "scam" as const, text: "a secret scam" },
  { id: "H02", answer: "genuine" as const, text: "a secret letter" },
];

it("passes only right answers, and reports nothing but the number and the result", async () => {
  expect(await runHeldOut(messages, async (text) => text.includes("scam"))).toEqual([
    { id: "H01", passed: true },
    { id: "H02", passed: true },
  ]);
  expect(await runHeldOut(messages, async () => true)).toEqual([
    { id: "H01", passed: true },
    { id: "H02", passed: false },
  ]);
});

it("counts a crash as a fail without repeating the message", async () => {
  const results = await runHeldOut(messages, async (text) => Promise.reject(new Error(text)));
  expect(results).toEqual([
    { id: "H01", passed: false },
    { id: "H02", passed: false },
  ]);
});

it("says when the file isn't there", () => expect(loadHeldOut("/nowhere/messages.json")).toBeNull());
