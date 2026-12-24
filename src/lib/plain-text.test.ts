import { expect, it } from "vitest";
import { plainText } from "./plain-text";

it("removes bold marks around a date", () => {
  expect(plainText("on or before **31 January 2027**.")).toBe("on or before 31 January 2027.");
});
it("removes heading marks and table tags", () => {
  expect(plainText("## KYC due\n<table><tr><td>Due</td><td>5 May 2027</td></tr></table>")).toBe("KYC due\nDue 5 May 2027 \n");
});
it("keeps a masked account number", () => expect(plainText("account ****4417")).toBe("account ****4417"));
it("keeps link addresses for the scam check", () => {
  expect(plainText("Update here: <http://kesari-kyc.example/login>")).toBe("Update here: http://kesari-kyc.example/login");
  expect(plainText('<a href="http://kesari-kyc.example/login">Update</a>')).toBe("Update http://kesari-kyc.example/login");
});
