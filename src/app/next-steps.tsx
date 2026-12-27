"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { explain, lastDateInEnglish, spoken } from "@/lib/explain";
import type { Facts, Language } from "@/lib/facts";
import { isTranslated, type AppLanguage } from "@/lib/languages";
import { needsCase, PLAN_CASES, planFor, type Line, type PlanCase } from "@/lib/rules";
import { draftKind, type DraftDetails } from "@/lib/draft";
import { langOf, lineIn, textIn, translate } from "@/lib/translate";
import { DraftLetter } from "./draft-letter";
import { DueDate } from "./due-date";
import { InEnglish } from "./in-english";
import { LanguagePicker, LanguageToggle } from "./language-picker";
import { NEW_PRACTICE, Practice, type PracticeState } from "./practice";
import { phoneHeader } from "./phone-id";
import { playClip } from "./play-clip";
import { card, primary, secondary } from "./styles";

export const NEXT_STEPS = {
  en: {
    explainTitle: "What this letter means",
    listen: "Read it aloud",
    loading: "Getting the voice ready…",
    stop: "Stop",
    noVoice: "We can't read this aloud on your phone right now.",
    toPlan: "What do I need to do?",
    caseTitle: "Has anything changed since you last gave your KYC details?",
    planTitle: "What to do",
    documents: "What you need",
    ids: "Any one of these IDs",
    goodToKnow: "Good to know",
    copies: "You may also need the originals and one copy that you have signed. Check with your branch.",
    source: "These steps follow RBI's KYC rules. Your bank's letter and branch have the final word.",
    toDraft: "Write the letter to my bank",
    toPractice: "Practise the bank visit",
    toTasks: "Save to my tasks",
    seeTask: "See my task",
    back: "Back",
    again: "Check another letter",
  },
  hi: {
    explainTitle: "इस पत्र का मतलब",
    listen: "पढ़कर सुनाएँ",
    loading: "आवाज़ तैयार हो रही है…",
    stop: "रोकें",
    noVoice: "अभी आपके फ़ोन पर इसे पढ़कर नहीं सुना सकते।",
    toPlan: "मुझे क्या करना है?",
    caseTitle: "पिछली बार KYC जानकारी देने के बाद क्या कुछ बदला है?",
    planTitle: "क्या करना है",
    documents: "आपको क्या चाहिए",
    ids: "इनमें से कोई एक पहचान पत्र",
    goodToKnow: "ध्यान रखें",
    copies: "मूल दस्तावेज़ और आपके हस्ताक्षर वाली एक कॉपी भी लग सकती है। अपनी शाखा से पूछ लें।",
    source: "ये कदम RBI के KYC नियमों पर आधारित हैं। आख़िरी फ़ैसला आपके बैंक के पत्र और शाखा का है।",
    toDraft: "बैंक के लिए पत्र लिखें",
    toPractice: "बैंक जाने का अभ्यास करें",
    toTasks: "मेरे कामों में जोड़ें",
    seeTask: "मेरा काम देखें",
    back: "वापस",
    again: "दूसरा पत्र जाँचें",
  },
};

/** Shown in the nine translated languages above the letter to the bank and the voice practice (owner's rule, 25 Dec). */
export const ONLY_TWO = "This part is only in English and Hindi.";

export type NextScreen = "explain" | "case" | "plan" | "draft" | "practice";

/** What the user has chosen, typed and practised for this letter. Only in memory: it goes when the page closes or another letter is started. */
export type Progress = {
  /** The task this letter was saved as, if it was, and the account holders. Their names aren't part of the task. */
  taskId: string | null;
  names: string[];
  /** Picked on this visit, or the language of a task that was opened. Null means the one from last time. */
  language: AppLanguage | null;
  /** For the letter to the bank and the voice practice, when the rest is in a translated language. */
  letterLanguage: Language;
  planCase: PlanCase | null;
  typed: Partial<DraftDetails>;
  practice: PracticeState;
  clips: Record<string, string>;
};
export const NO_PROGRESS: Progress = { taskId: null, names: [], language: null, letterLanguage: "en", planCase: null, typed: {}, practice: NEW_PRACTICE, clips: {} };

export function NextSteps({
  facts,
  names,
  explanationId,
  screen,
  onOpen,
  onBack,
  progress: { language, letterLanguage, planCase, typed, practice, clips },
  onProgress,
  isTask,
  onTask,
  onStartAgain,
}: {
  facts: Facts;
  names: string[];
  /** Lets the server read this letter's explanation aloud. */
  explanationId: string | null;
  screen: NextScreen;
  onOpen: (screen: NextScreen) => void;
  onBack: () => void;
  progress: Progress & { language: AppLanguage };
  onProgress: (change: Partial<Progress>) => void;
  /** This letter is in the task list already. */
  isTask: boolean;
  /** Saves this letter to the task list, or opens it there. */
  onTask: () => void;
  onStartAgain: () => void;
}) {
  const details: DraftDetails = { name: names[0] ?? "", last4: "", address: "", change: "", id: null, pan: null, ...typed };
  const heading = useRef<HTMLHeadingElement>(null);
  const t = textIn(NEXT_STEPS, language);
  /** The letter to the bank and the voice practice come only in the two checked languages. */
  const checkedOnly = screen === "draft" || screen === "practice";
  const writeIn = isTranslated(language) ? letterLanguage : language;
  const asksCase = needsCase(facts.docType);

  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0, 0);
  }, [screen]);

  const explanation = explain(facts, language).text;

  const title = (text: string) => (
    <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">
      {text}
    </h2>
  );

  const taskButton = (
    <button type="button" className={secondary} onClick={onTask}>
      {isTask ? t.seeTask : t.toTasks}
    </button>
  );

  let body: ReactNode;
  if (screen === "explain") {
    body = (
      <>
        {title(t.explainTitle)}
        <div className={`${card} text-lg leading-relaxed`} aria-live="polite">
          {explanation}
          <InEnglish language={language}>{lastDateInEnglish(facts.deadline)}</InEnglish>
        </div>
        <ReadAloud key={explanation} text={spoken(facts, language)} facts={facts} id={explanationId} language={language} saved={clips[explanation]} onSave={(clip) => onProgress({ clips: { ...clips, [explanation]: clip } })} />
        <button type="button" className={primary} onClick={() => onOpen(asksCase ? "case" : "plan")}>
          {t.toPlan}
        </button>
        <button type="button" className={secondary} onClick={onStartAgain}>
          {t.again}
        </button>
      </>
    );
  } else if (screen === "case") {
    body = (
      <>
        {title(t.caseTitle)}
        {PLAN_CASES.map((option) => (
          <button
            key={option.value}
            type="button"
            className={secondary}
            onClick={() => {
              onProgress({ planCase: option.value });
              onOpen("plan");
            }}
          >
            {lineIn(option, language)}
          </button>
        ))}
        <button type="button" className="w-full py-3 font-semibold text-muted" onClick={onBack}>
          {t.back}
        </button>
      </>
    );
  } else if (screen === "practice") {
    const kind = draftKind(facts.docType, asksCase ? planCase : null);
    body = (
      <>
        <div className="space-y-4" lang={writeIn}>
          {kind && <Practice key={writeIn} kind={kind} language={writeIn} title={title} state={practice} onState={(next) => onProgress({ practice: next })} />}
        </div>
        <button type="button" className={secondary} onClick={onBack}>
          {t.back}
        </button>
      </>
    );
  } else if (screen === "draft") {
    body = (
      <>
        <div className="space-y-4" lang={writeIn}>
          <DraftLetter facts={facts} planCase={asksCase ? planCase : null} details={details} onDetails={(change) => onProgress({ typed: { ...typed, ...change } })} language={writeIn} title={title} />
        </div>
        <button type="button" className={secondary} onClick={() => onOpen("practice")}>
          {t.toPractice}
        </button>
        {taskButton}
        <button type="button" className={secondary} onClick={onBack}>
          {t.back}
        </button>
        <button type="button" className={secondary} onClick={onStartAgain}>
          {t.again}
        </button>
      </>
    );
  } else {
    const plan = planFor(facts, planCase);
    const list = (lines: Line[]) =>
      lines.map((line) => (
        <li key={line.en} lang={langOf(line.en, language)}>
          {lineIn(line, language)}
        </li>
      ));
    body = plan && (
      <>
        {title(t.planTitle)}
        <DueDate deadline={facts.deadline} language={language} />
        <ol className={`${card} list-decimal space-y-3 pl-9 text-lg`}>{list(plan.steps)}</ol>
        {plan.documents.length > 0 && (
          <section className={`${card} space-y-3 text-lg`}>
            <h3 className="font-bold">{t.documents}</h3>
            <ul className="list-disc space-y-2 pl-5">{list(plan.documents)}</ul>
            {plan.ids.length > 0 && (
              <>
                <h4 className="text-base font-semibold text-muted">{t.ids}</h4>
                <ul className="list-disc space-y-1 pl-5 text-base">{list(plan.ids)}</ul>
              </>
            )}
            {plan.suggestCopies && <p className="text-base text-muted">{t.copies}</p>}
          </section>
        )}
        {plan.notes.length > 0 && (
          <section className={`${card} space-y-2 text-lg`}>
            <h3 className="font-bold">{t.goodToKnow}</h3>
            {plan.notes.map((line) => (
              <p key={line.en}>{lineIn(line, language)}</p>
            ))}
          </section>
        )}
        <p className="text-sm text-muted">{t.source}</p>
        <button type="button" className={primary} onClick={() => onOpen("draft")}>
          {t.toDraft}
        </button>
        <button type="button" className={secondary} onClick={() => onOpen("practice")}>
          {t.toPractice}
        </button>
        {taskButton}
        <button type="button" className={secondary} onClick={onBack}>
          {t.back}
        </button>
        <button type="button" className={secondary} onClick={onStartAgain}>
          {t.again}
        </button>
      </>
    );
  }

  return (
    <div className="space-y-4" lang={language}>
      {checkedOnly ? (
        <>
          {isTranslated(language) && (
            <p>
              {translate(ONLY_TWO, language)}
              <InEnglish language={language} above={translate(ONLY_TWO, language)}>
                {ONLY_TWO}
              </InEnglish>
            </p>
          )}
          <LanguageToggle language={writeIn} onLanguage={(next) => onProgress(isTranslated(language) ? { letterLanguage: next } : { language: next })} />
        </>
      ) : (
        <LanguagePicker language={language} onLanguage={(next) => onProgress({ language: next })} />
      )}
      {body}
    </div>
  );
}

// Phones only allow sound that starts on a tap, so play silence first and swap in the voice when it arrives.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

function ReadAloud({
  text,
  facts: { docType, deadline, isJoint },
  id,
  language,
  saved,
  onSave,
}: {
  text: string;
  facts: Facts;
  id: string | null;
  language: AppLanguage;
  /** The sound from last time, kept in memory so hearing it again costs nothing. */
  saved?: string;
  onSave: (clip: string) => void;
}) {
  const [state, setState] = useState<"idle" | "loading" | "playing" | "failed">("idle");
  const player = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const t = textIn(NEXT_STEPS, language);

  function silence() {
    turn.current++;
    player.current?.pause();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
  useEffect(() => silence, []);

  function speakWithPhone() {
    const voice = "speechSynthesis" in window && window.speechSynthesis.getVoices().find((v) => v.lang.replace("_", "-").startsWith(language));
    if (!voice) return setState("failed");
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    speech.lang = voice.lang;
    const mine = turn.current;
    speech.onend = () => mine === turn.current && setState("idle");
    speech.onerror = () => mine === turn.current && setState("failed");
    window.speechSynthesis.speak(speech);
    setState("playing");
  }

  async function play() {
    const mine = ++turn.current;
    setState("loading");
    const audio = (player.current ??= new Audio());
    audio.onended = null;
    const started = playClip(audio, saved ?? SILENCE);
    try {
      if (!saved) {
        started.catch(() => {});
        if (!id) throw new Error("no ID");
        const response = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...phoneHeader() },
          body: JSON.stringify({ id, language, docType, deadline, isJoint }),
        });
        const answer = (await response.json()) as { audio?: string };
        if (answer.audio) onSave(answer.audio);
        if (mine !== turn.current) return;
        if (!answer.audio) throw new Error("no voice");
        await playClip(audio, answer.audio);
      } else await started;
      if (mine !== turn.current) return;
      audio.onended = () => setState("idle");
      setState("playing");
    } catch {
      if (mine === turn.current) speakWithPhone();
    }
  }

  const busy = state === "loading" || state === "playing";
  return (
    <div className="space-y-2">
      <button
        type="button"
        className={secondary}
        onClick={() => {
          if (!busy) return void play();
          silence();
          setState("idle");
        }}
      >
        {state === "loading" ? t.loading : state === "playing" ? t.stop : t.listen}
      </button>
      {state === "failed" && (
        <p className="text-muted" role="status">
          {t.noVoice}
        </p>
      )}
    </div>
  );
}
