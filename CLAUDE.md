# Nipta — project plan (read this first, every session)

Nipta helps a person finish a bank KYC task they keep putting off. They photograph the letter; Nipta explains it in their language, says what to do and by when, drafts what to send, lets them rehearse the branch visit by voice, and tracks the task until it's done.

Built for the Sarvam Year-End Hackathon (25–30 Dec 2026). Planned track: **Stop Procrastinating**; the owner may switch to Beta Testers or Open Initiative by 29 Dec. The build is the same either way. Submissions close 30 Dec. The goal is **a small app that never breaks and never states a wrong fact**, not a big app.

The owner doesn't read code. Explain every change in plain words: what it does and how to check it.

---

## 1. Scope

**In:** bank KYC paperwork only. The letter types in `test-letters/answer-key.json`: re-KYC notices and reminders, PAN/Form 60 missing, address-proof follow-up, minor turning 18, scam messages, and "this isn't a KYC letter".

**Out (do not build, even if it seems easy):** other paperwork types, sending anything on the user's behalf, real phone calls, logins, payments, push notifications, storing Aadhaar/PAN/account numbers.

## 2. The user flow (build in this order; each step works fully before the next starts)

1. **Capture:** take or upload a photo. Check it's readable before spending credit on it.
2. **Read and confirm:** show the extracted sender, deadline, days left and what the letter asks, next to the photo. The user taps "Correct" or fixes a field.
3. **Explain:** plain-language explanation in Hindi or English, read aloud on request.
4. **Plan:** ask which case applies (no change / address only / other change), then show the steps and documents from the rules engine.
5. **Draft:** the self-declaration or covering letter, ready to copy, print or share.
6. **Practise:** a voice role-play with a bank clerk, max 6 turns, then two lines of feedback.
7. **Follow up:** the task list on the phone. The user marks the outcome; the app updates the next step and offers a calendar file (.ics) for the deadline.

The scam check runs at step 2. If it fires, the flow stops at a warning screen.

## 3. Stack (fixed; don't add libraries without saying why)

- One **Next.js** app in **TypeScript** (App Router), deployed on **Vercel**. Phone-first layout.
- **All Sarvam calls happen in server routes.** The API key never reaches the browser.
- **No database, no login.** Tasks live on the user's phone (IndexedDB). Less to break, and no personal data on a server.
- Validation with **zod**. Tests with **Vitest**. One browser test of the full flow with **Playwright**.
- Secrets only in `.env.local`. `.gitignore` must list `.env*` and `docs/private/` **before the first commit**. The repo is public.
- `create-next-app` won't run in this folder because it isn't empty. Scaffold in a temporary folder and move the files in, keeping `CLAUDE.md`, `docs/`, `test-letters/` and `.gitignore` as they are.

## 4. Sarvam products

Before writing any Sarvam code, read https://docs.sarvam.ai/llms.txt and write the exact endpoints, model names, limits and request shapes into `docs/sarvam-notes.md`. Don't guess an endpoint or parameter.

| Job | Product | Notes |
| --- | --- | --- |
| Read the letter | Document AI (Parse) or Sarvam Vision | Keep the raw text; extraction works from it |
| Extract fields, explain, draft, role-play | Sarvam-105B (chat) | Structured JSON output for extraction |
| User speaks | Speech to text (Saaras) | Hindi, English, Hinglish |
| Read aloud and the clerk's voice | Sarvam's latest TTS model (beta), falling back to Bulbul v4 Flash | Save only fixed audio: the clerk's lines and the sample letters |
| Optional | Translate | Only if the chat model's Hindi isn't good enough |

Using several products earns hackathon points, but **only add one when it works fully**.

### The beta TTS model (confidential)

The owner has early access to Sarvam's latest TTS model until 30 Dec. Sarvam asked that its **name and docs link are never shared**.

- Its docs link and notes live only in `docs/private/beta-tts.md` (git-ignored). Its model ID and any special base URL live only in `.env.local` and Vercel environment variables, as `SARVAM_TTS_BETA_MODEL` and `SARVAM_TTS_BETA_URL`.
- **Never** write its name or link in code, comments, commit messages, `docs/sarvam-notes.md`, the UI, logs or anything public. Call it "Sarvam's latest TTS model".
- **Fallback:** if `SARVAM_TTS_BETA_MODEL` is empty or a call fails or times out (4 s), use Bulbul v4 Flash automatically. The user never sees an error, only the other voice.
- Pre-generate and save the audio for the sample letters and demo role-play, so the demo sounds right after access ends.
- Check the cost of one call on the dashboard before using it widely; its price isn't public.

## 5. Accuracy rules (the most important section)

The AI reads; the code decides.

1. **Evidence or nothing.** For every field, the model returns the value **and the exact words from the letter** it came from. Code checks those words appear in the OCR text. If not, the field is `unknown`.
2. **Code parses dates.** The model never outputs the final date. Code parses the evidence words (`31 January 2027`, `15 Jan 2027`, `28-02-2027`, `20.01.2027`, `15 फ़रवरी 2027`, `5 जनवरी 2027`) and computes relative ones (`within 30 days of the date of this letter`, `within three months of 1 November 2026`). If parsing fails, the deadline is `unknown`.
3. **Unknown is a valid answer.** If the deadline isn't visible or isn't sure, say so and ask for a clearer or full photo. **Never guess a date, amount or document.** (Test letter 25 checks this.)
4. **Steps come from `docs/kyc-rules.md`**, coded as a rules table in `src/lib/rules.ts` with the rule IDs (R1–R12). The model rephrases them; it never adds steps.
5. **Output check:** any date, amount or phone number in the model's explanation or draft must be one the code already holds. Otherwise, regenerate once, then fall back to a plain template.
6. **The user confirms** extracted fields before anything is built on them.
7. Never tell the user they have extra time (see R2).

### Scam check (code first, model second)

A message is treated as a scam if **any** hard flag appears: a link to update KYC; a request for OTP, PIN, password, CVV or card number; a request for net banking, internet banking or ATM login details; asking to install an app or APK; a personal email domain (gmail, yahoo, outlook) as the contact; a payment or fee by UPI; a deadline in hours, "today" or "tonight"; a 10-digit mobile number as the sender. The model can add flags but can't remove a code flag.

Scam screen: say it's very likely a fraud and why (the flags found), what not to do, and to report at cybercrime.gov.in or 1930. **No draft and no steps from the message.**

## 6. Credit budget (1,023 credits ≈ ₹1,023 on 24 Dec)

| Use | Budget |
| --- | --- |
| Record and re-record fixtures for the 25 test letters | ₹100 |
| Building and fixing | ₹300 |
| Voice testing (role-play and read-aloud) | ₹200 |
| Real people trying it (28 Dec) | ₹100 |
| Kept for the judges and demo | ₹300 |

- Every Sarvam call goes through one wrapper, `src/lib/sarvam.ts`, which logs the estimated cost and refuses live calls past a limit.
- **Nothing from the voice practice or a real letter is saved** (owner's rule, 25 Dec): not the recording, the words, the photo or the letter's text, and not in the cache or the logs. Only fixed content is cached: the clerk's audio, and our own fictional sample and test letters. The task list in step 7 stays on the user's phone.
- **Local development** (`nipta-dev` key): log to `logs/spend.csv`; stop live calls at `SARVAM_BUDGET_INR=600`.
- **Live site** (`nipta-demo` key): Vercel can't keep files, so daily limits use a tiny counter store (for example Upstash Redis, free tier) that holds only counts. Limits: 40 live uploads, 15 voice practices and 20 real letters read aloud a day. Owner's rule, 25 Dec: each phone gets at most 5 uploads, 3 practices and 5 readings aloud of those a day, counted with a random anonymous ID kept in its browser. All phones on one IP address together get at most 20, 10 and 15. The store holds only salted hashes of the ID and the address, deleted after 24 hours, and nothing else about a visitor. A failed reading doesn't use up a phone's photo. Past the limit, offer the sample letters, self-check practice and the phone's own voice. **Tests never use these public limits** (owner's rule, 25 Dec): anything paid is tested on a computer with the `nipta-dev` key.
- `SARVAM_MODE=replay` (the default for tests and development) answers from saved responses in `tests/fixtures/`. `SARVAM_MODE=live` only when deliberately recording or checking.
- **Demo mode:** the live site always offers the sample letters with saved responses, so it works even if credit runs out.
- The owner checks the balance on the Sarvam dashboard each evening. Don't create extra accounts to get more free credit.

## 7. Two Claude accounts, two jobs

| | Account 1 `claude` — **Builder** | Account 2 `claude2` — **Checker** |
| --- | --- | --- |
| Folder | `~/nipta` (branch `main`) | `~/nipta-check` (git worktree, branch `check`) |
| Writes | `src/`, `app/`, UI, server routes | `tests/`, `scripts/eval.ts`, `BUGS.md` |
| Must not | edit tests to make them pass | edit `src/` or `app/` |

- The Checker builds the eval first (25 Dec), so the Builder always has a target.
- The Checker reviews every Builder commit: reads the diff, runs the checks, and writes problems to `BUGS.md` with steps to reproduce.
- **Merging** (owner's rule, 26 Dec): the Builder merges `check` into `main` (`git merge check` in `~/nipta`) without asking the owner, if all four hold: the Checker says it's ready; it changes only notes, tests or docs; the full check passes; and nothing private is in it (keys, held-out messages, real names, the beta model's name). `main` goes back into `check` with `git merge main` in `~/nipta-check`.
- The Builder still asks the owner before anything that changes the app's behaviour, spends credit or deletes something.
- If the two disagree, this file wins. Change this file only when the owner agrees.

## 8. The gate: nothing is "done" until this passes

`npm run check` runs: type check, lint, unit tests, and the eval in replay mode.

The eval runs all 30 letters and compares with `test-letters/answer-key.json`. To pass:

- Deadline, sender and document type correct on **every** clean letter (01–20).
- **Every** scam (15–18) flagged, and no genuine letter flagged as a scam.
- Not-KYC letters (19, 20) identified.
- Degraded copies (21–24): correct, or the app asks for a better photo. **Never a wrong date.**
- Cropped letter (25): deadline reported as not visible.
- The owner's phone photos of 01–05 (26–30, in `test-letters/phone/`): same standard as the clean letters.

**Held-out scam messages** (owner's rule, 26 Dec): the live site has read real photos since 25 December, so all 15 must pass before every push, like everything else in the check.

Then the owner tries it on a phone. A feature is done only when the check passes **and** the owner has seen it work.

## 9. Working rules (to stop the project breaking)

- One feature at a time. Commit after every working step, with a plain message.
- Run `npm run check` before every commit to `main`.
- `main` is always deployable. Vercel deploys `main`; check the live link after each merge.
- If something isn't fixed within 30 minutes, go back to the last working commit (`git restore` / `git revert`) and try a smaller step.
- Never commit real documents, API keys or `.env*` files. Test letters are fictional and safe to commit.
- Errors shown to the user are in plain words with a next step. A slow or failed Sarvam call never loses the user's progress.
- Commit at least once every day of the hackathon (the leaderboard counts commit days).

## 10. Day plan

| Date | Goal |
| --- | --- |
| 25 Dec | Repo, `.gitignore`, Vercel deploy of a blank page. Checker: eval + fixtures. Builder: steps 1–2 for letter 01, end to end, live |
| 26 Dec | Steps 1–4 for all letter types; scam check; eval green on clean letters |
| 27 Dec | Steps 5–6 (draft and role-play); degraded letters pass |
| 28 Dec | Step 7; 3–5 real people try it on their phones; fix what confuses them |
| 29 Dec | **Feature freeze.** Only fixes. Record the backup demo video. Test on a second phone. Owner picks the track. Test with `SARVAM_TTS_BETA_MODEL` empty to check the fallback |
| 30 Dec | Submit early in the day. Check the credit balance first |

## 11. Files

- `test-letters/` — 25 fictional test images and `answer-key.json` (don't edit the answers without the owner)
- `docs/kyc-rules.md` — the rules and their RBI sources
- `docs/sarvam-notes.md` — exact API details (write on 25 Dec)
- `BUGS.md` — open problems, written by the Checker
- `logs/spend.csv` — credit spent
