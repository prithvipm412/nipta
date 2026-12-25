"use client";

import { useEffect, useRef, useState } from "react";
import { daysBetween, formatDate, todayInIndia } from "@/lib/dates";
import { isKycType, KYC_TYPES, type KycType } from "@/lib/doc-types";
import type { PhotoProblem } from "@/lib/photo-check";
import type { Reading } from "@/lib/read-letter";
import { safeConsequence, type Facts } from "@/lib/facts";
import { NextSteps } from "./next-steps";
import { preparePhoto } from "./prepare-photo";
import { ScamResultNote } from "./scam-result";
import { card, input, primary, secondary } from "./styles";

type Step =
  | { name: "start" }
  | { name: "bad-photo"; problem: PhotoProblem }
  | { name: "reading" }
  | { name: "error"; message: string; tryAgain?: boolean }
  | { name: "scam"; flags: string[] }
  | { name: "not-sure"; reading: Reading }
  | { name: "not-kyc"; reading: Reading }
  | { name: "confirm"; reading: Reading }
  | { name: "next"; facts: Facts; names: string[] };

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
  const [step, setStep] = useState<Step>({ name: "start" });
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (step.name !== "start") heading.current?.focus();
  }, [step.name]);

  function showReading(reading: Reading) {
    if (reading.docType && !isKycType(reading.docType)) setStep({ name: "not-kyc", reading });
    else setStep({ name: "confirm", reading });
  }

  async function read(file: File) {
    setStep({ name: "reading" });
    try {
      const body = new FormData();
      body.append("photo", file);
      const response = await fetch("/api/read", { method: "POST", body });
      const answer = (await response.json()) as { reading?: Reading; message?: string };
      // Today's limit is reached, so the sample letter is the way on, not "Try again".
      if (response.status === 429 && answer.message) return setStep({ name: "error", message: answer.message, tryAgain: false });
      if (!answer.reading) throw new Error(answer.message);
      const { reading } = answer;
      if (reading.isScam) setStep({ name: "scam", flags: reading.scamFlags });
      else if (reading.scamResult === "not-sure") setStep({ name: "not-sure", reading });
      else showReading(reading);
    } catch (error) {
      const known = error instanceof Error && !(error instanceof TypeError) && !(error instanceof SyntaxError) && error.message;
      setStep({ name: "error", message: known || "We couldn't reach Nipta. Check your internet and try again. Your photo is still here." });
    }
  }

  async function choose(file: File) {
    setStep({ name: "reading" });
    try {
      const prepared = await preparePhoto(file);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ file: prepared.photo, url: URL.createObjectURL(prepared.photo) });
      if (prepared.problem) setStep({ name: "bad-photo", problem: prepared.problem });
      else await read(prepared.photo);
    } catch {
      setPhoto(null);
      setStep({ name: "error", message: "We couldn't open that file. Please choose a photo (JPG or PNG)." });
    }
  }

  async function chooseSample() {
    setStep({ name: "reading" });
    try {
      const response = await fetch("/samples/01-rekyc-advance-en.png");
      if (!response.ok) throw new Error();
      await choose(new File([await response.blob()], "sample.png", { type: "image/png" }));
    } catch {
      setStep({ name: "error", message: "We couldn't load the sample letter. Check your internet and try again." });
    }
  }

  function startAgain() {
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(null);
    setStep({ name: "start" });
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
          <p className="text-lg">Got a KYC letter from your bank? Take a photo of the whole letter, and check what it asks and by when.</p>
          <PhotoButtons onChoose={choose} />
          {sampleButton}
          <p className="text-sm text-muted">
            Your photo is sent to Sarvam&apos;s document reader, which may keep it for up to 45 days. Nipta&apos;s website doesn&apos;t keep a copy.
          </p>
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
          <button type="button" className={secondary} onClick={() => photo && read(photo.file)}>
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
            <button type="button" className={primary} onClick={() => read(photo.file)}>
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
          <button type="button" className={secondary} onClick={() => showReading(step.reading)}>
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
          <ConfirmFields reading={step.reading} onConfirm={(facts, names) => setStep({ name: "next", facts, names })} onRetake={startAgain} />
        </div>
      );

    case "next":
      return <NextSteps facts={step.facts} names={step.names} onStartAgain={startAgain} />;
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
  onConfirm,
  onRetake,
}: {
  reading: Reading;
  onConfirm: (facts: Facts, names: string[]) => void;
  onRetake: () => void;
}) {
  const [sender, setSender] = useState(reading.sender ?? "");
  const [deadline, setDeadline] = useState(reading.deadline ?? "");
  const [docType, setDocType] = useState<KycType | "">(isKycType(reading.docType) ? reading.docType : "");
  const [holders, setHolders] = useState(reading.holders.join("\n"));
  const names = holders.split("\n").map((name) => name.trim()).filter(Boolean);
  // The letter's sentence belongs to the letter as we read it, so it goes if the bank or the request was wrong.
  const readRight = sender.trim() === (reading.sender ?? "") && docType === reading.docType;
  const consequence = readRight ? safeConsequence({ consequence: reading.consequence, deadline: deadline || null }) : null;
  const [editing, setEditing] = useState(reading.needsBetterPhoto);
  const ready = sender.trim() !== "" && docType !== "";

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onConfirm({ sender: sender.trim(), deadline: deadline || null, docType, consequence, isJoint: names.length > 1 }, names);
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
            <input className={`${input} text-ink`} value={sender} onChange={(e) => setSender(e.target.value)} placeholder="Bank and branch" maxLength={200} />
          </label>
          <label className="block text-sm font-semibold text-muted">
            Deadline (leave empty if you can&apos;t see one)
            <input type="date" className={`${input} text-ink`} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-muted">
            What the letter asks
            <select className={`${input} text-ink`} value={docType} onChange={(e) => setDocType(e.target.value as KycType | "")}>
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
            <textarea className={`${input} text-ink`} rows={2} value={holders} onChange={(e) => setHolders(e.target.value)} />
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
        <button type="button" className={secondary} onClick={() => setEditing(true)}>
          Fix something
        </button>
      )}
      <button type="button" className={secondary} onClick={onRetake}>
        Use another photo
      </button>
    </form>
  );
}
