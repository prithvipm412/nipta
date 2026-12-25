# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `c0b1e84`, which is on `main`. **Items 1 and 3 to 7 are fixed.** The other numbers stay the same.

`npm run check` passes: 30 of 30 letters, 15 of 15 held-out messages, and every unit test.

## For the Builder

### 2. Scam check: every private scam is caught, but the new login rule calls some genuine bank lines a scam

**The owner's rules, 25 December:**

- **Keep both checks.** Sarvam's letter reader and its second opinion must both warn before the app says "likely a scam". If only one warns, the user sees "Not sure".
- **If the letter reader warns, the result is at least "Not sure"**, whatever it quoted.
- **An indirect request counts as a request for a code**, such as "Tell our officer the number". If the message also mentions a branch, counter, slip, form or something similar, it is at least "Not sure" instead.
- **The guard:** that softer "Not sure" never applies if the message names a secret (OTP, PIN, MPIN, UPI PIN, CVV, password, code), or asks for anything to be shared by phone, call, SMS, WhatsApp or a link.
- **A request for bank login details is a scam sign**, like a request for an OTP or PIN.

I replayed Sarvam's saved answers for the same 71 private messages from six live runs. Nothing was paid for. The examples below are from outside the private set.

| | `15228e3` | `c0b1e84`, now |
| --- | --- | --- |
| Private scams not flagged by the code (37) | 0 | 0 |
| Private genuine flagged by the code (34) | 0 | 0 |
| Private scams told "likely a scam" (37) | 37 in every run | 37 in every run |
| Private genuine told "Not sure" (34) | 7, 11, 8, 5, 7, 10 | the same |
| My 49 genuine messages about numbers, code alone | 14 likely, 35 clear | **3 likely, 15 "Not sure", 31 clear** |
| Older scam examples still flagged (944) | 944 | 944 |

**Problems, most serious first:**

- **a. Serious: the login rule flags genuine bank lines.** Of 40 genuine safety warnings and service lines I wrote, the code now calls 13 a scam. Before, it was 1. A code flag is final, and real bank letters do say things like these:
  - `Submit the enclosed form to get your net banking user ID`
  - `Please confirm your mobile number so that your net banking details can be sent to you`
  - `Ignore any email that asks you to confirm your login details`
  - `Report any call asking you to share your net banking details to 1930`
  - `Please do not share, send or give your internet banking details to anyone`
- **b. Medium: the guard has gaps.** I wrote 45 scams that mention a branch, form, passbook or Aadhaar and then ask for a secret, a call or a reply by message. The code called 15 "likely" and 19 "Not sure". It saw nothing in 11, so only Sarvam's two checks could warn. All 11 are written in a way the older rules didn't see either.
  - "Not sure", should be "likely": `Your PAN form is pending. You will receive a call. Tell our officer the number`, `Your letter is ready. Stay on the line and tell our officer the number`, `Aadhaar form adhoora hai. Phone uthaiye aur hamare officer ko number bata dijiye`
  - Not seen: `Tell our officer the number on 98200 00000`, `Tell our officer the number on Whats-App`, `Tell our officer the number on Telegram`
- **c. Low: the login rule misses some requests.** It caught 17 of my 30, for example not `Keep your net banking details ready for our officer's visit` or `Enter your net banking user ID on the form to continue`. I'd leave these to the two Sarvam checks.
- **d. Low: a few other genuine lines are still called a scam**, such as `A locker has been given to you. Tell our officer the number when you visit`, `Beware of callers who say our officer will call for the PIN` and `We require a code of conduct form from the shop owner`.

**Fix for a and b, approved by the owner on 25 December as one last round.** Leave c and d alone, and add no more scam wording rules after this. I tried it in a scratch copy:

- **Login rule:** what is handed over must be the login itself. So stop at words such as "to get", "to change", "so that", "if" and "before". Leave out a request that comes after "any call, email or person asking you to", but not after "we", "our" or "us". Let one "do not" cover a whole list of verbs.
- **Don't** let a warning word alone clear a sentence. I tried that first, and it missed 6 of 16 scams such as `Beware of fraud calls, share your net banking details with our officer only`. The narrower version missed 1, because it also accepted "wants".
- **Guard:** any mention of a call, phone, line, reply, chat, email, Telegram or a mobile number is enough, unless it is refused ("not by phone"). This goes a little further than the owner's first wording of the guard, and they were told so before they approved it.
- **"The number on ...":** treat it as something else only when a paper word follows (form, slip, passbook, letter, card), not for everything except a list of channels.

| Code alone | Now | Scratch copy |
| --- | --- | --- |
| Genuine warnings and service lines called a scam (40) | 13 | 4 |
| Guard scams: likely, "Not sure", not seen (45) | 15, 19, 11 | 40, 2, 3 |
| My 49 genuine: likely, "Not sure", clear | 3, 15, 31 | the same |
| Private and held-out scams missed, genuine flagged | 0, 0 | 0, 0 |
| `scam-check.examples.json`: scams missed (984), genuine flagged (939) | 0, 0 | 0, 0 |

I made the scratch copy with these messages in front of me, so expect it to do a little worse on new ones.

### 8. Daily limits on the live site

**The limits hold: for each phone, for each internet address, and for everyone together.** I ran the built app as the live site, with a stand-in counter and a stand-in Sarvam:

- **One phone:** 240 requests at the same moment gave 5 photos, 3 practices and 5 readings aloud. Being refused didn't use up anyone else's.
- **A new phone ID every time:** stopped by the address at 20, 10 and 15. IDs that aren't proper ones all count as one phone.
- **A new ID and a new address every time:** stopped at 40, 15 and 20.
- **Photos that fail:** blank, unreadable, no reply, or an error later on. The phone gets its photo back, and everything that was paid for still counts for the address and the day. The same photo sent 36 times at the same moment, six times over, never cost more than was counted. Since `f9b4e77`, that includes a fault on Sarvam's side. Only a photo that Sarvam refuses is free.
- **"Try again":** three free tries for the phone's own paid photo, and nobody else's. This fixes the problem reported here before.
- **The counter fails,** also while a photo is given back: always "limit reached", and nothing was paid for.
- **What is stored:** hashes and counts, deleted after 24 hours. No phone ID or address is in the store or the app's log. The browser keeps only the random ID.
- **In the page:** reading a letter and hearing it aloud send the same proper ID.
- **Lasting test:** `tests/eval/daily-limits.test.ts`. I broke the new rules in twelve ways in copies, and it failed each time.

**For the owner to know:**

- **On one Wi-Fi,** four phones can use their full 5 photos, and three their full 3 practices. After that, the address limit stops the rest.
- **One person who keeps changing the phone's ID** can use half of the day's 40 photos and three quarters of the 20 readings aloud from one address. With several addresses, they can use up the day, but never go past it.
- **The most a day can cost** is about ₹125 by the app's price guess, or more if the first voice fails and the second takes over. The plan keeps ₹300 for the judges and demo.
- Giving a counter a new name starts it again from zero, as `5976284` did for the practices. Don't do that while the judges are testing.

**Small, still open:**

- **Too many requests at once:** Sarvam refused calls (error 429) after about 120 in one minute. The app shows an error or "Not sure", but doesn't wait and retry.
- H04, H06 and H07 prove less than the others, because the kind of mistake was described here before they were fixed.
- **Not checked:** how Vercel fills in the visitor's address on the live site. Its documentation says it replaces whatever a visitor sends.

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
- The first 25 saved opinions match Sarvam's raw replies. Nothing else in the recordings changed.
- The saved audio belongs to the exact text shown for the sample letter.
- The app builds, and steps 1 to 6 worked in a phone-sized window in public-site mode on the night of 24 to 25 December.
- No keys or private links in any commit, and no held-out wording in the new code.
- **The five phone photos (26–30):** their answers are identical to the originals'. The files hold no location or phone details, and show nothing but the letter. In letter 29, Sarvam cut the letter's own date to "20 December 2". The app treats it as unknown and gets the deadline right, and a test now makes sure that a cut date is never guessed.
- **Near matches (`5968cde`):** when Sarvam slips while copying, the app shows the letter's own words. A changed day, month, year or number was refused every time, and "will now be closed" came back as the letter's "will not be closed".

Not checked: a photo of a letter on paper (the five phone photos show a screen), the phone's Back button from `12f5158` and the optional man/woman choice (code read, not clicked through), a real photo or practice on the live site, a real phone, a real microphone, the Share button, how the audio sounds, and Sarvam's latest TTS model, which isn't set up in this folder's `.env.local`.

**On the live site** I sent only the sample letter, a made-up practice number and one short sentence to read aloud. That sentence used one of the 20 readings for 25 December. It was sent before I had seen the new rule that tests never use the public limits.
