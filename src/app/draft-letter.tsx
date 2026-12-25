"use client";

import { useState, type ReactNode } from "react";
import { todayInIndia } from "@/lib/dates";
import { draftKind, draftLetter, type DraftDetails } from "@/lib/draft";
import type { Facts, Language } from "@/lib/facts";
import { IDS, type PlanCase } from "@/lib/rules";
import { card, input, primary, secondary } from "./styles";

const TEXT = {
  en: {
    title: "Your letter to the bank",
    private: "What you type here stays on this phone. Don't type your full account, Aadhaar or PAN number.",
    name: "Your name",
    last4: "Last 4 digits of your account",
    address: "Your new address",
    change: "What has changed",
    id: "Which ID will you give?",
    pan: "PAN or Form 60",
    choose: "Choose one",
    panOption: "I have a PAN",
    form60: "I don't have a PAN (Form 60)",
    check: "Read it once before you use it. Empty lines are for you to fill in by hand, and it needs your signature.",
    joint: "Every account holder needs their own letter. Change the name and make one for each.",
    copy: "Copy",
    copied: "Copied",
    share: "Share",
    print: "Print",
    failed: "That didn't work on this phone. Press and hold the letter to copy it.",
    send: "Send it only to your bank, through a way your letter lists or at your branch.",
  },
  hi: {
    title: "बैंक के लिए आपका पत्र",
    private: "यहाँ लिखी जानकारी इसी फ़ोन पर रहती है। पूरा खाता, आधार या PAN नंबर न लिखें।",
    name: "आपका नाम",
    last4: "खाते के आख़िरी 4 अंक",
    address: "आपका नया पता",
    change: "क्या बदला है",
    id: "कौन-सा पहचान पत्र देंगे?",
    pan: "PAN या फ़ॉर्म 60",
    choose: "एक चुनें",
    panOption: "मेरे पास PAN है",
    form60: "मेरे पास PAN नहीं है (फ़ॉर्म 60)",
    check: "इस्तेमाल से पहले एक बार पढ़ लें। खाली जगह हाथ से भरें, और हस्ताक्षर ज़रूर करें।",
    joint: "हर खाताधारक का अलग पत्र चाहिए। नाम बदलकर सबके लिए एक-एक बनाएँ।",
    copy: "कॉपी करें",
    copied: "कॉपी हो गया",
    share: "शेयर करें",
    print: "प्रिंट करें",
    failed: "इस फ़ोन पर यह नहीं हो पाया। पत्र को दबाकर रखें और कॉपी करें।",
    send: "इसे सिर्फ़ अपने बैंक को दें, पत्र में बताए तरीके से या अपनी शाखा में।",
  },
};

/** Only the Hindi letter has words that change with the writer, so only the Hindi form asks. Skipping it is fine. */
const WRITER = {
  label: "आप पुरुष हैं या महिला? (ज़रूरी नहीं)", // Are you a man or a woman? (optional)
  why: "इससे सिर्फ़ पत्र के शब्द बदलते हैं, जैसे “करता हूँ” या “करती हूँ”।", // This only changes words in the letter, like ...
  skip: "छोड़ें",
  male: "पुरुष",
  female: "महिला",
};

export function DraftLetter({
  facts,
  planCase,
  details,
  onDetails,
  language,
  title,
}: {
  facts: Facts;
  planCase: PlanCase | null;
  /** Kept by the parent, so going back and forth between screens loses nothing. */
  details: DraftDetails;
  onDetails: (details: DraftDetails) => void;
  language: Language;
  title: (text: string) => ReactNode;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const t = TEXT[language];
  const kind = draftKind(facts.docType, planCase);
  if (!kind) return null;

  const set = (change: Partial<DraftDetails>) => {
    onDetails({ ...details, ...change });
    setStatus("idle");
  };
  const { text } = draftLetter({ kind, sender: facts.sender, details, language, today: todayInIndia() });
  const wantsId = kind === "other_change" || kind === "deemed_ovd_followup" || kind === "minor_to_major";
  const wantsPan = kind === "other_change" || kind === "pan_missing" || kind === "minor_to_major";
  const label = "block text-sm font-semibold text-muted";
  const field = `${input} text-ink`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }
  async function share() {
    try {
      await navigator.share({ text });
    } catch (error) {
      // Closing the share sheet isn't a problem.
      if (!(error instanceof DOMException && error.name === "AbortError")) setStatus("failed");
    }
  }

  return (
    <>
      {title(t.title)}
      <div className={`${card} space-y-4`}>
        <p className="text-sm text-muted">{t.private}</p>
        <label className={label}>
          {t.name}
          <input className={field} value={details.name} maxLength={100} autoComplete="off" onChange={(e) => set({ name: e.target.value })} />
        </label>
        {language === "hi" && (
          <label className={label}>
            {WRITER.label}
            <select className={field} value={details.writer ?? ""} onChange={(e) => set({ writer: (e.target.value || undefined) as DraftDetails["writer"] })}>
              <option value="">{WRITER.skip}</option>
              <option value="male">{WRITER.male}</option>
              <option value="female">{WRITER.female}</option>
            </select>
            <span className="mt-1 block font-normal">{WRITER.why}</span>
          </label>
        )}
        <label className={label}>
          {t.last4}
          <input
            className={field}
            value={details.last4}
            inputMode="numeric"
            autoComplete="off"
            onChange={(e) => set({ last4: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
        </label>
        {kind === "address_only" && (
          <label className={label}>
            {t.address}
            <textarea className={field} rows={3} maxLength={300} value={details.address} onChange={(e) => set({ address: e.target.value })} />
          </label>
        )}
        {kind === "other_change" && (
          <label className={label}>
            {t.change}
            <textarea className={field} rows={2} maxLength={300} value={details.change} onChange={(e) => set({ change: e.target.value })} />
          </label>
        )}
        {wantsId && (
          <label className={label}>
            {t.id}
            <select className={field} value={details.id ?? ""} onChange={(e) => set({ id: e.target.value === "" ? null : Number(e.target.value) })}>
              <option value="">{t.choose}</option>
              {IDS.map((id, i) => (
                <option key={id.en} value={i}>
                  {id[language]}
                </option>
              ))}
            </select>
          </label>
        )}
        {wantsPan && (
          <label className={label}>
            {t.pan}
            <select className={field} value={details.pan ?? ""} onChange={(e) => set({ pan: (e.target.value || null) as DraftDetails["pan"] })}>
              <option value="">{t.choose}</option>
              <option value="pan">{t.panOption}</option>
              <option value="form60">{t.form60}</option>
            </select>
          </label>
        )}
      </div>

      <p>{t.check}</p>
      {facts.isJoint && <p className="font-semibold">{t.joint}</p>}
      <div className={`${card} print-letter whitespace-pre-wrap break-words text-base leading-relaxed`} data-testid="letter">
        {text}
      </div>
      <button type="button" className={primary} onClick={copy}>
        {status === "copied" ? t.copied : t.copy}
      </button>
      {typeof navigator !== "undefined" && "share" in navigator && (
        <button type="button" className={secondary} onClick={share}>
          {t.share}
        </button>
      )}
      <button type="button" className={secondary} onClick={() => window.print()}>
        {t.print}
      </button>
      <p role="status" className="text-warn">
        {status === "failed" && t.failed}
      </p>
      <p className="text-sm text-muted">{t.send}</p>
    </>
  );
}
