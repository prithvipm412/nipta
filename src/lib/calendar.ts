import { daysBetween } from "./dates";
import { isTranslated, type AppLanguage } from "./languages";
import { fill } from "./safe-text";
import { taskName, type Task } from "./tasks";
import { textIn } from "./translate";

export const CALENDAR = {
  en: { title: "Last date for KYC: {bank}", note: "This is the date you confirmed in Nipta. The bank's own letter has the final word." },
  hi: { title: "KYC की आख़िरी तारीख़: {bank}", note: "यह वही तारीख़ है जो आपने Nipta में सही बताई थी। बैंक के पत्र में लिखी तारीख़ ही आख़िरी मानी जाएगी।" },
};

/** The reminders that still lie ahead: 7 days and 1 day before. */
export const remindersFor = (deadline: string, today: string) => [7, 1].filter((days) => daysBetween(today, deadline) > days);

const escape = (text: string) => text.replace(/\s+/g, " ").trim().replace(/[\\;,]/g, "\\$&");

/** A line may hold 75 bytes. A longer one goes on in the next line, after a space. */
function fold(line: string): string {
  const size = (text: string) => new TextEncoder().encode(text).length;
  const lines = [""];
  for (const letter of line) {
    if (size(lines[lines.length - 1] + letter) > 75) lines.push(" ");
    lines[lines.length - 1] += letter;
  }
  return lines.join("\r\n");
}

const compact = (iso: string) => iso.replaceAll("-", "");
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * A calendar file (iCalendar, RFC 5545) for the last date, made on the phone. Null when there's no date, or it isn't ahead.
 * It is an all-day event, which starts at midnight, so "15 hours before" is 9 in the morning on the day before.
 */
export function calendarFile(task: Pick<Task, "id" | "sender" | "docType" | "deadline" | "status">, language: AppLanguage, today: string, now: Date): string | null {
  const { id, sender, deadline, status } = task;
  if (!deadline || status === "done" || daysBetween(today, deadline) < 1) return null;
  const t = textIn(CALENDAR, language);
  const title = escape(fill(t.title, { bank: sender }));
  const inEnglish = `${taskName(task, "en")}. ${CALENDAR.en.note}`;
  // In a machine-translated language the English stands underneath, on a line of its own. The note is only in English there.
  const about = isTranslated(language)
    ? [taskName(task, language), fill(CALENDAR.en.title, { bank: sender }), inEnglish]
    : [language === "hi" ? `${taskName(task, language)}। ${t.note}` : inEnglish];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nipta//KYC last date//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // A changed date makes a new event, because some calendars ignore an event they already have.
    `UID:${id}-${compact(deadline)}@nipta`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART;VALUE=DATE:${compact(deadline)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(deadline))}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${about.map(escape).join("\\n")}`,
    "TRANSP:TRANSPARENT",
    ...remindersFor(deadline, today).flatMap((days) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, `TRIGGER:-P${days > 1 ? `${days - 1}D` : ""}T15H`, "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
