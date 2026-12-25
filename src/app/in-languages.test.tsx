import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { scamReasons } from "../../scripts/english-lines";
import { formatDate, todayInIndia } from "../lib/dates";
import { TRANSLATED, TRANSLATED_LANGUAGES } from "../lib/languages";
import type { Task } from "../lib/tasks";
import { DueDate } from "./due-date";
import { LanguagePicker, MACHINE_NOTE } from "./language-picker";
import { SCAM_RESULT, ScamResultNote } from "./scam-result";
import { reasonIn, SCREENS, screensIn } from "./screen-text";
import { TaskList } from "./tasks";

const shown = (element: ReactElement) =>
  renderToStaticMarkup(element)
    .replace(/<[^>]*>/g, " ")
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ");
const inDays = (days: number) => new Date(Date.parse(`${todayInIndia()}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const nothing = () => {};

describe.each(TRANSLATED_LANGUAGES)("in %s", (language) => {
  const script = new RegExp(`\\p{Script=${{ bn: "Bengali", gu: "Gujarati", kn: "Kannada", ml: "Malayalam", mr: "Devanagari", or: "Oriya", pa: "Gurmukhi", ta: "Tamil", te: "Telugu" }[language]}}`, "u");

  it("a deadline is there in English too", () => {
    const deadline = inDays(38);
    const text = shown(<DueDate deadline={deadline} language={language} />);
    expect(text).toContain(formatDate(deadline, language));
    expect(text).toContain(`Do this by ${formatDate(deadline)}: 38 days left`);
    expect(text).toMatch(script);
    expect(shown(<DueDate deadline={inDays(-1)} language={language} />)).toContain("The last date has passed. Contact your branch now.");
    expect(shown(<DueDate deadline={null} language={language} />)).toContain("We don't know the last date. Ask your branch.");
  });

  it("a last date in the task list is there in English too", () => {
    const task: Task = { id: "1", sender: "Asha Bank", docType: "pan_missing", deadline: "2027-01-31", isJoint: false, planCase: null, language, status: "todo" };
    const text = shown(<TaskList tasks={[task]} language={language} onOpen={nothing} />);
    expect(text).toContain(`31 ${TRANSLATED[language].months[0]} 2027`);
    expect(text).toContain("Last date: 31 January 2027");
    expect(shown(<TaskList tasks={[{ ...task, deadline: null }]} language={language} onOpen={nothing} />)).toContain("Last date: Not known");
  });

  it.each(["likely", "not-sure", "no-signs"] as const)("the scam result '%s' is there in English too", (result) => {
    const text = shown(<ScamResultNote result={result} language={language} />);
    expect(text).toContain(SCAM_RESULT[result].en);
    expect(text).toMatch(script);
  });

  it("every reason for a scam warning can be shown", () => {
    for (const reason of [...scamReasons(), "It says: “share the {code} now”"]) expect(reasonIn(reason, language).length).toBeGreaterThan(5);
    expect(reasonIn("It says: “share the {code} now”", language)).toContain("share the {code} now");
  });

  it("the picker says that a machine translated it, in English too", () => {
    const text = shown(<LanguagePicker language={language} hasHindi onLanguage={nothing} />);
    expect(text).toContain(MACHINE_NOTE);
    expect(screensIn(language).scam).not.toBe(SCREENS.scam);
  });
});

it.each(["en", "hi"] as const)("%s has no such note, and no doubled deadline", (language) => {
  expect(shown(<LanguagePicker language={language} hasHindi onLanguage={nothing} />)).not.toContain(MACHINE_NOTE);
  const text = shown(<DueDate deadline="2099-01-31" language={language} />);
  expect(text.match(/31/g)).toHaveLength(1);
});
