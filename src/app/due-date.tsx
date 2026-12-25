import { daysBetween, formatDate, todayInIndia } from "@/lib/dates";
import type { AppLanguage } from "@/lib/languages";
import { fill } from "@/lib/safe-text";
import { textIn } from "@/lib/translate";
import { InEnglish } from "./in-english";
import { card } from "./styles";

export const DUE_DATE = {
  en: {
    by: "Do this by",
    unknown: "We don't know the last date. Ask your branch.",
    passed: "The last date has passed. Contact your branch now.",
    today: "Today is the last day.",
    dayLeft: "1 day left",
    daysLeft: "{n} days left",
  },
  hi: {
    by: "आख़िरी तारीख़",
    unknown: "हमें आख़िरी तारीख़ नहीं पता। अपनी शाखा से पूछें।",
    passed: "आख़िरी तारीख़ निकल चुकी है। अपनी शाखा से अभी संपर्क करें।",
    today: "आज आख़िरी दिन है।",
    dayLeft: "1 दिन बाकी",
    daysLeft: "{n} दिन बाकी",
  },
};

/** "37 days left". For a last date that hasn't passed. */
export function daysLeft(days: number, language: AppLanguage): string {
  const t = textIn(DUE_DATE, language);
  if (days === 0) return t.today;
  return days === 1 ? t.dayLeft : fill(t.daysLeft, { n: String(days) });
}

export function DueDate({ deadline, language }: { deadline: string | null; language: AppLanguage }) {
  const t = textIn(DUE_DATE, language);
  if (!deadline) {
    return (
      <p className={`${card} text-lg font-semibold text-warn`}>
        {t.unknown}
        <InEnglish language={language} above={t.unknown}>
          {DUE_DATE.en.unknown}
        </InEnglish>
      </p>
    );
  }
  const days = daysBetween(todayInIndia(), deadline);
  const left = (shown: AppLanguage) => (days < 0 ? textIn(DUE_DATE, shown).passed : daysLeft(days, shown));
  return (
    <div className={card}>
      <p className="text-sm font-semibold text-muted">{t.by}</p>
      <p className="text-xl font-bold">{formatDate(deadline, language)}</p>
      <p className="font-semibold text-warn">{left(language)}</p>
      <InEnglish language={language}>
        {DUE_DATE.en.by} {formatDate(deadline)}: {left("en")}
      </InEnglish>
    </div>
  );
}
