# KYC rules Nipta uses

Checked on 24 December 2026. On 26 December, R8 and the acknowledgement at the end were checked against the Directions as updated on 27 November 2026, and R12 was added from RBI's own pages about complaints. Re-check the main source before the demo, because RBI updates these Directions.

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

If the customer's KYC information is unchanged, a self-declaration is **normally** enough. **The exception (para 42(5)(i)):** the bank needs fresh documents, even with no change, if the ones it has don't meet today's standards or have expired. RBI told the public the same on [5 January 2023](https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=54998), points 2 and 3. Channels: registered email, registered mobile number, ATM, digital channels (internet or mobile banking), or a letter. A bank's Business Correspondent may also collect it after biometric e-KYC.

App use: case "no change". Steps: pick a channel from the letter, or a signed letter at any branch. Draft the self-declaration letter. Never say that new documents won't be needed. "Take your ID and address proof with you, just in case" is Nipta's own tip, not an RBI rule.

## R4. Only the address changed (para 42(3)(ii))

The customer self-declares the new address through the same channels. The bank then confirms it by positive confirmation within two months (for example, an address verification letter). If its own KYC policy says so, the bank may also ask for a copy of a document that proves the new address (para 42(3)(iii)). The exception in R3 applies here too.

App use: case "address only". Draft the self-declaration with the new address. Tell the user that the bank may also ask for proof of the new address ("may", never "must": it depends on the bank's own policy), and that it may send a letter to the new address to confirm.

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

At least **three advance intimations** before the due date and **three reminders** after it, with at least one of each set **by letter**. The letter **may** also give easy instructions, a way to escalate, and the consequences of not updating. RBI says "may" here, not "must". In force from 1 January 2026.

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

All holders of a joint account must submit KYC documents. Source: [RBI's FAQ on KYC, 9 June 2025](https://www.rbi.org.in/commonman/Upload/English/FAQs/PDFs/KYC09062025.pdf), question 12. It was written for the older Directions of 2016. The current ones say the same about opening a joint account (para 17(7)).

App use: test letter 4. If the letter names two holders, the checklist repeats for each.

## R12. No reply from the bank: complain to the bank first, then to RBI

Source: RBI's FAQ on the Reserve Bank - Integrated Ombudsman Scheme, 2026, dated 1 July 2026 ([English](https://www.rbi.org.in/Scripts/FAQDisplay.aspx?Id=153), [Hindi](https://www.rbi.org.in/commonman/Hindi/Scripts/FAQs.aspx?Id=3407)). The scheme replaced the 2021 one on 1 July 2026, so older advice may give other time limits.

- **The bank first,** with proof: the complaint or acknowledgement number, the date and a copy (questions 16 to 18).
- **Then RBI,** if the bank hasn't replied within **30 days** of receiving the complaint, or the customer isn't satisfied with its reply. If RBI, NPCI or a card network has set a longer time for that kind of complaint, the longer time counts (question 17).
- **Within 90 days** after that time ends, or after the bank's last communication, whichever is later (question 17).
- **Where:** the portal at **cms.rbi.org.in**, an email to crpc@rbi.org.in, or a signed form by post to the Centralised Receipt and Processing Centre, Reserve Bank of India, Central Vista, Sector 17, Chandigarh 160017 (question 9). [RBI's complaints page](https://www.rbi.org.in/Scripts/Complaints.aspx) links to the same portal.
- **Free,** and no agent is needed (question 21). The helpline 14448 gives guidance and status, but can't take complaints (questions 10 and 11).
- Some small urban co-operative banks aren't covered (question 13).

Commercial banks with 10 or more banking outlets in India must also give their final decision within 30 days of receiving the complaint ([Internal Ombudsman Directions, 2026](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13271&Mode=0), clause 14(9)).

App use: fixed lines on the task screen after "I gave it to the bank". The app states the rule and never works out a date from it.

**Never say these. The RBI pages above don't:** that RBI accepts complaints about a KYC delay (the FAQ never mentions KYC), that a complaint gives more time for the KYC deadline, or that the bank has a "grievance cell".

Re-check in January 2027: RBI has [draft rules](https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=64187) on how banks handle complaints, open for comments until 1 January 2027.

---

## Questions that were open

- [x] How to escalate if the bank doesn't respond. **Answered in R12,** 26 December 2026.
- [x] Whether a bank must send the self-declaration acknowledgement, and in what form. **Yes, it must** (para 42(5)(iii)), 26 December 2026. It has to give the date the bank received the documents or the self-declaration. The bank must then also tell the customer the date the KYC was updated. RBI doesn't say in what form.
- [ ] Open [the scheme's own text](https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOOS01072026OB_E.pdf) by hand and check the 30 and 90 days in R12. That site lets only people in, not programs. The FAQ says it is only general guidance, and that readers should go by the scheme itself.
