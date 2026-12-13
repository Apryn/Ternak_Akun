/**
 * Provider-independent AI Engine interface (Sprint 0 Foundation).
 * Gemini is the planned initial provider for Sprint 2+.
 * No external AI API calls are performed in Sprint 0.
 */

export interface GenerateTopicInput {
  nicheName: string;
  pillarName: string;
  targetAudience: string;
  language?: string;
  avoidTopics?: string[];
}

export interface GenerateTopicOutput {
  title: string;
  angle: string;
  hookIdea: string;
  provider: string;
  isMock: boolean;
}

export interface GenerateScriptInput {
  topicTitle: string;
  angle: string;
  durationSeconds: number;
  tone: string;
  language?: string;
}

export interface GenerateScriptOutput {
  hook: string;
  body: string;
  callToAction: string;
  estimatedDurationSeconds: number;
  provider: string;
  isMock: boolean;
}

export interface GenerateCaptionInput {
  topicTitle: string;
  scriptSummary: string;
  nicheName: string;
  maxHashtags?: number;
}

export interface GenerateCaptionOutput {
  caption: string;
  hashtags: string[];
  provider: string;
  isMock: boolean;
}

export interface ReviewContentInput {
  script: string;
  caption: string;
  platformPolicyVersion?: string;
}

export interface ReviewContentOutput {
  approved: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  flags: string[];
  suggestions: string[];
  provider: string;
  isMock: boolean;
}

export interface AiContentProvider {
  readonly providerName: string;
  generateTopic(input: GenerateTopicInput): Promise<GenerateTopicOutput>;
  generateScript(input: GenerateScriptInput): Promise<GenerateScriptOutput>;
  generateCaption(input: GenerateCaptionInput): Promise<GenerateCaptionOutput>;
  reviewContent(input: ReviewContentInput): Promise<ReviewContentOutput>;
}

/**
 * MOCK implementation for Sprint 0 testing and contract verification only.
 * Does NOT make any network or external AI provider calls.
 */
export class MockAiContentProvider implements AiContentProvider {
  public readonly providerName = "mock-ai-provider";

  async generateTopic(input: GenerateTopicInput): Promise<GenerateTopicOutput> {
    return {
      title: `[MOCK] ${input.nicheName}: ${input.pillarName} essentials`,
      angle: `Practical overview tailored for ${input.targetAudience}`,
      hookIdea: `Stop guessing about ${input.pillarName} — here is the 30-second framework.`,
      provider: this.providerName,
      isMock: true,
    };
  }

  async generateScript(input: GenerateScriptInput): Promise<GenerateScriptOutput> {
    return {
      hook: `[MOCK HOOK] ${input.topicTitle}`,
      body: `[MOCK SCRIPT BODY] Exploring ${input.angle} in a ${input.tone} tone.`,
      callToAction: "[MOCK CTA] Follow for daily updates.",
      estimatedDurationSeconds: input.durationSeconds,
      provider: this.providerName,
      isMock: true,
    };
  }

  async generateCaption(input: GenerateCaptionInput): Promise<GenerateCaptionOutput> {
    const maxTags = input.maxHashtags ?? 3;
    const baseTags = ["#ternakakun", "#aargroup", `#${input.nicheName.toLowerCase().replace(/\s+/g, "")}`];
    return {
      caption: `[MOCK CAPTION] ${input.topicTitle} — ${input.scriptSummary}`,
      hashtags: baseTags.slice(0, maxTags),
      provider: this.providerName,
      isMock: true,
    };
  }

  async reviewContent(_input: ReviewContentInput): Promise<ReviewContentOutput> {
    return {
      approved: true,
      riskLevel: "LOW",
      flags: [],
      suggestions: ["[MOCK REVIEW] Replace with real AI policy review in Sprint 2+."],
      provider: this.providerName,
      isMock: true,
    };
  }
}
