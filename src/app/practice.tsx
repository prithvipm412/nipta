"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DraftKind } from "@/lib/draft";
import type { Language } from "@/lib/facts";
import { clipName, CLOSING, feedback, MAX_TURNS, nextQuestion, QUESTIONS, type Turn } from "@/lib/practice";
import { phoneHeader } from "./phone-id";
import { playClip } from "./play-clip";
import { COUNT_NOTE } from "./privacy";
import { card, input, primary, secondary } from "./styles";

const TEXT = {
  en: {
    title: "Practise your bank visit",
    intro: "A pretend bank clerk will ask you a few questions, six at most. Answer aloud, as you would at the branch.",
    notReal: "This is only practice. The clerk is a computer voice, and nothing goes to your bank.",
    privacy: "What you say or type is sent to Sarvam, which turns speech into text and checks your answer. Sarvam may keep it. Nipta doesn't save your voice or your words. Don't give real account, Aadhaar, PAN or OTP numbers.",
    selfMode: "The app can't listen just now, so you'll check your own answers. Your voice isn't recorded.",
    start: "Start",
    getting: "Getting ready…",
    clerk: "Bank clerk",
    turn: (n: number) => `Turn ${n} of at most ${MAX_TURNS}`,
    hearAgain: "Hear it again",
    speak: "Speak your answer",
    stop: "I've finished speaking",
    recording: "Listening… speak now",
    type: "Type instead",
    typeLabel: "Your answer",
    send: "Send",
    thinking: "Checking your answer…",
    heard: "You said",
    unheard: "We couldn't hear that. Please try again, close to the phone.",
    noMic: "The phone didn't allow the microphone. You can type your answer.",
    failed: "We couldn't check that answer. Your practice is still here.",
    retry: "Try again",
    self: "Check it myself",
    aloud: "Say your answer aloud. Then tap below.",
    done: "I've said it",
    goodAnswer: "A good answer:",
    did: "I said that",
    missed: "I missed that",
    result: "How it went",
    again: "Practise again",
  },
  hi: {
    title: "बैंक जाने का अभ्यास करें",
    intro: "बैंक क्लर्क की भूमिका में एक आवाज़ आपसे कुछ सवाल पूछेगी, ज़्यादा से ज़्यादा छह। बोलकर जवाब दें, जैसे शाखा में देंगे।",
    notReal: "यह सिर्फ़ अभ्यास है। क्लर्क कंप्यूटर की आवाज़ है, और बैंक को कुछ नहीं भेजा जाता।",
    privacy: "आप जो बोलते या लिखते हैं, वह Sarvam को भेजा जाता है। Sarvam आवाज़ को शब्दों में बदलता है और आपका जवाब जाँचता है। Sarvam इसे रख सकता है। Nipta आपकी आवाज़ या आपके शब्द सेव नहीं करता। असली खाता, आधार, PAN या OTP नंबर न दें।",
    selfMode: "ऐप अभी सुन नहीं सकता, इसलिए अपने जवाब आप ख़ुद जाँचेंगे। आपकी आवाज़ रिकॉर्ड नहीं होती।",
    start: "शुरू करें",
    getting: "तैयार हो रहा है…",
    clerk: "बैंक क्लर्क",
    turn: (n: number) => `सवाल ${n} (ज़्यादा से ज़्यादा ${MAX_TURNS})`,
    hearAgain: "फिर से सुनें",
    speak: "बोलकर जवाब दें",
    stop: "मैंने बोल लिया",
    recording: "सुन रहे हैं… अब बोलें",
    type: "लिखकर जवाब दें",
    typeLabel: "आपका जवाब",
    send: "भेजें",
    thinking: "आपका जवाब जाँच रहे हैं…",
    heard: "आपने कहा",
    unheard: "हम सुन नहीं पाए। फ़ोन के पास आकर फिर से बोलें।",
    noMic: "फ़ोन ने माइक की अनुमति नहीं दी। आप लिखकर जवाब दे सकते हैं।",
    failed: "हम यह जवाब जाँच नहीं पाए। आपका अभ्यास यहीं है।",
    retry: "फिर कोशिश करें",
    self: "मैं ख़ुद जाँचूँ",
    aloud: "अपना जवाब बोलें। फिर नीचे दबाएँ।",
    done: "मैंने कह दिया",
    goodAnswer: "अच्छा जवाब:",
    did: "मैंने यह कहा",
    missed: "यह छूट गया",
    result: "अभ्यास कैसा रहा",
    again: "फिर से अभ्यास करें",
  },
};

/** Sarvam takes clips up to 30 seconds, so stop a little earlier. */
const LONGEST_ANSWER_MS = 25_000;
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

type Stage = "intro" | "answer" | "recording" | "typing" | "thinking" | "failed" | "self-check" | "result";
type Answer = { audio: Blob } | { text: string };

/** How far the practice has got. `id` is the server's number for it, so its later answers don't count as new practices. */
export type PracticeState = { kind: DraftKind | null; turns: Turn[]; id: string | null };
export const NEW_PRACTICE: PracticeState = { kind: null, turns: [], id: null };

export function Practice({
  kind,
  language,
  title,
  state,
  onState,
}: {
  kind: DraftKind;
  language: Language;
  title: (text: string) => ReactNode;
  /** Kept by the parent, so going back and returning carries on where the user was. */
  state: PracticeState;
  onState: (state: PracticeState) => void;
}) {
  const t = TEXT[language];
  // null until we know whether the app can listen.
  const [listening, setListening] = useState<boolean | null>(null);
  // A practice for another kind of visit doesn't carry over.
  const { turns, id } = state.kind === kind ? state : NEW_PRACTICE;
  const [stage, setStage] = useState<Stage>(turns.length ? "answer" : "intro");
  const [heard, setHeard] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const player = useRef<HTMLAudioElement | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const lastAnswer = useRef<Answer | null>(null);
  const alive = useRef(true);
  const question = nextQuestion(kind, turns);

  useEffect(() => {
    alive.current = true;
    const stop = new AbortController();
    fetch("/api/practice", { headers: phoneHeader(), signal: stop.signal })
      .then((response) => response.json())
      .then((answer: { listening?: boolean }) => setListening(answer.listening === true))
      .catch(() => !stop.signal.aborted && setListening(false));
    return () => {
      alive.current = false;
      stop.abort();
      player.current?.pause();
      stopRecorder();
    };
  }, []);

  function stopRecorder() {
    if (recorder.current?.state === "recording") recorder.current.stop();
    recorder.current?.stream.getTracks().forEach((track) => track.stop());
  }

  /** The clerk's words are always on the screen, so a clip that won't play stops nothing. */
  function say(clip: string) {
    const audio = (player.current ??= new Audio());
    playClip(audio, `/audio/clerk/${clip}.mp3`).catch(() => {});
  }
  const sayQuestion = (next: { id: Turn["id"]; again: boolean }) => say(clipName(next.id, next.again, language));

  function start() {
    // Phones only allow sound after a tap. Starting the player here keeps it allowed for later clips.
    (player.current ??= new Audio()).src = SILENCE;
    onState({ kind, turns: [], id: null });
    setHeard(null);
    setNote(null);
    setStage("answer");
    sayQuestion(nextQuestion(kind, [])!);
  }

  function finishTurn(covered: boolean, words: string | null, named?: number, practice = id) {
    if (!question) return;
    const all = [...turns, { id: question.id, covered, named }];
    const next = nextQuestion(kind, all);
    // Only needed for "Try again".
    lastAnswer.current = null;
    onState({ kind, turns: all, id: practice });
    setHeard(words);
    setNote(null);
    setTyped("");
    setStage(next ? "answer" : "result");
    if (next) sayQuestion(next);
    else say(`closing-${language}`);
  }

  async function check(answer: Answer) {
    if (!question) return;
    lastAnswer.current = answer;
    setStage("thinking");
    const body = new FormData();
    body.append("question", question.id);
    body.append("language", language);
    if (id) body.append("practice", id);
    if ("audio" in answer) body.append("audio", answer.audio);
    else body.append("text", answer.text);
    try {
      const response = await fetch("/api/practice", { method: "POST", headers: phoneHeader(), body });
      const result = (await response.json()) as { heard?: string; covered?: boolean; named?: number; problem?: string; practice?: string | null };
      if (!alive.current) return;
      const practice = result.practice ?? id;
      if (practice !== id) onState({ kind, turns, id: practice });
      if (result.problem === "daily-limit") {
        // No more listening today. The practice carries on, and the user checks their own answers.
        setListening(false);
        setNote(t.selfMode);
        setStage("answer");
      } else if (result.problem === "unheard") {
        setNote(t.unheard);
        setStage("answer");
      } else if (result.heard === undefined || result.covered === undefined) setStage("failed");
      else finishTurn(result.covered, result.heard, result.named, practice);
    } catch {
      if (alive.current) setStage("failed");
    }
  }

  async function record() {
    player.current?.pause();
    setNote(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) return stream.getTracks().forEach((track) => track.stop());
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
      const recording = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 32_000 });
      const parts: Blob[] = [];
      const limit = setTimeout(() => recording.state === "recording" && recording.stop(), LONGEST_ANSWER_MS);
      recording.ondataavailable = (event) => parts.push(event.data);
      recording.onstop = () => {
        clearTimeout(limit);
        stream.getTracks().forEach((track) => track.stop());
        if (alive.current) void check({ audio: new Blob(parts, { type: recording.mimeType }) });
      };
      recorder.current = recording;
      recording.start();
      setStage("recording");
    } catch {
      if (!alive.current) return;
      setNote(t.noMic);
      setStage("typing");
    }
  }

  if (stage === "intro") {
    return (
      <>
        {title(t.title)}
        <p className="text-lg">{t.intro}</p>
        <p>{t.notReal}</p>
        {listening !== null && <p className="text-sm text-muted">{listening ? `${t.privacy} ${COUNT_NOTE[language]}` : t.selfMode}</p>}
        <button type="button" className={`${primary} disabled:opacity-50`} disabled={listening === null} onClick={start}>
          {listening === null ? t.getting : t.start}
        </button>
      </>
    );
  }

  if (stage === "result" || !question) {
    const [well, next] = feedback(kind, turns, language);
    return (
      <>
        {title(t.result)}
        <div className={`${card} space-y-1`}>
          <p className="text-sm font-semibold text-muted">{t.clerk}</p>
          <p className="text-lg">{CLOSING[language]}</p>
        </div>
        <div className={`${card} space-y-3 text-lg`} data-testid="feedback">
          <p>{well}</p>
          <p>{next}</p>
        </div>
        <button type="button" className={primary} onClick={start}>
          {t.again}
        </button>
      </>
    );
  }

  const { ask, again, good } = QUESTIONS[question.id];
  return (
    <>
      {title(t.title)}
      <p className="text-sm font-semibold text-muted">{t.turn(turns.length + 1)}</p>
      {heard && (
        <p className="rounded-xl bg-line/40 p-3">
          <span className="text-sm font-semibold text-muted">{t.heard}: </span>
          {heard}
        </p>
      )}
      <div className={`${card} space-y-2`} aria-live="polite">
        <p className="text-sm font-semibold text-muted">{t.clerk}</p>
        <p className="text-xl font-semibold">{(question.again ? again : ask)[language]}</p>
        <button type="button" className="py-2 font-semibold text-brand" onClick={() => sayQuestion(question)}>
          {t.hearAgain}
        </button>
      </div>
      {note && (
        <p role="status" className="text-warn">
          {note}
        </p>
      )}

      {stage === "answer" && listening === null && (
        <p role="status" className="text-lg text-muted">
          {t.getting}
        </p>
      )}
      {stage === "answer" && listening && (
        <>
          <button type="button" className={primary} onClick={record}>
            {t.speak}
          </button>
          <button type="button" className={secondary} onClick={() => setStage("typing")}>
            {t.type}
          </button>
        </>
      )}
      {stage === "answer" && listening === false && (
        <>
          <p className="text-lg">{t.aloud}</p>
          <button type="button" className={primary} onClick={() => setStage("self-check")}>
            {t.done}
          </button>
        </>
      )}
      {stage === "recording" && (
        <>
          <p role="status" className="text-center text-lg font-semibold text-warn">
            {t.recording}
          </p>
          <button type="button" className={primary} onClick={stopRecorder}>
            {t.stop}
          </button>
        </>
      )}
      {stage === "typing" && (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (typed.trim()) void check({ text: typed.trim() });
          }}
        >
          <label className="block text-sm font-semibold text-muted">
            {t.typeLabel}
            <textarea className={`${input} text-ink`} rows={2} maxLength={300} value={typed} onChange={(event) => setTyped(event.target.value)} />
          </label>
          <button type="submit" className={`${primary} disabled:opacity-50`} disabled={!typed.trim()}>
            {t.send}
          </button>
          <button type="button" className={secondary} onClick={record}>
            {t.speak}
          </button>
        </form>
      )}
      {stage === "thinking" && (
        <p role="status" className="text-lg text-muted">
          {t.thinking}
        </p>
      )}
      {stage === "failed" && (
        <div className="space-y-3" role="alert">
          <p className="text-lg">{t.failed}</p>
          <button type="button" className={primary} onClick={() => lastAnswer.current && check(lastAnswer.current)}>
            {t.retry}
          </button>
          <button type="button" className={secondary} onClick={() => setStage("self-check")}>
            {t.self}
          </button>
        </div>
      )}
      {stage === "self-check" && (
        <div className="space-y-3">
          <p className="text-lg">
            <span className="font-semibold">{t.goodAnswer} </span>
            {good[language]}
          </p>
          <button type="button" className={primary} onClick={() => finishTurn(true, null)}>
            {t.did}
          </button>
          <button type="button" className={secondary} onClick={() => finishTurn(false, null)}>
            {t.missed}
          </button>
        </div>
      )}
    </>
  );
}
