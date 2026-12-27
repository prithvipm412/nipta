import { readdirSync, readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { scamReasons } from "../../scripts/english-lines";
import { formatDate, todayInIndia } from "../lib/dates";
import { KYC_TYPES, type KycType } from "../lib/doc-types";
import { lostFact } from "../lib/keeps-facts";
import { APP_LANGUAGES, isTranslated, TRANSLATED, TRANSLATED_LANGUAGES } from "../lib/languages";
import { PHOTO_REFUSALS, READ_PROBLEMS } from "../lib/read-messages";
import type { Task } from "../lib/tasks";
import { DueDate } from "./due-date";
import { LanguagePicker, MACHINE_NOTE } from "./language-picker";
import { NextSteps, NO_PROGRESS } from "./next-steps";
import { OFFICIAL_NUMBER, SCAM_RESULT, ScamResultNote } from "./scam-result";
import { askIn, messageIn, reasonIn, SCREENS, screensIn } from "./screen-text";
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
    const text = shown(<LanguagePicker language={language} onLanguage={nothing} />);
    expect(text).toContain(MACHINE_NOTE);
    expect(screensIn(language).scam).not.toBe(SCREENS.en.scam);
  });
});

it.each(["en", "hi"] as const)("%s has no such note, and no doubled deadline", (language) => {
  expect(shown(<LanguagePicker language={language} onLanguage={nothing} />)).not.toContain(MACHINE_NOTE);
  const text = shown(<DueDate deadline="2099-01-31" language={language} />);
  expect(text.match(/31/g)).toHaveLength(1);
});

// In the nine other languages this one step is in English (owner's choice, 27 December), and is marked as English for screen readers.
it.each(APP_LANGUAGES)("the steps for a new address say that the bank may ask for proof of it (%s)", (language) => {
  const html = renderToStaticMarkup(
    <NextSteps
      facts={{ sender: "Asha Bank", docType: "rekyc_reminder", deadline: null, consequence: null, isJoint: false }}
      names={[]}
      explanationId={null}
      screen="plan"
      progress={{ ...NO_PROGRESS, language, planCase: "address_only" }}
      isTask={false}
      onOpen={nothing}
      onBack={nothing}
      onProgress={nothing}
      onTask={nothing}
      onStartAgain={nothing}
    />,
  );
  const steps = [...html.split("<ol")[1].split("</ol>")[0].matchAll(/<li( lang="en")?>(.*?)<\/li>/g)].map(([, marked, words]) => ({ marked: Boolean(marked), words }));
  expect(steps).toHaveLength(4);
  expect(steps[2].words).toBe(language === "hi" ? "बैंक नए पते का प्रमाण भी माँग सकता है।" : "The bank may also ask for proof of the new address.");
  expect(steps.map(({ marked }) => marked)).toEqual([false, false, isTranslated(language), false]);
});

type Texts = { [name: string]: string | Texts };
const pairs = (english: Texts, hindi: Texts): [string, string][] =>
  Object.entries(english).flatMap(([name, line]) => (typeof line === "string" ? [[line, hindi[name] as string] as [string, string]] : pairs(line, hindi[name] as Texts)));

describe("the first screens in Hindi", () => {
  const arriving = [...Object.values(READ_PROBLEMS), ...Object.values(PHOTO_REFUSALS), SCREENS.en.noInternet, SCREENS.en.badFile, SCREENS.en.noSample];
  const everyLine: [string, string][] = [
    ...pairs(SCREENS.en, SCREENS.hi),
    [OFFICIAL_NUMBER.en, OFFICIAL_NUMBER.hi],
    ...scamReasons().map((line): [string, string] => [line, reasonIn(line, "hi")]),
    ...arriving.map((line): [string, string] => [line, messageIn(line, "hi")]),
    ...(Object.keys(KYC_TYPES) as KycType[]).map((type): [string, string] => [KYC_TYPES[type], askIn(type, "hi")]),
  ];
  /** Names and short forms that stay in English letters, and placeholders. */
  const KEPT = "KYC PAN OTP PIN UPI ATM JPG PNG Nipta Sarvam cybercrime.gov.in n words quote button".split(" ");

  it.each(everyLine)("%s", (english, hindi) => {
    // Marathi is written in the same letters, so its check for a lost number, placeholder or web address fits Hindi too.
    expect(lostFact(english, hindi, "mr")).toBeNull();
    expect((hindi.match(/[a-z]+(?:\.[a-z]+)*/gi) ?? []).filter((word) => !KEPT.includes(word))).toEqual([]);
  });

  it("the kinds of letter can be told apart in the list", () => {
    expect(new Set((Object.keys(KYC_TYPES) as KycType[]).map((type) => askIn(type, "hi"))).size).toBe(Object.keys(KYC_TYPES).length);
  });

  it("a quote from the message stays as it is", () => {
    expect(reasonIn("It says: “share the {code} now”", "hi")).toBe("इसमें लिखा है: “share the {code} now”");
  });

  it.each(["likely", "not-sure", "no-signs"] as const)("the scam result '%s' has the English underneath", (result) => {
    const text = shown(<ScamResultNote result={result} language="hi" />);
    expect(text.indexOf(SCAM_RESULT[result].hi)).toBeGreaterThanOrEqual(0);
    expect(text.indexOf(SCAM_RESULT[result].en)).toBeGreaterThan(text.indexOf(SCAM_RESULT[result].hi));
  });
});

it.each(APP_LANGUAGES)("on a scam warning every language is in one list, with no button (%s)", (language) => {
  const html = renderToStaticMarkup(<LanguagePicker language={language} oneList onLanguage={nothing} />);
  expect(html).not.toContain("<button");
  expect([...html.matchAll(/<option value="(\w*)"/g)].map(([, value]) => value)).toEqual([...APP_LANGUAGES]);
});

// Left out: Marathi, which is spelled without this dot, and the scam check, which looks for the words that messages use.
it("our Hindi always has the dot in ख़ुद, तरीक़ा, आख़िरी and तारीख़", () => {
  const noDot = /ख(?!\u093C)ुद|तरीक(?!\u093C)|आख(?!\u093C)िर|तारीख(?!\u093C)/;
  for (const word of ["खुद", "तरीके", "आखिरी", "तारीखें"]) expect(word).toMatch(noDot);
  const files = ["src", "scripts"].flatMap((folder) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map((file) => `${folder}/${file}`));
  const ours = files.filter((file) => /\.(?:tsx?|json)$/.test(file) && !/\.test\.|asks-for-code|scam-check|translations\/mr/.test(file));
  expect(ours).toContain("src/app/practice.tsx");
  expect(ours.filter((file) => noDot.test(readFileSync(file, "utf8").normalize("NFC")))).toEqual([]);
});
