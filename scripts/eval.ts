/**
 * Reads the test letters with the app and compares the answers with
 * test-letters/answer-key.json. See tests/README.md.
 *
 *   npm run eval            all 25 letters and the held-out messages, costs nothing
 *   npm run eval -- 01 07   only these letters
 */
import { APP_FILE, loadApp, loadScamCheck } from "../tests/eval/app-adapter";
import { answerKey } from "../tests/eval/data";
import { loadHeldOut, runHeldOut } from "../tests/eval/held-out";
import { report, runEval } from "../tests/eval/run";

/** Prints only pass or fail, so the messages stay unseen. Returns true if all pass. */
async function heldOutPasses(): Promise<boolean> {
  const messages = loadHeldOut();
  const isScam = await loadScamCheck(answerKey.reference_date);
  console.log("\nHeld-out messages (scam check, code only)\n");
  if (!messages || !isScam) {
    console.log(messages ? "NOT TESTED: the app can't check messages yet" : "NOT TESTED: held-out set not found on this computer");
    return false;
  }
  const results = await runHeldOut(messages, isScam);
  for (const { id, passed } of results) console.log(`${passed ? "PASS" : "FAIL"}  ${id}`);
  const passed = results.filter((r) => r.passed).length;
  console.log(`\n${passed}/${results.length}  Held-out messages`);
  return passed === results.length;
}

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
  const heldOutOk = ids.length > 0 || (await heldOutPasses());
  const ok = passed === results.length && heldOutOk;
  console.log(`\n${ok ? "GATE PASSED" : "GATE NOT PASSED"}: ${passed} of ${results.length} letters pass${heldOutOk ? "" : ", and the held-out messages don't all pass"}.\n`);
  if (!ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
