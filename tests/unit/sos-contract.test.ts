import { describe, expect, it } from "vitest";
import { isDeferredMobilePath } from "@/server/mobile/contract";
import { assertUpload } from "@/server/services/file-service";

describe("SOS mobile contract & proof upload validation", () => {
  it("unblocks /api/sos/* while keeping legacy buddy/journey deferred", () => {
    expect(isDeferredMobilePath(["sos"])).toBe(false);
    expect(isDeferredMobilePath(["sos", "trigger"])).toBe(false);
    expect(isDeferredMobilePath(["sos", "status", "123"])).toBe(false);
    expect(isDeferredMobilePath(["buddy"])).toBe(true);
    expect(isDeferredMobilePath(["journey"])).toBe(true);
  });

  it("accepts valid MP4/M4A sos_proof files and rejects spoofed or unsupported files", () => {
    const validMp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
    expect(() => assertUpload(validMp4, "video/mp4", "sos_video.mp4", "sos_proof")).not.toThrow();
    expect(() => assertUpload(validMp4, "audio/mp4", "sos_audio.m4a", "sos_proof")).not.toThrow();

    const spoofedMp4 = Buffer.from("<html><script>alert(1)</script></html>");
    expect(() => assertUpload(spoofedMp4, "video/mp4", "evil.mp4", "sos_proof")).toThrow();

    expect(() => assertUpload(validMp4, "text/html", "evil.html", "sos_proof")).toThrow();
  });
});
