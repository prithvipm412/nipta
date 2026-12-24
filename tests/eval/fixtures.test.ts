import { describe, expect, it } from "vitest";
import { answerKey, loadFixture, readImage, sha256 } from "./data";
import { senderMatches } from "./grade";

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

/** Line breaks and the two ways of storing Hindi dots aren't differences in wording. */
const oneLine = (text: string) => text.normalize("NFD").replace(/\s+/g, " ").trim();

/** Whether the words contain this date, in any of the ways the test letters write one. "15 December" isn't "5 December". */
function mentionsDate(words: string, iso: string): boolean {
  const [y, m, d] = iso.split("-");
  const month = MONTHS_EN[Number(m) - 1];
  const names = [month, month.slice(0, 3), MONTHS_HI[Number(m) - 1]];
  const ways = [...names.flatMap((n) => [`${Number(d)} ${n} ${y}`, `${d}-${n}-${y}`]), ...["-", ".", "/"].map((s) => [d, m, y].join(s))];
  return ways.some((way) => {
    const at = oneLine(words).indexOf(oneLine(way));
    return at !== -1 && !/\d/.test(oneLine(words)[at - 1] ?? "");
  });
}

it("tells close dates apart", () => {
  expect(mentionsDate("Date: 5 December 2026", "2026-12-05")).toBe(true);
  expect(mentionsDate("Date: 15 December 2026", "2026-12-05")).toBe(false);
  expect(mentionsDate("12/12/2026", "2026-12-12")).toBe(true);
});

const saved = answerKey.letters.map((letter) => ({ id: letter.id, letter, fixture: loadFixture(letter.id) }));

it.each(saved)("letter $id has a saved answer that belongs to its image", ({ letter, fixture }) => {
  expect(fixture?.letter).toBe(letter.file);
  expect(fixture?.imageSha256).toBe(sha256(readImage(letter)));
});

/**
 * What the reading itself got right, before the app's code touches it. The eval can't see this: a wrong letter date,
 * for example, only shows up there if the deadline depends on it. Scams are left out because their quotes are never used as facts.
 */
describe.each(saved.filter((s) => s.fixture && !s.letter.is_scam))("Sarvam's reading of letter $id", ({ letter, fixture }) => {
  const { ocrText, extraction } = fixture!;
  const { docType, sender, noticeDate, deadline } = extraction;

  it("has the right type, sender and dates, in words that are on the letter", () => {
    for (const { evidence } of [docType, sender, noticeDate, deadline]) {
      if (evidence) expect(oneLine(ocrText)).toContain(oneLine(evidence));
    }
    // On a bad photo, missing is fine because the app then asks for a better one. Wrong never is.
    const right = (found: string | null, check: (words: string) => boolean) =>
      found === null ? letter.image_quality !== "clean" : check(found);

    expect(right(docType.value, (type) => type === letter.doc_type)).toBe(true);
    expect(right(sender.value, (name) => senderMatches(letter.sender!, name))).toBe(true);
    if (letter.notice_date) expect(right(noticeDate.evidence, (words) => mentionsDate(words, letter.notice_date!))).toBe(true);

    if (letter.image_quality === "cropped") {
      // Document AI sometimes invents lines, so make sure it didn't invent the missing paragraph.
      expect(oneLine(ocrText)).not.toMatch(/within 30 days/i);
      expect(deadline.evidence).toBeNull();
    } else if (letter.deadline_kind === "relative") {
      const either = [letter.deadline_source_text!, "within 30 days of the date of this letter"].map(oneLine);
      expect(right(deadline.evidence, (words) => either.some((e) => oneLine(words).includes(e)))).toBe(true);
    } else {
      expect(right(deadline.evidence, (words) => mentionsDate(words, (letter.deadline ?? letter.their_deadline)!))).toBe(true);
    }
  });
});
