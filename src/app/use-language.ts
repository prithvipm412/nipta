"use client";

import { useState, useSyncExternalStore } from "react";
import { APP_LANGUAGES, type AppLanguage } from "@/lib/languages";

const NAME = "nipta-language";

/** The language picked last time. It is kept only here, in the phone's own browser. English when there is none, or when this browser doesn't allow storage. */
export function savedLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(NAME);
    return APP_LANGUAGES.find((language) => language === saved) ?? "en";
  } catch {
    return "en";
  }
}

export function saveLanguage(language: AppLanguage) {
  try {
    localStorage.setItem(NAME, language);
  } catch {
    // Some browsers don't allow storage. Nipta then opens in English next time.
  }
}

const never = () => () => {};

/** The language to open in. The page arrives in English, because the server doesn't know what was picked, and changes once it runs on the phone. */
export function useOpeningLanguage(): AppLanguage {
  const [saved] = useState(savedLanguage);
  const onPhone = useSyncExternalStore(never, () => true, () => false);
  return onPhone ? saved : "en";
}
