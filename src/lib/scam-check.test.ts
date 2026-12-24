import { describe, expect, it } from "vitest";
import { findScamFlags } from "./scam-check";

const flags = (text: string) => findScamFlags(text).join(" ");

describe("each hard flag on its own", () => {
  it.each([
    ["Update your KYC here: http://kesari-kyc-\nupdate.verify-now.example/login", "link"],
    ["KYC अपडेट करने के लिए इस लिंक पर क्लिक करें", "link"],
    ["Verify at ambar-bank-kyc.example-secure.net", "link"],
    ["Update KYC: https://bit.ly/3xYz", "link"],
    ["Please share the OTP you receive", "OTP"],
    ["मोबाइल पर आया OTP इसी नंबर पर भेजें।", "OTP"],
    ["Jo OTP aayega woh mujhe bata dijiye", "OTP"],
    ["Email your debit card (both sides) and ATM PIN", "OTP"],
    ["Ye AmbarKYC.apk bhej raha hoon", "install"],
    ["Download our app to finish KYC", "install"],
    ["KYC अपडेट के लिए ऐप डाउनलोड करें", "install"],
    ["Write to ambarbank.kyc.help@gmail.com", "personal email"],
    ["A KYC processing fee of Rs. 99 must be paid by UPI", "UPI"],
    ["Pay for KYC to 9800012345@upi", "UPI"],
    ["Your account will be suspended within 24 hours", "rushes"],
    ["Your account will be BLOCKED TODAY", "rushes"],
    ["आपका खाता आज रात 12 बजे बंद हो जाएगा", "rushes"],
    ["Aaj update nahi hua toh account freeze ho jayega", "rushes"],
    ["+91 98000 41762\nText Message · Today\nDear Customer, your KYC is pending.", "mobile"],
  ])("%s", (text, expected) => expect(flags(text)).toContain(expected));
});

describe("genuine wording stays clear", () => {
  it.each([
    "The Bank never asks for your OTP, PIN, password or card details by call, SMS, email or link.",
    "बैंक कभी भी कॉल, SMS, ईमेल या लिंक से आपका OTP, PIN, पासवर्ड या कार्ड की जानकारी नहीं माँगता।",
    "Do not share your OTP or PIN with anyone. Do not click on unknown links.",
    "अपना OTP किसी से साझा न करें।",
    "Kesari Bank Ltd\nPune Camp Branch · www.kesaribank.example\nRef: KB/PC/KYC/2026/1182",
    "Website: https://www.kesaribank.example",
    "Help desk: 0522-000-4410",
    "0731-000-5562",
    "Please submit a copy of your PAN card",
    "Flat 12, Pune, PIN: 411048. Please send the form.",
    "Update KYC through the Ambar Bank mobile app.",
    "Your acknowledgement will reach you within 24 hours",
    "VM-KESARI\nText Message · Today\nYour KYC update is due by 31 January 2027. Your account may be closed later.",
    "We will write to your registered email ramesh@gmail.com",
  ])("%s", (text) => expect(findScamFlags(text)).toEqual([]));
});

it("isn't fooled by safety advice placed in front of a request", () => {
  expect(flags("The Bank never asks for your OTP but please send your OTP now")).toContain("OTP");
  expect(flags("Never share your PIN with anyone. Reply with your PIN to continue")).toContain("OTP");
});
