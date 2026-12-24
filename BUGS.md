# Open problems

Written by the Checker. Run `npm run check` to see the current state.

## For the Builder

1. **The app can't read letters yet.** The eval needs `readLetter` in `src/lib/read-letter.ts`. The exact shape is in `tests/README.md`. To reproduce: `npm run eval`.
2. **Letters 21–24 have no saved answers.** They need one live recording each once the Sarvam key is in place.
3. **Letters 01–20 and 25 use hand-written answers.** Record the real Sarvam answers and replace them.
4. **`package.json`, `package-lock.json` and `tsconfig.json` will probably conflict** when `check` meets the new Next.js app. Keep the app's versions of all three. Then add the `typecheck`, `test`, `eval` and `check` scripts from the `check` branch, and the dev packages `tsx` and `vitest`, plus `zod`.

## Easy mistakes the letters are set up to catch

- Every genuine letter says "The Bank never asks for your OTP, PIN, password or card details". Looking only for the word "OTP" would call all of them scams.
- The landlines, such as 0522-000-4410, also have 10 digits. They aren't mobile numbers.
- Letters 07, 08 and 09 show an old due date before the real deadline.
- In letter 15 the scam link is split over two lines.
