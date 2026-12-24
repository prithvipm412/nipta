# KYC rules Nipta uses

Checked on 24 December 2026. Re-check the main source before the demo, because RBI updates these Directions.

The app's code turns these rules into steps. The AI only rephrases the steps in the user's language; it never invents a rule, date or document. Every step shown to the user carries one of the rule IDs below.

**Main source:** [Reserve Bank of India (Commercial Banks – Know Your Customer) Directions, 2025](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=13141) (RBI/DOR/2025-26/169, 28 November 2025). It replaced the 2016 KYC Master Direction. Paragraph numbers below refer to it.

> Nipta explains letters. It is not legal or financial advice. The bank's own letter and branch have the final word. Show this line in the app.

---

## R1. How often KYC must be updated (para 42(1))

At least every **2 years** for high-risk customers, **8 years** for medium-risk and **10 years** for low-risk, counted from account opening or the last update.

App use: background only. The user usually doesn't know their risk category, so the app goes by the date in the letter.

## R2. Low-risk individuals keep transacting (para 42(2))

For low-risk individual customers, the bank allows all transactions and must get KYC updated within one year of the due date, or by 30 June 2026, whichever is later. That date has passed, so in practice the window is one year from the due date.

App use: **never** use this to tell a user they have more time. They can't know their risk category. Use the letter's deadline, and suggest confirming with the branch.

## R3. Nothing has changed: self-declaration (para 42(3)(i))

If the customer's KYC information is unchanged, a self-declaration is enough. Channels: registered email, registered mobile number, ATM, digital channels (internet or mobile banking), or a letter. A bank's Business Correspondent may also collect it after biometric e-KYC.

App use: case "no change". Steps: pick a channel from the letter, or a signed letter at any branch. Draft the self-declaration letter.

## R4. Only the address changed (para 42(3)(ii))

The customer self-declares the new address through the same channels. The bank then confirms it by positive confirmation within two months (for example, an address verification letter).

App use: case "address only". Draft the self-declaration with the new address. Tell the user the bank may send a letter to the new address to confirm.

## R5. Other details changed: fresh documents (para 23)

What an individual submits for KYC: Aadhaar (in one of the allowed forms), a KYC Identifier with consent, or an OVD (R6); plus **PAN or Form 60**; plus anything else the bank asks for.

App use: case "other change". Checklist: one OVD + PAN or Form 60. Add "bring originals and one self-attested copy" only as a suggestion, marked "check with your branch".

## R6. Accepted documents (para 5(1)(xiv))

**Officially Valid Documents (OVDs):** passport, driving licence, proof of possession of Aadhaar, voter ID, NREGA job card signed by a State Government officer, National Population Register letter with name and address.

**Deemed OVDs, for address only:** utility bill not more than two months old (electricity, telephone, post-paid mobile, piped gas, water); property or municipal tax receipt; pension payment order showing the address; employer's accommodation allotment letter or leave-and-licence agreement.

**Condition:** a customer who submits a deemed OVD must submit an OVD with the current address **within three months**.

App use: the OVD checklist, and the deadline maths for "address proof follow-up" letters (test letters 12 and 13). An electricity bill photo (test letter 19) is not a KYC letter, but the app may say it can serve as address proof if under two months old.

## R7. A minor turns 18 (para 42(3)(v))

Fresh photographs are needed when a minor account holder becomes a major.

App use: test letter 14. List what the letter itself asks for (photo, OVD, PAN or Form 60, signature).

## R8. Notices banks must send (para 42(7))

At least **three advance intimations** before the due date and **three reminders** after it, with at least one of each set **by letter**. Each must give easy instructions, a way to escalate, and the consequences of not updating. In force from 1 January 2026.

App use: a genuine bank letter normally says "intimation 2 of 3", "reminder 1" and so on, and gives a branch or helpline. Missing these isn't proof of a scam, but it's worth noting.

## R9. PAN or Form 60 missing (para 43)

For existing customers without PAN or Form 60, the bank may temporarily stop operations, but only after an accessible notice and a reasonable chance to be heard.

App use: test letters 10 and 11. Explain that the bank must hear them first; give the steps from the letter.

## R10. Scam signs (RBI public cautions)

From RBI's press releases on [KYC fraud (2 February 2024)](https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=57244) and [cyber fraud awareness (28 January 2022)](https://rbi.org.in/Scripts/BS_PressReleasedisplay.aspx?prid=53185):

- Unsolicited calls, SMS or emails about KYC, often from unknown numbers.
- Links to update KYC, or asking you to install an app.
- Asking for login details, card details, PIN, password or OTP.
- Asking for copies of KYC documents from unknown people.
- False urgency and threats to freeze, block or close the account.

Safe actions to show: don't click, don't share, don't install. Contact the bank only through its official number or branch. Report financial cyber fraud at **cybercrime.gov.in** or call **1930**.

App use: hard-coded checks (see CLAUDE.md, "Scam check"). Any hard flag = scam warning, no draft, no steps from the message.

## R11. Joint accounts (RBI FAQ on KYC, Q12)

All holders of a joint account must submit KYC documents. Source: [RBI FAQs on KYC](https://rbi.org.in/Scripts/FAQView.aspx?Id=173).

App use: test letter 4. If the letter names two holders, the checklist repeats for each.

---

## Not yet verified (check before building these parts)

- [ ] How to escalate if the bank doesn't respond: bank grievance cell first, then RBI's complaint system. Look up the current waiting period and the official portal on rbi.org.in before writing the complaint draft.
- [ ] Whether a bank must send the self-declaration acknowledgement, and in what form.
