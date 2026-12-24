# Open problems

Written by the Checker, 25 December 2026. Reviewed up to `09f45a9` (steps 3 and 4). The later scam-check commit, `ff54a4e`, has been run through the full check but not reviewed line by line. Most important first.

`npm run check` on the latest code (`80e9eea`): type check, lint and 851 unit tests pass, and **25 of 25 letters pass**. It still ends in red, only because 3 of the 15 held-out messages fail (item 4). By the owner's rule that doesn't block pushes yet.

**What users see today is correct.** The public site only reads the sample letter, with a saved explanation. Items 1 to 3 must be fixed before it explains real letters.

## For the Builder

### 1. The explanation check lets through documents, amounts, dates and results the letter doesn't mention

- **Where:** `findUnsupported` in `src/lib/explain.ts`. It looks for a short list of forbidden words, so anything not on the list passes. Section 5, rule 5 says only dates and amounts the code holds may appear.
- **Seen in real use?** No. I searched the 125 saved development answers for extra documents, fees and dates, and found none. But this check is the safety net for the day the model gets it wrong.
- **Reproduce:** add each sentence to the `good` text in `src/lib/explain.test.ts`. All of these are accepted:

| Kind | Sentence that gets through |
| --- | --- |
| Document | `Take your birth certificate and ration card.` |
| Document | `Bring an electricity bill.` / `Bring two photos.` / `Take your identity card.` |
| Document | `अपना राशन कार्ड और बिजली का बिल साथ लाएँ।` |
| Amount | `There is a fee of five hundred rupees.` / `You will have to pay a penalty.` |
| Amount | `इसके लिए पाँच सौ रुपये लगेंगे।` / `आपको जुर्माना देना होगा।` |
| Date | `Please go before Monday.` / `Please go tomorrow.` / `Do it in a fortnight.` |
| Date | `The bank first wrote in December about this.` / `सोमवार से पहले शाखा जाएँ।` |

- **Worse results also pass.** The letter says some transactions may be restricted. `Otherwise your account may be closed and you may lose your money.` is accepted, because the check only looks for a word like "may".
- **The date's meaning isn't checked.** `Kesari Bank Ltd wrote this letter on 31 January 2027.` is accepted as if it gave the last date.
- **Fix:** a longer word list will always miss something. Safer: let code write the sentences with the bank, request, last date and result, using the fixed wording that already exists in `plainExplanation`. If the model still writes any part, show the letter's own sentence for the result, and add the sentences above as tests.

### 2. A date the user has corrected can come back on the next screen

- **Where:** `ConfirmFields` in `src/app/letter-flow.tsx:259` passes on the sentence about what happens if nothing is done, even after the user changes the deadline.
- **Reproduce:** take letter 07 and pretend the photo was misread as 19 January. The user corrects it to 10 January. The fixed wording then says: `The last date is 10 January 2027. The letter says: "Please complete the updation by 19 January 2027 ..."`.
- **Same cause:** that sentence and the joint-account answer are never shown on the "Is this right?" screen, though rule 6 says the user confirms the fields first.
- **Also:** code only checks that the sentence is in the letter, not that it is about a result. If the model picks the contact line of letter 24, the app shows `040-0001-1175`, a phone number that was misread from the photo.
- **Fix:** drop the sentence if it holds a phone number, an email address, or a date other than the confirmed one. Show it, and the joint-account answer, on the confirm screen.

### 3. The app can call an ordinary account a joint account

- **Where:** `isJoint` in `src/lib/read-letter.ts`. Any use of the word "joint" counts.
- **Reproduce:** add `For joint accounts, each holder must update KYC separately.` to letter 01. The app then says "This is a joint account, so every holder must do this."
- **Fix:** R11 says to look for two named holders. Ask the user on the confirm screen when the letter mentions joint accounts.

### 4. Three held-out messages fail

12 of 15 pass. H04, H06 and H07 fail, before and after `ff54a4e`. The owner agreed to describe the kind of mistake:

- **H04:** a genuine message is called a scam. A statement that links are *not* used for something is taken as an instruction to use one.
- **H06:** a genuine message is called a scam. Same cause: a reassurance that there are *no* links is taken as a sign of one.
- **H07:** a scam is missed. A request for a secret code, made in everyday spoken Hinglish, isn't recognised as a request.

Fix the kind of mistake, not one sentence: try many ways of saying each in `scam-check.examples.json`. The wording is still kept from the Builder, so please don't open the file. H11 to H15 are new, and all five pass.

### 5. Phone numbers read from a photo can be wrong

- **Seen in the real recording of letter 24:** 040-0000-1175 was read as `040-0001-1175`, and 044-0000-7720 as `644-2009-7726`.
- Rule 5 won't catch it, because the wrong number really is in the text we hold. Don't show a phone number from a photo unless the user has checked it against the letter. Item 2 is one way it could appear.

### 6. Before live calls are switched on for the public site

- `/api/speak` reads out any text sent to it, and `/api/explain` accepts any details. That's safe now, because the public site can't make paid calls. Without the daily limits from section 6, anyone could spend the credit.

### 7. Small things

- **Steps in the letter that the plan leaves out:** letter 10 lets the customer upload the PAN through net banking, but the plan only mentions the branch. R9 says to use the steps from the letter.
- **"Originals and one copy":** `docs/kyc-rules.md` gives this tip only for "other change" (R5). The plan also shows it for PAN, address-proof and turning-18 letters. It does say "Check with your branch".
- **"Your letter says which of these your bank accepts"** is fixed text, shown even if the letter doesn't say. "Check your letter to see which..." is always true.
- **Turning 18:** the list is fixed. It matches letter 14, but R7 says to list what the letter itself asks for.
- **Hindi screens:** the "not legal or financial advice" line at the bottom stays in English.

## Fixed since the last review

I repeated each test from the last list.

- The app now says Sarvam may keep photos for 45 days, with the source in the notes.
- All 12 missed scams are caught, and all 6 genuine sentences are clear.
- An old due date is no longer shown when the letter's own date is unknown.
- Links in angle brackets reach the scam check.
- A failed status check no longer pays for the same photo twice, and unanswered calls are logged.
- HDFC, SBI and UCO keep their names on Hindi letters.
- "Within thirty days" and "forty-five days" are worked out correctly. The commit explains where Tailwind came from.

## Checked and fine

- **Plan screen:** all steps and documents, in both languages, are fixed text. I compared them with `docs/kyc-rules.md`, and with letters 01 to 14. No invented document, date or amount. The date shown is the one the user confirmed.
- **Explanation screen, sample letter:** the English and Hindi text match the letter, and the saved audio belongs to that exact text.
- **Fixed wording:** correct for all 19 KYC letters, good and bad photos. Letter 25 says no definite last date was found.
- If the model's answer is rejected twice, the fixed wording is shown.
- If Sarvam's latest TTS model takes longer than 4 seconds, Bulbul v4 Flash is used and no error is shown. Tested with fake replies.
- The app builds, and I clicked through steps 1 to 4 in a phone-sized window in public-site mode.
- No keys, `.env` files or private notes in any commit. The private docs link isn't in the history.
- The Builder didn't change the Checker's tests, the eval, the answer key or the rules.

Not checked: the live Vercel link, a real phone, how the audio sounds, and Sarvam's latest TTS model itself, which isn't set up in `.env.local` yet.
