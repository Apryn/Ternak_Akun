import { describe, it, expect } from "vitest";
import { MockTikTokPlatformAdapter } from "../index.js";

describe("@ternak-akun/platform-adapters", () => {
  it("MockTikTokPlatformAdapter enforces Sprint 0 simulation boundaries", async () => {
    const adapter = new MockTikTokPlatformAdapter();

    const eligibility = await adapter.validatePublishingEligibility("acc-1");
    expect(eligibility.eligible).toBe(false);
    expect(eligibility.mode).toBe("DISABLED");
    expect(eligibility.isMock).toBe(true);

    const publishNoConsent = await adapter.publish({
      internalAccountId: "acc-1",
      contentPostId: "post-1",
      mediaStorageKey: "mock/video.mp4",
      caption: "Test caption",
      privacyLevel: "SELF_ONLY",
      userConsentRecorded: false,
    });
    expect(publishNoConsent.status).toBe("FAILED");
    expect(publishNoConsent.isMock).toBe(true);
  });
});
