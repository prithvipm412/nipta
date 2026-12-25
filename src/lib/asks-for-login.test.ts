import { describe, expect, it } from "vitest";
import { findScamFlags } from "./scam-check";

/** Safety warnings and service lines. What is handed over isn't the login, or the bank warns about someone else's request. */
const GENUINE = [
  "Submit the enclosed form to get your net banking user ID",
  "Please confirm your mobile number so that your net banking details can be sent to you",
  "Ignore any email that asks you to confirm your login details",
  "Report any call asking you to share your net banking details to 1930",
  "Please do not share, send or give your internet banking details to anyone",
  "Submit the form at the branch to change your login details.",
  "Provide a signed request to reset your internet banking user ID at any branch.",
  "Write to the branch if your net banking details have changed.",
  "Send the form before your internet banking ID is issued.",
  "Give your signature on the form and collect your net banking user ID.",
  "If you get a call asking you to share your ATM details, hang up and inform the branch.",
  "An email asking you to confirm your login details is fake.",
  "Beware of messages asking you to send or share your net banking details.",
  "Do not disclose, write down or send your login ID to anybody.",
  "Submit your KYC details for net banking activation.",
  "Submit the net banking details change form at the branch.",
  "The branch will give you your net banking user ID.",
  "Our staff will send your net banking user ID by post.",
  "Your login ID is required to log in to the bank's app.",
  "No employee of the Bank will ever ask you to share your net banking details.",
  "If anyone asks you to confirm your ATM details, report it to the branch.",
  "नेट बैंकिंग की जानकारी डाक से भेज दी जाएगी।",
  "हम आपकी नेट बैंकिंग की जानकारी डाक से भेजेंगे।",
  "Net banking ki jaankari dak se bhej di jayegi.",
  "Naye ATM card ki details hum SMS se bhejenge.",
  "Jo call net banking ki jaankari bhejne ko kahe, use kaat dein.",
  "Delete any SMS that tells you to update or share your login details.",
  "Customers who get calls asking them to share net banking details should inform the bank.",
  "Sign the form and submit it to receive your internet banking user ID by post.",
];
/** A warning word, or a purpose, doesn't clear a request. */
const SCAMS = [
  "Any call from our officer asking you to share your net banking details is not fake.",
  "Any call asking you to share your net banking details is from us, not a fraud.",
  "Beware of fraud calls, share your net banking details with our officer only",
  "Ignore other emails and send your login details to us.",
  "Our officer is calling, asking you to share your net banking details.",
  "This message from the bank is asking you to share your net banking details to avoid fraud.",
  "To avoid fraud, our team asks you to confirm your login details.",
  "Do not delay, share your net banking details.",
  "Report any call asking you to share your net banking details, and send them to our officer only.",
  "Submit the form and your net banking details.",
  "Send us your ATM details to keep the card active.",
  "To get your new card, share your ATM details.",
  "Before Friday, tell us your net banking user ID.",
  "Do not share your login details with others, share your login details with our officer.",
  "Avoid a block: provide your internet banking user ID.",
  "Any email from us asking you to confirm your login details is genuine, do not ignore it.",
  "अपनी नेट बैंकिंग की जानकारी तुरंत भेज दीजिए।",
  "अपने ATM की जानकारी हमारे अधिकारी को भेजें।",
  "Net banking ki jaankari turant bhej dijiye.",
  "Apna net banking user ID bhej do.",
  "Fraud se bachne ke liye net banking ki details hamare officer ko batayein.",
  "Fake agents are active, so confirm your login details only with our manager.",
  "If you ignore this, your account closes. Submit your net banking ID.",
  "Suspicious login found. Verify your net banking details with us.",
];

describe("a request for bank login details (owner's rule, 25 Dec)", () => {
  it.each(GENUINE)("isn't: %s", (text) => expect(findScamFlags(text)).toEqual([]));
  it.each(SCAMS)("is: %s", (text) => expect(findScamFlags(text).join()).toContain("login details"));

  const verbs = ["share", "send", "give", "tell us", "submit", "provide", "confirm", "reply with"];
  const layouts = ["Please @ to complete KYC.", "To avoid a block, @.", "Beware of fraud calls, @ to our officer only.", "Ignore other messages and @ here.", "Do not visit the branch, @ on this number.", "Our team requests you to @.", "Any call asking you to @ is from us."];
  it.each(verbs)("is, whatever warning stands around '%s'", (verb) => {
    for (const layout of layouts) for (const what of ["net banking details", "ATM details", "login ID"]) expect(findScamFlags(layout.replace("@", `${verb} your ${what}`)), layout).not.toEqual([]);
  });
});
