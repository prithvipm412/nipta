import { describe, expect, it } from "vitest";
import { calendarFile, remindersFor } from "./calendar";
import type { Task } from "./tasks";

const task: Task = { id: "0123456789abcdef0123456789abcdef", sender: "Kesari Bank, Pune", docType: "rekyc_reminder", planCase: "no_change", deadline: "2027-01-31", isJoint: false, status: "todo", language: "en" };
const NOW = new Date("2026-12-25T08:30:15.123Z");
const make = (change: Partial<Task> = {}, today = "2026-12-25", language: "en" | "hi" = "en") => calendarFile({ ...task, ...change }, language, today, NOW);

/** Reads a calendar file the way a calendar app does, and complains about anything the standard doesn't allow. */
function read(file: string | null) {
  if (file === null) throw new Error("no file");
  expect(file.endsWith("\r\n")).toBe(true);
  expect(file.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  for (const line of file.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  const open: string[] = [];
  const values: Record<string, string[]> = {};
  for (const line of file.replace(/\r\n /g, "").trimEnd().split("\r\n")) {
    const [, name, value] = /^([A-Z][A-Z=;-]*):(.*)$/.exec(line) ?? [];
    expect(name, line).toBeTruthy();
    if (name === "BEGIN") open.push(value);
    else if (name === "END") expect(open.pop()).toBe(value);
    else (values[`${open.at(-1)} ${name}`] ??= []).push(value.replace(/\\([\\;,])/g, "$1"));
  }
  expect(open).toEqual([]);
  return values;
}
/** When a reminder rings, on the phone's own clock. The event starts at midnight. */
function rings(deadline: string, trigger: string): string {
  const [, days = "0", hours] = /^-P(?:(\d+)D)?T(\d+)H$/.exec(trigger) ?? [];
  return new Date(Date.parse(`${deadline}T00:00:00Z`) - (+days * 24 + +hours) * 3_600_000).toISOString().slice(0, 16);
}

describe("the calendar file", () => {
  it("holds the confirmed date as an all-day event", () => {
    const event = read(make());
    expect(event["VEVENT DTSTART;VALUE=DATE"]).toEqual(["20270131"]);
    expect(event["VEVENT DTEND;VALUE=DATE"]).toEqual(["20270201"]);
    expect(event["VEVENT DTSTAMP"]).toEqual(["20261225T083015Z"]);
    expect(event["VEVENT SUMMARY"]).toEqual(["Last date for KYC: Kesari Bank, Pune"]);
    expect(event["VCALENDAR VERSION"]).toEqual(["2.0"]);
  });
  it.each(["2027-01-31", "2027-03-01", "2028-03-01", "2027-12-31", "2027-01-01"])("reminds at 9 in the morning, 7 days and 1 day before %s", (deadline) => {
    const before = (days: number) => `${new Date(Date.parse(deadline) - days * 86_400_000).toISOString().slice(0, 10)}T09:00`;
    const triggers = read(make({ deadline }, "2026-12-20"))["VALARM TRIGGER"];
    expect(triggers.map((trigger) => rings(deadline, trigger))).toEqual([before(7), before(1)]);
  });
  it("leaves out a reminder whose day has come", () => {
    expect(remindersFor("2027-01-31", "2027-01-23")).toEqual([7, 1]);
    expect(remindersFor("2027-01-31", "2027-01-24")).toEqual([1]);
    expect(remindersFor("2027-01-31", "2027-01-30")).toEqual([]);
    expect(read(make({}, "2027-01-30"))["VALARM TRIGGER"]).toBeUndefined();
  });
  it("isn't made without a last date, on or after it, or for a finished task", () => {
    expect(make({ deadline: null })).toBeNull();
    expect(make({}, "2027-01-31")).toBeNull();
    expect(make({}, "2027-02-01")).toBeNull();
    expect(make({ status: "done" })).toBeNull();
  });
  it("keeps odd bank names and Hindi whole", () => {
    const sender = "यशोधरा बैंक; शाखा: पुणे, महाराष्ट्र \\ Kesari\nBEGIN:VEVENT " + "लंबा नाम ".repeat(12);
    const event = read(make({ sender }, "2026-12-25", "hi"));
    expect(event["VEVENT SUMMARY"]).toEqual([`KYC की आख़िरी तारीख़: ${sender.replace(/\s+/g, " ").trim()}`]);
    expect(event["VEVENT DESCRIPTION"][0]).toContain("अपनी KYC जानकारी अपडेट करें।");
  });
  it("makes a new event when the date is changed, and the same one otherwise", () => {
    const uid = (change?: Partial<Task>) => read(make(change))["VEVENT UID"][0];
    expect(uid()).toBe(uid({ status: "given" }));
    expect(uid()).not.toBe(uid({ deadline: "2027-02-01" }));
  });
});
