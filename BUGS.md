# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `dbf296c`. **Items 1, 3, 4 and 5 are fixed.** Item 2 is partly fixed and rewritten below. The other numbers stay the same.

`npm run check` passes: 25 of 25 letters, 15 of 15 held-out messages, and every unit test.

## For the Builder

### 2. Scam check: what the full app still gets wrong

`ac388a0` fixes every message listed here last time. The Checker then tried 71 new messages, 37 scams and 34 genuine. They are kept private, so this list gives only the kind of mistake. Fourteen of them are no longer blind, so the Checker won't count those in later tests.

**Full app, live, three runs on 25 December.** The text went straight in, so photo reading wasn't tested.

| | Code alone | Full app |
| --- | --- | --- |
| Scams told "no warning signs" (37) | 9 | **0 in every run** |
| Scams told "Not sure, check with your bank" | - | 2, 1, 1 |
| Genuine messages told "likely a scam" (34) | 5 | 7, 8, 8 |
| Genuine messages told "Not sure" | - | 1, 0, 0 |

The same 8 genuine messages got a warning every time: 5 from the code, 2 from the letter reader, 1 from the second opinion. Many of the 34 were written to be tricky. None of the genuine test letters is flagged.

**Full app, problems to fix:**

- **The letter reader can call a message a scam with no evidence.** In `checkExtraction`, `docType` = `scam_message` is enough by itself, with no quote. It flagged two genuine warnings about fraud, though the second opinion never called either a scam. Section 5 says evidence or nothing.
- **Sarvam's right answer is sometimes weakened.** For three scams, the second opinion said "likely scam" and quoted the words, but `withOpinion` dropped the quote, because `withoutSafetyAdvice` had removed that sentence. The result fell to "Not sure", and only the letter reader's unproven label raised it again. **Fix this before the point above, or those scams get weaker.**
- **Text under 40 characters never reaches Sarvam** (`MIN_TEXT`). One short scam asking for a code got "Not sure" for that reason. The code check should catch it.
- **The second opinion takes a postal PIN code for a secret PIN.** It flagged one genuine message in two runs of three.

**Code check, scams it misses (Sarvam caught all but the short one):**

- Someone says not to tell *others* a code, and to tell only *them*. This comes in English, Hindi and Hinglish. The safety-advice rule removes the whole sentence, request included. **Fix this first**, because it asks for a code.
- Asking for the code without a verb the rule knows, or a sentence after the code is named. Example from outside the private set: `read me the code that comes on your phone`
- A link offered as the way to skip the branch, a threat for not opening the link, a complaint about not responding to it, or a link mentioned in one sentence and the order to act in the next. Example from outside the private set: `You haven't updated your KYC link par click karein`

**Code check, genuine messages it flags (Sarvam can't undo these):**

- **New since `ac388a0`:** a card PIN is mentioned, and the next sentence says to tell the bank when something else arrives. The `arrival` rule should need the thing being told to be the code.
- A warning that a link *should not* or *must never* be opened, when "link" comes before the "not".
- A sentence saying KYC can't be done by a link, followed by one that says "below".
- A notice about where codes are sent, followed by a request to report a changed number. Example from outside the private set: `OTP will come only to your registered number. Tell us if the number has changed.`

### 6. The practice can praise an ID the bank won't accept (new)

- **Where:** `judgeAnswer` in `src/lib/sarvam.ts`. Code checks that the quoted words were said, but not that they name an ID from R6.
- **Reproduce (fake AI reply, no credit):** the clerk asks "Which ID have you brought?", the answer is "I have brought my ration card", and the AI wrongly replies `does_it` with the quote "my ration card". The feedback says "You were clear about: which ID you have." The same happens with an electricity bill.
- **Seen in real use?** No. None of Sarvam's saved practice replies does this. But the user could take the wrong document to the branch.
- **Fix:** for the ID question, count the answer only if the quote names one of the six IDs, in English, Hindi or Hinglish. Do the same with PAN or Form 60. If it doesn't, the clerk asks again, which already works.

### 7. "Nipta doesn't keep it" isn't true when the app runs on the owner's computer (new)

- **Where:** `listen` in `src/lib/sarvam.ts` saves what the person said as text in `logs/cache`. `judgeAnswer` saves the words it quotes. The text of real letters is saved the same way.
- **Why it matters:** the public site can't listen yet, so on 28 December people may try the app from this computer.
- **Fix:** don't save anything from the practice, and don't save the text of real letters. Keep saving only for the test letters.

### 8. Before the site accepts real photos or listens

All 15 held-out messages now pass, so that condition is met. These are still open:

- The daily limits from section 6 aren't built: 40 uploads and 15 voice practices. `/api/speak` reads out any text sent to it, and `/api/practice` accepts any recording, so without limits anyone could spend the credit.
- **Too many requests at once:** Sarvam refused calls (error 429) after about 120 in one minute from the test. Each letter takes up to 3. The app stays safe, showing an error or "Not sure", but it doesn't wait and retry.
- Saving to `logs/` has no fallback. Vercel can't keep files, so check that a paid call still works there when the save fails.
- The bugs in items 2, 6 and 7.
- H04, H06 and H07 prove less than the others, because the kind of mistake was described here before they were fixed.

### 9. Phone numbers read from a photo can be wrong

In letter 24, 040-0000-1175 was read as `040-0001-1175`. The app no longer repeats a sentence with a phone number in it. Step 6 doesn't show any. Keep it that way in step 7.

### 10. Small things

- **Back from the practice** always goes to the plan, even if the user came from the letter. Nothing is lost.
- **Joint accounts:** if the letter says "joint account" next to the first name, a house name can still be taken for a second holder: `Mr. A Shah (joint account)` then `Shri Krishna Kunj, Thane`. The user sees it on the confirm screen.
- **Surnames that are also places:** `Dr. Neha Park` and `Shri Ram Bhavan Singh` give no name, so the user has to type it. Nothing wrong is shown.
- **Hindi review sheet** (`docs/hindi-review.md`): it matches the app exactly, but leaves out the Hindi feedback, the good answers, the letter to the bank, the explanation and the plan. Those are in use and need a reader too.

- The "What has changed" and address boxes accept a full Aadhaar or PAN number and put it in the letter. The screen asks people not to, and nothing leaves the phone. A warning when 12 digits or a PAN are typed would be safer.
- **Turning 18:** the list is fixed. It matches letter 14, but R7 says to list what the letter itself asks for.
- **"Take the bank's letter with you"** at the end of a good practice is sensible, but it isn't in `docs/kyc-rules.md`. The owner can add it to the rules, or it can go.
- **Changing language** during the practice starts it again from the beginning.
- **Turning 18, practice:** the clerk never mentions the signature, though the plan lists it.
- **Hindi consequence sentences** (`src/lib/consequences.ts`) are off until a fluent Hindi reader approves them, as the owner asked. Once one is on, the saved Hindi audio for the sample letter must be recorded again, because its text changes.
- **Hindi screens:** the "not legal or financial advice" line stays in English, and the confirm screen has no Hindi version.

## Step 6: checked and fine

- **What the clerk says:** 42 fixed lines in English and Hindi. **None states a date, fee or consequence.** The only documents named are the ones in R3 to R7 and R9. The AI can't add to them.
- **What the feedback says:** I listed the feedback for every possible set of answers, 174 different lines. The same is true of all of them, apart from the note on the bank's letter in item 10.
- **The AI only answers yes or no.** When I made it send back a fee, a date and a threat as well, none of it reached the screen. If it quotes words the person didn't say, the answer doesn't count.
- The user's own words are shown under "You said". If someone says "Rs 500 before Monday", they see that there, and the clerk doesn't repeat it.
- **Sound:** all 42 lines use clips identical to what Sarvam returned for exactly that text. I haven't listened to them.
- Six turns at most, one repeat for each question, and two lines of feedback.
- If the microphone is refused, the user can type. If Sarvam is down, they can check their own answer and carry on. Tested with a fake Sarvam in a phone-sized window.
- The public site doesn't listen or spend. People check their own answers there.
- **New lasting test:** `tests/eval/practice-lines.test.ts` fails if a clerk or feedback line gains a date, fee, consequence or unknown document. I proved it by adding bad lines to a copy.

## Fixed in this review (25 December, night)

- **Item 1, address lines:** all five examples now give one holder. "and", "&" or "joint" is needed for a second one. If two names aren't joined, the app asks. Letter 04 is still joint.
- **Item 3, Back:** the name, account ending and change all survive Back, the practice and a change of language. A new letter starts clean.
- **Item 4, printing:** one page, with only the letter.
- **Item 5, copies:** every version offers "a copy of" the ID and PAN card, in English and Hindi.
- The seven Hindi consequence sentences are still off.

## Fixed before this review

- **Invented facts:** the AI may now use only approved sentences, with gaps that code fills in. See the test below.
- **Corrected dates:** letter 07, misread as 19 January and corrected to 10 January, no longer shows the old date.
- **Joint accounts:** the word "joint" alone no longer decides. The user confirms the names.
- **H04, H06 and H07** pass.
- The "originals and one copy" tip appears only for "other change", the PAN plan allows other ways of sending, and "Check your letter to see which..." replaces the old claim.

## Checked and fine

- **Bad answers, both screens:** I put 44 invented documents, fees, dates, consequences and tricks into the explanation and all 12 versions of the bank letter, before, after, inside and in place of good sentences. That made 3,080 tries. **None got through.** 30 of them are now a lasting test, `tests/eval/bad-answers.test.ts`, which fails when the check is switched off.
- **The letter to the bank:** all 12 versions, English and Hindi, contain only fixed wording, the confirmed bank, today's date and what the user typed or chose. Empty fields become blank lines.
- Nothing is sent or stored while the user writes the letter.
- **Second opinion:** it can only make the warning stronger. All 4 scams are "likely", and every genuine letter is "no signs". The app never says "safe".
- All 25 saved opinions match Sarvam's raw replies. Nothing else in the recordings changed.
- The saved audio belongs to the exact text shown for the sample letter.
- The app builds, and steps 1 to 6 work in a phone-sized window in public-site mode.
- No keys or private links in any commit, and no held-out wording in the new code.
- The Builder didn't change the Checker's tests, the eval, the answer key or the rules.

Not checked: the live Vercel link, a real phone, a real microphone, the Share button, how the audio sounds, and Sarvam's latest TTS model, which still isn't set up in `.env.local`.
