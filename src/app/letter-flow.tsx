"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { daysBetween, formatDate, todayInIndia } from "@/lib/dates";
import { isTranslated, type AppLanguage } from "@/lib/languages";
import { isKycType, KYC_TYPES, type KycType } from "@/lib/doc-types";
import type { PhotoProblem } from "@/lib/photo-check";
import type { Reading } from "@/lib/read-letter";
import { safeConsequence, type Facts } from "@/lib/facts";
import { needsCase } from "@/lib/rules";
import { fill } from "@/lib/safe-text";
import { newTaskId, sameLetter, type Task } from "@/lib/tasks";
import { daysLeft } from "./due-date";
import { InEnglish } from "./in-english";
import { LanguagePicker } from "./language-picker";
import { NextSteps, NO_PROGRESS, type NextScreen, type Progress } from "./next-steps";
import { preparePhoto } from "./prepare-photo";
import { phoneHeader } from "./phone-id";
import { COUNT_NOTE } from "./privacy";
import { ScamResultNote } from "./scam-result";
import { askIn, messageIn, reasonIn, SCREENS, screensIn } from "./screen-text";
import { card, input, primary, secondary } from "./styles";
import { TaskList, TaskScreen } from "./tasks";
import { saveLanguage, useOpeningLanguage } from "./use-language";
import { useScreens } from "./use-screens";
import { useTasks } from "./use-tasks";

/** What the user sees and can correct on the confirm screen. */
type Fields = { sender: string; deadline: string; docType: KycType | ""; holders: string; editing: boolean };

type Step =
  | { name: "start" }
  | { name: "bad-photo"; problem: PhotoProblem }
  | { name: "reading" }
  | { name: "error"; message: string; tryAgain?: boolean }
  | { name: "scam"; flags: string[] }
  | { name: "not-sure"; reading: Reading }
  | { name: "not-kyc"; reading: Reading }
  | { name: "confirm"; reading: Reading; fields: Fields }
  | { name: "next"; screen: NextScreen; facts: Facts; names: string[]; explanationId: string | null }
  | { name: "task"; id: string };

const START: Step = { name: "start" };

/** The screen for a letter that isn't a scam. */
function stepFor(reading: Reading): Step {
  if (reading.docType && !isKycType(reading.docType)) return { name: "not-kyc", reading };
  const { sender, deadline, docType, holders, needsBetterPhoto } = reading;
  return {
    name: "confirm",
    reading,
    fields: { sender: sender ?? "", deadline: deadline ?? "", docType: isKycType(docType) ? docType : "", holders: holders.join("\n"), editing: needsBetterPhoto },
  };
}

function daysLeftText(deadline: string, language: AppLanguage): string {
  const t = screensIn(language);
  const days = daysBetween(todayInIndia(), deadline);
  if (days >= 0) return daysLeft(days, language);
  return days === -1 ? t.dayAgo : fill(t.daysAgo, { n: String(-days) });
}

/** A new letter starts afresh, but in the language the person chose. */
const startOf = ({ language, letterLanguage }: Progress): Progress => ({ ...NO_PROGRESS, language, letterLanguage });

export function LetterFlow() {
  const { screen, at, next, open, swap, update, back, forward, home } = useScreens<Step>(START);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [progress, setProgress] = useState<Progress>(NO_PROGRESS);
  const { tasks, kept, save, remove } = useTasks();
  const taskWith = (id: string | null) => tasks.find((task) => task.id === id);
  /** The task this letter was saved as, if it was. */
  const saved = taskWith(progress.taskId);
  const opening = useOpeningLanguage();
  const language = progress.language ?? opening;
  const t = screensIn(language);
  /** The language someone picks is also the one Nipta opens in next time. */
  function pickLanguage(language: AppLanguage) {
    saveLanguage(language);
    setProgress((now) => ({ ...now, language }));
  }
  /** A task whose last date has been changed. The old date may still be in the phone's calendar. */
  const [moved, setMoved] = useState<string | null>(null);

  // The date may be changed on the task's own screen, or in another tab. "Is this right?" must show it too, or "Correct" would put the old date back.
  const [savedDate, setSavedDate] = useState(saved?.deadline);
  if (savedDate !== saved?.deadline) {
    setSavedDate(saved?.deadline);
    if (saved) {
      const deadline = saved.deadline ?? "";
      update((step) => (step.name === "confirm" ? { ...step, fields: { ...step.fields, deadline, editing: step.fields.editing || !deadline } } : step));
    }
  }

  // A task deleted in another tab leaves only the first screen to show.
  const step = screen.name === "task" && !taskWith(screen.id) ? START : screen;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [at, step.name]);

  /** Shows "Reading…". From the start it is a new screen. After a bad photo or an error it takes that screen's place. */
  function startReading(): Step {
    const reading: Step = { name: "reading" };
    if (step.name === "start") open(reading);
    else swap(step, reading);
    return reading;
  }

  // The answer goes into the place of its own "Reading…" screen. If a newer photo was chosen meanwhile, that is gone and so is the answer.
  async function read(file: File, waiting: Step) {
    try {
      const body = new FormData();
      body.append("photo", file);
      const response = await fetch("/api/read", { method: "POST", headers: phoneHeader(), body });
      const answer = (await response.json()) as { reading?: Reading; message?: string };
      // Today's limit is reached, so the sample letter is the way on, not "Try again".
      if (response.status === 429 && answer.message) return swap(waiting, { name: "error", message: answer.message, tryAgain: false });
      if (!answer.reading) throw new Error(answer.message);
      const { reading } = answer;
      if (reading.isScam) swap(waiting, { name: "scam", flags: reading.scamFlags });
      else if (reading.scamResult === "not-sure") swap(waiting, { name: "not-sure", reading });
      else swap(waiting, stepFor(reading));
    } catch (error) {
      const known = error instanceof Error && !(error instanceof TypeError) && !(error instanceof SyntaxError) && error.message;
      swap(waiting, { name: "error", message: known || SCREENS.en.noInternet });
    }
  }

  async function choose(file: File, waiting: Step = startReading()) {
    setProgress(startOf);
    try {
      const prepared = await preparePhoto(file);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ file: prepared.photo, url: URL.createObjectURL(prepared.photo) });
      if (prepared.problem) swap(waiting, { name: "bad-photo", problem: prepared.problem });
      else await read(prepared.photo, waiting);
    } catch {
      setPhoto(null);
      swap(waiting, { name: "error", message: SCREENS.en.badFile });
    }
  }

  async function chooseSample() {
    const waiting = startReading();
    try {
      const response = await fetch("/samples/01-rekyc-advance-en.png");
      if (!response.ok) throw new Error();
      await choose(new File([await response.blob()], "sample.png", { type: "image/png" }), waiting);
    } catch {
      swap(waiting, { name: "error", message: SCREENS.en.noSample });
    }
  }

  function startAgain() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setProgress(startOf);
    home();
  }

  function saveTask(task: Task) {
    const before = taskWith(task.id)?.deadline;
    if (before && before !== task.deadline) setMoved(task.id);
    save(task);
  }

  /** Saves the letter as a task, unless it already is one, and shows it. */
  function openTask({ sender, docType, deadline, isJoint }: Facts) {
    const { planCase } = progress;
    const known = saved ?? sameLetter(tasks, { sender, docType, deadline });
    const task: Task = { id: known?.id ?? newTaskId(), status: known?.status ?? "todo", sender, docType, deadline, isJoint, planCase, language };
    saveTask(task);
    setProgress((now) => ({ ...now, taskId: task.id }));
    open({ name: "task", id: task.id });
  }

  /** From a task back to its steps. What was typed for this letter is still there if the page hasn't been closed. */
  function openSteps({ id, sender, docType, deadline, isJoint, planCase, language }: Task) {
    const progressNow = progress.taskId === id ? progress : startOf(progress);
    setProgress({ ...progressNow, taskId: id, planCase, language });
    const screen = needsCase(docType) && !planCase ? "case" : "plan";
    open({ name: "next", screen, facts: { sender, docType, deadline, isJoint, consequence: null }, names: progressNow.names, explanationId: null });
  }

  const title = (text: string) => (
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
      {text}
    </h2>
  );
  const sampleButton = (
    <button type="button" className={secondary} onClick={chooseSample}>
      {t.sample}
    </button>
  );

  let content: ReactNode;
  switch (step.name) {
    case "start":
      content = (
        <>
          <TaskList tasks={tasks} language={language} onOpen={({ id }) => open({ name: "task", id })} />
          <p className="text-lg">{t.intro}</p>
          <PhotoButtons language={language} onChoose={choose} />
          {sampleButton}
          {next && next.name !== "task" && (
            <button type="button" className={secondary} onClick={forward}>
              {t.goBack}
            </button>
          )}
          <div className="space-y-2 text-sm text-muted">
            {isTranslated(language) && <p>{t.photoNote}</p>}
            {language !== "hi" && (
              <p lang="en">
                {SCREENS.en.photoNote} {COUNT_NOTE.en}
              </p>
            )}
            {!isTranslated(language) && (
              <p lang="hi">
                {SCREENS.hi.photoNote} {COUNT_NOTE.hi}
              </p>
            )}
          </div>
        </>
      );
      break;

    case "reading":
      content = (
        <div className="space-y-4" role="status">
          {title(t.reading)}
          <p className="text-lg text-muted">{t.wait}</p>
        </div>
      );
      break;

    case "bad-photo":
      content = (
        <>
          {title(t.clearer)}
          <p className="text-lg">
            {t.problem[step.problem]} {t.layFlat}
          </p>
          {photo && <LetterPhoto url={photo.url} language={language} />}
          <PhotoButtons language={language} onChoose={choose} />
          <button type="button" className={secondary} onClick={() => photo && read(photo.file, startReading())}>
            {t.useAnyway}
          </button>
        </>
      );
      break;

    case "error":
      content = (
        <div className="space-y-4" role="alert">
          {title(t.failed)}
          <p className="text-lg">{messageIn(step.message, language)}</p>
          {photo && step.tryAgain !== false && (
            <button type="button" className={primary} onClick={() => read(photo.file, startReading())}>
              {t.tryAgain}
            </button>
          )}
          {sampleButton}
          <button type="button" className={secondary} onClick={startAgain}>
            {t.anotherPhoto}
          </button>
        </div>
      );
      break;

    case "scam":
      content = (
        <div className="space-y-4" role="alert">
          <div>
            {title(t.scam)}
            <InEnglish language={language} above={t.scam} className="text-xl font-bold">
              {SCREENS.en.scam}
            </InEnglish>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-lg">
            {step.flags.map((flag) => (
              <li key={flag}>
                {reasonIn(flag, language)}
                <InEnglish language={language} above={reasonIn(flag, language)}>
                  {flag}
                </InEnglish>
              </li>
            ))}
          </ul>
          <p className="text-lg">
            {t.dont}
            <InEnglish language={language} above={t.dont}>
              {SCREENS.en.dont}
            </InEnglish>
          </p>
          <ScamResultNote result="likely" language={language} />
          <p className="text-lg font-semibold">
            {t.report}
            <InEnglish language={language} above={t.report}>
              {SCREENS.en.report}
            </InEnglish>
          </p>
          <button type="button" className={secondary} onClick={startAgain}>
            {t.checkAnother}
          </button>
        </div>
      );
      break;

    case "not-sure":
      content = (
        <div className="space-y-4" role="alert">
          <div>
            {title(t.notSure)}
            <InEnglish language={language} above={t.notSure} className="text-xl font-bold">
              {SCREENS.en.notSure}
            </InEnglish>
          </div>
          {photo && <LetterPhoto url={photo.url} language={language} />}
          <ScamResultNote result="not-sure" language={language} />
          <button type="button" className={primary} onClick={startAgain}>
            {t.checkAnother}
          </button>
          <button type="button" className={secondary} onClick={() => open(stepFor(step.reading))}>
            {t.fromThem}
          </button>
        </div>
      );
      break;

    case "not-kyc":
      content = (
        <>
          {title(t.notKyc)}
          <p className="text-lg">{t.onlyKyc}</p>
          <ScamResultNote result={step.reading.scamResult} language={language} />
          <button type="button" className={primary} onClick={startAgain}>
            {t.checkAnother}
          </button>
        </>
      );
      break;

    case "confirm":
      content = (
        <>
          {title(t.isRight)}
          <ScamResultNote result={step.reading.scamResult} language={language} />
          {photo && <LetterPhoto url={photo.url} language={language} />}
          <ConfirmFields
            reading={step.reading}
            fields={step.fields}
            language={language}
            onFields={(change) => swap(step, { ...step, fields: { ...step.fields, ...change } })}
            onConfirm={(facts, names) => {
              const { sender, docType, deadline, isJoint } = facts;
              if (saved) saveTask({ ...saved, sender, docType, deadline, isJoint });
              setProgress((now) => ({ ...now, names }));
              // The ID stands for the bank's name as the app read it. If the user typed another name, the phone's own voice reads it.
              open({ name: "next", screen: "explain", facts, names, explanationId: facts.sender === step.reading.sender ? (step.reading.explanationId ?? null) : null });
            }}
            onRetake={startAgain}
          />
        </>
      );
      break;

    case "next": {
      // The last date may have been changed on the task's own screen.
      const facts = saved ? { ...step.facts, deadline: saved.deadline } : step.facts;
      content = (
        <NextSteps
          facts={facts}
          names={step.names}
          explanationId={step.explanationId}
          screen={step.screen}
          onOpen={(screen) => open({ ...step, screen })}
          onBack={back}
          progress={{ ...progress, language }}
          onProgress={(change) => {
            setProgress((now) => ({ ...now, ...change }));
            if (change.language) saveLanguage(change.language);
            // A new answer or language counts for the task at once.
            if (saved && (change.planCase || change.language)) saveTask({ ...saved, planCase: change.planCase ?? progress.planCase, language: change.language ?? language });
          }}
          isTask={saved !== undefined}
          onTask={() => openTask(facts)}
          onStartAgain={startAgain}
        />
      );
      break;
    }

    case "task": {
      const task = taskWith(step.id);
      content = task && (
        <TaskScreen
          key={task.id}
          task={task}
          kept={kept}
          moved={moved === task.id}
          title={title}
          onChange={(change) => {
            saveTask({ ...task, ...change });
            if (change.language) pickLanguage(change.language);
          }}
          onDelete={() => {
            remove(task.id);
            startAgain();
          }}
          onSteps={() => openSteps(task)}
          onBack={back}
          onStartAgain={startAgain}
        />
      );
      break;
    }
  }

  // The later screens have a picker of their own. A scam warning comes before everything else, and its only button is the way out.
  const later = step.name === "next" || step.name === "task";
  const warning = step.name === "scam";
  const picker = <LanguagePicker language={language} oneList={warning} onLanguage={pickLanguage} />;
  return (
    <>
      <div className="space-y-4" lang={language}>
        {!later && !warning && picker}
        {content}
        {warning && picker}
      </div>
      <p className="mt-auto pt-10 text-sm text-muted" lang={language}>
        {t.disclaimer}
        <InEnglish language={language} above={t.disclaimer} className="">
          {SCREENS.en.disclaimer}
        </InEnglish>
      </p>
    </>
  );
}

function PhotoButtons({ language, onChoose }: { language: AppLanguage; onChoose: (file: File) => void }) {
  const t = screensIn(language);
  const picker = (label: string, style: string, camera: boolean) => (
    <label className={`${style} focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink`}>
      {label}
      <input
        type="file"
        accept="image/jpeg,image/png"
        capture={camera ? "environment" : undefined}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onChoose(file);
        }}
      />
    </label>
  );
  return (
    <div className="space-y-3">
      {picker(t.takePhoto, primary, true)}
      {picker(t.choosePhoto, secondary, false)}
    </div>
  );
}

function LetterPhoto({ url, language }: { url: string; language: AppLanguage }) {
  const t = screensIn(language);
  const [open, setOpen] = useState(false);
  return (
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full rounded-xl border border-line bg-white p-2 text-left">
      {/* eslint-disable-next-line @next/next/no-img-element -- a photo held on the phone, which next/image can't load */}
      <img src={url} alt={t.yourLetter} className={`w-full rounded-lg object-cover object-top ${open ? "" : "max-h-72"}`} />
      <span className="mt-2 block text-center text-sm font-semibold text-brand">{open ? t.showLess : t.showAll}</span>
    </button>
  );
}

function ConfirmFields({
  reading,
  fields: { sender, deadline, docType, holders, editing },
  language,
  onFields,
  onConfirm,
  onRetake,
}: {
  reading: Reading;
  /** Kept with the screen, so a corrected date is still there after going back. */
  fields: Fields;
  language: AppLanguage;
  onFields: (change: Partial<Fields>) => void;
  onConfirm: (facts: Facts, names: string[]) => void;
  onRetake: () => void;
}) {
  const t = screensIn(language);
  const names = holders.split("\n").map((name) => name.trim()).filter(Boolean);
  // The letter's sentence belongs to the letter as we read it, so it goes if the bank or the request was wrong.
  const readRight = sender.trim() === (reading.sender ?? "") && docType === reading.docType;
  const consequence = readRight ? safeConsequence({ consequence: reading.consequence, deadline: deadline || null }) : null;
  const ready = sender.trim() !== "" && docType !== "";

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        // The last date may still change, and explain() leaves the sentence out while it states another one.
        if (ready) onConfirm({ sender: sender.trim(), deadline: deadline || null, docType, consequence: readRight ? reading.consequence : null, isJoint: names.length > 1 }, names);
      }}
    >
      {reading.needsBetterPhoto && (
        <div className="rounded-xl border border-warn bg-amber-50 p-4 text-warn">
          <p className="font-semibold">
            {reading.deadline ? t.notAll : t.noDeadline}
            {!reading.deadline && (
              <InEnglish language={language} above={t.noDeadline}>
                {SCREENS.en.noDeadline}
              </InEnglish>
            )}
          </p>
          <p>{t.fillIn}</p>
        </div>
      )}

      {editing ? (
        <div className={`${card} space-y-4`}>
          <label className="block text-sm font-semibold text-muted">
            {t.from}
            <input className={`${input} text-ink`} value={sender} onChange={(e) => onFields({ sender: e.target.value })} placeholder={t.bankAndBranch} maxLength={200} />
          </label>
          <label className="block text-sm font-semibold text-muted">
            {t.deadlineField}
            <input type="date" className={`${input} text-ink`} value={deadline} onChange={(e) => onFields({ deadline: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold text-muted">
            {t.asks}
            <select className={`${input} text-ink`} value={docType} onChange={(e) => onFields({ docType: e.target.value as KycType | "" })}>
              <option value="">{t.chooseOne}</option>
              {(Object.keys(KYC_TYPES) as KycType[]).map((type) => (
                <option key={type} value={type}>
                  {askIn(type, language)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-muted">
            {t.holdersField}
            <textarea className={`${input} text-ink`} rows={2} value={holders} onChange={(e) => onFields({ holders: e.target.value })} />
          </label>
        </div>
      ) : (
        <dl className={`${card} space-y-4 text-lg`}>
          <div>
            <dt className="text-sm font-semibold text-muted">{t.from}</dt>
            <dd>{sender}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">{t.deadline}</dt>
            <dd className="text-xl font-bold">{formatDate(deadline, language)}</dd>
            <dd className="font-semibold text-warn">
              {daysLeftText(deadline, language)}
              <InEnglish language={language}>
                {SCREENS.en.deadline}: {formatDate(deadline)}. {daysLeftText(deadline, "en")}
              </InEnglish>
            </dd>
            {deadline !== reading.deadline && <dd className="mt-1 text-sm">{t.changedDate}</dd>}
            {reading.deadlineWords && <dd className="mt-1 text-sm text-muted">{fill(t.letterSays, { words: reading.deadlineWords })}</dd>}
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">{t.asks}</dt>
            <dd>{docType && askIn(docType, language)}</dd>
          </div>
          {names.length > 0 && (
            <div>
              <dt className="text-sm font-semibold text-muted">{names.length > 1 ? t.holders : t.holder}</dt>
              <dd>{names.join(", ")}</dd>
            </div>
          )}
          {consequence && (
            <div>
              <dt className="text-sm font-semibold text-muted">{t.ifNothing}</dt>
              <dd className="text-base">“{consequence}”</dd>
            </div>
          )}
        </dl>
      )}

      {reading.mentionsJoint && names.length < 2 && (
        <p className="text-muted">{editing ? t.maybeJoint.editing : fill(t.maybeJoint.reading, { button: t.fix })}</p>
      )}

      <button type="submit" className={`${primary} disabled:opacity-50`} disabled={!ready}>
        {editing ? t.useDetails : t.correct}
      </button>
      {!editing && (
        <button type="button" className={secondary} onClick={() => onFields({ editing: true })}>
          {t.fix}
        </button>
      )}
      <button type="button" className={secondary} onClick={onRetake}>
        {t.retake}
      </button>
    </form>
  );
}
