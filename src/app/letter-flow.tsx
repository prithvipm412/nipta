"use client";

import { useEffect, useRef, useState } from "react";
import { daysBetween, formatDate, todayInIndia } from "@/lib/dates";
import { isKycType, KYC_TYPES, type KycType } from "@/lib/doc-types";
import type { PhotoProblem } from "@/lib/photo-check";
import type { Reading } from "@/lib/read-letter";
import { safeConsequence, type Facts } from "@/lib/facts";
import { needsCase } from "@/lib/rules";
import { newTaskId, sameLetter, type Task } from "@/lib/tasks";
import { NextSteps, NO_PROGRESS, type NextScreen, type Progress } from "./next-steps";
import { preparePhoto } from "./prepare-photo";
import { phoneHeader } from "./phone-id";
import { COUNT_NOTE } from "./privacy";
import { ScamResultNote } from "./scam-result";
import { card, input, primary, secondary } from "./styles";
import { TaskList, TaskScreen } from "./tasks";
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

const PHOTO_PROBLEMS: Record<PhotoProblem, string> = {
  small: "This picture is too small to read safely.",
  dark: "This photo is too dark to read safely.",
  blurry: "This photo looks blurry, so we might misread a date.",
};


function daysLeftText(deadline: string): string {
  const days = daysBetween(todayInIndia(), deadline);
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} ago`;
  if (days === 0) return "Today is the last day";
  return `${days} ${days === 1 ? "day" : "days"} left`;
}

export function LetterFlow() {
  const { screen, at, next, open, swap, update, back, forward, home } = useScreens<Step>(START);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [progress, setProgress] = useState<Progress>(NO_PROGRESS);
  const { tasks, kept, save, remove } = useTasks();
  const taskWith = (id: string | null) => tasks.find((task) => task.id === id);
  /** The task this letter was saved as, if it was. */
  const saved = taskWith(progress.taskId);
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
      swap(waiting, { name: "error", message: known || "We couldn't reach Nipta. Check your internet and try again. Your photo is still here." });
    }
  }

  async function choose(file: File, waiting: Step = startReading()) {
    setProgress(NO_PROGRESS);
    try {
      const prepared = await preparePhoto(file);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ file: prepared.photo, url: URL.createObjectURL(prepared.photo) });
      if (prepared.problem) swap(waiting, { name: "bad-photo", problem: prepared.problem });
      else await read(prepared.photo, waiting);
    } catch {
      setPhoto(null);
      swap(waiting, { name: "error", message: "We couldn't open that file. Please choose a photo (JPG or PNG)." });
    }
  }

  async function chooseSample() {
    const waiting = startReading();
    try {
      const response = await fetch("/samples/01-rekyc-advance-en.png");
      if (!response.ok) throw new Error();
      await choose(new File([await response.blob()], "sample.png", { type: "image/png" }), waiting);
    } catch {
      swap(waiting, { name: "error", message: "We couldn't load the sample letter. Check your internet and try again." });
    }
  }

  function startAgain() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setProgress(NO_PROGRESS);
    home();
  }

  function saveTask(task: Task) {
    const before = taskWith(task.id)?.deadline;
    if (before && before !== task.deadline) setMoved(task.id);
    save(task);
  }

  /** Saves the letter as a task, unless it already is one, and shows it. */
  function openTask({ sender, docType, deadline, isJoint }: Facts) {
    const { language, planCase } = progress;
    const known = saved ?? sameLetter(tasks, { sender, docType, deadline });
    const task: Task = { id: known?.id ?? newTaskId(), status: known?.status ?? "todo", sender, docType, deadline, isJoint, planCase, language };
    saveTask(task);
    setProgress((now) => ({ ...now, taskId: task.id }));
    open({ name: "task", id: task.id });
  }

  /** From a task back to its steps. What was typed for this letter is still there if the page hasn't been closed. */
  function openSteps({ id, sender, docType, deadline, isJoint, planCase, language }: Task) {
    const progressNow = progress.taskId === id ? progress : NO_PROGRESS;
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
      Try a sample letter
    </button>
  );

  switch (step.name) {
    case "start":
      return (
        <div className="space-y-4">
          <TaskList tasks={tasks} onOpen={({ id }) => open({ name: "task", id })} />
          <p className="text-lg">Got a KYC letter from your bank? Take a photo of the whole letter, and check what it asks and by when.</p>
          <PhotoButtons onChoose={choose} />
          {sampleButton}
          {next && next.name !== "task" && (
            <button type="button" className={secondary} onClick={forward}>
              Go back to your letter
            </button>
          )}
          <div className="space-y-2 text-sm text-muted">
            <p>
              Your photo is sent to Sarvam&apos;s document reader, which may keep it for up to 45 days. Nipta&apos;s website doesn&apos;t keep a copy. {COUNT_NOTE.en}
            </p>
            <p lang="hi">आपकी फ़ोटो पढ़ने के लिए Sarvam को भेजी जाती है, जो इसे 45 दिन तक रख सकता है। Nipta की वेबसाइट इसकी कॉपी नहीं रखती। {COUNT_NOTE.hi}</p>
          </div>
        </div>
      );

    case "reading":
      return (
        <div className="space-y-4" role="status">
          {title("Reading your letter…")}
          <p className="text-lg text-muted">This can take up to a minute. Please keep this page open.</p>
        </div>
      );

    case "bad-photo":
      return (
        <div className="space-y-4">
          {title("Can you take a clearer photo?")}
          <p className="text-lg">{PHOTO_PROBLEMS[step.problem]} Lay the letter flat in good light, and keep the whole page in view.</p>
          {photo && <LetterPhoto url={photo.url} />}
          <PhotoButtons onChoose={choose} />
          <button type="button" className={secondary} onClick={() => photo && read(photo.file, startReading())}>
            Use this photo anyway
          </button>
        </div>
      );

    case "error":
      return (
        <div className="space-y-4" role="alert">
          {title("That didn't work")}
          <p className="text-lg">{step.message}</p>
          {photo && step.tryAgain !== false && (
            <button type="button" className={primary} onClick={() => read(photo.file, startReading())}>
              Try again
            </button>
          )}
          {sampleButton}
          <button type="button" className={secondary} onClick={startAgain}>
            Choose another photo
          </button>
        </div>
      );

    case "scam":
      return (
        <div className="space-y-4" role="alert">
          {title("Stop. Likely a scam")}
          <ul className="list-disc space-y-1 pl-5 text-lg">
            {step.flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
          <p className="text-lg">
            Don&apos;t click any link, don&apos;t share an OTP, PIN or card number, and don&apos;t install anything.
          </p>
          <ScamResultNote result="likely" />
          <p className="text-lg font-semibold">Report it at cybercrime.gov.in or call 1930.</p>
          <button type="button" className={secondary} onClick={startAgain}>
            Check another letter
          </button>
        </div>
      );

    case "not-sure":
      return (
        <div className="space-y-4" role="alert">
          {title("Not sure about this one")}
          {photo && <LetterPhoto url={photo.url} />}
          <ScamResultNote result="not-sure" />
          <button type="button" className={primary} onClick={startAgain}>
            Check another letter
          </button>
          <button type="button" className={secondary} onClick={() => open(stepFor(step.reading))}>
            I called my bank&apos;s official number, and it&apos;s from them
          </button>
        </div>
      );

    case "not-kyc":
      return (
        <div className="space-y-4">
          {title("This doesn't look like a bank KYC letter")}
          <p className="text-lg">Nipta only helps with bank KYC letters.</p>
          <ScamResultNote result={step.reading.scamResult} />
          <button type="button" className={primary} onClick={startAgain}>
            Check another letter
          </button>
        </div>
      );

    case "confirm":
      return (
        <div className="space-y-4">
          {title("Is this right?")}
          <ScamResultNote result={step.reading.scamResult} />
          {photo && <LetterPhoto url={photo.url} />}
          <ConfirmFields
            reading={step.reading}
            fields={step.fields}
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
        </div>
      );

    case "next": {
      // The last date may have been changed on the task's own screen.
      const facts = saved ? { ...step.facts, deadline: saved.deadline } : step.facts;
      return (
        <NextSteps
          facts={facts}
          names={step.names}
          explanationId={step.explanationId}
          screen={step.screen}
          onOpen={(screen) => open({ ...step, screen })}
          onBack={back}
          progress={progress}
          onProgress={(change) => {
            setProgress((now) => ({ ...now, ...change }));
            // A new answer or language counts for the task at once.
            const { planCase, language } = { ...progress, ...change };
            if (saved && (change.planCase || change.language)) saveTask({ ...saved, planCase, language });
          }}
          isTask={saved !== undefined}
          onTask={() => openTask(facts)}
          onStartAgain={startAgain}
        />
      );
    }

    case "task": {
      const task = taskWith(step.id);
      return (
        task && (
          <TaskScreen
            key={task.id}
            task={task}
            kept={kept}
            moved={moved === task.id}
            title={title}
            onChange={(change) => {
              saveTask({ ...task, ...change });
              if (change.language && progress.taskId === task.id) setProgress({ ...progress, language: change.language });
            }}
            onDelete={() => {
              remove(task.id);
              startAgain();
            }}
            onSteps={() => openSteps(task)}
            onBack={back}
            onStartAgain={startAgain}
          />
        )
      );
    }
  }
}

function PhotoButtons({ onChoose }: { onChoose: (file: File) => void }) {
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
      {picker("Take a photo", primary, true)}
      {picker("Choose a photo", secondary, false)}
    </div>
  );
}

function LetterPhoto({ url }: { url: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full rounded-xl border border-line bg-white p-2 text-left">
      {/* eslint-disable-next-line @next/next/no-img-element -- a photo held on the phone, which next/image can't load */}
      <img src={url} alt="Your letter" className={`w-full rounded-lg object-cover object-top ${open ? "" : "max-h-72"}`} />
      <span className="mt-2 block text-center text-sm font-semibold text-brand">{open ? "Show less" : "Show the whole letter"}</span>
    </button>
  );
}

function ConfirmFields({
  reading,
  fields: { sender, deadline, docType, holders, editing },
  onFields,
  onConfirm,
  onRetake,
}: {
  reading: Reading;
  /** Kept with the screen, so a corrected date is still there after going back. */
  fields: Fields;
  onFields: (change: Partial<Fields>) => void;
  onConfirm: (facts: Facts, names: string[]) => void;
  onRetake: () => void;
}) {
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
            {reading.deadline ? "We couldn't read everything." : "We couldn't find a deadline we're sure of in this photo."}
          </p>
          <p>Take a photo of the whole letter, or fill in what&apos;s missing from the letter yourself.</p>
        </div>
      )}

      {editing ? (
        <div className={`${card} space-y-4`}>
          <label className="block text-sm font-semibold text-muted">
            From
            <input className={`${input} text-ink`} value={sender} onChange={(e) => onFields({ sender: e.target.value })} placeholder="Bank and branch" maxLength={200} />
          </label>
          <label className="block text-sm font-semibold text-muted">
            Deadline (leave empty if you can&apos;t see one)
            <input type="date" className={`${input} text-ink`} value={deadline} onChange={(e) => onFields({ deadline: e.target.value })} />
          </label>
          <label className="block text-sm font-semibold text-muted">
            What the letter asks
            <select className={`${input} text-ink`} value={docType} onChange={(e) => onFields({ docType: e.target.value as KycType | "" })}>
              <option value="">Choose one</option>
              {Object.entries(KYC_TYPES).map(([type, ask]) => (
                <option key={type} value={type}>
                  {ask}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-muted">
            Account holders, one name on each line
            <textarea className={`${input} text-ink`} rows={2} value={holders} onChange={(e) => onFields({ holders: e.target.value })} />
          </label>
        </div>
      ) : (
        <dl className={`${card} space-y-4 text-lg`}>
          <div>
            <dt className="text-sm font-semibold text-muted">From</dt>
            <dd>{sender}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Deadline</dt>
            <dd className="text-xl font-bold">{formatDate(deadline)}</dd>
            <dd className="font-semibold text-warn">{daysLeftText(deadline)}</dd>
            {deadline !== reading.deadline && <dd className="mt-1 text-sm">You changed this date.</dd>}
            {reading.deadlineWords && <dd className="mt-1 text-sm text-muted">The letter says: “{reading.deadlineWords}”</dd>}
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">What the letter asks</dt>
            <dd>{docType && KYC_TYPES[docType]}</dd>
          </div>
          {names.length > 0 && (
            <div>
              <dt className="text-sm font-semibold text-muted">{names.length > 1 ? "Account holders (joint account)" : "Account holder"}</dt>
              <dd>{names.join(", ")}</dd>
            </div>
          )}
          {consequence && (
            <div>
              <dt className="text-sm font-semibold text-muted">If nothing is done, the letter says</dt>
              <dd className="text-base">“{consequence}”</dd>
            </div>
          )}
        </dl>
      )}

      {reading.mentionsJoint && names.length < 2 && (
        <p className="text-muted">
          This could be a joint account. If yours has another holder, {editing ? "add their name above" : "tap “Fix something” and add their name"}.
        </p>
      )}

      <button type="submit" className={`${primary} disabled:opacity-50`} disabled={!ready}>
        {editing ? "Use these details" : "Correct"}
      </button>
      {!editing && (
        <button type="button" className={secondary} onClick={() => onFields({ editing: true })}>
          Fix something
        </button>
      )}
      <button type="button" className={secondary} onClick={onRetake}>
        Use another photo
      </button>
    </form>
  );
}
