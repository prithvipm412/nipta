import type { Language } from "@/lib/facts";

export function LanguageToggle({ language, onLanguage }: { language: Language; onLanguage: (language: Language) => void }) {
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
