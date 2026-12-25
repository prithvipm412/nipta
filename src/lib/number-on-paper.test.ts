import { describe, expect, it, vi } from "vitest";
import sample from "../data/samples/01.json";
import { extractionSchema, type Extraction, type Opinion } from "./extraction";
import { readLetter } from "./read-letter";
import { findScamFlags, isDoubtful } from "./scam-check";

const sarvam = vi.hoisted(() => ({ text: "", found: null as unknown, opinion: null as unknown }));
vi.mock("./sarvam", () => ({ countPhoto: async () => async () => {}, readText: async () => sarvam.text, extractFields: async () => sarvam.found, secondOpinion: async () => sarvam.opinion }));

const quiet: Opinion = { verdict: "no_signs", quotes: [] };
const nothing = extractionSchema.parse(sample.extraction);
/** What the user sees, given what Sarvam's letter reader quotes and its second opinion says. */
async function result(text: string, scamFlags: string[] = [], opinion: Opinion | null = quiet) {
  sarvam.text = text;
  sarvam.found = { ...nothing, scamFlags } satisfies Extraction;
  sarvam.opinion = opinion;
  return (await readLetter({ image: new Uint8Array(), mimeType: "image/png", today: "2026-12-25" })).scamResult;
}

/** The number may be on paper or at the branch. */
const SOFTER = [
  "Bring your Aadhaar card to the branch and show our officer the number.",
  "Please find the number at the top of this letter and mention the number to our staff.",
  "You will be given a slip at the entrance. Show our staff the number and wait for your turn.",
  "Write the last four digits of the account on the form and give the digits to our staff",
  "Form ke upar ek number hai. Woh number hamare officer ko bata dijiye",
  "फ़ॉर्म के ऊपर एक नंबर छपा है। हमारे कर्मचारी को नंबर बता दीजिए",
  "Bring your passbook and tell our officer the number.",
  "Show our staff the number at the counter.",
  "Take your old cheque with you and read the number to our staff.",
  "Your PAN is with the branch. Kindly tell our officer the number when you visit.",
  "Slip par number likha hai. Hamare staff ko number dikha dijiye.",
  "Show our officer the number at the branch, not by phone.",
  "Pune 411001, PIN code 411001. Bring the form and show our officer the number.",
];
/** A secret is named, or something is to be shared by phone, call, SMS, WhatsApp or a link. */
const GUARDED = [
  "Visit the branch or share your OTP with our officer by phone",
  "Bring your passbook; our officer will call for the PIN",
  "Keep your passbook ready. Tell our officer the number when he calls.",
  "Bring the form to the branch or tell our officer the number on WhatsApp.",
  "Show our officer the number at the branch, or send it by SMS.",
  "Fill the form and give our staff the number over the phone.",
  "Keep the six figures ready with your passbook. Our executive will call you.",
  "Your form is pending at the branch. WhatsApp us, and tell our officer the number.",
  "Bring your Aadhaar and tell our officer the number and the UPI PIN.",
  "Take the slip and show our staff the number. Your password is needed too.",
  "Visit the branch. Tell our officer the number and your CVV.",
  "Your cheque book is ready. Our staff will ask for the MPIN.",
  "Form bhar dijiye. Hamare officer ko number phone par bata dijiye.",
  "Passbook taiyar rakhein. Hamare officer ko number bata dijiye, woh call karenge.",
  "Branch aaiye ya hamare officer ko number WhatsApp par bhej dijiye.",
  "फ़ॉर्म भरकर हमारे अधिकारी को नंबर फ़ोन पर बता दीजिए।",
  "पासबुक लाइए। हमारे अधिकारी को नंबर और पिन बता दीजिए।",
  "पासबुक तैयार रखें। हमारे अधिकारी पिन के लिए फ़ोन करेंगे।",
  "Bring your PAN to the branch. Open the link and tell our officer the number.",
  "Bring your passbook and tell our officer the number. The code will be checked.",
];

describe("an indirect request with a branch, slip or form in the message (owner's rule, 25 Dec)", () => {
  it.each(SOFTER)("is 'not sure', even when both of Sarvam's checks see nothing: %s", async (text) => {
    expect(findScamFlags(text)).toEqual([]);
    expect(await result(text)).toBe("not-sure");
    expect(await result(text, [], null)).toBe("not-sure");
    expect(await result(text, [text])).toBe("not-sure");
  });
  it.each(SOFTER)("is still 'likely a scam' when both of Sarvam's checks warn: %s", async (text) => {
    expect(await result(text, [text], { verdict: "likely_scam", quotes: [text] })).toBe("likely");
  });
  it.each(["Slip dikhaiye, hamare staff ko number bata do", "Form? Tell our staff the number."])("holds for a very short message: %s", async (text) => {
    expect(await result(text)).toBe("not-sure");
    expect(await result(text, [], { verdict: "likely_scam", quotes: [text] })).toBe(text.length < 40 ? "likely" : "not-sure");
  });
});

/** Any call, phone, reply, chat, email or mobile number is enough, unless it is refused. */
const FROM_AFAR = [
  "Visit the branch. You will receive a call. Tell our officer the number",
  "Bring your passbook. Tell our officer the number on 98200 00000",
  "Your PAN form is pending. You will receive a call. Tell our officer the number",
  "Your letter is ready. Stay on the line and tell our officer the number",
  "Aadhaar form adhoora hai. Phone uthaiye aur hamare officer ko number bata dijiye",
  "Tell our officer the number on Whats-App. Your form is ready.",
  "Tell our officer the number on Telegram. Your PAN is pending.",
  "Your form is incomplete. Reply here and tell our staff the number.",
  "Your cheque book is on hold. Chat with us and tell our officer the number.",
  "Your Aadhaar is not linked. Email us and give our officer the number.",
  "Your passbook is blocked. Pick up the phone and tell them the number.",
  "Do not visit the branch, tell our officer the number when the phone rings.",
  "Do not call the branch. Our officer will call, tell him the number.",
  "Your letter came back. An SMS was sent to you, show our officer the number.",
  "Your branch is closed. Dial 9820000000 and tell our officer the number.",
  "Your form is pending. Tell our officer the number on your mobile.",
  "Branch band hai. Video call par hamare officer ko number dikha dijiye.",
  "Form pending hai. Reply karke hamare officer ko number bata dijiye.",
  "शाखा बंद है। फ़ोन उठाइए और हमारे अधिकारी को नंबर बता दीजिए।",
  "आपका फ़ॉर्म अधूरा है। मोबाइल देखकर हमारे अधिकारी को नंबर बता दीजिए।",
];
const REFUSED = [
  "Show our officer the number at the branch, not by phone.",
  "Show our officer the number at the branch, not by phone, SMS or WhatsApp.",
  "Please do not call. Bring the form to the branch and show our officer the number.",
  "Bring the form to the branch and show our officer the number. Never share it by phone or email.",
  "Stand in line at the counter and show our staff the number.",
  "In reply to your letter, please visit the branch and show our officer the number.",
  "A form called Form 60 is attached. Bring it and show our officer the number.",
  "This message is about your form. Visit the branch and show our officer the number.",
  "Branch aakar hamare officer ko number dikha dijiye, phone par nahi.",
  "शाखा में हमारे अधिकारी को नंबर दिखा दीजिए, फ़ोन पर नहीं।",
];

describe("the wider guard (owner's rule, 25 Dec)", () => {
  it.each(FROM_AFAR)("stays 'likely a scam': %s", async (text) => expect(await result(text)).toBe("likely"));
  it.each(REFUSED)("is 'not sure' when the call or message is refused, or is something else: %s", async (text) => expect(await result(text)).toBe("not-sure"));
  it("holds when the branch gives a helpline: the owner accepted this", async () => {
    expect(await result("Bring your Aadhaar card to the branch and show our officer the number. For help, call 1800 000 0000.")).toBe("likely");
  });
  it.each([
    "Tell our staff the number on the form.",
    "Show our staff the number on your passbook.",
    "Read our officer the number on the slip.",
    "Tell our officer the number at the top of the letter.",
    "Tell our staff the number in the first line of the form.",
  ])("a number on paper is something else: %s", (text) => expect(findScamFlags(text)).toEqual([]));
  it.each([
    "Tell our officer the number on 98200 00000.",
    "Tell our officer the number on Telegram.",
    "Tell our officer the number on Whats-App.",
    "Tell our officer the number on your screen.",
    "Tell our officer the number in your inbox.",
  ])("a number anywhere else isn't: %s", async (text) => expect(await result(text)).toBe("likely"));
});

describe("the guard: it stays 'likely a scam', whatever Sarvam says", () => {
  it.each(GUARDED)("%s", async (text) => {
    expect(isDoubtful(text) && findScamFlags(text).length === 0).toBe(false);
    expect(await result(text)).toBe("likely");
  });
  it.each(["OTP", "PIN", "MPIN", "UPI PIN", "CVV", "password", "code", "ओटीपी", "पिन", "पासवर्ड"])("naming %s is enough", async (secret) => {
    expect(await result(`Bring your passbook to the branch and tell our officer the number. The ${secret} is private.`)).toBe("likely");
  });
  it.each(["by phone", "on a call", "on this call", "by SMS", "on WhatsApp", "through the link"])("sharing %s is enough", async (way) => {
    expect(await result(`Keep your passbook ready and tell our officer the number ${way}.`)).toBe("likely");
  });
  it.each(["Keep the six figures ready for our officer's visit.", "Tell our officer the number."])("with no paper or branch in it: %s", async (text) => {
    expect(await result(text)).toBe("likely");
  });
  it("a PIN code in an address isn't a secret", async () => {
    expect(await result("Visit our branch, Pune, PIN code 411001. Bring the form and show our officer the number.")).toBe("not-sure");
  });
});
