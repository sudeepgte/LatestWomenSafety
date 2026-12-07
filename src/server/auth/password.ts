import { compare, hash } from "bcryptjs";
import { AppError } from "@/lib/errors";

const ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ROUNDS);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}

export function assertPasswordStrength(password: string): void {
  if (password.length < 6 || password.length > 72) {
    throw new AppError("Use a password between 6 and 72 characters.", 400, "WEAK_PASSWORD");
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new AppError("Use upper and lower case letters and a number.", 400, "WEAK_PASSWORD");
  }
}
