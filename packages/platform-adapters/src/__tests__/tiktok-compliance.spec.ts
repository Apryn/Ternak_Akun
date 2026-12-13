import { describe, expect, it } from "vitest";
import {
  buildManualExportPackage,
  TikTokOfficialPlatformAdapter,
} from "../index.js";

describe("@ternak-akun/platform-adapters TikTok compliance gate", () => {
  it("disables real publishing when credentials/audit are absent and requires user consent", async () => {
    const adapter = new TikTokOfficialPlatformAdapter({ auditApproved: false });
    const elig = await adapter.validatePublishingEligibility("acc-1");
    expect(elig.eligible).toBe(false);
    expect(elig.mode).toBe("DISABLED");
    expect(elig.reasons.length).toBeGreaterThan(0);

    const noConsent = await adapter.publish({
      internalAccountId: "acc-1",
      contentPostId: "post-1",
      mediaStorageKey: "videos/1.mp4",
      caption: "Test",
      privacyLevel: "SELF_ONLY",
      userConsentRecorded: false,
    });
    expect(noConsent.status).toBe("FAILED");

    const blocked = await adapter.publish({
      internalAccountId: "acc-1",
      contentPostId: "post-1",
      mediaStorageKey: "videos/1.mp4",
      caption: "Test",
      privacyLevel: "SELF_ONLY",
      userConsentRecorded: true,
    });
    expect(blocked.status).toBe("CANCELLED");
  });

  it("builds export-ready manual workflow packages cleanly", () => {
    const pkg = buildManualExportPackage({
      accountHandle: "@aar_test",
      title: "Demo Video",
      caption: "Tips perawatan",
      hashtags: ["otomotif", "#aargroup"],
      mediaKeys: ["videos/demo.mp4"],
    });
    expect(pkg.mode).toBe("MANUAL_WORKFLOW");
    expect(pkg.fullCaptionWithHashtags).toContain("#otomotif #aargroup");
    expect(pkg.checklist.length).toBeGreaterThanOrEqual(3);
  });
});
