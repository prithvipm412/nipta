/**
 * The browser test of the full flow. See tests/README.md.
 * It builds the app, runs it on this computer with saved answers, and taps through it in a phone-sized Chrome window.
 * It can't spend credit or reach the live site: the server has no keys and may not call out, and the browser may only open this one address.
 */
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright-core";
import { screensIn } from "../../src/app/screen-text";
import type { AppLanguage } from "../../src/lib/languages";
import { answerKey, ROOT } from "../eval/data";

/** The date the page believes it is, so the letters' last dates always lie ahead. */
const NOW = new Date(`${answerKey.reference_date}T06:30:00Z`);
const NEXT = path.join(ROOT, "node_modules/next/dist/bin/next");
const NO_CALLS_OUT = `--import=data:text/javascript,${encodeURIComponent('globalThis.fetch = async () => { console.error("OUTSIDE CALL"); throw new Error("no calls out in this test"); };')}`;
// Empty values, not missing ones, because Next.js would fill a missing one from .env.local.
const NO_KEYS = { SARVAM_MODE: "replay", SARVAM_API_KEY: "", SARVAM_BUDGET_INR: "0", SARVAM_TTS_BETA_MODEL: "", SARVAM_TTS_BETA_URL: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "", VERCEL: "", VERCEL_ENV: "" };
const env = { ...process.env, ...NO_KEYS, NEXT_TELEMETRY_DISABLED: "1", NODE_ENV: "production" as const };

const letter = (id: string) => answerKey.letters.find((one) => one.id === id)!;
const longDate = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

/** One phone: its own empty browser, with the few taps the tests share. */
class Phone {
  readonly problems: string[] = [];
  readonly asked: string[] = [];
  constructor(public page: Page) {}

  static async open(browser: Browser, address: string): Promise<Phone> {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, permissions: ["clipboard-read", "clipboard-write"] });
    context.setDefaultTimeout(8_000);
    const phone = new Phone(await context.newPage());
    await context.route("**/*", (route) => {
      const url = route.request().url();
      if (url.startsWith(address) || /^(data|blob):/.test(url)) return route.continue();
      phone.problems.push(`tried to reach ${new URL(url).origin}`);
      return route.abort();
    });
    await phone.visit(address);
    return phone;
  }

  private async visit(address: string) {
    this.page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/")) this.asked.push(pathname);
    });
    this.page.on("pageerror", (error) => this.problems.push(`page error: ${error.message}`));
    this.page.on("console", (message) => message.type() === "error" && this.problems.push(`console: ${message.text()}`));
    await this.page.clock.setFixedTime(NOW);
    await this.page.goto(address);
  }
  /** Closes Nipta and opens it again in the same browser. */
  async reopen() {
    const [old, address] = [this.page, this.page.url()];
    this.page = await old.context().newPage();
    await old.close();
    await this.visit(address);
  }
  speak = (language: AppLanguage) => this.page.getByLabel("More languages").selectOption(language);
  /** Waits for the first screen in this language. */
  async opensIn(language: AppLanguage) {
    await this.page.getByText(screensIn(language).intro, { exact: true }).waitFor();
  }

  tap = (name: string) => this.page.getByRole("button", { name, exact: true }).click();
  pick = (label: string) => this.page.getByLabel(label, { exact: true }).check();
  see = (text: string | RegExp) => this.page.getByText(text).first().waitFor();
  title = (name: string) => this.page.getByRole("heading", { name, exact: true }).waitFor();
  text = () => this.page.locator("main").innerText();

  async photo(id: string) {
    await this.page.locator("input[type=file]").nth(1).setInputFiles(path.join(ROOT, "test-letters", letter(id).file));
  }
  /** The phone's own Back button, until this screen shows. */
  async backTo(heading: string) {
    for (let i = 0; i < 8; i++) {
      if (await this.page.getByRole("heading", { name: heading, exact: true }).isVisible()) return;
      await this.page.goBack();
      await this.page.waitForTimeout(100);
    }
    assert.fail(`Back never reached "${heading}"`);
  }
  async changeTaskDate(iso: string) {
    await this.tap("Change the date");
    await this.page.locator("input[type=date]").fill(iso);
    await this.tap("Save this date");
    await this.see(longDate(iso));
  }
  /** What the phone itself keeps. */
  tasks = () =>
    this.page.evaluate(
      () =>
        new Promise<Record<string, unknown>[]>((resolve, reject) => {
          const request = indexedDB.open("nipta");
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const all = request.result.transaction("tasks").objectStore("tasks").getAll();
            all.onerror = () => reject(all.error);
            all.onsuccess = () => {
              request.result.close();
              resolve(all.result);
            };
          };
        }),
    );
  /** Saving happens just after the tap, so look again for a moment before calling it wrong. */
  async kept(expected: Record<string, unknown>) {
    let found: Record<string, unknown>[] = [];
    for (let i = 0; i < 20; i++) {
      found = await this.tasks();
      if (found.length === 1 && Object.entries(expected).every(([field, value]) => found[0][field] === value)) return found[0];
      await this.page.waitForTimeout(50);
    }
    assert.equal(found.length, 1, `${found.length} tasks are kept, not 1`);
    for (const [field, value] of Object.entries(expected)) assert.equal(found[0][field], value, `the task's ${field}`);
    return found[0];
  }
}

const TESTS: Record<string, (phone: Phone) => Promise<void>> = {
  "The whole flow, from the sample letter to a finished task": async (phone) => {
    const { deadline } = letter("01");
    const due = longDate(deadline!);
    const { page } = phone;

    await phone.tap("Try a sample letter");
    await phone.title("Is this right?");
    const read = await phone.text();
    for (const words of ["Kesari Bank Ltd", "Pune Camp Branch", due, "38 days left"]) assert.ok(read.includes(words), `"Is this right?" doesn't show ${words}`);
    await phone.tap("Correct");

    await phone.title("What this letter means");
    assert.ok((await phone.text()).includes(due), "the explanation doesn't give the last date");
    await phone.tap("Read it aloud");
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await phone.tap("हिंदी");
    await phone.title("इस पत्र का मतलब");
    await phone.tap("English");
    await phone.tap("What do I need to do?");
    await phone.tap("Nothing has changed");

    await phone.title("What to do");
    assert.ok((await phone.text()).includes(due), "the steps don't give the last date");
    await phone.tap("Write the letter to my bank");
    await page.getByLabel("Your name", { exact: true }).fill("Asha Test");
    await page.getByLabel("Last 4 digits of your account", { exact: true }).fill("98-7654");
    const draft = await page.getByTestId("letter").innerText();
    for (const words of ["Kesari Bank Ltd", "Asha Test", "XXXX 9876", longDate(answerKey.reference_date)]) assert.ok(draft.includes(words), `the letter doesn't have ${words}`);
    await phone.tap("Copy");
    await page.getByRole("button", { name: "Copied", exact: true }).waitFor();
    assert.equal((await page.evaluate(() => navigator.clipboard.readText())).trim(), draft.trim(), "the copied letter is different");

    await phone.tap("Practise the bank visit");
    await phone.tap("Start");
    let turns = 0;
    const result = page.getByRole("heading", { name: "How it went", exact: true });
    while (!(await result.isVisible())) {
      assert.ok(++turns <= 6, "the practice goes on past 6 turns");
      await phone.tap("I've said it");
      // The first answer is missed on purpose, so the clerk asks again.
      await phone.tap(turns === 1 ? "I missed that" : "I said that");
      await page.getByRole("button", { name: "I've said it", exact: true }).or(result).first().waitFor();
    }
    assert.ok(turns > 1, "the practice ended after one turn");
    assert.equal(await page.getByTestId("feedback").locator("p").count(), 2, "the feedback isn't two lines");

    await phone.backTo("What to do");
    await phone.tap("Save to my tasks");
    await phone.title("Your task");
    const task = await phone.kept({ docType: letter("01").doc_type, deadline, planCase: "no_change", status: "todo", language: "en" });
    assert.deepEqual(Object.keys(task).sort(), ["deadline", "docType", "id", "isJoint", "language", "planCase", "sender", "status"], "what a task keeps");

    const calendar = decodeURIComponent((await page.getByRole("link", { name: "Add to my calendar", exact: true }).getAttribute("href")) ?? "");
    assert.ok(calendar.includes(`DTSTART;VALUE=DATE:${deadline!.replaceAll("-", "")}\r\n`), "the calendar file has another date");
    assert.equal(calendar.split("BEGIN:VALARM").length - 1, 2, "the calendar file doesn't have two reminders");

    const noReply = page.getByRole("heading", { name: "No reply, or not satisfied?", exact: true });
    assert.equal(await noReply.count(), 0, "it talks about complaining before the bank has the papers");
    await phone.pick("I gave it to the bank");
    await phone.see("Ask your branch if this is now complete.");
    await noReply.waitFor();
    const complain = await noReply.locator("..").innerText();
    for (const words of ["Complain to your bank first.", "within 30 days", "cms.rbi.org.in", "within 90 days", "Keep to the last date in the bank's letter"]) assert.ok(complain.includes(words), `the complaint lines don't say ${words}`);
    assert.equal(await noReply.locator("..").getByRole("link").count(), 0, "a link among the complaint lines");
    await phone.kept({ status: "given" });
    await page.reload();
    await page.getByRole("button", { name: /Update your KYC details/ }).click();
    await phone.title("Your task");
    await phone.pick("The bank says it's done");
    await phone.kept({ status: "done", deadline });
    assert.equal(await noReply.count(), 0, "it still talks about complaining when the task is done");
    await phone.tap("Delete this task");
    await phone.tap("Yes, delete");
    await phone.see("Got a KYC letter from your bank?");
    assert.equal((await phone.tasks()).length, 0, "a deleted task is still on the phone");
    // The reading, the voice and the practice screen's question are the only things the app may ask a server for.
    assert.deepEqual([...new Set(phone.asked)].sort(), ["/api/practice", "/api/read", "/api/speak"], "what was asked of the server");
  },

  // Found on 25 December: "Correct" put the letter's old date back.
  "A last date changed on a task stays changed": async (phone) => {
    const old = longDate(letter("08").deadline!);
    await phone.photo("08");
    await phone.title("Is this right?");
    await phone.see(old);
    await phone.tap("Correct");
    await phone.tap("What do I need to do?");
    await phone.tap("Only my address has changed");
    await phone.tap("Save to my tasks");
    await phone.kept({ deadline: letter("08").deadline, planCase: "address_only" });
    await phone.changeTaskDate("2027-02-10");
    await phone.backTo("Is this right?");
    await phone.see("You changed this date.");
    await phone.see("10 February 2027");
    await phone.tap("Correct");
    await phone.title("What this letter means");
    const text = await phone.text();
    assert.ok(text.includes("10 February 2027") && !text.includes(old), "the explanation doesn't give only the new date");
    await phone.kept({ deadline: "2027-02-10" });
    // A date corrected on "Is this right?" still reaches the task.
    await phone.backTo("Is this right?");
    await phone.tap("Fix something");
    await phone.page.locator("input[type=date]").fill("2027-01-15");
    await phone.tap("Use these details");
    await phone.kept({ deadline: "2027-01-15" });
  },

  // Found on 25 December: a PAN task said the bank would confirm a new address.
  "A corrected letter type gives the right next step": async (phone) => {
    await phone.photo("08");
    await phone.tap("Correct");
    await phone.tap("What do I need to do?");
    await phone.tap("Only my address has changed");
    await phone.tap("Save to my tasks");
    await phone.title("Your task");
    await phone.backTo("Is this right?");
    await phone.tap("Fix something");
    await phone.page.getByLabel("What the letter asks").selectOption("pan_missing");
    await phone.tap("Use these details");
    await phone.kept({ docType: "pan_missing", planCase: null });
    await phone.tap("What do I need to do?");
    await phone.tap("See my task");
    await phone.pick("I gave it to the bank");
    await phone.see("Ask your branch if this is now complete.");
    assert.ok(!(await phone.text()).includes("new address"), "a PAN task talks about a new address");
  },

  "A scam message stops at the warning": async (phone) => {
    await phone.photo("15");
    await phone.title("Stop. Likely a scam");
    await phone.see("Report it at cybercrime.gov.in or call 1930.");
    const buttons = await phone.page.locator("main").getByRole("button").allInnerTexts();
    assert.deepEqual(buttons, ["Check another letter"], "the warning has a way on");
  },

  "A letter with the date cut off never shows a date": async (phone) => {
    await phone.photo("25");
    await phone.see("We couldn't find a deadline we're sure of in this photo.");
    assert.equal(await phone.page.locator("input[type=date]").inputValue(), "", "a date was filled in");
    await phone.tap("Use these details");
    await phone.title("What this letter means");
    await phone.tap("What do I need to do?");
    await phone.tap("Save to my tasks");
    await phone.kept({ deadline: null });
    assert.equal(await phone.page.getByRole("link", { name: "Add to my calendar" }).count(), 0, "a calendar file without a date");
  },

  "An electricity bill isn't taken for a KYC letter": async (phone) => {
    await phone.photo("19");
    await phone.title("This doesn't look like a bank KYC letter");
    assert.equal(await phone.page.getByRole("button", { name: "Correct" }).count(), 0);
  },

  "Nipta opens in the language picked last time": async (phone) => {
    await phone.opensIn("en");
    await phone.speak("ta");
    await phone.opensIn("ta");
    await phone.reopen();
    await phone.opensIn("ta");
    // It can be picked on a scam warning too, where all languages are in one list.
    await phone.photo("15");
    await phone.title(screensIn("ta").scam);
    await phone.page.locator("main select").selectOption("hi");
    await phone.title(screensIn("hi").scam);
    await phone.reopen();
    await phone.opensIn("hi");
    await phone.tap("English");
    await phone.reopen();
    await phone.opensIn("en");
    assert.equal(await phone.page.evaluate(() => localStorage.getItem("nipta-language")), "en", "what the browser keeps");
    assert.deepEqual(await phone.page.context().cookies(), [], "a cookie would send the language to the server");
  },

  "Without storage, Nipta opens in English and says nothing": async (phone) => {
    await phone.page.context().addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("not allowed", "SecurityError");
        },
      });
    });
    await phone.reopen();
    await phone.opensIn("en");
    await phone.speak("ta");
    await phone.opensIn("ta");
    await phone.reopen();
    await phone.opensIn("en");
  },
};

function build(): Promise<void> {
  return new Promise((resolve, reject) => {
    const run = spawn(process.execPath, [NEXT, "build"], { cwd: ROOT, env });
    let said = "";
    for (const stream of [run.stdout, run.stderr]) stream.on("data", (part) => (said += part));
    run.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`The app doesn't build.\n${said}`))));
  });
}

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

/** Starts the built app and waits until it answers. */
async function start(port: number, log: { text: string }): Promise<ChildProcess> {
  const server = spawn(process.execPath, [NEXT, "start", "-p", String(port), "-H", "127.0.0.1"], { cwd: ROOT, env: { ...env, NODE_OPTIONS: NO_CALLS_OUT } });
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (part) => (log.text += part));
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) break;
    if (await fetch(`http://127.0.0.1:${port}/`).then((answer) => answer.ok, () => false)) return server;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  server.kill();
  throw new Error(`The app didn't start.\n${log.text}`);
}

async function main() {
  const began = Date.now();
  const log = { text: "" };
  let server: ChildProcess | undefined;
  let browser: Browser | undefined;
  let failed = 0;
  try {
    await build();
    const port = await freePort();
    server = await start(port, log);
    browser = await chromium.launch({ channel: "chrome", headless: true }).catch((error: Error) => {
      throw new Error(`Google Chrome didn't open. This test needs it on this computer.\n${error.message.split("\n")[0]}`);
    });
    const results = await Promise.all(
      Object.entries(TESTS).map(async ([name, test]) => {
        const phone = await Phone.open(browser!, `http://127.0.0.1:${port}`);
        try {
          await test(phone);
          assert.deepEqual(phone.problems, [], "problems on the page");
          return { name, problem: null };
        } catch (error) {
          return { name, problem: `${(error as Error).message}\n    On screen: ${(await phone.text().catch(() => "nothing")).replace(/\s+/g, " ").slice(0, 300)}` };
        } finally {
          await phone.page.context().close();
        }
      }),
    );
    for (const { name, problem } of results) console.log(`${problem ? "FAIL" : "PASS"}  ${name}${problem ? `\n    ${problem}` : ""}`);
    failed = results.filter(({ problem }) => problem).length;
    if (log.text.includes("OUTSIDE CALL")) {
      console.log("FAIL  The app tried to call out to the internet.");
      failed++;
    }
  } finally {
    await browser?.close();
    server?.kill();
  }
  const seconds = Math.round((Date.now() - began) / 1000);
  console.log(failed ? `\nBROWSER TEST FAILED (${seconds} seconds)` : `\nBROWSER TEST PASSED: ${Object.keys(TESTS).length} of ${Object.keys(TESTS).length} (${seconds} seconds)`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((error: Error) => {
  console.error(`\nBROWSER TEST FAILED: ${error.message}`);
  process.exitCode = 1;
});
