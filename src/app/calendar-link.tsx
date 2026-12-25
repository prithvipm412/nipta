"use client";

import { useMemo } from "react";
import { calendarFile, remindersFor } from "@/lib/calendar";
import { todayInIndia } from "@/lib/dates";
import type { Task } from "@/lib/tasks";
import { textIn } from "@/lib/translate";
import { primary } from "./styles";

export const CALENDAR_LINK = {
  en: {
    add: "Add to my calendar",
    reminders: {
      2: "It adds the last date, with reminders 7 days and 1 day before, at 9 in the morning.",
      1: "It adds the last date, with a reminder 1 day before, at 9 in the morning.",
      0: "It adds the last date. It's too close for a reminder the day before.",
    },
    hint: "If the file only downloads, open it and choose your calendar.",
  },
  hi: {
    add: "मेरे कैलेंडर में जोड़ें",
    reminders: {
      2: "इससे आख़िरी तारीख़ जुड़ जाती है। 7 दिन पहले और 1 दिन पहले, सुबह 9 बजे याद दिलाया जाएगा।",
      1: "इससे आख़िरी तारीख़ जुड़ जाती है। 1 दिन पहले, सुबह 9 बजे याद दिलाया जाएगा।",
      0: "इससे आख़िरी तारीख़ जुड़ जाती है। तारीख़ बहुत पास है, इसलिए एक दिन पहले याद नहीं दिलाया जा सकता।",
    },
    hint: "अगर फ़ाइल सिर्फ़ डाउनलोड हो, तो उसे खोलें और अपना कैलेंडर चुनें।",
  },
};

const isApplePhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** The file is made here, on the phone. Safari on an iPhone opens it from a blob address, and other browsers download it. */
function calendarHref(task: Task, today: string): string | null {
  const file = calendarFile(task, task.language, today, new Date());
  if (!file) return null;
  return isApplePhone() ? URL.createObjectURL(new Blob([file], { type: "text/calendar;charset=utf-8" })) : `data:text/calendar;charset=utf-8,${encodeURIComponent(file)}`;
}

/** Shows nothing when there is no last date ahead, because there is nothing to put in a calendar. */
export function CalendarLink({ task }: { task: Task }) {
  const today = todayInIndia();
  const href = useMemo(() => calendarHref(task, today), [task, today]);
  if (!href || !task.deadline) return null;
  const t = textIn(CALENDAR_LINK, task.language);
  return (
    <div className="space-y-2">
      <a href={href} download="nipta-kyc.ics" className={primary}>
        {t.add}
      </a>
      <p className="text-base">{t.reminders[remindersFor(task.deadline, today).length as 0 | 1 | 2]}</p>
      <p className="text-sm text-muted">{t.hint}</p>
    </div>
  );
}
