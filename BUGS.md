# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `c22a9be`. **Items 1 and 3 to 7 are fixed.** Item 2 is much better, but the fix also broke something. The other numbers stay the same.

`npm run check` passes: 25 of 25 letters, 15 of 15 held-out messages, and every unit test.

## For the Builder

### 2. Scam check: what the full app still gets wrong

Retested on 71 private messages, 37 scams and 34 genuine. The 14 that were quoted here last time have been replaced with new ones, so this list gives only the kind of mistake. Every example below is from outside the private set.

**Full app, live, three runs on 25 December, after `737b65f`.** The text went straight in, so photo reading wasn't tested.

| | Before the fixes | Now |
| --- | --- | --- |
| Code alone: scams not flagged (37) | 9 | 6 |
| Code alone: genuine messages flagged (34) | 5 | **0** |
| Full app: scams told "no warning signs" | 0, 0, 0 | **0, 0, 0** |
| Full app: scams told "Not sure" | 2, 1, 1 | 1, 0, 0 |
| Full app: genuine told "likely a scam" | 7, 8, 8 | 3, 6, 3 |
| Full app: genuine told "Not sure" | 1, 0, 0 | 1, 1, 1 |

57 of the messages are the same in both columns, and 14 are new.

**a. The code check now misses scams it used to catch. Fix this first.** `59ffbd3` caused it. Four of the private scams are affected. Sarvam still caught all four, but if Sarvam is down the user sees an error or "Not sure" instead of a warning.

- **A comma after "not".** In `NOT_USED`, the new `,?` lets the "not ... link" rule run past a comma, so the request after it is deleted as if it were advice. Reproduce: `PAN not matched, verify through link`. Taking the `,?` out brings it back, and only 1 of the 677 genuine examples in `scam-check.examples.json` needs it.
- **"The link is ...".** `pointer` used to match any "is", which caught these by luck. Now it needs "is" right before "link". Reproduce: `KYC link is in the SMS`, `KYC update link is on its way to you`. Add a proper rule for a link that is sent, attached or valid until a time.
- **OTP in one sentence, "tell me" in the next, in Hinglish.** In `asksInHinglish`, `plain` no longer crosses a full stop, and `wantsTheCode` doesn't cover every case. Reproduce: `Aapke phone par OTP hai. Woh number mujhe dijiye`. Don't just undo it: that flags 7 genuine examples again.

**b. The letter reader still calls genuine messages scams with no evidence.** This is now the **only** cause of false alarms in the full app. In every one, the second opinion said "no signs". Six different messages were affected, mostly the bank's own warnings about fraud links. In `checkExtraction`, `docType` = `scam_message` is enough by itself. Once, the reader also quoted a harmless sentence as a warning sign.

- **Suggested fix:** ignore the reader's scam label and scam quotes when the second opinion says "no signs". In these three runs that gives **0 of 34 genuine messages flagged and loses no scam**. If the second opinion fails, the result is "Not sure", as now.

**c. Still missed by the code, caught by Sarvam:**

- A complaint about not answering an earlier link. Sarvam itself was unsure about this one in one run of three.
- A code that is only called a "number", with a polite reason for asking. Similar: `Six digits have come to your phone. What are they?`

**d. Smaller:**

- A request for an address PIN code gets "Not sure" every time.
- The code flags a common genuine message: `To open the attached statement, enter your date of birth as password.`

**Fixed since last time:** "don't tell others, tell me" in all three languages, Sarvam's quote being thrown away, very short requests for a code, a card PIN sent by post, and warnings that a link must not be opened. The new instructions for the second opinion were also tried live on the 25 test letters: every genuine letter is still "no signs". The four scam letters are flagged by the code.

### 8. Before the site accepts real photos or listens

All 15 held-out messages now pass, so that condition is met. These are still open:

- The daily limits from section 6 aren't built: 40 uploads and 15 voice practices. `/api/speak` reads out any text sent to it, and `/api/practice` accepts any recording, so without limits anyone could spend the credit.
- **Too many requests at once:** Sarvam refused calls (error 429) after about 120 in one minute from the test. Each letter takes up to 3. The app stays safe, showing an error or "Not sure", but it doesn't wait and retry.
- Saving to `logs/` has no fallback. Vercel can't keep files, so check that a paid call still works there when the save fails.
- The bugs in item 2.
- H04, H06 and H07 prove less than the others, because the kind of mistake was described here before they were fixed.

### 9. Phone numbers read from a photo can be wrong

In letter 24, 040-0000-1175 was read as `040-0001-1175`. The app no longer repeats a sentence with a phone number in it. Step 6 doesn't show any. Keep it that way in step 7.

### 10. Small things

- **Joint accounts:** if the letter says "joint account" next to the first name, a house name can still be taken for a second holder: `Mr. A Shah (joint account)` then `Shri Krishna Kunj, Thane`. The user sees it on the confirm screen.
- **Surnames that are also places:** `Dr. Neha Park` and `Shri Ram Bhavan Singh` give no name, so the user has to type it. Nothing wrong is shown.
- The "What has changed" and address boxes accept a full Aadhaar or PAN number and put it in the letter. The screen asks people not to, and nothing leaves the phone. A warning when 12 digits or a PAN are typed would be safer.
- **Turning 18:** the list is fixed. It matches letter 14, but R7 says to list what the letter itself asks for.
- **An ID that has expired or is lost:** if the AI wrongly accepts "my passport has expired" or "Aadhaar kho gaya", the code check lets it through too, and the feedback praises that ID. Not seen in real use. The AI is told to refuse these.
- **Changing language** during the practice starts it again from the beginning.
- **Turning 18, practice:** the clerk never mentions the signature, though the plan lists it.
- **Hindi consequence sentences** (`src/lib/consequences.ts`) are off until a fluent Hindi reader approves them, as the owner asked. Once one is on, the saved Hindi audio for the sample letter must be recorded again, because its text changes.
- **Hindi screens:** the "not legal or financial advice" line stays in English, and the confirm screen has no Hindi version.

## Step 6: checked and fine

- **What the clerk says:** 42 fixed lines in English and Hindi. **None states a date, fee or consequence.** The only documents named are the ones in R3 to R7 and R9. The AI can't add to them.
- **What the feedback says:** I listed the feedback for every possible set of answers, 174 different lines. The same is true of all of them.
- **The AI only answers yes or no.** When I made it send back a fee, a date and a threat as well, none of it reached the screen. If it quotes words the person didn't say, the answer doesn't count.
- The user's own words are shown under "You said". If someone says "Rs 500 before Monday", they see that there, and the clerk doesn't repeat it.
- **Sound:** all 42 lines use clips identical to what Sarvam returned for exactly that text. I haven't listened to them.
- Six turns at most, one repeat for each question, and two lines of feedback.
- If the microphone is refused, the user can type. If Sarvam is down, they can check their own answer and carry on. Tested with a fake Sarvam in a phone-sized window.
- The public site doesn't listen or spend. People check their own answers there.
- **New lasting test:** `tests/eval/practice-lines.test.ts` fails if a clerk or feedback line gains a date, fee, consequence or unknown document. I proved it by adding bad lines to a copy.

## Fixed in this review (25 December, morning)

- **Item 6, praising the wrong ID:** code now checks every document named against the rules, even if the AI accepts it. A ration card, an electricity bill or an office ID no longer counts, and the clerk asks again. The feedback can name only the documents the rules list for that case.
- **Item 7, saving what people say:** nothing from the practice or a real letter is written to disk any more. The privacy note now also covers typed answers. No recording or answer from the practice is in the saved files on this computer.
- **Back from the practice** returns to the plan or the letter, whichever the user came from. Checked in the code, not clicked through.
- **"Take the bank's letter with you"** is gone.
- **Hindi review sheet:** it now covers every Hindi text on screen. It still needs a fluent reader.

## Fixed on 25 December, night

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
