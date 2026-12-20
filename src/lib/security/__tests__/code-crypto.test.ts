import { beforeEach, describe, expect, it } from "vitest";
import { decryptCode, encryptCode, generateCode, matchesCode, validateCode } from "../code-crypto";
beforeEach(() => { process.env.ACCOUNT_CODE_ENCRYPTION_KEY = "ab".repeat(32); });
describe("account code storage", () => {
  it("preserves leading zeros through encryption and verification", () => {
    const encrypted = encryptCode("0027", "user-a");
    expect(decryptCode(encrypted, "user-a")).toBe("0027");
    expect(matchesCode("0027", encrypted, "user-a")).toBe(true);
    expect(matchesCode("1234", encrypted, "user-a")).toBe(false);
  });
  it("validates exactly four ASCII digits", () => {
    for (const value of [27, "027", "00270", " 027", "abcd", "１２３４", null]) expect(validateCode(value)).toBe(false);
    expect(validateCode("0000")).toBe(true);
  });
  it("uses independent nonces and binds records to their owner", () => {
    expect(encryptCode("0027", "a")).not.toBe(encryptCode("0027", "a"));
    expect(() => decryptCode(encryptCode("0027", "a"), "b")).toThrow();
  });
  it("requires configured key material", () => {
    process.env.ACCOUNT_CODE_ENCRYPTION_KEY = "";
    expect(() => encryptCode("0027", "a")).toThrow();
  });
  it("generates string codes", () => { expect(validateCode(generateCode())).toBe(true); });
});
