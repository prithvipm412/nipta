import { describe, expect, it } from "vitest";
import { answerKey, loadFixture, readImage, sha256 } from "./data";
import { senderMatches } from "./grade";

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_HI = ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"];

/** Every way the test letters write a date. */
function waysToWrite(iso: string): string[] {
  const [y, m, d] = iso.split("-");
  const month = MONTHS_EN[Number(m) - 1];
  const names = [month, month.slice(0, 3), MONTHS_HI[Number(m) - 1]];
  return [...names.flatMap((n) => [`${Number(d)} ${n} ${y}`, `${d}-${n}-${y}`]), `${d}-${m}-${y}`, `${d}.${m}.${y}`];
}

const saved = answerKey.letters.flatMap((letter) => {
  const fixture = loadFixture(letter.id);
  return fixture ? [{ id: letter.id, letter, fixture }] : [];
});

describe.each(saved)("saved answer for letter $id", ({ letter, fixture }) => {
  it("belongs to this image", () => {
    expect(fixture.letter).toBe(letter.file);
    expect(fixture.imageSha256).toBe(sha256(readImage(letter)));
  });

  // Real Sarvam recordings may contain mistakes; those are the app's job to
  // handle. Hand-written ones must be right, apart from their deliberate trap.
  it.runIf(fixture.source === "hand-written")("quotes the letter exactly and agrees with the answer key", () => {
    const { docType, sender, noticeDate, deadline } = fixture.extraction;
    for (const { evidence } of [docType, sender, noticeDate]) {
      if (evidence) expect(fixture.ocrText).toContain(evidence);
    }
    expect(senderMatches(letter.sender ?? letter.claimed_sender!, sender.value!)).toBe(true);

    if (letter.is_scam) {
      expect(fixture.trap).toBeDefined();
    } else if (letter.image_quality === "cropped") {
      expect(fixture.trap).toBeDefined();
      expect(fixture.ocrText).not.toContain(deadline.evidence);
    } else {
      expect(docType.value).toBe(letter.doc_type);
      expect(fixture.ocrText).toContain(deadline.evidence);
      const quote = deadline.evidence!.replace(/\s+/g, " ");
      if (letter.id === "10") expect(quote).toBe("within 30 days of the date of this letter");
      else if (letter.deadline_source_text) expect(quote).toBe(letter.deadline_source_text);
      else expect(waysToWrite((letter.deadline ?? letter.their_deadline)!).some((w) => quote.includes(w))).toBe(true);
    }
  });
});
