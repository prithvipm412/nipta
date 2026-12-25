# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `125463d`. **Items 1 and 3 to 7 are fixed.** The other numbers stay the same.

`npm run check` passes: 25 of 25 letters, 15 of 15 held-out messages, and every unit test.

## For the Builder

### 2. Scam check: too many genuine messages now get "Not sure"

Retested live on the same 71 private messages, 37 scams and 34 genuine, three runs, after `053d3da`. The text went straight in, so photo reading wasn't tested. The examples below are from outside the private set.

| | Last test (`737b65f`) | Now |
| --- | --- | --- |
| Code alone: scams not flagged (37) | 6 | **1** |
| Code alone: genuine messages flagged (34) | 0 | 0 |
| Full app: scams told "no warning signs" | 0, 0, 0 | 0, 0, 0 |
| Full app: scams told "Not sure" | 1, 0, 0 | 1, 1, 1 |
| Full app: genuine told "likely a scam" | 3, 6, 3 | **0, 0, 0** |
| Full app: genuine told "Not sure" | 1, 1, 1 | **5, 7, 10** |

**The 21 genuine test letters were also run live, once: all got "no warning signs".** So the problem is mostly with short, tricky messages.

**Why.** Ten different genuine messages got "Not sure" at least once. In eight, only the letter reader warned and the second opinion said "no signs":

- **Five:** the reader quoted the bank's own safety advice as if it were a warning sign, such as a sentence saying KYC isn't done by links. `053d3da` stopped removing safety advice before weighing the reader's quotes. Three of these five got a clean result last time.
- **Three:** the reader used its scam label and quoted nothing.
- The other two: the second opinion itself was unsure.

**The new rule also weakened one scam.** The code misses one: a code that is only called a "number", with a polite reason for asking. The second opinion says "likely scam" with the right words every time, but the letter reader doesn't, so the user now sees only "Not sure". Last time it was "Likely a scam".

**Suggested fix, which needs the owner's OK because it changes their rule:** after the code rules, let the second opinion decide alone. The reader's warnings are then used only if the second opinion is missing. Worked out from the saved Sarvam answers of all six live runs since `737b65f`:

| Rule | Genuine "likely" | Genuine "Not sure" | Scams "likely" (37) |
| --- | --- | --- | --- |
| As now: both must agree | 0 in every run | 7, 11, 8, 5, 7, 10 | 36, 37, 36, 36, 36, 36 |
| As now, but ignore the bank's own advice | 0 in every run | 4, 7, 4, 2, 4, 6 | the same |
| Second opinion decides | 0 in every run | **1, 1, 1, 0, 1, 2** | **37 in every run** |

**Fixed:** all the examples listed last time under "a" and "d". A close relative is still missed by the code: `OTP mil gaya hoga. Dhyan se dekh kar bata dijiye`.

### 8. Daily limits on the live site

**The limits hold.** I ran the built app as the live site, with a stand-in counter and a stand-in Sarvam:

- **Many at once:** 200 photos gave 40 readings. 120 practices gave 15, and 600 more answers never took them past 12 each. 150 requests to read aloud gave 20.
- **The counter fails:** no reply, a late reply, an error, a used-up quota, nonsense, or half an answer. Every one meant "limit reached" and **nothing was paid for**, also halfway through a practice. The sample letter still works.
- **Tricks:** made-up, expired or oddly written practice numbers, changed headers, extra recordings in one answer, and other ways of calling the routes got nothing.
- **Long recordings:** Sarvam refuses anything over 30 seconds. Tested with a 40-second clip.
- **Lasting test:** `tests/eval/daily-limits.test.ts`. I broke the limits in six ways in a copy, and it failed each time.

**To fix:**

- **One reading aloud can cost nearly three times too much.** `/api/speak` reads out any text up to 1,200 characters. The app's own explanations stay under about 430. Someone could use the day's 20 readings for their own long texts: about ₹113 a day by the app's price guess, instead of ₹41. **Fix:** lower the limit to 500 characters. Better still, refuse text that isn't one of the app's own explanations, which `findUnapproved` can already check.

**For the owner to know:**

- **One person can use up the whole day.** The limits are for everyone together, so a script could spend all 40 photos in seconds, and judges would then get only the sample letters. Nobody can overspend this way. A limit for each visitor would need something about the visitor to be stored.
- **The most a day can cost** is about ₹190 as it is, or about ₹125 with shorter texts. The plan keeps ₹300 for the judges and demo.
- Giving a counter a new name starts it again from zero, as `5976284` did for the practices. Don't do that while the judges are testing.

**Still open:**

- **Too many requests at once:** Sarvam refused calls (error 429) after about 120 in one minute. The app shows an error or "Not sure", but doesn't wait and retry. A retry of a photo uses another of the 40.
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
- **Hindi review sheet:** it now covers every Hindi text on screen. The owner has since approved it, and the seven consequence sentences are on.

## Fixed on 25 December, night

- **Item 1, address lines:** all five examples now give one holder. "and", "&" or "joint" is needed for a second one. If two names aren't joined, the app asks. Letter 04 is still joint.
- **Item 3, Back:** the name, account ending and change all survive Back, the practice and a change of language. A new letter starts clean.
- **Item 4, printing:** one page, with only the letter.
- **Item 5, copies:** every version offers "a copy of" the ID and PAN card, in English and Hindi.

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
- The app builds, and steps 1 to 6 worked in a phone-sized window in public-site mode on the night of 24 to 25 December.
- No keys or private links in any commit, and no held-out wording in the new code.
- The Builder didn't change the Checker's tests, the eval, the answer key or the rules.

Not checked: the phone's Back button from `12f5158` and the optional man/woman choice (code read, not clicked through), a real photo or practice on the live site, a real phone, a real microphone, the Share button, how the audio sounds, and Sarvam's latest TTS model, which isn't set up in this folder's `.env.local`.

**On the live site** I sent only the sample letter, a made-up practice number and one short sentence to read aloud. That sentence used one of the 20 readings for 25 December. It was sent before I had seen the new rule that tests never use the public limits.
