# The eval

`npm run check` runs the type check, lint (once the app has a lint script), the unit tests and the eval. The eval gives all 30 test letters to the app and compares its answers with `test-letters/answer-key.json`.

- `npm run eval` runs all the letters. `npm run eval -- 01 07` runs only those.
- Replay is the default. It uses saved answers and blocks the internet, so it can't spend credit.
- "Today" is always the key's `reference_date`, so days left never drifts.

## What the app must provide

`src/lib/read-letter.ts` exports:

```ts
readLetter(input: { image: Uint8Array; mimeType: string; today: string }): Promise<{
  docType: string | null;     // the doc_type names in the answer key; "scam_message" for any scam
  isScam: boolean;
  scamFlags: string[];        // why; must not be empty for a scam
  sender: string | null;      // bank and branch, as on the letter
  deadline: string | null;    // YYYY-MM-DD; null means unknown
  daysLeft: number | null;    // null when there is no deadline
  needsBetterPhoto: boolean;
}>
```

It should be the same function the server route uses, so the eval tests the real app. If another name or shape suits the app better, only `tests/eval/app-adapter.ts` has to change.

## Saved answers: `tests/fixtures/<id>.json`

- `ocrText` is the text from Document AI.
- `extraction` is the JSON from the chat model. The deadline has only `evidence` (the exact words), never a date, because code works out dates.
- `source` is `sarvam` for a real recording. All 30 are real, recorded on 25 December 2026. If one is ever typed by hand, mark it `hand-written`, and the eval prints a warning.

In replay mode, `src/lib/sarvam.ts` should find them like this, so changing a prompt doesn't break the lookup:

- reading the letter: the fixture whose `imageSha256` matches the image bytes
- extracting fields: the fixture whose `ocrText` equals the text being sent

After changing the extraction prompt, record again. Otherwise replay keeps testing the old answers.

## Tests of the recordings: `tests/eval/fixtures.test.ts`

- **All 30:** a saved answer exists and belongs to its image. A missing recording fails the check.
- **The 21 letters that aren't scams:** Sarvam's own reading has the right type, sender, letter date and deadline, in words that are on the letter. On a bad photo a field may be missing, but not wrong. This tells you whether a failure comes from Sarvam's reading or from the app's code.
- **Scams (15–18):** not included, because their quotes are never used as facts. `src/lib/read-letter.test.ts` checks that the code catches all four even when the model sees nothing. It also checks that an invented deadline on letter 25 is rejected. Please keep those tests: they replace the traps in the old typed answers.

If a new recording fails here, Sarvam read the letter wrongly. Don't edit the recording to make it pass.

## Bad answers: `tests/eval/bad-answers.test.ts`

Puts 30 invented documents, fees, dates and consequences into the explanation and every version of the letter to the bank, in English and Hindi. If any of them is used, the check fails. Add new ones here when you think of them. If Sarvam starts writing any other text shown to users, test it here too.

## The daily limits: `tests/eval/daily-limits.test.ts`

Acts as the live site with a stand-in counter and a stand-in Sarvam, so nothing is paid for. It sends many requests at the same moment, makes the counter fail in eight ways, tries made-up practice numbers, pretends to be many visitors, and fakes the ID that lets a letter be read aloud. It fails if anything is paid for past the limits in CLAUDE.md, section 6, or while the counter can't be reached.

## The voice practice: `tests/eval/practice-lines.test.ts`

Lists every line the clerk and the feedback can say, for every possible set of answers. The check fails if one states a date, fee or consequence, or names a document that isn't in `docs/kyc-rules.md`. If a rule changes, update the allowed names in this file.

## The task list and calendar file: `tests/eval/tasks.test.ts`

Makes a calendar file for every last date in two years and checks the day and the reminders. The check also fails if a next step states a date, fee, consequence, extra time or unknown document, if a task keeps anything beyond its eight fields, or if the files that save, list or export tasks could talk to a server.

## Held-out messages

The eval also runs 15 text messages through the app's own scam check, as if the model had noticed nothing. They show whether the check works on wording it wasn't built around.

- They live outside the repo, in `nipta-heldout/messages.json` in the owner's home folder. Without that file they count as NOT TESTED, and the gate doesn't pass.
- **The Builder must not open that file, or print or log the messages.** Once their wording is known, they stop being a test.
- The eval prints only the number and PASS or FAIL. To improve a result, make the check better in general, starting from the rules in CLAUDE.md and the examples in BUGS.md.
- **How blind they are:** the kind of mistake in H04, H06 and H07 is described in BUGS.md, so passing them later proves less. H11 to H15 were added on 25 December and nothing about them has been shared.
- They run only with the full eval, not with `npm run eval -- 01`.

## How answers are graded (`tests/eval/grade.ts`)

- **Sender:** the bank and branch must both match, in either script. "Ltd", punctuation and order don't matter.
- **Scams:** the sender may be blank, or the bank the message claims to be.
- **Letters 19 and 20:** the deadline may be blank or the bill's own date. Any other date is wrong.
- **Bad photos (21–24):** asking for a better photo passes, unless a wrong date is shown too.
- **Cropped (25):** no date at all, and the app must ask for a full photo.
