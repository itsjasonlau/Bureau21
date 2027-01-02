/**
 * Words for what can go wrong before a player is in the game. Nothing here may
 * say whether an email has an account.
 */

export const CONNECTION_PROBLEM = "Connection error. Try again.";
export const PASSWORD_MIN = 8;

const NOT_A_MATCH = "That email and password do not match. Check both and try again.";
const TOO_MANY_TRIES = "Too many tries. Wait 15 minutes, then try again.";
/** Google and everything else share one line, so a linked account is never given away. */
const SIGN_IN_FAILED = "Sign in did not work. Try again.";

/** What to say for the ?error= NextAuth adds when it sends a player back here. */
export function signInProblem(code: string | null): string | null {
  if (!code) return null;
  if (code === "CredentialsSignin") return NOT_A_MATCH;
  return code === "TooManyAttempts" ? TOO_MANY_TRIES : SIGN_IN_FAILED;
}

/** The server calls a pilot name a callsign. */
export function isNameProblem(message: string): boolean {
  return /callsign|pilot name/i.test(message);
}

export function inPlainWords(message: string): string {
  if (message === "Invalid registration payload.") return "Check your email and password, then try again.";
  return message.replace(/Callsign/g, "Pilot name").replace(/callsign/g, "pilot name");
}

export function emailProblem(input: HTMLInputElement): string | null {
  if (!input.value.trim()) return "Write your email.";
  return input.validity.valid && input.value.includes("@") ? null : "That does not look like an email address.";
}

export function passwordProblem(password: string): string | null {
  if (!password) return "Write a password.";
  return password.length < PASSWORD_MIN ? `The password needs at least ${PASSWORD_MIN} characters.` : null;
}
