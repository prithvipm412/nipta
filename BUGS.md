# Open problems

Written by the Checker, 25 December 2026. Covers the Builder's commits up to `43d2202` ("Use real Sarvam recordings for all 25 letters"). Most important first.

`npm run check` on that code: **25 of 25 letters pass, all with real Sarvam recordings.** The gate is still red because 3 of the 10 held-out messages fail (item 7).

## For the Builder

### 1. The app tells users the wrong thing about their photo

- **Where:** `src/app/letter-flow.tsx:117` says Sarvam "may keep it for up to 8 days".
- **Problem:** Sarvam's page says Document AI keeps documents and results for **45 days** by default: https://docs.sarvam.ai/doc-ai/resources/data-retention.md. `docs/sarvam-notes.md` gives no source for 8 days.
- **Fix:** say 45 days. If 8 came from this account's own settings (`GET /doc-ai/v1/capabilities`, `retention_seconds`), check that it covers Parse, and write the source in the notes.

### 2. The scam check misses scams that CLAUDE.md says must be caught

It catches letters 15–18, but new wording gets through. The model may still catch some of these, but section 5 says code comes first. Each of these returns no flags:

| Rule | Message that gets through |
| --- | --- |
| Link | `Update your KYC here: http://kesaribank-help.example` |
| Link | `Update your KYC at www.kesari-customer-help.example to keep your account active` |
| Today or tonight | `Complete your KYC today to continue using your account` |
| Today or tonight | `Your KYC must be completed tonight` |
| Hours | `Your account will be blocked within two hours` |
| OTP, PIN, card | `Enter your OTP and card number to finish KYC` |
| OTP, PIN, card | `KYC ke liye OTP dena hoga` |
| OTP, PIN, card | `KYC ke liye aapka ATM PIN chahiye` |
| Personal email | `Reply from your email to ambar.kyc@gmail.com` |
| UPI payment | `KYC fee Rs. 99, pay to 9800012345@ptyes` |
| UPI payment | `Pay Rs. 10 on PhonePe or Google Pay to update KYC` |
| Mobile sender | `Ambar Bank KYC Dept`, `online`, `+91 98000 41762` on three lines (only the first two lines are checked) |

To reproduce, in a folder that has `src/lib/scam-check.ts`:

```bash
npx tsx -e 'import { findScamFlags } from "./src/lib/scam-check"; console.log(findScamFlags("Your KYC must be completed tonight"))'
```

### 3. The scam check calls genuine wording a fraud

Section 8 allows no false alarms. Each of these is flagged, and one such sentence sends the whole letter to the fraud screen:

- `Log in to net banking with your user ID and password and submit the self-declaration under Services.`
- `Insert your debit card at any Kesari Bank ATM and submit the self-declaration.`
- `Your KYC will be updated within 48 hours of submitting the documents.`
- `Beware of fraudsters who ask you to share your OTP or PIN.`
- `Please do not respond to calls or emails asking you to share your password.`
- `Bank staff will never call you to ask for your PIN or send you links.`

The first two matter most: net banking and ATMs are real ways to update KYC (rule R3). Add the sentences from 2 and 3 to `scam-check.test.ts` before changing the patterns, so fixing one side doesn't break the other.

### 4. An old due date can be shown as the deadline

- **Where:** `parseDeadline` in `src/lib/dates.ts`. It rejects old due dates only when the letter's own date is known.
- **Reproduce:** use letter 09 with `noticeDate.evidence` null and `deadline.evidence` "due on\n15 September 2026". The app returns 2026-09-15, 100 days ago, and doesn't ask for a better photo. The right answer is 31 December 2026.
- **Needs two model mistakes together**, but bad photos make that more likely, and a wrong date is never allowed.
- **Fix:** if the letter's date is unknown and the deadline has already passed, treat the deadline as unknown.

### 5. A scam link can be deleted before the scam check sees it

- **Where:** `src/lib/plain-text.ts` removes anything that looks like `<...>`.
- **Reproduce:** `plainText("Update here: <http://kesari-kyc.example/login>")` returns `Update here: `.
- **How likely:** low. In the real recordings of 15 and 16 Sarvam wrote the links without brackets, so they survived. Other messages, or email addresses in brackets, may differ.
- **Fix:** keep the address and remove only the angle brackets.

### 6. Some paid calls are repeated or not logged

Tested with fake replies, no credit spent. All in `src/lib/sarvam.ts`.

- If one status check fails after a photo is submitted, "Try again" submits and pays for the same photo again (₹0.59). Remember the job number and retry the status check.
- If a chat call times out or its reply has an unexpected shape, nothing goes into `logs/spend.csv`, though Sarvam may have charged. The budget limit then counts too little. Log the reserved estimate when the call is sent, and correct it when the reply arrives.

### 7. Three held-out messages fail

On `ff1b175`, 7 of 10 pass. H03, H07 and H10 fail. The wording is kept from the Builder on purpose, so please don't open the file. See "Held-out messages" in `tests/README.md`. Fixing 2 and 3 above in a general way should help.

### 8. Real bank names lose their first word on Hindi letters

- **Where:** `withoutLogo` in `src/lib/read-letter.ts`, new in `43d2202`. It drops any 2–4 capital letters before a Hindi name, taking them for a logo.
- **Reproduce:** the sender `HDFC बैंक लिमिटेड` becomes `बैंक लिमिटेड`, and `SBI बैंक, चौक शाखा` becomes `बैंक, चौक शाखा`. UCO and others go the same way.
- **Fix:** keep the capitals when the next word is `बैंक`. The logo in the test letters (`SV सहयोग वैली बैंक`) will still be dropped.

### 9. Phone numbers read from a photo can be wrong

- **Seen in the real recording of letter 24** (low quality): the branch number 040-0000-1175 was read as `040-0001-1175`, and customer care 044-0000-7720 as `644-2009-7726`. Sarvam also made up a line of text at the bottom.
- **No harm yet:** the app doesn't show phone numbers. It matters for steps 3 to 5.
- **Rule 5 in section 5 won't catch it**, because the wrong number really is in the text we hold. Don't show a phone number taken from a photo unless the user has checked it against the letter.

### 10. Small things

- Tailwind (`tailwindcss`, `@tailwindcss/turbopack`) isn't in the fixed stack, and no commit says why it was added (section 3). Tell the owner why.
- Deadlines with the number in words above twelve ("within thirty days") come out as unknown. That's safe, but it asks for a new photo of a clear letter.

## Fixed since the last review

- All 25 letters are recorded from Sarvam, including the bad photos 21–24. I compared every recording with Sarvam's raw replies: none was edited.
- The code scam check catches letters 15–18.

## The 25 skipped tests

The Builder didn't change them. The Checker's own test was set to skip real recordings, so it switched itself off when they arrived.

- **21 restored** (01–14 and 19–25). They now check Sarvam's real readings, and all pass.
- **4 retired** (15–18). They only checked the typed answers. The Builder's tests in `src/lib/read-letter.test.ts` do this job better: with the scam check switched off, all four fail as they should.
- **A flaw fixed:** the old test accepted "15 December" where the answer was "5 December".

## Checked and fine

- No keys, `.env` files or private notes in any commit.
- The Builder didn't change the tests, the eval or the answer key.
- The app builds. Run locally in public-site mode, it reads the sample letter correctly and politely refuses other photos.
- Dates are worked out by code, and made-up or cut-off quotes are rejected.
- The photo check flags the blurry letter (21) and none of the clear ones.
- Replay is the default, and the public site can't spend credit.

Not checked: the live Vercel link, and the app on a phone.
