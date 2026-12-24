# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `99fe96b` (scam check, explanation fixes, and step 5, the letter to the bank). Most important first.

**`npm run check` passes for the first time:** 25 of 25 letters, 15 of 15 held-out messages, and every unit test.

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
- **Fix:** keep the details in `next-steps.tsx`, still only in memory.

### 4. Printing adds an empty second page

- **Where:** the print rules in `src/app/globals.css`. The rest of the screen is invisible but still takes up space.
- **Reproduce:** print the "Something else has changed" letter on A4. Page 1 is right, page 2 is blank.
- **Fix:** use `display: none` for everything except the letter.

### 5. The letter may lead someone to hand over an original ID

- "I am enclosing my ID (passport)" sounds like the passport itself. Letter 10 asks for "a copy of your PAN card".
- **Fix:** write "a copy of my ID" and "a copy of my PAN card". Keep "Check with your branch" about originals on the plan screen.

### 6. Before the site accepts real photos

All 15 held-out messages now pass, so that condition is met. These are still open:

- The daily limits from section 6 aren't built. `/api/speak` reads out any text sent to it, so without limits anyone could spend the credit.
- The bugs in items 1 and 2.
- H04, H06 and H07 prove less than the others, because the kind of mistake was described here before they were fixed.

### 7. Phone numbers read from a photo can be wrong

In letter 24, 040-0000-1175 was read as `040-0001-1175`. The app no longer repeats a sentence with a phone number in it. Keep it that way in steps 6 and 7.

### 8. Small things

- The "What has changed" and address boxes accept a full Aadhaar or PAN number and put it in the letter. The screen asks people not to, and nothing leaves the phone. A warning when 12 digits or a PAN are typed would be safer.
- **Turning 18:** the list is fixed. It matches letter 14, but R7 says to list what the letter itself asks for.
- **Hindi screens:** the "not legal or financial advice" line stays in English, and the confirm screen has no Hindi version.

## Fixed since the last review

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
- The app builds, and steps 1 to 5 work in a phone-sized window in public-site mode.
- No keys or private links in any commit, and no held-out wording in the new code.
- The Builder didn't change the Checker's tests, the eval, the answer key or the rules.

Not checked: the live Vercel link, a real phone, the Share button, how the audio sounds, and Sarvam's latest TTS model, which still isn't set up in `.env.local`.
