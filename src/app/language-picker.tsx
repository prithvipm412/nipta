import type { Language } from "@/lib/facts";
import { isTranslated, TRANSLATED, TRANSLATED_LANGUAGES, type AppLanguage } from "@/lib/languages";
import { translate } from "@/lib/translate";
import { input } from "./styles";

/** The owner's words, 25 December. Shown with every machine-translated screen, in its language and in English. */
export const MACHINE_NOTE = "Machine-translated, not yet checked by a person. Letters in English and Hindi can be read.";

/** Two buttons, for the languages a person has checked. */
export function LanguageToggle({ language, onLanguage }: { language: AppLanguage; onLanguage: (language: Language) => void }) {
  return (
    <div className="flex gap-2" role="group" aria-label="Language / भाषा">
      {(["en", "hi"] as const).map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={language === option}
          onClick={() => onLanguage(option)}
          className={`flex-1 rounded-lg border border-brand px-3 py-3 font-semibold ${language === option ? "bg-brand text-white" : "text-brand"}`}
        >
          {option === "en" ? "English" : "हिंदी"}
        </button>
      ))}
    </div>
  );
}

/** The nine machine-translated languages, in a list. */
export function LanguagePicker({
  language,
  hasHindi,
  onLanguage,
}: {
  language: AppLanguage;
  /** The screens up to "Is this right?" have no checked Hindi yet, so there one choice stands for English and Hindi. */
  hasHindi: boolean;
  onLanguage: (language: AppLanguage) => void;
}) {
  const list = (
    <select
      aria-label={hasHindi ? "More languages" : "Language / भाषा"}
      className={`${input} ${isTranslated(language) ? "border-brand font-semibold" : ""} text-ink`}
      value={isTranslated(language) ? language : ""}
      autoComplete="off"
      onChange={(event) => onLanguage((event.target.value || "en") as AppLanguage)}
    >
      <option value="" disabled={hasHindi}>
        {hasHindi ? "বাংলা, मराठी, தமிழ், తెలుగు…" : "English / हिंदी"}
      </option>
      {TRANSLATED_LANGUAGES.map((option) => (
        <option key={option} value={option}>
          {TRANSLATED[option].own} ({TRANSLATED[option].english})
        </option>
      ))}
    </select>
  );
  return (
    <div className="space-y-2">
      {hasHindi && <LanguageToggle language={language} onLanguage={onLanguage} />}
      {list}
      {isTranslated(language) && (
        <p className="text-sm text-muted">
          {translate(MACHINE_NOTE, language)}
          <span lang="en" className="block">
            {MACHINE_NOTE}
          </span>
        </p>
      )}
    </div>
  );
}
