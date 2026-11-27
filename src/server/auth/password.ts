import { compare, hash } from "bcryptjs";

const ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}

export function assertPasswordStrength(password: string): void {
  if (password.length < 10 || password.length > 72) {
    throw new Error("Use a password between 10 and 72 characters.");
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("Use upper and lower case letters and a number.");
  }
}
