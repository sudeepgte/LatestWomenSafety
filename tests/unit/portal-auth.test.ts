import { describe, expect, it } from "vitest";
import {
  inferPortalFromPathname,
  isSafeInternalPath,
  portalForRole,
  portalLoginPath,
  resolveMartialCentreTargetHref,
} from "@/lib/portal-auth";

describe("martial arts portal auth routing", () => {
  it("routes MARTIAL_ARTS portal login to /centres/login", () => {
    expect(portalForRole("MARTIAL_ARTS_CENTRE")).toBe("MARTIAL_ARTS");
    expect(portalLoginPath("MARTIAL_ARTS")).toBe("/centres/login");
  });

  it("infers MARTIAL_ARTS for centre partner, auth, and centre API paths", () => {
    const martialPaths = [
      "/centres/login",
      "/centres/registerCentre",
      "/centres/dashboard",
      "/centres/profile-completion",
      "/centres/verification-status",
      "/centres/batches",
      "/centres/students",
      "/centres/attendance",
      "/centres/grading",
      "/centres/instructors",
      "/centres/past-sessions",
      "/centres/finance",
      "/centres/settings",
      "/api/martial-arts/centre/profile",
    ];
    for (const p of martialPaths) {
      expect(inferPortalFromPathname(p)).toBe("MARTIAL_ARTS");
    }
  });

  it("keeps member and public /centres paths mapped to MEMBER", () => {
    const memberPaths = [
      "/centres",
      "/centres/allcentres",
      "/centres/details/abc123",
      "/centres/apply/batch123",
      "/centres/my-enrollments",
    ];
    for (const p of memberPaths) {
      expect(inferPortalFromPathname(p)).toBe("MEMBER");
    }
  });

  it("validates safe internal paths and resolves centre post-login destinations", () => {
    expect(isSafeInternalPath("/centres/profile-completion")).toBe(true);
    expect(isSafeInternalPath("//evil.example")).toBe(false);
    expect(isSafeInternalPath("https://evil.example")).toBe(false);

    expect(
      resolveMartialCentreTargetHref({ verificationStatus: "DRAFT", userStatus: "PENDING_VERIFICATION" }),
    ).toBe("/centres/profile-completion");
    expect(
      resolveMartialCentreTargetHref({ verificationStatus: "PENDING_REVIEW", userStatus: "PENDING_VERIFICATION" }),
    ).toBe("/centres/verification-status");
    expect(
      resolveMartialCentreTargetHref({
        verificationStatus: "APPROVED",
        userStatus: "ACTIVE",
        returnTo: "/centres/batches",
      }),
    ).toBe("/centres/batches");
    expect(
      resolveMartialCentreTargetHref({
        verificationStatus: "APPROVED",
        userStatus: "ACTIVE",
        returnTo: "/centres/login",
      }),
    ).toBe("/centres/dashboard");
  });
});
