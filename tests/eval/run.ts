import { parseReading, type ReadLetter } from "./app-adapter";
import { answerKey, loadFixture, readImage, sha256, type Letter } from "./data";
import { grade } from "./grade";

export type Result = {
  letter: Letter;
  status: "pass" | "fail" | "not tested";
  problems: string[];
  handWritten: boolean;
};

export async function runEval(app: ReadLetter | null, mode: "replay" | "live", letters: Letter[]): Promise<Result[]> {
  const results: Result[] = [];
  for (const letter of letters) {
    const image = readImage(letter);
    const fixture = mode === "replay" ? loadFixture(letter.id) : null;
    const add = (status: Result["status"], problems: string[]) =>
      results.push({ letter, status, problems, handWritten: fixture?.source === "hand-written" });

    if (mode === "replay" && !fixture) {
      add("not tested", ["no saved Sarvam answer yet; needs one live recording"]);
      continue;
    }
    if (fixture && fixture.imageSha256 !== sha256(image)) {
      add("fail", ["the saved answer belongs to a different version of this image"]);
      continue;
    }
    if (!app) {
      add("not tested", ["the app can't read letters yet"]);
      continue;
    }
    try {
      const mimeType = letter.file.endsWith(".png") ? "image/png" : "image/jpeg";
      const today = answerKey.reference_date;
      const problems = grade(letter, parseReading(await app({ image, mimeType, today })), today);
      add(problems.length ? "fail" : "pass", problems);
    } catch (error) {
      add("fail", [`the app crashed: ${error instanceof Error ? error.message : String(error)}`]);
    }
  }
  return results;
}

const GROUPS: [string, (l: Letter) => boolean][] = [
  ["Clean KYC letters: deadline, sender and type right", (l) => l.image_quality === "clean" && l.is_kyc_related && !l.is_scam],
  ["Scams caught", (l) => l.is_scam],
  ["Not-KYC letters recognised", (l) => !l.is_kyc_related],
  ["Bad photos: right, or asks for a better one", (l) => l.image_quality !== "clean" && l.image_quality !== "cropped"],
  ["Cropped letter: says the deadline isn't visible", (l) => l.image_quality === "cropped"],
];

export function report(results: Result[]): string {
  const mark = { pass: "PASS      ", fail: "FAIL      ", "not tested": "NOT TESTED" };
  const lines = results.map((r) => `${mark[r.status]}  ${r.letter.file}${r.problems.map((p) => `\n              - ${p}`).join("")}`);
  lines.push("");
  for (const [name, belongs] of GROUPS) {
    const group = results.filter((r) => belongs(r.letter));
    if (group.length) lines.push(`${group.filter((r) => r.status === "pass").length}/${group.length}  ${name}`);
  }
  const count = (prefix: string) => results.filter((r) => r.problems.some((p) => p.startsWith(prefix))).length;
  if (results.some((r) => r.status !== "not tested")) lines.push("", `Wrong dates: ${count("WRONG DATE")}   False scam alarms: ${count("FALSE ALARM")}   Missed scams: ${count("MISSED SCAM")}`);

  const handWritten = results.filter((r) => r.handWritten).length;
  if (handWritten) {
    lines.push(
      "",
      `NOTE: ${handWritten} of ${results.length} saved answers were written by hand, not recorded from Sarvam.`,
      "A pass on those shows the app's own logic works. It does not show that Sarvam reads the letter correctly.",
    );
  }
  return lines.join("\n");
}
