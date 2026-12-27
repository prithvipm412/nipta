import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KYC_TYPES, type KycType } from "./doc-types";
import { needsCase, PLAN_CASES, planFor, type Plan, type PlanCase } from "./rules";

const all: [string, Plan][] = (Object.keys(KYC_TYPES) as KycType[]).flatMap((docType) =>
  (needsCase(docType) ? PLAN_CASES.map((c) => c.value as PlanCase | null) : [null]).map((planCase): [string, Plan] => [
    `${docType} ${planCase ?? ""}`,
    planFor({ docType, isJoint: true }, planCase)!,
  ]),
);
const lines = (plan: Plan) => [...plan.steps, ...plan.documents, ...plan.ids, ...plan.notes];

describe.each(all)("%s", (_, plan) => {
  it("has steps, and every line has a rule from docs/kyc-rules.md in both languages", () => {
    const rules = readFileSync("docs/kyc-rules.md", "utf8");
    expect(plan.steps.length).toBeGreaterThan(0);
    for (const line of lines(plan)) {
      expect(rules).toContain(`## ${line.rule}.`);
      expect(line.en).toMatch(/^[\x20-\x7E]+$/);
      expect(line.hi).toMatch(/[\u0900-\u097F]/);
    }
  });
  it("never mentions a date, a period or extra time", () => {
    for (const { en } of lines(plan)) expect(en).not.toMatch(/\b(?:days?|weeks?|months?|years?|extra time|more time|extension)\b/i);
  });
});

it("asks what changed only for a KYC update", () => {
  expect(planFor({ docType: "rekyc_reminder", isJoint: false }, null)).toBeNull();
  expect(planFor({ docType: "pan_missing", isJoint: false }, null)?.documents[0].en).toContain("Form 60");
});
it("never promises that the bank can't ask for documents, because with expired ones it must (para 42(5)(i))", () => {
  for (const [name, plan] of all) for (const { en, hi } of lines(plan)) expect(`${en} ${hi}`, name).not.toMatch(/that is enough|don't need (?:any |new )?documents|दस्तावेज़ों की ज़रूरत नहीं/i);
  // The owner's words of 26 December, as they stand in the review file.
  const { en, hi } = planFor({ docType: "rekyc_reminder", isJoint: false }, "no_change")!.steps[1];
  expect(en).toBe(
    "Give a self-declaration that your KYC details have not changed. That is usually enough. The bank may still ask for new documents, for example if the ones it has have expired. Take your ID and address proof with you, just in case.",
  );
  expect(readFileSync("docs/hindi-review.md", "utf8")).toContain(`| E6 | ${en} | ${hi} |`);
});
it("says that the bank may ask for proof of a new address, and never that it must (para 42(3)(iii))", () => {
  // The owner's words of 27 December, as they stand in the review file: after the declaration, before the bank confirms the address.
  const [en, hi] = ["The bank may also ask for proof of the new address.", "बैंक नए पते का प्रमाण भी माँग सकता है।"];
  for (const [name, { steps, documents }] of all) {
    const at = steps.findIndex((step) => step.en === en);
    expect(at, name).toBe(name.endsWith("address_only") ? 2 : -1);
    if (at < 0) continue;
    expect(steps[at]).toEqual({ rule: "R4", en, hi });
    expect(steps[at - 1].en).toBe("Give a self-declaration with your new address.");
    expect(steps[at + 1].en).toMatch(/^The bank will then confirm the new address\./);
    // It isn't something the user must bring.
    expect(documents).toEqual([]);
  }
  expect(readFileSync("docs/hindi-review.md", "utf8")).toContain(`| ${en} | ${hi} |`);
});
it("asks for no documents when nothing changed", () => {
  expect(planFor({ docType: "rekyc_advance_notice", isJoint: false }, "no_change")?.documents).toEqual([]);
});
it("tells joint holders that everyone must act", () => {
  expect(planFor({ docType: "rekyc_advance_notice", isJoint: true }, "other_change")?.notes[0].rule).toBe("R11");
  expect(planFor({ docType: "rekyc_advance_notice", isJoint: false }, "other_change")?.notes).toEqual([]);
});
it("gives the originals-and-copy tip only where R5 does", () => {
  for (const [name, plan] of all) expect(plan.suggestCopies).toBe(name.endsWith("other_change"));
});
