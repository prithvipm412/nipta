import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { APP_LANGUAGES, type AppLanguage } from "../lib/languages";
import { LetterFlow } from "./letter-flow";
import { SCREENS, screensIn } from "./screen-text";

/** Stands in for the phone: whether the page runs on it yet, which screen is open, and what a tap on the language buttons does. */
const phone = vi.hoisted(() => ({ running: true, screen: undefined as unknown, pick: (language: string) => void language }));
const task = vi.hoisted(() => ({ id: "0".repeat(32), sender: "Asha Bank", docType: "pan_missing", deadline: "2027-01-31", isJoint: false, planCase: null, language: "en", status: "todo" }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useSyncExternalStore: (_: unknown, onPhone: () => unknown, onServer: () => unknown) => (phone.running ? onPhone() : onServer()),
}));
vi.mock("./use-screens", () => ({ useScreens: (first: unknown) => ({ screen: phone.screen ?? first, at: 0, update() {} }) }));
vi.mock("./use-tasks", () => ({ useTasks: () => ({ tasks: [task], kept: true, save() {}, remove() {} }) }));
vi.mock("./language-picker", async (original) => {
  const Buttons = ({ onLanguage }: { onLanguage: typeof phone.pick }) => void (phone.pick = onLanguage);
  return { ...(await original<object>()), LanguagePicker: Buttons, LanguageToggle: Buttons };
});

/** What the browser has kept. */
function storage(kept: Record<string, string> = {}) {
  vi.stubGlobal("localStorage", { getItem: (name: string) => kept[name] ?? null, setItem: (name: string, value: string) => void (kept[name] = value) });
  return kept;
}
/** Opens Nipta from the beginning, as if the page had been closed before. */
const open = (screen?: object) => {
  phone.screen = screen;
  return renderToStaticMarkup(<LetterFlow />).replaceAll("&#x27;", "'").replaceAll("&quot;", '"');
};
const opensIn = (language: AppLanguage) => expect(open()).toContain(`<p class="text-lg">${screensIn(language).intro}</p>`);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  phone.running = true;
});

it.each(APP_LANGUAGES)("after someone picks a language, Nipta opens in it next time (%s)", (language) => {
  const kept = storage();
  opensIn("en");
  phone.pick(language);
  expect(kept).toEqual({ "nipta-language": language });
  opensIn(language);
});

it("the last one picked counts", () => {
  storage({ "nipta-language": "ta" });
  opensIn("ta");
  phone.pick("en");
  opensIn("en");
});

const { docType, sender, deadline, isJoint } = task;
const facts = { docType, sender, deadline, isJoint, consequence: null };
const reading = { scamResult: "no-signs", docType, sender, deadline, holders: [], scamFlags: [] };
const next = (screen: string) => ({ name: "next", screen, facts, names: [], explanationId: null });
const PLACES = {
  "a scam warning": { name: "scam", flags: [] },
  "not sure": { name: "not-sure", reading },
  "is this right": { name: "confirm", reading, fields: { sender, deadline, docType, holders: "", editing: false } },
  "the explanation": next("explain"),
  "the steps": next("plan"),
  "the letter to the bank": next("draft"),
  "the voice practice": next("practice"),
  "a task": { name: "task", id: task.id },
};
it.each(Object.entries(PLACES))("it can be picked on any screen: %s", (_, screen) => {
  const kept = storage();
  open(screen);
  phone.pick("hi");
  expect(kept).toEqual({ "nipta-language": "hi" });
});

it("English or Hindi for the letter to the bank doesn't replace a language that the letter can't be written in", () => {
  const kept = storage({ "nipta-language": "ta" });
  open(next("draft"));
  phone.pick("hi");
  expect(kept).toEqual({ "nipta-language": "ta" });
});

it("the server doesn't know the language, so the page arrives in English", () => {
  storage({ "nipta-language": "ta" });
  phone.running = false;
  opensIn("en");
});

it.each(["", "xx", "TA", "od-IN", "constructor", "null"])("opens in English when what is kept isn't one of our languages: '%s'", (kept) => {
  storage({ "nipta-language": kept });
  opensIn("en");
});

const refuse = () => {
  throw new DOMException("not allowed", "SecurityError");
};
describe("when the browser's storage fails, Nipta opens in English and says nothing", () => {
  it.each<[string, PropertyDescriptor]>([
    ["there is none", { value: undefined }],
    ["it may not be touched", { get: refuse }],
    ["it may not be read or written", { value: { getItem: refuse, setItem: refuse } }],
    ["it can be read, but nothing can be saved", { value: { getItem: () => null, setItem: refuse } }],
  ])("%s", (_, broken) => {
    vi.stubGlobal("localStorage", null);
    Object.defineProperty(globalThis, "localStorage", { configurable: true, ...broken });
    const said = (["log", "warn", "error"] as const).map((name) => vi.spyOn(console, name));
    const before = open();
    phone.pick("ta");
    opensIn("en");
    expect(open()).toBe(before);
    expect(before).toContain(SCREENS.en.intro);
    for (const line of said) expect(line).not.toHaveBeenCalled();
  });
});
