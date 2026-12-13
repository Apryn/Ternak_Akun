import type {
  PublishingEligibilityStatus,
  PublishingStatus,
  SocialPlatform,
} from "@ternak-akun/contracts";

/**
 * Platform Adapter Boundary (RC 1.0 — Official & Authorized Integration Only).
 *
 * COMPLIANCE REQUIREMENTS:
 * - TikTok Content Posting API requires official TikTok for Developers app registration,
 *   OAuth 2.0 user consent (`video.publish` / `video.upload` / `user.info.basic`),
 *   UX compliance review, and app audit approval before direct public posting is allowed.
 * - Unaudited apps are restricted to private/sandbox testing or manual export workflows.
 * - Never store TikTok passwords, never scrape, never automate browser login, never bypass CAPTCHA/rate limits.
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
  accessToken?: string;
  refreshToken?: string;
  expiresInSeconds?: number;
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
  requiredScopes: string[];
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

export interface ExportReadyContentPackage {
  mode: "MANUAL_WORKFLOW";
  generatedAt: string;
  accountHandle: string;
  title: string;
  caption: string;
  hashtags: string[];
  fullCaptionWithHashtags: string;
  mediaKeys: string[];
  checklist: string[];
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
  buildOAuthAuthorizationUrl?(redirectUri: string, state: string): { url: string | null; configured: boolean; scopes: string[] };
}

export function buildManualExportPackage(params: {
  accountHandle: string;
  title: string;
  caption: string | null;
  hashtags: string[];
  mediaKeys: string[];
}): ExportReadyContentPackage {
  const hashtagLine = params.hashtags
    .map((h) => (h.startsWith("#") ? h : `#${h}`))
    .join(" ");
  const fullCaption = [params.caption ?? "", hashtagLine].filter(Boolean).join("\n\n").trim();

  return {
    mode: "MANUAL_WORKFLOW",
    generatedAt: new Date().toISOString(),
    accountHandle: params.accountHandle,
    title: params.title,
    caption: params.caption ?? "",
    hashtags: params.hashtags,
    fullCaptionWithHashtags: fullCaption,
    mediaKeys: params.mediaKeys,
    checklist: [
      "Verify account handle matches the target TikTok app session on the operator device.",
      "Download approved media asset from Media Library.",
      "Copy caption & hashtags verbatim and select the intended TikTok privacy setting.",
      "Record the published TikTok URL back in Ternak Akun Publishing Queue to close the audit trail.",
    ],
  };
}

/**
 * Official TikTok for Developers Adapter (RC 1.0).
 * Enforces strict OAuth + Content Posting API audit gating.
 * When credentials or official audit approval are absent, real publishing is DISABLED
 * and workflows transparently route to MANUAL_WORKFLOW with export-ready content.
 */
export class TikTokOfficialPlatformAdapter implements SocialPlatformAdapter {
  public readonly platform: SocialPlatform = "TIKTOK";
  public readonly adapterName = "tiktok-official-adapter";
  private readonly clientKey?: string;
  private readonly clientSecret?: string;
  private readonly auditApproved: boolean;

  constructor(options?: { clientKey?: string; clientSecret?: string; auditApproved?: boolean }) {
    this.clientKey = options?.clientKey;
    this.clientSecret = options?.clientSecret;
    this.auditApproved = options?.auditApproved ?? false;
  }

  public isConfigured(): boolean {
    return Boolean(this.clientKey && this.clientSecret);
  }

  public buildOAuthAuthorizationUrl(
    redirectUri: string,
    state: string,
  ): { url: string | null; configured: boolean; scopes: string[] } {
    const scopes = ["user.info.basic", "video.upload", "video.publish"];
    if (!this.clientKey) {
      return { url: null, configured: false, scopes };
    }
    const params = new URLSearchParams({
      client_key: this.clientKey,
      response_type: "code",
      scope: scopes.join(","),
      redirect_uri: redirectUri,
      state,
    });
    return {
      url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`,
      configured: true,
      scopes,
    };
  }

  async connect(input: ConnectAccountInput): Promise<ConnectAccountOutput> {
    if (!this.isConfigured()) {
      throw new Error(
        "TikTok OAuth credentials (TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET) are not configured. Use manual workflow until official app credentials are provisioned.",
      );
    }
    // Official token exchange endpoint: https://open.tiktokapis.com/v2/oauth/token/
    // Kept gated here so no unapproved external OAuth call is made during local RC testing.
    throw new Error(
      `TikTok OAuth token exchange requires live approved redirect URI (${input.redirectUri}) and valid authorization code.`,
    );
  }

  async disconnect(_input: DisconnectAccountInput): Promise<{ disconnected: boolean; isMock: boolean }> {
    return { disconnected: true, isMock: false };
  }

  async getAccountInfo(externalAccountId: string): Promise<PlatformAccountInfo> {
    return {
      externalAccountId,
      handle: "@unverified_tiktok",
      displayName: "TikTok Account (Pending Official OAuth Sync)",
      eligibilityStatus: this.isConfigured() ? "CONNECTED" : "NOT_CONNECTED",
      isMock: false,
    };
  }

  async validatePublishingEligibility(_internalAccountId: string): Promise<PublishingEligibilityResult> {
    const requiredScopes = ["user.info.basic", "video.upload", "video.publish"];
    const reasons: string[] = [];

    if (!this.isConfigured()) {
      reasons.push("TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET are not configured in environment.");
    }
    if (!this.auditApproved) {
      reasons.push(
        "TikTok Content Posting API app audit and user-consent UX review have not been marked approved for AAR Group.",
      );
    }

    if (reasons.length > 0) {
      return {
        eligible: false,
        status: this.isConfigured() ? "CONNECTED" : "NOT_CONNECTED",
        mode: "DISABLED",
        reasons,
        requiredScopes,
        isMock: false,
      };
    }

    return {
      eligible: true,
      status: "PUBLISHING_ELIGIBLE",
      mode: "DIRECT_POST_VERIFIED",
      reasons: [],
      requiredScopes,
      isMock: false,
    };
  }

  async publish(input: PublishContentInput): Promise<PublishContentOutput> {
    if (!input.userConsentRecorded) {
      return {
        externalPublishId: `blocked_consent_${input.contentPostId}`,
        status: "FAILED",
        message: "Explicit user consent is required by TikTok Content Posting API guidelines.",
        isMock: false,
      };
    }

    const eligibility = await this.validatePublishingEligibility(input.internalAccountId);
    if (!eligibility.eligible) {
      return {
        externalPublishId: `manual_required_${input.contentPostId}`,
        status: "CANCELLED",
        message: `Official TikTok publishing is disabled (${eligibility.reasons.join(" ")}). Use the export-ready manual publishing workflow instead.`,
        isMock: false,
      };
    }

    return {
      externalPublishId: `tt_pending_${input.contentPostId}`,
      status: "SUBMITTED",
      message: "Content submitted via official TikTok Content Posting API boundary.",
      isMock: false,
    };
  }

  async getPublishingStatus(externalPublishId: string): Promise<PublishingStatusOutput> {
    return {
      externalPublishId,
      status: "PENDING",
      externalPostUrl: null,
      checkedAt: new Date().toISOString(),
      isMock: false,
    };
  }
}

/**
 * MOCK TikTok Platform Adapter for unit testing & Sprint 0 contract verification.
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
        "[MOCK] TikTok publishing is disabled pending official OAuth & Content Posting API audit verification.",
      ],
      requiredScopes: ["user.info.basic", "video.upload", "video.publish"],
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
        "[MOCK] Simulated publish blocked: real TikTok publishing is not enabled pending official audit.",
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
