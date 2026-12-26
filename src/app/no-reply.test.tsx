import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KYC_TYPES, type KycType } from "../lib/doc-types";
import { lostFact } from "../lib/keeps-facts";
import { APP_LANGUAGES } from "../lib/languages";
import { needsCase, NO_REPLY, PLAN_CASES } from "../lib/rules";
import { STATUSES, type Task } from "../lib/tasks";
import { TaskScreen } from "./tasks";

/** The owner's words of 26 December, after RBI's own pages were checked. A wrong number of days here could cost somebody their complaint. */
const APPROVED = [
  "No reply, or not satisfied?",
  "Complain to your bank first. Keep the complaint number, the date and a copy.",
  "If the bank doesn't reply within 30 days, or you aren't satisfied with its reply, you can complain to RBI for free at cms.rbi.org.in. Some kinds of complaint have a longer wait.",
  "Complain to RBI within 90 days after that wait ends, or after the bank's last message, whichever is later.",
  "Keep to the last date in the bank's letter, even if you complain.",
  "Based on RBI's Integrated Ombudsman Scheme, 2026.",
];

const task: Task = { id: "0".repeat(32), sender: "Asha Bank", docType: "rekyc_reminder", planCase: "no_change", deadline: "2099-01-31", isJoint: false, status: "given", language: "en" };
const nothing = () => {};
const screen = (change: Partial<Task>) =>
  renderToStaticMarkup(<TaskScreen task={{ ...task, ...change }} kept moved={false} title={(text) => text} onChange={nothing} onDelete={nothing} onSteps={nothing} onBack={nothing} onStartAgain={nothing} />).replaceAll("&#x27;", "'");
/** The block itself: the last section of the task screen. */
const block = (change: Partial<Task>) => /<section(?:(?!<section).)*<\/section>/.exec(screen(change).split("</fieldset>")[1])?.[0];

/** Part 12 of the review file: what the owner reads and approves. */
const part12 = readFileSync("docs/hindi-review.md", "utf8").split("\n## Part 12")[1].split("\n## ")[0];
const rows = [...part12.matchAll(/^\| U\d+ \| (.+?) \| (.+?) \|/gm)].map(([, en, hi]) => ({ en, hi }));
const waiting = part12.includes("**Waiting for the owner's check");

describe("if the bank doesn't reply", () => {
  it("the app says exactly what the owner approved, in this order", () => {
    expect(Object.values(NO_REPLY.en)).toEqual(APPROVED);
    expect([...block({})!.matchAll(/<(?:h3|p)[^>]*>(.*?)<\/(?:h3|p)>/g)].map(([, words]) => words)).toEqual(APPROVED);
  });

  const kinds = (Object.keys(KYC_TYPES) as KycType[]).flatMap((docType): Partial<Task>[] => (needsCase(docType) ? PLAN_CASES.map(({ value }) => ({ docType, planCase: value })) : [{ docType, planCase: null }]));
  it.each(STATUSES)("it is there only after 'I gave it to the bank', for every kind of letter (%s)", (status) => {
    for (const kind of kinds) {
      for (const isJoint of [false, true]) {
        const html = screen({ ...kind, isJoint, status });
        for (const line of APPROVED) expect(html.includes(line), `${JSON.stringify(kind)}: ${line}`).toBe(status === "given");
      }
    }
  });

  it.each(APP_LANGUAGES)("it is complete in every language, and says when it is in English (%s)", (language) => {
    const own = language === "hi" && NO_REPLY.hi;
    for (const line of Object.values(own || NO_REPLY.en)) expect(block({ language })).toContain(line);
    expect(block({ language })).toMatch(new RegExp(`^<section[^>]* lang="${own ? "hi" : "en"}"`));
  });

  it("the Hindi in Part 12 keeps every number and the web address, and isn't in the app before the owner approves it", () => {
    expect(rows.map(({ en }) => en)).toEqual(APPROVED);
    // Marathi is written in the same letters, so its check fits Hindi too.
    for (const { en, hi } of rows) expect(lostFact(en, hi, "mr"), hi).toBeNull();
    expect(NO_REPLY.hi && Object.values(NO_REPLY.hi)).toEqual(waiting ? null : rows.map(({ hi }) => hi));
  });

  it("the rules file has the same facts, with their source", () => {
    const rule = readFileSync("docs/kyc-rules.md", "utf8").split(`\n## ${NO_REPLY.rule}. `)[1].split("\n## ")[0];
    for (const fact of ["30 days", "90 days", "cms.rbi.org.in", "**Free,**", "Integrated Ombudsman Scheme, 2026", "https://www.rbi.org.in/Scripts/FAQDisplay.aspx?Id=153"]) expect(rule).toContain(fact);
  });
});
