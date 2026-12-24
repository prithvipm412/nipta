import { describe, expect, it } from "vitest";
import type { Reading } from "./app-adapter";
import { answerKey, type Letter } from "./data";
import { daysBetween, grade, senderMatches } from "./grade";
import { runEval } from "./run";

const today = answerKey.reference_date;
const letter = (id: string): Letter => answerKey.letters.find((l) => l.id === id)!;

/** The answer a perfect app would give. */
function perfect(l: Letter): Reading {
  const deadline = l.is_scam ? null : (l.deadline ?? null);
  return {
    docType: l.doc_type,
    isScam: l.is_scam,
    scamFlags: l.is_scam ? ["link"] : [],
    sender: l.is_scam ? null : l.sender!,
    deadline,
    daysLeft: deadline && daysBetween(today, deadline),
    needsBetterPhoto: l.image_quality === "cropped",
  } as Reading;
}
const check = (id: string, change: Partial<Reading> = {}) => grade(letter(id), { ...perfect(letter(id)), ...change }, today).join("; ");

describe("grading", () => {
  it.each(answerKey.letters.map((l) => l.id))("passes a perfect answer for letter %s", (id) => {
    expect(check(id)).toBe("");
  });

  it("catches a wrong date, on clear and on bad photos", () => {
    expect(check("07", { deadline: "2026-11-30", daysLeft: -24 })).toContain("WRONG DATE");
    expect(check("21", { deadline: "2027-01-21", daysLeft: 28 })).toContain("WRONG DATE");
    expect(check("21", { deadline: "2027-01-21", daysLeft: 28, needsBetterPhoto: true })).toContain("WRONG DATE");
    expect(check("19", { deadline: "2026-12-08", daysLeft: -16 })).toContain("WRONG DATE");
  });
  it("catches a date invented for the cropped letter, even the true one", () => {
    expect(check("25", { deadline: "2027-01-04", daysLeft: 11 })).toContain("WRONG DATE");
  });
  it("catches a cropped letter with no request for a full photo", () => {
    expect(check("25", { needsBetterPhoto: false })).toContain("full photo");
  });
  it("catches a missing deadline, a wrong type and wrong days left", () => {
    expect(check("01", { deadline: null, daysLeft: null })).toContain("no deadline found");
    expect(check("07", { docType: "rekyc_advance_notice" })).toContain("rekyc_reminder");
    expect(check("01", { daysLeft: 37 })).toContain("days left");
  });
  it("catches missed scams, false alarms and scams without reasons", () => {
    expect(check("15", { isScam: false })).toContain("MISSED SCAM");
    expect(check("01", { isScam: true, scamFlags: ["otp"] })).toContain("FALSE ALARM");
    expect(check("16", { scamFlags: [] })).toContain("no reasons");
  });
  it("accepts a request for a better photo only when the photo is bad", () => {
    const unsure = { docType: null, sender: null, deadline: null, daysLeft: null, needsBetterPhoto: true };
    expect(check("23", unsure)).toBe("");
    expect(check("07", unsure)).toContain("perfectly clear");
  });
});

describe("sender", () => {
  const key05 = letter("05").sender!;
  it("accepts either script and small formatting differences", () => {
    expect(senderMatches(key05, "सहयोग वैली बैंक, हज़रतगंज शाखा, लखनऊ")).toBe(true);
    expect(senderMatches(key05, "सहयोग वैली बैंक · हजरतगंज शाखा · लखनऊ")).toBe(true);
    expect(senderMatches("Sahyog Valley Bank", "सहयोग वैली बैंक")).toBe(true);
    expect(senderMatches("Kesari Bank Ltd, Camp Branch, Pune", "KESARI BANK LIMITED, Camp Branch, Pune")).toBe(true);
  });
  it("rejects the wrong bank, the wrong branch or a missing branch", () => {
    expect(senderMatches(key05, "केसरी बैंक लिमिटेड, हज़रतगंज शाखा, लखनऊ")).toBe(false);
    expect(senderMatches(key05, "सहयोग वैली बैंक, चौक शाखा, लखनऊ")).toBe(false);
    expect(senderMatches("Kesari Bank Ltd, Baner Branch, Pune", "Kesari Bank Ltd")).toBe(false);
  });
});

describe("running the eval", () => {
  it("reports a crash or a malformed answer as a failure", async () => {
    const crash = await runEval(() => Promise.reject(new Error("boom")), "replay", [letter("01")]);
    expect(crash[0]).toMatchObject({ status: "fail", problems: ["the app crashed: boom"] });
    const malformed = await runEval(async () => ({ deadline: "31 January 2027" }), "replay", [letter("01")]);
    expect(malformed[0].status).toBe("fail");
  });
  it("never counts a letter as passed when there is no app", async () => {
    const results = await runEval(null, "replay", answerKey.letters);
    expect(results).toHaveLength(25);
    expect(results.every((r) => r.status === "not tested")).toBe(true);
  });
});
