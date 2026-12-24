# The eval

`npm run check` runs the type check, lint (once the app has a lint script), the unit tests and the eval. The eval gives all 25 test letters to the app and compares its answers with `test-letters/answer-key.json`.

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
- `source` is `hand-written` or `sarvam`.

In replay mode, `src/lib/sarvam.ts` should find them like this, so changing a prompt doesn't break the lookup:

- reading the letter: the fixture whose `imageSha256` matches the image bytes
- extracting fields: the fixture whose `ocrText` equals the text being sent

After changing the extraction prompt, record again. Otherwise replay keeps testing the old answers.

## Hand-written answers and their traps

There was no Sarvam key when these were made. Letters 01–20 and 25 were typed from the images. They test the app's own logic, not Sarvam's reading. Replace them with real recordings (`source: "sarvam"`).

Some are deliberately awkward, and say so in `trap`:

- **15–18:** the model misses the scam, so the code check must catch it.
- **25:** the model claims deadline words that aren't on the page, so the evidence check must reject them.

**21–24 have no saved answer on purpose.** How Sarvam copes with a bad photo is what they test, so only a real recording counts. Until then they show as NOT TESTED and the gate stays red.

## Held-out messages

The eval also runs 10 text messages through the app's own scam check, as if the model had noticed nothing. They show whether the check works on wording it wasn't built around.

- They live outside the repo, in `nipta-heldout/messages.json` in the owner's home folder. Without that file they count as NOT TESTED, and the gate doesn't pass.
- **The Builder must not open that file, or print or log the messages.** Once their wording is known, they stop being a test.
- The eval prints only the number and PASS or FAIL. To improve a result, make the check better in general, starting from the rules in CLAUDE.md and the examples in BUGS.md.
- They run only with the full eval, not with `npm run eval -- 01`.

## How answers are graded (`tests/eval/grade.ts`)

- **Sender:** the bank and branch must both match, in either script. "Ltd", punctuation and order don't matter.
- **Scams:** the sender may be blank, or the bank the message claims to be.
- **Letters 19 and 20:** the deadline may be blank or the bill's own date. Any other date is wrong.
- **Bad photos (21–24):** asking for a better photo passes, unless a wrong date is shown too.
- **Cropped (25):** no date at all, and the app must ask for a full photo.
