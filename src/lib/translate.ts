import bn from "../data/translations/bn.json";
import gu from "../data/translations/gu.json";
import kn from "../data/translations/kn.json";
import ml from "../data/translations/ml.json";
import mr from "../data/translations/mr.json";
import or from "../data/translations/or.json";
import pa from "../data/translations/pa.json";
import ta from "../data/translations/ta.json";
import te from "../data/translations/te.json";
import type { Language } from "./facts";
import { lostFact } from "./keeps-facts";
import { isTranslated, type AppLanguage, type Translated } from "./languages";

/** English line to translated line. Null marks a translation that was turned down, so the app shows the English. */
export type SavedLines = Record<string, string | null>;
/** Written once by scripts/translate.ts. Nothing is translated while somebody is using the app. */
export const SAVED: Record<Translated, SavedLines> = { bn, gu, kn, ml, mr, or, pa, ta, te };

const checked = new Map<string, string | null>();

/** The saved translation of one of the app's own English lines. Null when there is none, or when it lost one of the line's facts. */
export function translation(english: string, language: Translated): string | null {
  const key = `${language}|${english}`;
  let line = checked.get(key);
  if (line === undefined) {
    const saved = SAVED[language][english];
    line = saved && !lostFact(english, saved, language) ? saved : null;
    checked.set(key, line);
  }
  return line;
}

/** For the nine languages. In Hindi a line stays as it is here, because all Hindi is written by hand and stands beside its English. */
export const translate = (english: string, language: AppLanguage): string => (isTranslated(language) ? (translation(english, language) ?? english) : english);

/** A line the app has in English and Hindi, in any of its languages. */
export const lineIn = (line: Record<Language, string>, language: AppLanguage): string => (isTranslated(language) ? translate(line.en, language) : line[language]);

/** The `lang` mark for a line that stays in English on a page in one of the nine languages. Without it, a screen reader would read the English in that language's voice. */
export const langOf = (english: string, language: AppLanguage) => (isTranslated(language) && !translation(english, language) ? "en" : undefined);

type Texts = { [name: string]: string | Texts };
const each = (texts: Texts, change: (line: string) => string): Texts =>
  Object.fromEntries(Object.entries(texts).map(([name, text]) => [name, typeof text === "string" ? change(text) : each(text, change)]));

/** A whole table of such lines, in any language. */
export const textIn = <T extends Texts>(table: Record<Language, T>, language: AppLanguage): T =>
  isTranslated(language) ? (each(table.en, (line) => translate(line, language)) as T) : table[language];
