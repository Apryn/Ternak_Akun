import type {
  PublishingEligibilityStatus,
  PublishingStatus,
  SocialPlatform,
} from "@ternak-akun/contracts";

/**
 * Platform Adapter Boundary (Sprint 0 Foundation).
 *
 * IMPORTANT COMPLIANCE NOTE:
 * Automated TikTok publishing MUST remain disabled behind this adapter boundary until
 * official TikTok API eligibility, app audit, user consent flows, and privacy selection
 * requirements are verified. Never store social account passwords or bypass platform policies.
 */

export interface ConnectAccountInput {
  internalAccountId: string;
  authorizationCode: string;
  redirectUri: string;
}

export interface ConnectAccountOutput {
  externalAccountId: string;
  handle: string;
  displayName: string;
  eligibilityStatus: PublishingEligibilityStatus;
  scopes: string[];
  isMock: boolean;
}

export interface DisconnectAccountInput {
  internalAccountId: string;
  externalAccountId: string;
}

export interface PlatformAccountInfo {
  externalAccountId: string;
  handle: string;
  displayName: string;
  eligibilityStatus: PublishingEligibilityStatus;
  isMock: boolean;
}

export interface PublishingEligibilityResult {
  eligible: boolean;
  status: PublishingEligibilityStatus;
  mode: "DISABLED" | "UPLOAD_DRAFT_ONLY" | "DIRECT_POST_VERIFIED";
  reasons: string[];
  isMock: boolean;
}

export interface PublishContentInput {
  internalAccountId: string;
  contentPostId: string;
  mediaStorageKey: string;
  caption: string;
  privacyLevel: "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "SELF_ONLY";
  userConsentRecorded: boolean;
}

export interface PublishContentOutput {
  externalPublishId: string;
  status: PublishingStatus;
  message: string;
  isMock: boolean;
}

export interface PublishingStatusOutput {
  externalPublishId: string;
  status: PublishingStatus;
  externalPostUrl: string | null;
  checkedAt: string;
  isMock: boolean;
}

export interface SocialPlatformAdapter {
  readonly platform: SocialPlatform;
  readonly adapterName: string;
  connect(input: ConnectAccountInput): Promise<ConnectAccountOutput>;
  disconnect(input: DisconnectAccountInput): Promise<{ disconnected: boolean; isMock: boolean }>;
  getAccountInfo(externalAccountId: string): Promise<PlatformAccountInfo>;
  validatePublishingEligibility(internalAccountId: string): Promise<PublishingEligibilityResult>;
  publish(input: PublishContentInput): Promise<PublishContentOutput>;
  getPublishingStatus(externalPublishId: string): Promise<PublishingStatusOutput>;
}

/**
 * MOCK TikTok Platform Adapter for Sprint 0 testing & simulation only.
 * Does NOT call TikTok APIs and defaults publishing eligibility to NOT_CONNECTED / DISABLED.
 */
export class MockTikTokPlatformAdapter implements SocialPlatformAdapter {
  public readonly platform: SocialPlatform = "TIKTOK";
  public readonly adapterName = "mock-tiktok-adapter";

  async connect(input: ConnectAccountInput): Promise<ConnectAccountOutput> {
    return {
      externalAccountId: `mock_tt_${input.internalAccountId.slice(0, 8)}`,
      handle: "@mock_tiktok_account",
      displayName: "Mock TikTok Account (Simulation Only)",
      eligibilityStatus: "CONNECTED",
      scopes: ["user.info.basic"],
      isMock: true,
    };
  }

  async disconnect(_input: DisconnectAccountInput): Promise<{ disconnected: boolean; isMock: boolean }> {
    return { disconnected: true, isMock: true };
  }

  async getAccountInfo(externalAccountId: string): Promise<PlatformAccountInfo> {
    return {
      externalAccountId,
      handle: "@mock_tiktok_account",
      displayName: "Mock TikTok Account (Simulation Only)",
      eligibilityStatus: "CONNECTED",
      isMock: true,
    };
  }

  async validatePublishingEligibility(_internalAccountId: string): Promise<PublishingEligibilityResult> {
    return {
      eligible: false,
      status: "NOT_CONNECTED",
      mode: "DISABLED",
      reasons: [
        "[MOCK] TikTok publishing is disabled in Sprint 0 pending official OAuth & Content Posting API audit verification.",
      ],
      isMock: true,
    };
  }

  async publish(input: PublishContentInput): Promise<PublishContentOutput> {
    if (!input.userConsentRecorded) {
      return {
        externalPublishId: `mock_pub_rejected_${input.contentPostId}`,
        status: "FAILED",
        message: "[MOCK] User consent is required before publishing.",
        isMock: true,
      };
    }

    return {
      externalPublishId: `mock_pub_${input.contentPostId}`,
      status: "CANCELLED",
      message:
        "[MOCK] Simulated publish blocked: real TikTok publishing is not enabled in Sprint 0.",
      isMock: true,
    };
  }

  async getPublishingStatus(externalPublishId: string): Promise<PublishingStatusOutput> {
    return {
      externalPublishId,
      status: "CANCELLED",
      externalPostUrl: null,
      checkedAt: new Date().toISOString(),
      isMock: true,
    };
  }
}
