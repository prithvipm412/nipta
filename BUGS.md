# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `7370a1a` (step 6, voice practice). **Items 1 to 5 are from the last review and nothing in them has changed yet.** They keep their numbers. New ones follow.

`npm run check` passes: 25 of 25 letters, 15 of 15 held-out messages, and every unit test.

## For the Builder

### 1. An address line can turn one account holder into two

- **Where:** `accountHolders` in `src/lib/read-letter.ts`. A line under the name counts as another person if it starts with the letters of a title. No space or full stop is needed, so "Kumar", "Srinagar" and "Dronagiri" match "Kum", "Sri" and "Dr".
- **Reproduce:** each of these returns two holders:

| Name | Address line taken for a second holder |
| --- | --- |
| `Mr. Ramesh Kulkarni` | `Dr. Ambedkar Road, Pune 411001` |
| `Mr. Ramesh Kulkarni` | `Shri Ram Nagar, Pune` |
| `Mrs. Asha Rao` | `Srinagar Colony, Hyderabad` |
| `Mr. Anil Shah` | `Kumar Residency, Baner, Pune` |
| `श्री अनिल यादव` | `श्रीनगर कॉलोनी, लखनऊ` |

- **What the user sees:** "Account holders (joint account)" on the confirm screen. If they tap "Correct", the app says every holder must act and asks for a letter from each.
- **Fix:** need a space or full stop after the title, and take a second holder only when "and", "&" or "joint" joins the names. When unsure, ask the user, as the app already does when the letter mentions joint accounts.

### 2. The new "links aren't used" rule hides some real link requests

- **Where:** `NOT_USED` in `src/lib/scam-check.ts`, new in `d7ecc98`. After "not", it skips up to six words to reach "link".
- **Got worse:** `Your KYC is not done yet please check link below: kb-help.example` was caught before `d7ecc98` and isn't now.
- **Also missed, before and after:**
  - `KYC not completed. Kindly check the link sent to you and finish it`
  - `Aapne link abhi tak nahi khola, turant kholiye`
  - `This is not spam. The link sent to you must be opened today`
  - `OTP nahi aaya? Dobara bhejta hoon, aate hi bataiye`
  - `आपके फ़ोन पर छह अंकों का नंबर आया होगा, वह मुझे सुनाइए`
- **New false alarm:** `Apna form bhar kar branch mein dijiye. Phone number likhna na bhoolein.` is flagged as asking for an OTP.
- **How serious:** Sarvam's second opinion may still catch the missed ones, but section 5 says code comes first. I didn't test these with Sarvam, because that costs credit.
- **Fix:** stop the skip at words that start a request, such as "please", "kindly" and "check".

### 3. Pressing Back wipes what the user typed in the letter

- **Where:** `src/app/draft-letter.tsx` keeps the details itself, so they go when the screen closes.
- **Reproduce:** type an account ending and a new address, press Back, then "Write the letter to my bank". Both are gone. Section 9 says the user's progress is never lost.
- **Now easier to hit:** the new "Practise the bank visit" button on the letter screen wipes it too, and Back from the practice goes to the plan, not to the letter.
- **Fix:** keep the details in `next-steps.tsx`, still only in memory, and go back to the screen the user came from.

### 4. Printing adds an empty second page

- **Where:** the print rules in `src/app/globals.css`. The rest of the screen is invisible but still takes up space.
- **Reproduce:** print the "Something else has changed" letter on A4. Page 1 is right, page 2 is blank.
- **Fix:** use `display: none` for everything except the letter.

### 5. The letter may lead someone to hand over an original ID

- "I am enclosing my ID (passport)" sounds like the passport itself. Letter 10 asks for "a copy of your PAN card".
- **Fix:** write "a copy of my ID" and "a copy of my PAN card". Keep "Check with your branch" about originals on the plan screen.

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
- Saving to `logs/` has no fallback. Vercel can't keep files, so check that a paid call still works there when the save fails.
- The bugs in items 1, 2, 6 and 7.
- H04, H06 and H07 prove less than the others, because the kind of mistake was described here before they were fixed.

### 9. Phone numbers read from a photo can be wrong

In letter 24, 040-0000-1175 was read as `040-0001-1175`. The app no longer repeats a sentence with a phone number in it. Step 6 doesn't show any. Keep it that way in step 7.

### 10. Small things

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

## Fixed before this review

- **Invented facts:** the AI may now use only approved sentences, with gaps that code fills in. See the test below.
- **Corrected dates:** letter 07, misread as 19 January and corrected to 10 January, no longer shows the old date.
- **Joint accounts:** the word "joint" alone no longer decides. The user confirms the names. Item 1 is a new problem in the same place.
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
