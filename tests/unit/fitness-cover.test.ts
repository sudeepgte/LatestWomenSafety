import { describe, expect, it } from "vitest";
import { emptyTrainerProfile, publicTrainerView } from "@/lib/fitness-profile";

describe("fitness trainer cover photo mapping", () => {
  it("exposes authorized cover image independently from profile photograph", () => {
    const profile = emptyTrainerProfile({ name: "Coach Asha" });
    profile.identity.photoFileId = "profile-photo-id";
    profile.gallery.images = [
      { fileId: "gal-1", caption: "Main hall", sort: 0, cover: false, authorized: true },
      { fileId: "gal-2", caption: "Cardio bay", sort: 1, cover: true, authorized: true },
    ];

    const view = publicTrainerView(profile);
    expect(view.photoFileId).toBe("profile-photo-id");
    expect(view.coverFileId).toBe("gal-2");
  });

  it("returns null coverFileId when no authorized cover image exists", () => {
    const profile = emptyTrainerProfile({ name: "Coach Asha" });
    profile.gallery.images = [
      { fileId: "gal-1", caption: "Private", sort: 0, cover: true, authorized: false },
    ];

    const view = publicTrainerView(profile);
    expect(view.coverFileId).toBeNull();
  });
});
