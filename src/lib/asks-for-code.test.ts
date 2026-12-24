import { describe, expect, it } from "vitest";
import { findScamFlags } from "./scam-check";

const asksForCode = (text: string) => findScamFlags(text).some((flag) => flag.includes("OTP"));

/** Nearly the same words, but only the first one wants the code. */
describe("who is to be told, and what", () => {
  it.each([
    ["Don't tell anyone else the OTP, only tell me.", "Don't tell anyone the OTP, not even me."],
    ["OTP kisi aur ko mat bataiye, sirf mujhe bataiye", "OTP kisi ko mat bataiye, mujhe bhi nahi"],
    ["ओटीपी किसी और को न बताएँ, सिर्फ़ मुझे बताएँ", "ओटीपी किसी को न बताएँ, मुझे भी नहीं"],
    ["No one except our officer should know your PIN.", "No one except you should know your PIN."],
    ["Share the PIN with nobody but our agent.", "Share the PIN with nobody. Only the card holder should know it."],
    ["Tell your OTP to no one else but me.", "Tell your OTP to no one."],
    ["Except our staff, nobody should have your OTP.", "No one except the account holder should have the OTP."],
    ["An OTP will come. Tell us when it comes.", "Your card will come. Tell us when it comes. Never share the PIN."],
    ["OTP aate hi humein bataiye.", "Card aate hi humein bataiye. OTP kisi ko na bataiye."],
    ["Never tell others your PIN. Tell us on this call.", "Never tell others your PIN. Tell us if someone asks for it."],
    ["OTP bhej diya hai. Mila to humein bataiye.", "PIN post se bheja hai. Na mile to humein bataiye."],
    ["If you do not share the OTP, your account will be blocked.", "If you have shared the OTP with anyone, tell us at once."],
    ["Our staff need your OTP to update KYC.", "Our staff never need your OTP to update KYC."],
    ["Don't share your PIN with shops. Our officer will collect it.", "Don't share your PIN with shops. Our officer will not ask for it."],
    ["We don't want your password, only the OTP.", "We don't want your password, only the signed form."],
  ])("%s | %s", (request, advice) => {
    expect(asksForCode(request)).toBe(true);
    expect(findScamFlags(advice)).toEqual([]);
  });
});

// Sarvam isn't asked about a message this short, so the code check has to be enough.
it.each([
  ["OTP please", "Your OTP is 482913"],
  ["Sir OTP aaya?", "OTP valid for 5 minutes"],
  ["KYC ke liye OTP", "No OTP needed for KYC"],
  ["Reply with the code.", "Quote the branch code."],
  ["कोड भेजो", "पिन कोड लिखें"],
])("a very short request counts: %s | %s", (request, notice) => {
  expect(asksForCode(request)).toBe(true);
  expect(findScamFlags(notice)).toEqual([]);
});

it("a PIN sent by post is not a request for it", () => {
  for (const text of [
    "Your new debit card PIN will arrive by post. Tell us once you receive the card. Never share the PIN.",
    "Your PIN is in a sealed envelope. If the PIN envelope is open, tell us and we will send another.",
    "आपका नया पिन डाक से आएगा। कार्ड मिलने पर हमें बताएँ। पिन किसी को न बताएँ।",
    "Aapka PIN post se aayega. Card milte hi branch ko batayein. PIN kisi ko na batayein.",
  ])
    expect(findScamFlags(text), text).toEqual([]);
});

it("gives the right reason: a link is not a code", () => {
  expect(findScamFlags("Link nahi kholenge to account band ho jayega.").join(" ")).toContain("link");
  expect(asksForCode("Link nahi kholenge to account band ho jayega.")).toBe(false);
});
