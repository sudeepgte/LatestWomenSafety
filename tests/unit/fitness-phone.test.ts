import { describe, expect, it } from "vitest";
import { isPhone } from "@/lib/fitness-profile";

describe("fitness profile phone validation", () => {
  it("accepts 10-digit Indian mobile numbers starting with 91", () => {
    expect(isPhone("9164477367")).toBe(true);
    expect(isPhone("+919164477367")).toBe(true);
    expect(isPhone("919164477367")).toBe(true);
    expect(isPhone("+91 91644 77367")).toBe(true);
  });

  it("rejects invalid Indian mobile numbers", () => {
    expect(isPhone("1234567890")).toBe(false);
    expect(isPhone("+911234567890")).toBe(false);
    expect(isPhone("9164477")).toBe(false);
  });
});
