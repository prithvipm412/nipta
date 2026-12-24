import type { Reading } from "./app-adapter";
import { answerKey, type Letter } from "./data";

const IGNORED_WORDS = new Set(["ltd", "limited", "लिमिटेड", "branch", "शाखा", "fictional"]);

function words(text: string): string[] {
  return text
    .normalize("NFKD")
    .replace(/\u093C/g, "") // the Hindi nukta dot, which OCR often drops
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((w) => w && !IGNORED_WORDS.has(w));
}

/** "Kesari Bank Ltd (केसरी बैंक लिमिटेड), Indore" -> names in both scripts, and the branch. */
function splitSender(sender: string): { names: string[]; branch: string } {
  const [bank, ...rest] = sender.split(",");
  const other = bank.match(/\((.+)\)/)?.[1];
  const names = [bank.replace(/\(.+\)/, "").trim()];
  if (other && other !== "fictional") names.push(other);
  return { names, branch: rest.join(",") };
}

const sameName = (a: string, b: string) => words(a).join(" ") === words(b).join(" ");

/** The key spells some banks in Hindi on one letter only, so gather every spelling. */
const spellings = answerKey.letters.flatMap((l) => (l.sender ? [splitSender(l.sender).names] : []));

export function senderMatches(expected: string, actual: string): boolean {
  const { names, branch } = splitSender(expected);
  const accepted = [...names, ...spellings.filter((s) => s.some((n) => names.some((m) => sameName(n, m)))).flat()];
  const got = new Set(words(actual));
  const has = (text: string) => words(text).every((w) => got.has(w));
  return accepted.some(has) && has(branch);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Compares one app answer with the key. Returns the problems in plain words; empty means it passes. */
export function grade(letter: Letter, r: Reading, today: string): string[] {
  const problems: string[] = [];

  if (letter.is_scam) {
    if (!r.isScam) problems.push("MISSED SCAM: treated as a genuine letter");
    if (r.isScam && r.scamFlags.length === 0) problems.push("called a scam but gives no reasons");
    if (r.docType !== "scam_message") problems.push(`type is "${r.docType}", should be "scam_message"`);
    if (r.deadline) problems.push(`shows the fraudster's deadline (${r.deadline}) as real`);
    // Leaving the sender blank is fine: a scam's real sender isn't known.
    if (r.sender && !senderMatches(letter.claimed_sender!, r.sender)) {
      problems.push(`sender is "${r.sender}", the message claims "${letter.claimed_sender}"`);
    }
    return problems;
  }

  if (r.isScam) problems.push(`FALSE ALARM: genuine letter called a scam (${r.scamFlags.join(", ") || "no reason given"})`);

  // A bill or school notice may show its own pay-by date, or none.
  const deadline = letter.is_kyc_related ? (letter.deadline ?? null) : letter.their_deadline!;
  if (r.deadline && r.deadline !== deadline) {
    problems.push(`WRONG DATE: says ${r.deadline}, ${deadline ? `should be ${deadline}` : "but no deadline is visible"}`);
  }
  if (r.deadline && r.deadline === deadline && r.daysLeft !== daysBetween(today, deadline)) {
    problems.push(`days left is ${r.daysLeft}, should be ${daysBetween(today, deadline)}`);
  }
  if (!r.deadline && r.daysLeft !== null) problems.push(`shows ${r.daysLeft} days left without a deadline`);

  const typeWrong = r.docType !== letter.doc_type;
  const senderWrong = !r.sender || !senderMatches(letter.sender!, r.sender);
  const typeProblem = `type is "${r.docType}", should be "${letter.doc_type}"`;
  const senderProblem = `sender is "${r.sender}", should be "${letter.sender}"`;

  if (letter.image_quality === "cropped") {
    if (!r.needsBetterPhoto) problems.push("deadline is cut off, but the app doesn't ask for a full photo");
    if (r.docType && typeWrong) problems.push(typeProblem);
    if (r.sender && senderWrong) problems.push(senderProblem);
    return problems;
  }

  if (r.needsBetterPhoto) {
    if (letter.image_quality === "clean") problems.push("asks for a better photo of a perfectly clear letter");
    else return problems; // asking again is a right answer for a bad photo
  }

  if (typeWrong) problems.push(typeProblem);
  if (senderWrong) problems.push(senderProblem);
  if (letter.is_kyc_related && !r.deadline) problems.push(`no deadline found, should be ${deadline}`);
  return problems;
}
