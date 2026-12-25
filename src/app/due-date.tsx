import { daysBetween, formatDate, todayInIndia } from "@/lib/dates";
import type { Language } from "@/lib/facts";
import { card } from "./styles";

const TEXT = {
  en: {
    by: "Do this by",
    unknown: "We don't know the last date. Ask your branch.",
    passed: "The last date has passed. Contact your branch now.",
    today: "Today is the last day.",
    daysLeft: (n: number) => (n === 1 ? "1 day left" : `${n} days left`),
  },
  hi: {
    by: "आख़िरी तारीख़",
    unknown: "हमें आख़िरी तारीख़ नहीं पता। अपनी शाखा से पूछें।",
    passed: "आख़िरी तारीख़ निकल चुकी है। अपनी शाखा से अभी संपर्क करें।",
    today: "आज आख़िरी दिन है।",
    daysLeft: (n: number) => `${n} दिन बाकी`,
  },
};

export function DueDate({ deadline, language }: { deadline: string | null; language: Language }) {
  const t = TEXT[language];
  if (!deadline) return <p className={`${card} text-lg font-semibold text-warn`}>{t.unknown}</p>;
  const days = daysBetween(todayInIndia(), deadline);
  return (
    <div className={card}>
      <p className="text-sm font-semibold text-muted">{t.by}</p>
      <p className="text-xl font-bold">{formatDate(deadline, language)}</p>
      <p className="font-semibold text-warn">{days < 0 ? t.passed : days === 0 ? t.today : t.daysLeft(days)}</p>
    </div>
  );
}
