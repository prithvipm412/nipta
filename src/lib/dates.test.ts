import { describe, expect, it } from "vitest";
import { daysBetween, parseDate, parseDeadline } from "./dates";

describe("parseDate", () => {
  it.each([
    ["31 January 2027", "2027-01-31"],
    ["15 Jan 2027", "2027-01-15"],
    ["28-02-2027", "2027-02-28"],
    ["20.01.2027", "2027-01-20"],
    ["12/12/2026", "2026-12-12"],
    ["15 फ़रवरी 2027", "2027-02-15"],
    ["15 फरवरी 2027", "2027-02-15"],
    ["5 जनवरी 2027", "2027-01-05"],
    ["५ जनवरी २०२७", "2027-01-05"],
    ["28-Dec-2026", "2026-12-28"],
    ["January 31, 2027", "2027-01-31"],
    ["on or before 10\nJanuary 2027", "2027-01-10"],
  ])("reads %s", (text, iso) => expect(parseDate(text)).toBe(iso));

  it.each(["31 February 2027", "31 January", "13.13.2027", "soon", "5 May 2027 or 6 May 2027", "01-02-27"])(
    "says unknown for %s",
    (text) => expect(parseDate(text)).toBeNull(),
  );
});

describe("parseDeadline", () => {
  const notice = "2026-12-05";
  it.each([
    ["within 30 days of the date of this letter", "2027-01-04"],
    ["within thirty days of the date of this letter", "2027-01-04"],
    ["within thirty (30) days of the date of this letter", "2027-01-04"],
    ["within forty-five days from the date of this notice", "2027-01-19"],
    ["within three months of 1 November 2026", "2027-02-01"],
    ["on or before 31 January 2027", "2027-01-31"],
  ])("works out %s", (text, iso) => expect(parseDeadline(text, notice)).toBe(iso));

  it("keeps to the last day of a shorter month", () => {
    expect(parseDeadline("within three months of 30 November 2026", null)).toBe("2027-02-28");
  });
  it("is unknown when the letter's date is unknown", () => {
    expect(parseDeadline("within 30 days of the date of this letter", null)).toBeNull();
  });
  it.each([
    "within 30 days of receiving this letter dated 5 December 2026",
    "within 30 days",
    "within several days of the date of this letter",
    "30 दिनों के भीतर",
    "5 December 2026",
    "30 November 2026",
  ])("is unknown for %s", (text) => expect(parseDeadline(text, notice)).toBeNull());
  it("doesn't mistake the Hindi word for 'dated' for a number of days", () => {
    expect(parseDeadline("दिनांक 15 जनवरी 2027 तक", notice)).toBe("2027-01-15");
  });
});

it("counts days across a year end", () => expect(daysBetween("2026-12-24", "2027-01-31")).toBe(38));
