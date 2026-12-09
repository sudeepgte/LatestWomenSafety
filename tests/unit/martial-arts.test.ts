import { describe, expect, it } from "vitest";
import {
  PROMOTION_THRESHOLD,
  ageOn,
  assessCentre,
  centreFieldErrors,
  computeBatchUpcomingSlots,
  emptyProfileData,
  indianMobile,
  isMinorAgeGroup,
  normalizeIndianMobile,
  overallScore,
  ranksFor,
  validateSchedule,
} from "@/lib/martial-arts";
import { calculateCommissionBreakdown } from "@/lib/commission";

const profile = {
  ...emptyProfileData(),
  disciplines: ["Karate"],
  ageGroups: ["ADULT_WOMEN"],
  openDays: ["Monday", "Wednesday", "Friday"],
  openTime: "06:00",
  closeTime: "20:00",
  offerings: ["Beginner Martial Arts"],
  declarations: { accuracy: true, credentials: true, terms: true, safety: true },
};

describe("martial arts rules", () => {
  it("requires the real centre fields before submission", () => {
    const errors = centreFieldErrors({
      name: "",
      centreType: "",
      ownerName: "",
      phone: "123",
      address: "",
      city: "",
      pincode: "",
      philosophy: "",
      methodology: "",
      profile: emptyProfileData(),
      hasDocument: false,
    });
    expect(errors.name).toMatch(/Centre name/);
    expect(errors.disciplines).toMatch(/discipline/);
    expect(errors.phone).toMatch(/10-digit/);
    expect(errors.openDays).toMatch(/operating day/);
    expect(errors.registrationProof).toMatch(/verification document/);
    expect(errors.declarations).toMatch(/declaration/);
  });

  it("validates custom discipline/type and pincode strictly", () => {
    const errors = centreFieldErrors(
      {
        name: "Sakura Dojo",
        centreType: "Other",
        customCentreType: "",
        ownerName: "Meera Nair",
        phone: "9876543210",
        address: "12 Training Lane, Indiranagar",
        city: "Bengaluru",
        pincode: "56003",
        philosophy: "Safe women-focused martial arts academy building real confidence.",
        methodology: "Progressive technical drills and structured sparring.",
        yearStarted: 1940,
        profile: { ...profile, disciplines: ["Other"], customDiscipline: "" },
        hasDocument: true,
      },
      2026,
    );
    expect(errors.customCentreType).toMatch(/specify the centre type/i);
    expect(errors.customDiscipline).toMatch(/custom martial arts discipline/i);
    expect(errors.pincode).toMatch(/6-digit pincode/i);
    expect(errors.yearStarted).toMatch(/1950 and 2026/);
  });

  it("does not report 100 percent without a verification document and reaches 100 when complete", () => {
    const incomplete = assessCentre({
      name: "Rose Dojo",
      centreType: "Independent Dojo",
      phone: "+919876543210",
      address: "12 Training Lane",
      city: "Pune",
      pincode: "411001",
      philosophy: "A women-focused training hall with a clear beginner path.",
      methodology: "Technique, safety, and progressive sparring.",
      bio: "A women-focused training hall with a clear beginner path.",
      profile,
      hasDocument: false,
    });
    expect(incomplete.percent).toBeLessThan(100);
    expect(incomplete.ready).toBe(false);

    const complete = assessCentre({
      name: "Rose Dojo",
      centreType: "Independent Dojo",
      phone: "+919876543210",
      address: "12 Training Lane",
      city: "Pune",
      pincode: "411001",
      philosophy: "A women-focused training hall with a clear beginner path.",
      methodology: "Technique, safety, and progressive sparring.",
      bio: "A women-focused training hall with a clear beginner path.",
      profile,
      hasDocument: true,
    });
    expect(complete.percent).toBe(100);
    expect(complete.ready).toBe(true);
    expect(complete.missing).toEqual([]);
  });

  it("normalizes Indian mobile numbers cleanly", () => {
    expect(indianMobile("9876543210")).toBe(true);
    expect(indianMobile("+91 98765-43210")).toBe(true);
    expect(indianMobile("1234567890")).toBe(false);
    expect(normalizeIndianMobile("98765 43210")).toBe("+919876543210");
  });

  it("rejects sessions shorter than 20 min, outside hours, blocked dates, and past start times", () => {
    const errors = validateSchedule({
      days: ["Sunday"],
      centreDays: ["Monday", "Wednesday"],
      start: "05:30",
      end: "05:40",
      centreOpen: "06:00",
      centreClose: "21:00",
      capacity: 205,
      monthlyFeeMinor: -10,
      admissionFeeMinor: -1,
      startDate: "2020-01-01",
      today: "2026-12-01",
    });
    expect(errors.days).toMatch(/operating days/);
    expect(errors.endTime).toMatch(/20 minutes/);
    expect(errors.capacity).toMatch(/1 and 200/);
    expect(errors.monthlyFee).toMatch(/valid monthly fee/i);
    expect(errors.admissionFee).toMatch(/valid admission fee/i);
    expect(errors.startDate).toMatch(/past/);

    const blockedAndTodayErrors = validateSchedule({
      days: ["Monday"],
      centreDays: ["Monday", "Wednesday"],
      start: "09:00",
      end: "10:00",
      centreOpen: "06:00",
      centreClose: "21:00",
      capacity: 15,
      monthlyFeeMinor: 150000,
      admissionFeeMinor: 50000,
      startDate: "2026-12-01",
      today: "2026-12-01",
      nowMinutes: 10 * 60,
      blocked: ["2026-12-01"],
    });
    expect(blockedAndTodayErrors.startTime).toMatch(/future start time/i);
    expect(blockedAndTodayErrors.startDate).toMatch(/blocked/i);
  });

  it("enforces safeguarding minor age-group and under-18 DOB checks", () => {
    expect(isMinorAgeGroup("GIRLS_5_12")).toBe(true);
    expect(isMinorAgeGroup("TEEN_13_18")).toBe(true);
    expect(isMinorAgeGroup("ADULT_WOMEN")).toBe(false);
    expect(ageOn(new Date("2010-06-15"), "2026-12-01")).toBe(16);
    expect(ageOn(new Date("2000-06-15"), "2026-12-01")).toBe(26);
    expect(ageOn(new Date("2008-12-15"), "2026-12-01")).toBe(17);
  });

  it("enforces promotion threshold >= 60% and discipline rank ladders", () => {
    expect(PROMOTION_THRESHOLD).toBe(60);
    expect(overallScore({ Technique: 5, Balance: 5 })).toBe(50);
    expect(overallScore({ Technique: 6, Balance: 5, Control: 6 })).toBe(57);
    expect(overallScore({ Technique: 6, Balance: 6, Control: 6 })).toBe(60);
    expect(ranksFor("Krav Maga")).toEqual(["Level 1", "Level 2", "Level 3", "Level 4", "Level 5"]);
    expect(ranksFor("Karate")[0]).toBe("White");
  });

  it("computes Martial Arts total (monthly + admission) and sandbox commission cleanly", () => {
    const monthly = 250000; // Rs 2,500
    const admission = 50000; // Rs 500
    const split = calculateCommissionBreakdown(monthly + admission, 1000, true);
    expect(split.grossMinor).toBe(300000);
    expect(split.commissionMinor).toBe(30000);
    expect(split.providerShareMinor).toBe(270000);
  });

  it("computes upcoming bookable batch slots respecting days, endTime, startDate, and blockedDates", () => {
    // 2026-12-09 is a Wednesday in IST. 04:00 UTC = 09:30 IST.
    const morningIst = new Date("2026-12-09T04:00:00.000Z");
    const eveningIst = new Date("2026-12-09T14:30:00.000Z"); // 20:00 IST

    const openToday = computeBatchUpcomingSlots({
      days: ["Wednesday", "Thursday", "Saturday"],
      startTime: "11:00",
      endTime: "12:00",
      startDate: "2026-12-09",
      blockedDates: ["2026-12-10"], // block Thursday
      timeZone: "Asia/Kolkata",
      maxDays: 7,
      maxSlots: 3,
      now: morningIst,
    });
    expect(openToday.map((s) => s.date)).toEqual(["2026-12-09", "2026-12-12", "2026-12-16"]);
    expect(openToday[0]?.isToday).toBe(true);

    // At 20:00 IST, 11:00-12:00 on 2026-12-09 has ended, so it skips today.
    const afterSlotEnded = computeBatchUpcomingSlots({
      days: ["Wednesday", "Thursday"],
      startTime: "11:00",
      endTime: "12:00",
      startDate: "2026-12-09",
      timeZone: "Asia/Kolkata",
      maxDays: 7,
      maxSlots: 2,
      now: eveningIst,
    });
    expect(afterSlotEnded.map((s) => s.date)).toEqual(["2026-12-10", "2026-12-16"]);

    // Future startDate filters earlier dates
    const futureStart = computeBatchUpcomingSlots({
      days: ["Wednesday", "Thursday", "Saturday"],
      startTime: "11:00",
      endTime: "12:00",
      startDate: "2026-12-12",
      timeZone: "Asia/Kolkata",
      maxDays: 7,
      maxSlots: 2,
      now: morningIst,
    });
    expect(futureStart.map((s) => s.date)).toEqual(["2026-12-12", "2026-12-16"]);
  });
});
