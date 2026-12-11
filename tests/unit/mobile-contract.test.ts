import { describe, expect, it } from "vitest";
import {
  deferredMessage,
  isDeferredMobilePath,
  isMobileClient,
  nearestSlot,
  parseLocalAppointment,
  rupeesFromMinor,
  weekdayName,
} from "@/server/mobile/contract";

describe("mobile contract", () => {
  it("recognises the Flutter client header", () => {
    const request = new Request("http://localhost:3000/api/auth/health", {
      headers: { "x-fdf-client": "mobile" },
    });
    expect(isMobileClient(request)).toBe(true);
    expect(isMobileClient(new Request("http://localhost:3000/api/auth/health"))).toBe(false);
  });

  it("enables SOS while keeping legacy modules deferred", () => {
    expect(isDeferredMobilePath(["sos", "trigger"])).toBe(false);
    expect(isDeferredMobilePath(["buddy"])).toBe(true);
    expect(isDeferredMobilePath(["marketplace", "jobs", "login"])).toBe(true);
    expect(isDeferredMobilePath(["doctors"])).toBe(false);
    expect(deferredMessage(["journey"])).toMatch(/emergency dialer/i);
  });

  it("parses Flutter appointment times as India local time", () => {
    const parsed = parseLocalAppointment("2026-12-09 14:30:00");
    expect(parsed?.toISOString()).toBe("2026-12-09T09:00:00.000Z");
    const slots = [{ start: new Date("2026-12-09T09:00:00.000Z") }];
    expect(nearestSlot(slots, parsed!)).toBe(slots[0]);
    expect(weekdayName(1)).toBe("MONDAY");
    expect(rupeesFromMinor(150000)).toBe(1500);
  });
});
