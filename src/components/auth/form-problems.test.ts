import { describe, expect, it } from "vitest";
import { inPlainWords, isNameProblem, passwordProblem, signInProblem } from "./form-problems";

describe("signInProblem", () => {
  it("says nothing when there is no error", () => {
    expect(signInProblem(null)).toBeNull();
  });

  it("gives one answer for a wrong email and a wrong password", () => {
    expect(signInProblem("CredentialsSignin")).toBe("That email and password do not match. Check both and try again.");
  });

  it("does not give away that an email belongs to another sign-in method", () => {
    expect(signInProblem("OAuthAccountNotLinked")).toBe(signInProblem("OAuthCallback"));
  });
});

describe("server messages", () => {
  it("calls a callsign a pilot name", () => {
    expect(inPlainWords("That callsign is already taken.")).toBe("That pilot name is already taken.");
    expect(inPlainWords("Callsign must be at most 24 characters.")).toBe("Pilot name must be at most 24 characters.");
  });

  it("keeps the sign-up refusal word for word and off the name field", () => {
    const refusal = "Registration could not be completed. If you already have an account, sign in or reset your password.";

    expect(inPlainWords(refusal)).toBe(refusal);
    expect(isNameProblem(refusal)).toBe(false);
    expect(isNameProblem("That callsign is already taken.")).toBe(true);
  });
});

describe("passwordProblem", () => {
  it("accepts 8 characters and refuses 7", () => {
    expect(passwordProblem("12345678")).toBeNull();
    expect(passwordProblem("1234567")).toMatch(/at least 8/);
  });
});
