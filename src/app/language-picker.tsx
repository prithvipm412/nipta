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

/** Every language: the two checked ones as buttons, and the nine machine-translated ones in a list. */
export function LanguagePicker({
  language,
  oneList = false,
  onLanguage,
}: {
  language: AppLanguage;
  /** All of them in the list, for a scam warning, which has only one button. */
  oneList?: boolean;
  onLanguage: (language: AppLanguage) => void;
}) {
  return (
    <div className="space-y-2">
      {!oneList && <LanguageToggle language={language} onLanguage={onLanguage} />}
      <select
        aria-label={oneList ? "Language / भाषा" : "More languages"}
        className={`${input} ${isTranslated(language) ? "border-brand font-semibold" : ""} text-ink`}
        value={oneList || isTranslated(language) ? language : ""}
        autoComplete="off"
        onChange={(event) => onLanguage(event.target.value as AppLanguage)}
      >
        {oneList ? (
          <>
            <option value="en">English</option>
            <option value="hi">हिंदी (Hindi)</option>
          </>
        ) : (
          <option value="" disabled>
            বাংলা, मराठी, தமிழ், తెలుగు…
          </option>
        )}
        {TRANSLATED_LANGUAGES.map((option) => (
          <option key={option} value={option}>
            {TRANSLATED[option].own} ({TRANSLATED[option].english})
          </option>
        ))}
      </select>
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
