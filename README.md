# Nipta

**Got a KYC letter from your bank? Take a photo, and Nipta tells you what it asks, by when, and how to get it done.**

### Try it now: [nipta.vercel.app](https://nipta.vercel.app)

It's made for phones and works on a computer too. Built for the Sarvam Year-End Hackathon, 25–30 December 2026.

![Three phone screens. First, "Is this right?" with a letter's bank, its deadline of 31 January 2027 and 36 days left. Second, the letter explained in Hindi. Third, "Stop. Likely a scam" with the reasons.](docs/nipta-screens.png)

*Checking what Nipta read, the explanation in Hindi, and a scam warning. The letter and the scam message are made up.*

## What it does, and who it's for

Nipta is for anyone in India with a bank KYC letter they keep putting off. The letter is full of formal words, it isn't clear what to take to the branch, and a fake KYC message can look just like a real one.

From one photo, Nipta:

1. reads the letter, in English or Hindi
2. shows the bank, the deadline and what's asked, so you can check them
3. explains the letter in simple words in 11 languages, and reads it aloud
4. lists the steps and documents for your case
5. writes your letter to the bank, ready to copy, share or print
6. lets you practise the branch visit by voice, with a pretend bank clerk
7. keeps the task on your phone, with a calendar reminder

If it looks like a scam, Nipta stops there. It says why, and where to report it.

## Try it in two minutes

1. Open [nipta.vercel.app](https://nipta.vercel.app) and pick a language. The buttons below are the English ones.
2. Tap **Try a sample letter**. It's a made-up letter from a made-up bank, and it doesn't use up any daily limit.
3. On **Is this right?**, compare the details with the letter and tap **Correct**.
4. Tap **Read it aloud**, then **What do I need to do?**, then **Nothing has changed**.
5. Under the steps, try **Write the letter to my bank**, **Practise the bank visit** and **Save to my tasks**.

**To see a scam warning,** open [this made-up scam message](test-letters/15-scam-en.png). Save the picture and tap **Choose a photo**, or point your phone's camera at it. Sarvam reads this one live, so it uses one of your phone's 5 photos for the day.

## Sarvam products used

| Product | What it does in Nipta |
| --- | --- |
| **Document AI** (Parse) | Turns the photo into text. |
| **sarvam-105b** | Finds the bank, the deadline and the request, and quotes the letter's words for each. Gives a separate second opinion on scams. Checks the answers in the voice practice. It also wrote the sentences of the explanation and the letter to the bank, once, with gaps where the facts go. |
| **Saaras** (`saaras:v4`) | Turns spoken answers in the practice into text, in English and Hindi. |
| **Sarvam's latest TTS model** | Reads aloud and speaks as the bank clerk, in English and Hindi. |
| **Bulbul** (`bulbul:v4-flash`) | Reads aloud in the nine other languages. In English and Hindi it takes over if the first voice fails or takes too long. |
| **Sarvam Translate** (`sarvam-translate:v1`) | Translated the app's fixed text into nine languages, once, while the app was being built. Nothing is translated live. |

## How it stays accurate: the AI reads, the code decides

A wrong deadline is worse than no deadline. So:

- **The exact words, or nothing.** For every fact, the AI must quote the letter. Code then looks for that quote in the letter's text. If it isn't there, the fact is "unknown".
- **Code works out the dates,** including ones like "within 30 days of the date of this letter". The AI only points to the words.
- **"We couldn't find it" is a valid answer.** If the deadline is cut off or unclear, Nipta says so and asks for a photo of the whole letter. It never guesses.
- **You check first.** Nothing is built on these facts until you tap "Correct", and you can fix any of them.
- **The steps are fixed.** They come from a table based on RBI's KYC rules ([docs/kyc-rules.md](docs/kyc-rules.md)). The AI can't add a step, a document or a fee.
- **The AI's sentences have gaps, not facts.** Code accepts only approved kinds of sentences, and fills in the bank and the date itself.

### The double scam check

1. **Code looks first.** Fixed rules look for clear signs: a link to update KYC, a request for an OTP, PIN, card or login details, an app to install, a personal email address, a payment by UPI, a deadline of hours, or an ordinary mobile number. One sign is enough: Nipta says "Likely a scam" without asking for the AI's view.
2. **Only if the code finds no sign, the AI looks too.** It looks twice: once while reading the letter, and once as a separate second opinion.
   - **Both warn:** "Likely a scam", if at least one quote is really in the message. Quotes that aren't there don't count, and if none is left, it's "Not sure".
   - **Only one warns, or the second opinion isn't sure:** "Not sure", and to check with the bank's official number first.
   - **Neither warns:** "No warning signs found", or "Not sure" if the code itself has a doubt.

In two rare cases, one AI warning is enough, if it quotes words that are really in the message:

- **The second opinion fails.** Then the warning from reading the letter counts alone.
- **The message has fewer than 40 characters.** That's too short to be a letter, so only the second opinion is asked.

Without such a warning, the answer in both cases is "Not sure", never "No warning signs found".

Nipta never says "safe". The most it says is "No warning signs found".

## Test results

| Test | Result |
| --- | --- |
| **30 test letters:** 14 clear ones, 5 phone photos, 4 bad copies (blurry, tilted, dark, low quality), 4 scams, 2 that aren't about KYC, and 1 with the deadline cut off | **30 of 30 right, and no wrong date.** For the cut-off one, right means saying that the deadline can't be seen. The test uses Sarvam's real answers, saved on 25 December, so a new live reading can differ. |
| **20 scam messages the code had never been tried on,** checked by the code rules alone | **16 caught,** 2 "Not sure", 2 missed |
| **20 new genuine messages,** checked the same way | **0 false alarms** |
| **Nine languages:** Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu | **Machine-translated, and labelled so in the app.** Nobody who speaks them has checked them yet. |

What these numbers don't show:

- All the letters are made up, and the app was improved on these same letters. The phone photos show them on a screen, not on paper.
- The 40 new messages were written by an AI tester before it looked at the final code, and were run once. Sarvam's two checks weren't part of that run, because they cost credit. Real messages may be harder.
- On an earlier, trickier set of 40 genuine warnings and service messages, the code still calls 3 a scam.
- A person checked the Hindi line by line. In the nine other languages, code checks that every line keeps its numbers, dates and ₹ amounts, or shows the English line. It can't notice a changed meaning. So the scam warning and the deadline always show in English underneath too.

Known problems are listed in [BUGS.md](BUGS.md).

## Privacy

- **No login, no user database, no analytics.**
- **What goes to Sarvam:** the photo and its text, the explanation if you have it read aloud, and what you say or type in the voice practice. Sarvam may keep the photo for up to 45 days, and may keep the rest too.
- **What Nipta's website keeps:** nothing from your letter or your practice, only what it needs to count the daily limits. For that, your browser keeps a random ID, and sends it when you have a letter read, hear it read aloud or use the voice practice. The website keeps scrambled codes made from that ID and your internet address, and deletes them after 24 hours.
- **What stays on your phone:** your task list, the language you picked, and what you type in the letter to the bank. The task list has no photo, no name and no account number.

## Limits

- Only bank KYC letters, in English or Hindi.
- The letter to the bank and the voice practice are only in English and Hindi.
- Nipta sends nothing to the bank. You do that yourself.
- It explains letters. It isn't legal or financial advice, and the bank's own letter and branch have the final word.
- The live site has daily limits, so that the credit lasts:

| A day | Everyone together | One internet connection | One phone |
| --- | --- | --- | --- |
| Photos read | 40 | 20 | 5 |
| Voice practices | 15 | 10 | 3 |
| Letters read aloud | 20 | 15 | 5 |

After that, the sample letter still works, you can check your own answers in the practice, and your phone's own voice reads aloud.

## Run it on your computer

You need [Node](https://nodejs.org) 22 (22.13 or newer) or 24.

```
git clone https://github.com/prithvipm412/nipta.git
cd nipta
npm install
npm run dev
```

Then open http://localhost:3000.

**Without a key** it's free and never contacts Sarvam. The answers for all 30 pictures in `test-letters/` are saved in this repo, so **Choose a photo** works with any of them. In the voice practice, you check your own answers.

**With your own Sarvam key** it reads any letter. Put this in a file called `.env.local`, which git ignores:

```
SARVAM_API_KEY=your-own-key
SARVAM_MODE=live
SARVAM_BUDGET_INR=50
```

Reading one letter costs about ₹0.62. Nipta writes each call's estimated cost to `logs/spend.csv` and stops at the budget you set.

**The tests** are free too, because they use saved answers:

```
npm test                 # more than 3,500 checks of the code
npm run eval             # the 30 letters against the answer key
npm run test:browser     # the whole flow, in Google Chrome
```

`npm run check` runs everything before each push. It also needs 15 private test messages, some scams and some genuine, kept out of this repo so that nobody can write rules around their wording. All 15 must pass before every push. On your computer they show as NOT TESTED, so `npm run eval` ends with GATE NOT PASSED even when all 30 letters pass.
