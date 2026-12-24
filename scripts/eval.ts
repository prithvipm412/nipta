/**
 * Reads the test letters with the app and compares the answers with
 * test-letters/answer-key.json. See tests/README.md.
 *
 *   npm run eval            all 25 letters, saved answers, costs nothing
 *   npm run eval -- 01 07   only these letters
 */
import { APP_FILE, loadApp } from "../tests/eval/app-adapter";
import { answerKey } from "../tests/eval/data";
import { report, runEval } from "../tests/eval/run";

async function main() {
  const mode = process.env.SARVAM_MODE === "live" ? "live" : "replay";
  process.env.SARVAM_MODE = mode;
  if (mode === "replay") {
    globalThis.fetch = () => Promise.reject(new Error("tried to use the internet in replay mode, which could spend credit"));
  }

  const ids = process.argv.slice(2);
  const unknown = ids.filter((id) => !answerKey.letters.some((l) => l.id === id));
  if (unknown.length) throw new Error(`no such letter: ${unknown.join(", ")}. Use numbers like 01 or 17.`);
  const letters = answerKey.letters.filter((l) => !ids.length || ids.includes(l.id));

  const app = await loadApp();
  const results = await runEval(app, mode, letters);
  const passed = results.filter((r) => r.status === "pass").length;

  console.log(`\nNipta eval (${mode}), as if today were ${answerKey.reference_date}\n`);
  if (!app) console.log(`The app has no letter-reading step yet: ${APP_FILE} doesn't exist. See tests/README.md.\n`);
  console.log(report(results));
  console.log(`\n${passed === results.length ? "GATE PASSED" : "GATE NOT PASSED"}: ${passed} of ${results.length} letters pass.\n`);
  if (passed !== results.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
