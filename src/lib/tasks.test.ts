import { describe, expect, it } from "vitest";
import { isKycType, KYC_TYPES, type KycType } from "./doc-types";
import { needsCase, PLAN_CASES } from "./rules";
import { followUp, inOrder, newTaskId, sameLetter, STATUSES, taskName, taskSchema, withoutOldAnswer, type Task } from "./tasks";

const task: Task = { id: newTaskId(), sender: "Kesari Bank, Pune", docType: "rekyc_reminder", planCase: "no_change", deadline: "2027-01-31", isJoint: false, status: "todo", language: "en" };
const kinds: Pick<Task, "docType" | "planCase">[] = (Object.keys(KYC_TYPES) as KycType[]).flatMap((docType): Pick<Task, "docType" | "planCase">[] => (needsCase(docType) ? PLAN_CASES.map(({ value }) => ({ docType, planCase: value })) : [{ docType, planCase: null }]));

describe("what a task keeps", () => {
  it("drops everything that isn't part of a task", () => {
    const more = { ...task, names: ["Asha Rao"], consequence: "Your account may be stopped.", photo: "x", rawText: "Dear customer", last4: "4417", address: "12 MG Road" };
    expect(taskSchema.parse(more)).toEqual(task);
    expect(Object.keys(taskSchema.shape).sort()).toEqual(["deadline", "docType", "id", "isJoint", "language", "planCase", "sender", "status"]);
  });
  it.each([{ deadline: "31 January" }, { deadline: "2027-02-30" }, { status: "sent" }, { docType: "scam_message" }, { id: "1" }, { sender: "" }])("refuses a damaged one: %j", (damage) => {
    expect(taskSchema.safeParse({ ...task, ...damage }).success).toBe(false);
  });
  it("forgets the answer about changes when the letter isn't a KYC update", () => {
    for (const docType of Object.keys(KYC_TYPES) as KycType[]) for (const { value: planCase } of PLAN_CASES) expect(withoutOldAnswer({ ...task, docType, planCase }), docType).toEqual({ ...task, docType, planCase: needsCase(docType) ? planCase : null });
  });
  it("gives each task its own ID", () => expect(new Set(Array.from({ length: 50 }, newTaskId)).size).toBe(50));
});

describe("the next step", () => {
  it.each(kinds.flatMap((kind) => STATUSES.map((status) => ({ ...kind, status }))))("exists in both languages: %j", (kind) => {
    for (const isJoint of [false, true]) {
      const lines = followUp({ ...kind, isJoint });
      expect(lines.length).toBeGreaterThan(0);
      for (const { en, hi } of lines) {
        expect(en).toMatch(/^[A-Z].*\.$/);
        expect(hi).toMatch(/[\u0900-\u097F].*।$/);
        // No date, amount or number may be stated here, and never extra time (R2). "Form 60" is a form's name.
        expect(`${en} ${hi}`.replace(/Form 60|फ़ॉर्म 60/g, "")).not.toMatch(/\d|month|year|महीने|साल/);
      }
    }
  });
  it("names a rule for every step the user must do", () => {
    for (const kind of kinds) expect(followUp({ ...kind, status: "todo", isJoint: false }).every(({ rule }) => rule), JSON.stringify(kind)).toBe(true);
  });
  it("asks for what this letter asks", () => {
    const next = (docType: KycType, planCase: Task["planCase"] = null) => followUp({ docType, planCase, status: "todo", isJoint: false })[0].en;
    expect(next("rekyc_reminder", "no_change")).toContain("have not changed");
    expect(next("rekyc_advance_notice", "address_only")).toContain("new address");
    expect(next("pan_missing")).toContain("Form 60");
    expect(next("deemed_ovd_followup")).toContain("current address");
    expect(next("minor_to_major")).toContain("account holder");
  });
  it("changes with what has happened", () => {
    expect(new Set(STATUSES.map((status) => followUp({ ...task, status })[0].en)).size).toBe(4);
    expect(followUp({ ...task, planCase: "address_only", status: "given" }).some(({ en }) => en.includes("may send a letter"))).toBe(true);
    expect(followUp({ ...task, status: "given" }).some(({ en }) => en.includes("may send a letter"))).toBe(false);
  });
  it("ignores an old answer when the letter turns out to ask for something else", () => {
    for (const { docType } of kinds.filter(({ planCase }) => planCase === null))
      for (const { value: planCase } of PLAN_CASES)
        for (const status of STATUSES) for (const isJoint of [false, true]) expect(followUp({ docType, planCase, status, isJoint }), `${docType} ${planCase} ${status}`).toEqual(followUp({ docType, planCase: null, status, isJoint }));
  });
  it("reminds every holder of a joint account until it's done", () => {
    for (const status of STATUSES) expect(followUp({ ...task, status, isJoint: true }).some(({ en }) => en.includes("Every account holder")), status).toBe(status !== "done");
  });
});

describe("the list", () => {
  it("shows open tasks first, the nearest last date at the top", () => {
    const list = [
      { ...task, id: "a", status: "done" as const, deadline: "2026-12-01" },
      { ...task, id: "b", deadline: null },
      { ...task, id: "c", deadline: "2027-03-01" },
      { ...task, id: "d", deadline: "2027-01-05" },
    ];
    expect(inOrder(list).map(({ id }) => id)).toEqual(["d", "c", "b", "a"]);
  });
  it("knows the same letter again, but not one that's finished", () => {
    expect(sameLetter([task], task)).toBe(task);
    expect(sameLetter([task], { ...task, deadline: "2027-02-01" })).toBeUndefined();
    expect(sameLetter([{ ...task, status: "done" }], task)).toBeUndefined();
  });
  it("names the task in both languages", () => {
    for (const type of Object.keys(KYC_TYPES)) if (isKycType(type)) expect(taskName({ docType: type }, "en")).toMatch(/^[A-Z]/);
    expect(taskName(task, "hi")).toBe("अपनी KYC जानकारी अपडेट करें");
  });
});
