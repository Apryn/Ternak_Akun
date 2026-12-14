import { z } from "zod";

/**
 * Provider-independent AI Content Engine (RC 1.0).
 * Supports Gemini (via REST API with timeout, bounded retry, Zod output validation,
 * and prompt versioning) and a transparent MockAiContentProvider fallback when
 * GEMINI_API_KEY is not configured.
 */

export const AI_PROMPT_VERSION = "v1.0.0";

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

export type AiTaskType =
  | "IDEA"
  | "SCRIPT"
  | "CAPTION"
  | "HOOK"
  | "CTA"
  | "HASHTAGS"
  | "VARIATION"
  | "CALENDAR"
  | "QUALITY_REVIEW"
  | "POLICY_CHECK";

export interface AiContextInput {
  type: AiTaskType;
  nicheName?: string;
  pillarName?: string;
  targetAudience?: string;
  toneOfVoice?: string;
  contentObjective?: string;
  videoFormat?: string;
  language?: string;
  brandReference?: string;
  topicTitle?: string;
  scriptText?: string;
  caption?: string;
  durationSeconds?: number;
  variationCount?: number;
  calendarDays?: number;
}

export const aiUnifiedOutputSchema = z.object({
  summary: z.string().min(1),
  title: z.string().optional(),
  hook: z.string().optional(),
  script: z.string().optional(),
  cta: z.string().optional(),
  caption: z.string().optional(),
  hashtags: z.array(z.string()).optional(),
  hooks: z.array(z.string()).optional(),
  ctas: z.array(z.string()).optional(),
  ideas: z
    .array(
      z.object({
        title: z.string(),
        angle: z.string(),
        hookIdea: z.string(),
        format: z.string(),
      }),
    )
    .optional(),
  variations: z
    .array(
      z.object({
        label: z.string(),
        hook: z.string(),
        caption: z.string(),
        cta: z.string(),
      }),
    )
    .optional(),
  calendarItems: z
    .array(
      z.object({
        dayOffset: z.number().int().min(0),
        recommendedTimeWib: z.string(),
        title: z.string(),
        pillar: z.string(),
        format: z.string(),
      }),
    )
    .optional(),
  qualityScore: z.number().min(0).max(100).optional(),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  flags: z.array(z.string()).optional(),
  suggestions: z.array(z.string()).optional(),
});

export type AiUnifiedOutput = z.infer<typeof aiUnifiedOutputSchema>;

export interface AiExecutionResult {
  type: AiTaskType;
  provider: string;
  model: string;
  promptVersion: string;
  isMock: boolean;
  output: AiUnifiedOutput;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
}

export interface AiContentProvider {
  readonly providerName: string;
  readonly modelName: string;
  readonly isMock: boolean;
  generateTopic(input: GenerateTopicInput): Promise<GenerateTopicOutput>;
  generateScript(input: GenerateScriptInput): Promise<GenerateScriptOutput>;
  generateCaption(input: GenerateCaptionInput): Promise<GenerateCaptionOutput>;
  reviewContent(input: ReviewContentInput): Promise<ReviewContentOutput>;
  executeTask(input: AiContextInput): Promise<AiExecutionResult>;
}

const RISKY_POLICY_PATTERNS: Array<{ pattern: RegExp; flag: string }> = [
  { pattern: /\b(guaranteed\s+viral|100%\s+anti\s*ban|bebas\s+banned|anti\s+shadowban)\b/i, flag: "Contains unverified anti-ban or guaranteed viral claim" },
  { pattern: /\b(hack\s+algorithm|bypass\s+tiktok|beli\s+followers|fake\s+views)\b/i, flag: "References prohibited platform manipulation or fake engagement" },
  { pattern: /\b(password|pin\s+atm|otp|kode\s+rahasia)\b/i, flag: "Mentions sensitive personal credentials" },
];

export function evaluatePolicyHeuristics(text: string): { riskLevel: "LOW" | "MEDIUM" | "HIGH"; flags: string[] } {
  const flags: string[] = [];
  for (const rule of RISKY_POLICY_PATTERNS) {
    if (rule.pattern.test(text)) {
      flags.push(rule.flag);
    }
  }
  const riskLevel = flags.length >= 2 ? "HIGH" : flags.length === 1 ? "MEDIUM" : "LOW";
  return { riskLevel, flags };
}

/**
 * Transparent MOCK AI Content Provider.
 * Used when GEMINI_API_KEY is absent or in automated offline tests.
 * Every result is explicitly marked with `isMock: true`.
 */
export class MockAiContentProvider implements AiContentProvider {
  public readonly providerName = "mock-ai-provider";
  public readonly modelName = "mock-deterministic-v1";
  public readonly isMock = true;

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

  async reviewContent(input: ReviewContentInput): Promise<ReviewContentOutput> {
    const { riskLevel, flags } = evaluatePolicyHeuristics(`${input.script} ${input.caption}`);
    return {
      approved: riskLevel !== "HIGH",
      riskLevel,
      flags,
      suggestions:
        flags.length > 0
          ? ["[MOCK REVIEW] Remove flagged policy claims before scheduling."]
          : ["[MOCK REVIEW] Content passed deterministic pre-check; configure GEMINI_API_KEY for live LLM review."],
      provider: this.providerName,
      isMock: true,
    };
  }

  async executeTask(input: AiContextInput): Promise<AiExecutionResult> {
    const started = Date.now();
    const niche = input.nicheName || "General TikTok";
    const pillar = input.pillarName || "Education";
    const audience = input.targetAudience || "Indonesian TikTok audience 18-34";
    const tone = input.toneOfVoice || "informatif, ringkas, dan natural";
    const format = input.videoFormat || "Talking Head 9:16";
    const topic = input.topicTitle || `${pillar} untuk ${niche}`;
    const slugTag = `#${niche.toLowerCase().replace(/[^a-z0-9]+/g, "") || "tiktok"}`;
    const pillarTag = `#${pillar.toLowerCase().replace(/[^a-z0-9]+/g, "") || "konten"}`;

    let rawOutput: AiUnifiedOutput;

    switch (input.type) {
      case "IDEA":
        rawOutput = {
          summary: `[MOCK] 3 ide konten ${niche} (${pillar}) untuk ${audience}`,
          ideas: [
            {
              title: `[MOCK] 3 Kesalahan Umum di ${niche} (${pillar})`,
              angle: `Membahas problem harian ${audience} dengan gaya ${tone}`,
              hookIdea: `Masih sering gagal di ${pillar}? Cek 3 hal ini dulu!`,
              format,
            },
            {
              title: `[MOCK] Framework 30 Detik ${pillar} untuk Pemula`,
              angle: `Checklist cepat yang langsung bisa dipraktikkan`,
              hookIdea: `Simpan video ini sebelum kamu mulai ${niche} minggu ini.`,
              format,
            },
            {
              title: `[MOCK] Studi Kasus ${niche}: Sebelum vs Sesudah`,
              angle: `Perbandingan nyata berbasis edukasi tanpa klaim berlebihan`,
              hookIdea: `Ini bedanya strategi ${pillar} yang terstruktur vs asal posting.`,
              format,
            },
          ],
        };
        break;
      case "SCRIPT":
        rawOutput = {
          summary: `[MOCK] Script ${input.durationSeconds ?? 30}s untuk "${topic}"`,
          title: topic,
          hook: `[MOCK HOOK] Jangan skip kalau kamu sedang fokus di ${niche} — ini rahasia ${pillar} yang sering terlewat.`,
          script: `[MOCK SCRIPT - ${format} - Tone: ${tone}]\n0-3s: ${topic}\n3-18s: Jelaskan 3 poin inti yang relevan untuk ${audience}. ${input.brandReference ? `Referensi brand: ${input.brandReference}.` : ""}\n18-26s: Berikan contoh singkat yang mudah diikuti.\n26-30s: Tutup dengan ajakan diskusi di komentar.`,
          cta: `[MOCK CTA] Simpan video ini dan tulis pertanyaanmu soal ${pillar} di kolom komentar.`,
        };
        break;
      case "CAPTION":
        rawOutput = {
          summary: `[MOCK] Caption siap pakai untuk "${topic}"`,
          caption: `[MOCK CAPTION] ${topic}. Ringkasan praktis untuk ${audience} dengan pendekatan ${tone}. Simpan supaya tidak lupa!`,
          hashtags: [slugTag, pillarTag, "#edukasi", "#tiktokindonesia", "#aargroup"],
        };
        break;
      case "HOOK":
        rawOutput = {
          summary: `[MOCK] 5 variasi hook 3 detik pertama untuk "${topic}"`,
          hooks: [
            `[MOCK] 90% orang di ${niche} masih keliru soal ${pillar}—ini perbaikannya.`,
            `[MOCK] Kalau kamu ${audience}, wajib tahu 1 hal ini sebelum mulai.`,
            `[MOCK] Stop buang waktu di ${pillar}! Pakai urutan 3 langkah ini.`,
            `[MOCK] Ini alasan kenapa ${topic} sering tidak konsisten hasilnya.`,
            `[MOCK] Catat 20 detik ini untuk upgrade strategi ${niche} kamu.`,
          ],
        };
        break;
      case "CTA":
        rawOutput = {
          summary: `[MOCK] 4 variasi Call-to-Action untuk "${topic}"`,
          ctas: [
            `[MOCK] Save video ini biar gampang dicek lagi saat praktik ${pillar}.`,
            `[MOCK] Tulis "MAU" di komentar kalau butuh part 2 tentang ${niche}.`,
            `[MOCK] Share ke tim kamu yang lagi garap ${topic}.`,
            `[MOCK] Follow akun ini untuk update rutin seputar ${niche}.`,
          ],
        };
        break;
      case "HASHTAGS":
        rawOutput = {
          summary: `[MOCK] Rekomendasi hashtag relevan untuk ${niche}`,
          hashtags: [slugTag, pillarTag, "#tipstiktok", "#kontenkreator", "#belajarbareng", "#tiktokid"],
        };
        break;
      case "VARIATION": {
        const count = Math.min(Math.max(input.variationCount ?? 3, 1), 5);
        rawOutput = {
          summary: `[MOCK] ${count} variasi konten untuk "${topic}"`,
          variations: Array.from({ length: count }, (_, idx) => ({
            label: `Variation ${String.fromCharCode(65 + idx)}`,
            hook: `[MOCK Var ${String.fromCharCode(65 + idx)}] Sudut pandang #${idx + 1} tentang ${topic}`,
            caption: `[MOCK Caption Var ${String.fromCharCode(65 + idx)}] Pembahasan ${pillar} untuk ${audience}.`,
            cta: `[MOCK CTA Var ${String.fromCharCode(65 + idx)}] Simpan & bagikan jika bermanfaat.`,
          })),
        };
        break;
      }
      case "CALENDAR": {
        const days = Math.min(Math.max(input.calendarDays ?? 7, 3), 14);
        const slots = ["11:30 WIB", "16:00 WIB", "19:30 WIB"];
        rawOutput = {
          summary: `[MOCK] Saran kalender konten ${days} hari (${niche})`,
          calendarItems: Array.from({ length: days }, (_, day) => ({
            dayOffset: day + 1,
            recommendedTimeWib: slots[day % slots.length]!,
            title: `[MOCK Hari ${day + 1}] ${pillar}: Topik Praktis #${day + 1}`,
            pillar,
            format,
          })),
        };
        break;
      }
      case "QUALITY_REVIEW": {
        const text = `${input.scriptText ?? ""} ${input.caption ?? ""}`.trim();
        const hasHook = text.length > 20;
        const score = hasHook ? 82 : 55;
        rawOutput = {
          summary: `[MOCK] Skor kualitas konten: ${score}/100`,
          qualityScore: score,
          suggestions: [
            "[MOCK] Pastikan 3 detik pertama langsung menyampaikan masalah utama audiens.",
            "[MOCK] Pertahankan durasi kalimat singkat agar nyaman dibaca sebagai subtitle.",
            ...(hasHook ? [] : ["[MOCK] Tambahkan script/caption yang lebih lengkap sebelum approval."]),
          ],
        };
        break;
      }
      case "POLICY_CHECK": {
        const text = `${input.topicTitle ?? ""} ${input.scriptText ?? ""} ${input.caption ?? ""}`;
        const { riskLevel, flags } = evaluatePolicyHeuristics(text);
        rawOutput = {
          summary: `[MOCK] Policy compliance pre-check: Risiko ${riskLevel}`,
          riskLevel,
          flags,
          suggestions:
            flags.length > 0
              ? ["Revisi frasa yang ditandai agar mematuhi TikTok Community Guidelines & Terms of Service."]
              : ["Tidak ditemukan pelanggaran kata kunci dasar. Tetap lakukan review editorial manusia sebelum publikasi."],
        };
        break;
      }
    }

    const validated = aiUnifiedOutputSchema.parse(rawOutput);
    const latencyMs = Math.max(1, Date.now() - started);
    return {
      type: input.type,
      provider: this.providerName,
      model: this.modelName,
      promptVersion: AI_PROMPT_VERSION,
      isMock: true,
      output: validated,
      promptTokens: 0,
      completionTokens: 0,
      estimatedCostUsd: 0,
      latencyMs,
    };
  }
}

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

/**
 * Real Google Gemini provider over REST API with timeout, bounded retry,
 * prompt versioning, and strict Zod output validation.
 */
export class GeminiAiContentProvider implements AiContentProvider {
  public readonly providerName = "gemini";
  public readonly modelName: string;
  public readonly isMock = false;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;

  constructor(options: GeminiProviderOptions) {
    this.apiKey = options.apiKey;
    this.modelName = options.model ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash-lite";
    this.timeoutMs = options.timeoutMs ?? 25_000;
    this.maxRetries = options.maxRetries ?? 0;
  }

  private async callGeminiJson(prompt: string): Promise<{
    parsed: unknown;
    promptTokens: number;
    completionTokens: number;
  }> {
    const candidateModels = Array.from(
      new Set([this.modelName, "gemini-2.5-flash", "gemini-flash-latest"]),
    );
    let lastError: Error | null = null;

    for (const activeModel of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

      for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);

        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.7,
                responseMimeType: "application/json",
                ...(activeModel.includes("2.5-flash")
                  ? { thinkingConfig: { thinkingBudget: 0 } }
                  : {}),
              },
            }),
            signal: controller.signal,
          });

          clearTimeout(timer);

          if (!response.ok) {
            const err = new Error(`Gemini HTTP ${response.status} (${activeModel})`);
            // If overloaded (503) or rate-limited (429), break to next fallback model after 1 retry
            if ((response.status === 503 || response.status === 429) && attempt >= 1) {
              lastError = err;
              break;
            }
            throw err;
          }

          const json = (await response.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
          };
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText) {
            throw new Error("Gemini returned empty response text");
          }

          return {
            parsed: JSON.parse(rawText),
            promptTokens: json.usageMetadata?.promptTokenCount ?? 0,
            completionTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
          };
        } catch (error) {
          clearTimeout(timer);
          lastError = error instanceof Error ? error : new Error(String(error));
          if (attempt < this.maxRetries) {
            await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
          }
        }
      }
    }

    throw lastError ?? new Error("Gemini request failed");
  }

  async executeTask(input: AiContextInput): Promise<AiExecutionResult> {
    const started = Date.now();
    const prompt = [
      `You are an internal TikTok content strategist for AAR Group (Prompt ${AI_PROMPT_VERSION}).`,
      `Never promise anti-ban or guaranteed virality. Follow official TikTok policies.`,
      `Task type: ${input.type}`,
      `Context JSON: ${JSON.stringify(input)}`,
      `Return ONLY valid JSON matching: { "summary": string, "title"?: string, "hook"?: string, "script"?: string, "cta"?: string, "caption"?: string, "hashtags"?: string[], "hooks"?: string[], "ctas"?: string[], "ideas"?: [{"title":string,"angle":string,"hookIdea":string,"format":string}], "variations"?: [{"label":string,"hook":string,"caption":string,"cta":string}], "calendarItems"?: [{"dayOffset":number,"recommendedTimeWib":string,"title":string,"pillar":string,"format":string}], "qualityScore"?: number, "riskLevel"?: "LOW"|"MEDIUM"|"HIGH", "flags"?: string[], "suggestions"?: string[] }.`,
    ].join("\n");

    const { parsed, promptTokens, completionTokens } = await this.callGeminiJson(prompt);
    const validated = aiUnifiedOutputSchema.parse(parsed);
    const estimatedCostUsd = Number(
      ((promptTokens / 1_000_000) * 0.1 + (completionTokens / 1_000_000) * 0.4).toFixed(6),
    );

    return {
      type: input.type,
      provider: this.providerName,
      model: this.modelName,
      promptVersion: AI_PROMPT_VERSION,
      isMock: false,
      output: validated,
      promptTokens,
      completionTokens,
      estimatedCostUsd,
      latencyMs: Math.max(1, Date.now() - started),
    };
  }

  async generateTopic(input: GenerateTopicInput): Promise<GenerateTopicOutput> {
    const res = await this.executeTask({
      type: "IDEA",
      nicheName: input.nicheName,
      pillarName: input.pillarName,
      targetAudience: input.targetAudience,
      language: input.language,
    });
    const first = res.output.ideas?.[0];
    return {
      title: first?.title ?? res.output.title ?? res.output.summary,
      angle: first?.angle ?? res.output.summary,
      hookIdea: first?.hookIdea ?? res.output.hook ?? "",
      provider: this.providerName,
      isMock: false,
    };
  }

  async generateScript(input: GenerateScriptInput): Promise<GenerateScriptOutput> {
    const res = await this.executeTask({
      type: "SCRIPT",
      topicTitle: input.topicTitle,
      toneOfVoice: input.tone,
      durationSeconds: input.durationSeconds,
      language: input.language,
    });
    return {
      hook: res.output.hook ?? "",
      body: res.output.script ?? res.output.summary,
      callToAction: res.output.cta ?? "",
      estimatedDurationSeconds: input.durationSeconds,
      provider: this.providerName,
      isMock: false,
    };
  }

  async generateCaption(input: GenerateCaptionInput): Promise<GenerateCaptionOutput> {
    const res = await this.executeTask({
      type: "CAPTION",
      topicTitle: input.topicTitle,
      scriptText: input.scriptSummary,
      nicheName: input.nicheName,
    });
    return {
      caption: res.output.caption ?? res.output.summary,
      hashtags: (res.output.hashtags ?? []).slice(0, input.maxHashtags ?? 5),
      provider: this.providerName,
      isMock: false,
    };
  }

  async reviewContent(input: ReviewContentInput): Promise<ReviewContentOutput> {
    const res = await this.executeTask({
      type: "POLICY_CHECK",
      scriptText: input.script,
      caption: input.caption,
    });
    const riskLevel = res.output.riskLevel ?? "LOW";
    return {
      approved: riskLevel !== "HIGH",
      riskLevel,
      flags: res.output.flags ?? [],
      suggestions: res.output.suggestions ?? [],
      provider: this.providerName,
      isMock: false,
    };
  }
}

export function createAiContentProvider(apiKey?: string, model?: string): AiContentProvider {
  if (apiKey && apiKey.trim().length > 0) {
    return new GeminiAiContentProvider({ apiKey: apiKey.trim(), model });
  }
  return new MockAiContentProvider();
}
