"use client";

import { useState, type ReactNode } from "react";
import { daysBetween, formatDate, todayInIndia } from "@/lib/dates";
import { isTranslated, type AppLanguage } from "@/lib/languages";
import { NO_REPLY } from "@/lib/rules";
import { followUp, inOrder, STATUSES, taskName, type Status, type Task } from "@/lib/tasks";
import { lineIn, textIn } from "@/lib/translate";
import { CalendarLink } from "./calendar-link";
import { DueDate } from "./due-date";
import { InEnglish } from "./in-english";
import { LanguagePicker } from "./language-picker";
import { SCREENS, screensIn } from "./screen-text";
import { card, input, primary, secondary } from "./styles";

export const TASKS = {
  en: {
    title: "Your task",
    next: "Your next step",
    happened: "Where are you with it?",
    status: { todo: "Not done yet", given: "I gave it to the bank", asked: "The bank wants something more", done: "The bank says it's done" } satisfies Record<Status, string>,
    noDate: "Not known",
    enterDate: "Enter the last date from your letter. If it isn't there, ask your branch.",
    dateLabel: "Last date",
    saveDate: "Save this date",
    changeDate: "Change the date",
    dateChanged: "If the old date is already in your calendar, delete it there and add this one.",
    calendarToo: "If you added the last date to your calendar, delete it there too.",
    steps: "See the steps and write the letter",
    kept: "This list is kept only in this phone's browser. It has the bank's name, what it asks for, the last date, whether the account is joint, whether your details have changed and how far you've got. It doesn't have your photo, your name or the letter's own words. The browser may clear the list if you don't open Nipta for a week or more.",
    notKept: "This browser couldn't save your list. It will be gone when you close this page.",
    putInCalendar: "So put the date in your calendar.",
    remove: "Delete this task",
    sure: "Delete it from this phone?",
    yes: "Yes, delete",
    no: "No, keep it",
    back: "Back",
    again: "Check another letter",
  },
  hi: {
    title: "आपका काम",
    next: "आपका अगला कदम",
    happened: "काम कहाँ तक पहुँचा?",
    status: { todo: "अभी नहीं किया", given: "मैंने बैंक को दे दिया", asked: "बैंक को कुछ और चाहिए", done: "बैंक ने कहा कि काम हो गया" } satisfies Record<Status, string>,
    noDate: "तारीख़ मालूम नहीं",
    enterDate: "अपने पत्र से आख़िरी तारीख़ भरें। अगर पत्र में नहीं है, तो अपनी शाखा से पूछें।",
    dateLabel: "आख़िरी तारीख़",
    saveDate: "यह तारीख़ सेव करें",
    changeDate: "तारीख़ बदलें",
    dateChanged: "अगर पुरानी तारीख़ आपके कैलेंडर में है, तो उसे वहाँ से हटाएँ और यह तारीख़ जोड़ें।",
    calendarToo: "अगर आपने आख़िरी तारीख़ अपने कैलेंडर में जोड़ी थी, तो उसे वहाँ से भी हटा दें।",
    steps: "कदम देखें और पत्र लिखें",
    kept: "यह सूची सिर्फ़ इसी फ़ोन के ब्राउज़र में रहती है। इसमें बैंक का नाम, बैंक क्या चाहता है, आख़िरी तारीख़, खाता संयुक्त है या नहीं, आपकी जानकारी बदली है या नहीं, और काम कहाँ तक पहुँचा, यही रहता है। इसमें आपकी फ़ोटो, आपका नाम या पत्र के शब्द नहीं रहते। अगर आप एक हफ़्ते या उससे ज़्यादा समय तक Nipta न खोलें, तो ब्राउज़र यह सूची मिटा सकता है।",
    notKept: "यह ब्राउज़र आपकी सूची सेव नहीं कर पाया। यह पेज बंद करने पर सूची मिट जाएगी।",
    putInCalendar: "इसलिए तारीख़ अपने कैलेंडर में जोड़ लें।",
    remove: "यह काम सूची से हटाएँ",
    sure: "इसे इस फ़ोन से हटा दें?",
    yes: "हाँ, हटाएँ",
    no: "नहीं, रहने दें",
    back: "वापस",
    again: "दूसरा पत्र जाँचें",
  },
};

/** The list on the first screen. Each task is in the language it was last read in. */
export function TaskList({ tasks, language, onOpen }: { tasks: Task[]; language: AppLanguage; onOpen: (task: Task) => void }) {
  if (!tasks.length) return null;
  const today = todayInIndia();
  return (
    <section className="space-y-3" aria-labelledby="tasks">
      <h2 id="tasks" className="text-xl font-bold">
        {screensIn(language).tasks} {language === "en" && <span lang="hi">/ {SCREENS.hi.tasks}</span>}
      </h2>
      <ul className="space-y-3">
        {inOrder(tasks).map((task) => {
          const t = textIn(TASKS, task.language);
          const late = task.status !== "done" && task.deadline !== null && daysBetween(today, task.deadline) < 0;
          return (
            <li key={task.id}>
              <button type="button" lang={task.language} onClick={() => onOpen(task)} className={`${card} block w-full cursor-pointer text-left ${task.status === "done" ? "text-muted" : ""}`}>
                <span className="block break-words text-lg font-semibold">{taskName(task, task.language)}</span>
                <span className="block break-words text-muted">{task.sender}</span>
                <span className={`mt-1 block font-semibold ${late ? "text-warn" : ""}`}>
                  {t.dateLabel}: {task.deadline ? formatDate(task.deadline, task.language) : t.noDate}
                  <InEnglish language={task.language}>
                    {TASKS.en.dateLabel}: {task.deadline ? formatDate(task.deadline) : TASKS.en.noDate}
                  </InEnglish>
                </span>
                <span className="block text-brand">{t.status[task.status]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** What to do if the bank doesn't answer (R12). A line that stays in English says so, or a screen reader would read it in the voice of another language. */
function NoReply({ language }: { language: AppLanguage }) {
  const t = textIn(NO_REPLY, language);
  const lang = (name: keyof typeof t) => (isTranslated(language) && t[name] === NO_REPLY.en[name] ? "en" : undefined);
  return (
    <section className={`${card} space-y-2 text-lg`}>
      <h3 lang={lang("title")} className="font-bold">
        {t.title}
      </h3>
      {(["bankFirst", "thenRbi", "timeLimit", "lastDate"] as const).map((name) => (
        <p key={name} lang={lang(name)}>
          {t[name]}
        </p>
      ))}
      <p lang={lang("source")} className="text-base text-muted">
        {t.source}
      </p>
    </section>
  );
}

export function TaskScreen({
  task,
  kept,
  moved,
  title,
  onChange,
  onDelete,
  onSteps,
  onBack,
  onStartAgain,
}: {
  task: Task;
  /** False when this browser couldn't save the list. */
  kept: boolean;
  /** The last date was changed, here or on "Is this right?". */
  moved: boolean;
  title: (text: string) => ReactNode;
  onChange: (change: Partial<Pick<Task, "status" | "deadline" | "language">>) => void;
  onDelete: () => void;
  onSteps: () => void;
  onBack: () => void;
  onStartAgain: () => void;
}) {
  const { language, status, deadline } = task;
  const t = textIn(TASKS, language);
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const open = status !== "done";
  /** Only a last date that is still ahead matters in a calendar. */
  const ahead = deadline !== null && daysBetween(todayInIndia(), deadline) > 0;

  return (
    <div className="space-y-4" lang={language}>
      <LanguagePicker language={language} onLanguage={(next) => onChange({ language: next })} />
      {title(t.title)}
      <div className={`${card} text-lg`}>
        <p className="break-words font-semibold">{taskName(task, language)}</p>
        <p className="break-words text-muted">{task.sender}</p>
      </div>

      {open && deadline && <DueDate deadline={deadline} language={language} />}
      {open && (!deadline || editing) && (
        <form
          className={`${card} space-y-3`}
          onSubmit={(event) => {
            event.preventDefault();
            const date = String(new FormData(event.currentTarget).get("date") ?? "");
            if (!date) return;
            setEditing(false);
            onChange({ deadline: date });
          }}
        >
          <p className="font-semibold">{t.enterDate}</p>
          <label className="block text-sm font-semibold text-muted">
            {t.dateLabel}
            <input type="date" name="date" required min="2020-01-01" max="2099-12-31" defaultValue={deadline ?? ""} className={`${input} text-ink`} />
          </label>
          <button type="submit" className={secondary}>
            {t.saveDate}
          </button>
        </form>
      )}
      {open && deadline && !editing && (
        <>
          <CalendarLink task={task} />
          {moved && <p role="status">{t.dateChanged}</p>}
          <button type="button" className={secondary} onClick={() => setEditing(true)}>
            {t.changeDate}
          </button>
        </>
      )}

      <section className={`${card} space-y-2 text-lg`} aria-live="polite">
        <h3 className="font-bold">{t.next}</h3>
        {followUp(task).map((line) => (
          <p key={line.en}>{lineIn(line, language)}</p>
        ))}
        {!open && ahead && <p>{t.calendarToo}</p>}
      </section>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-lg font-bold">{t.happened}</legend>
        {STATUSES.map((option) => (
          <label key={option} className={`${card} flex cursor-pointer items-center gap-3 text-lg ${status === option ? "border-brand font-semibold" : ""}`}>
            <input type="radio" name="status" className="size-5 accent-brand" checked={status === option} onChange={() => onChange({ status: option })} />
            {t.status[option]}
          </label>
        ))}
      </fieldset>
      {/* Below the choices. Above them, it would push them down just as one is picked. */}
      {status === "given" && <NoReply language={language} />}

      {open && (
        <button type="button" className={secondary} onClick={onSteps}>
          {t.steps}
        </button>
      )}
      <button type="button" className={secondary} onClick={onStartAgain}>
        {t.again}
      </button>
      <button type="button" className={secondary} onClick={onBack}>
        {t.back}
      </button>

      <p className={kept ? "text-sm text-muted" : "font-semibold text-warn"} role={kept ? undefined : "alert"}>
        {kept ? t.kept : t.notKept} {open && ahead && t.putInCalendar}
      </p>
      {sure ? (
        <div className={`${card} space-y-3`}>
          <p className="font-semibold">{t.sure}</p>
          {open && ahead && <p>{t.calendarToo}</p>}
          <button type="button" className={primary} onClick={onDelete}>
            {t.yes}
          </button>
          <button type="button" className={secondary} onClick={() => setSure(false)}>
            {t.no}
          </button>
        </div>
      ) : (
        <button type="button" className="w-full py-3 font-semibold text-muted" onClick={() => setSure(true)}>
          {t.remove}
        </button>
      )}
    </div>
  );
}
