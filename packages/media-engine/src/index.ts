import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { renderRemotionMotionGraphic } from "./remotion-renderer.js";

export { renderRemotionMotionGraphic } from "./remotion-renderer.js";

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

export function resolveFfmpegPath(): string | null {
  try {
    const staticPath = require("ffmpeg-static") as string | null;
    if (staticPath && typeof staticPath === "string") {
      return staticPath;
    }
  } catch {
    // fallback to PATH
  }
  return "ffmpeg";
}

function escapeFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, "/").replace(/:/g, "\\:");
}

function wrapText(text: string, maxCharsPerLine: number, maxLines: number): string {
  const cleaned = text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxCharsPerLine) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.join("\n");
}

export interface RenderTextCardVideoInput {
  title: string;
  hook?: string;
  scriptText?: string;
  cta?: string;
  durationSeconds?: number;
  outputPath: string;
  geminiApiKey?: string;
  backgroundFilePath?: string;
  videoStyle?: "story" | "infographic";
  voiceGender?: "male" | "female";
  enableBgm?: boolean;
}

export interface RenderTextCardVideoOutput {
  outputPath: string;
  durationSeconds: number;
  width: number;
  height: number;
  sizeBytes: number;
  checksumSha256: string;
  hasVoiceover: boolean;
}

function buildWavBufferFromPcm16Mono(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // Mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // Block align
  header.writeUInt16LE(16, 34); // Bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function synthesizeGeminiVoiceover(
  narrationText: string,
  apiKey: string,
  wavOutputPath: string,
): Promise<{ durationSeconds: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: narrationText }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
            },
          },
        }),
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> };
      }>;
    };
    const b64 = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
    if (!b64) return null;
    const pcm = Buffer.from(b64, "base64");
    const wav = buildWavBufferFromPcm16Mono(pcm, 24000);
    await fs.writeFile(wavOutputPath, wav);
    const durationSeconds = Math.max(4, Math.ceil(pcm.length / (24000 * 2)) + 1);
    return { durationSeconds };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function splitIntoSubtitleChunks(text: string, maxWordsPerChunk = 6): string[] {
  const cleaned = text.replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const words = cleaned.split(" ");
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += maxWordsPerChunk) {
    chunks.push(words.slice(i, i + maxWordsPerChunk).join(" "));
  }
  return chunks.slice(0, 14);
}

/**
 * FFmpeg Media Engine & S3-Compatible / Local Disk Object Storage Abstractions (RC 1.0).
 * Never executes FFmpeg inside HTTP API requests — heavy processing is invoked by BullMQ workers.
 */

export interface GenerateVideoInput {
  contentPostId: string;
  templateId: string;
  scriptText: string;
  aspectRatio: "9:16" | "16:9" | "1:1";
  targetDurationSeconds: number;
}

export interface MediaAssetDescriptor {
  storageKey: string;
  mimeType: string;
  durationSeconds: number;
  width: number;
  height: number;
  sizeBytes: number;
  isMock: boolean;
}

export interface RenderTemplateInput {
  templateId: string;
  variables: Record<string, string>;
  outputKey: string;
}

export interface GenerateSubtitlesInput {
  scriptText: string;
  durationSeconds: number;
  format: "srt" | "vtt" | "ass";
}

export interface GenerateSubtitlesOutput {
  format: "srt" | "vtt" | "ass";
  content: string;
  isMock: boolean;
}

export interface ValidateMediaInput {
  storageKey: string;
  expectedMimeTypes?: string[];
  maxDurationSeconds?: number;
  maxSizeBytes?: number;
}

export interface ValidateMediaOutput {
  valid: boolean;
  errors: string[];
  isMock: boolean;
}

export interface VideoInspectionResult {
  ffmpegAvailable: boolean;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  codec: string | null;
  thumbnailPath: string | null;
  warnings: string[];
}

export interface MediaEngine {
  readonly engineName: string;
  generateVideo(input: GenerateVideoInput): Promise<MediaAssetDescriptor>;
  renderTemplate(input: RenderTemplateInput): Promise<MediaAssetDescriptor>;
  generateSubtitles(input: GenerateSubtitlesInput): Promise<GenerateSubtitlesOutput>;
  validateMedia(input: ValidateMediaInput): Promise<ValidateMediaOutput>;
  inspectVideoFile?(filePath: string, thumbnailOutputPath?: string): Promise<VideoInspectionResult>;
}

export interface ObjectStorageAdapter {
  readonly adapterName: string;
  putObject(key: string, body: Buffer, contentType: string): Promise<{ key: string; isMock: boolean }>;
  getSignedReadUrl(key: string, expiresInSeconds?: number): Promise<{ url: string; isMock: boolean }>;
  deleteObject(key: string): Promise<{ deleted: boolean; isMock: boolean }>;
  resolveLocalPath?(key: string): string;
}

export async function detectFfmpegBinaries(): Promise<{ ffmpeg: boolean; ffprobe: boolean; ffmpegPath: string | null }> {
  const ffmpegBin = resolveFfmpegPath() || "ffmpeg";
  const check = async (bin: string): Promise<boolean> => {
    try {
      await execFileAsync(bin, ["-version"], { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  };
  const [ffmpeg, ffprobe] = await Promise.all([check(ffmpegBin), check("ffprobe")]);
  return { ffmpeg, ffprobe, ffmpegPath: ffmpeg ? ffmpegBin : null };
}

/**
 * FFmpeg-backed Media Engine with safe runtime detection.
 * If FFmpeg/ffprobe binaries are not installed on the local machine, gracefully
 * returns `ffmpegAvailable: false` with clear warnings so basic upload & media management remain usable.
 */
export class FfmpegMediaEngine implements MediaEngine {
  public readonly engineName = "ffmpeg-media-engine";

  /**
   * Renders a 1080x1920 (9:16 TikTok vertical) H.264 MP4 video with:
   * - Real Gemini 2.5 Flash TTS voiceover (when GEMINI_API_KEY is configured)
   * - TikTok-style bold outlined dynamic captions synced to audio duration
   * - Animated progress bar + optional user background image/video with Ken Burns motion
   */
  async renderTextCardVideo(input: RenderTextCardVideoInput): Promise<RenderTextCardVideoOutput> {
    // Primary Studio Engine: Remotion MotionFormat Explainer (never silently fall back to plain FFmpeg)
    return renderRemotionMotionGraphic({
      title: input.title,
      hook: input.hook,
      scriptText: input.scriptText,
      cta: input.cta,
      durationSeconds: input.durationSeconds,
      outputPath: input.outputPath,
      backgroundFilePath: input.backgroundFilePath,
      geminiApiKey: input.geminiApiKey,
      videoStyle: input.videoStyle,
      voiceGender: input.voiceGender,
      enableBgm: input.enableBgm,
    });
  }

  /** Legacy pure-FFmpeg fallback (kept for offline/unit reference only) */
  async renderLegacyFfmpegVideo(input: RenderTextCardVideoInput): Promise<RenderTextCardVideoOutput> {
    const binaries = await detectFfmpegBinaries();
    if (!binaries.ffmpeg || !binaries.ffmpegPath) {
      throw new Error("FFmpeg binary is not available on this machine.");
    }

    const tmpDir = path.join(os.tmpdir(), `ternak-akun-render-${crypto.randomBytes(4).toString("hex")}`);
    await fs.mkdir(tmpDir, { recursive: true });
    await fs.mkdir(path.dirname(input.outputPath), { recursive: true });

    const hookClean = (input.hook || input.title).trim();
    const scriptClean = (input.scriptText || "").trim();
    const ctaClean = (input.cta || "Save video ini dan follow untuk tips berikutnya!").trim();
    const fullNarration = [hookClean, scriptClean, ctaClean].filter(Boolean).join(". ").slice(0, 650);

    const wavFile = path.join(tmpDir, "voiceover.wav");
    let hasVoiceover = false;
    let duration = Math.min(Math.max(Math.round(input.durationSeconds ?? 12), 6), 45);

    if (input.geminiApiKey) {
      const tts = await synthesizeGeminiVoiceover(fullNarration, input.geminiApiKey, wavFile);
      if (tts) {
        hasVoiceover = true;
        duration = Math.min(Math.max(tts.durationSeconds, 6), 60);
      }
    }

    const chunks = splitIntoSubtitleChunks(fullNarration, 5);
    const captionChunks = chunks.length > 0 ? chunks : [hookClean];
    const chunkDur = duration / captionChunks.length;

    try {
      const chunkFiles: string[] = [];
      for (let i = 0; i < captionChunks.length; i++) {
        const f = path.join(tmpDir, `c${i}.txt`);
        await fs.writeFile(f, wrapText(captionChunks[i]!.toUpperCase(), 18, 3), "utf8");
        chunkFiles.push(f);
      }

      const titleFile = path.join(tmpDir, "title.txt");
      await fs.writeFile(titleFile, wrapText(input.title.toUpperCase(), 22, 2), "utf8");

      const fontPath = "C\\:/Windows/Fonts/arialbd.ttf";
      const hasBg = Boolean(input.backgroundFilePath);

      const textFilters: string[] = [
        // Top & bottom cinematic vignette bars for crisp text contrast
        "drawbox=x=0:y=0:w=1080:h=340:color=black@0.42:t=fill",
        "drawbox=x=0:y=1500:w=1080:h=420:color=black@0.48:t=fill",
        // Subtle glowing accent lines
        "drawbox=x=120:y=290:w=840:h=4:color=0x38bdf8@0.75:t=fill",
        "drawbox=x=180:y=1540:w=720:h=3:color=0xa855f7@0.65:t=fill",
        // Top title with smooth slide-down fade-in
        `drawtext=fontfile='${fontPath}':textfile='${escapeFilterPath(titleFile)}':fontcolor=white:fontsize=38:borderw=4:bordercolor=black@0.8:line_spacing=10:x=(w-text_w)/2:y='135+25*(1-min(1,t/0.4))':alpha='min(1,t/0.4)'`,
        // Subtle animated bottom callout
        `drawtext=fontfile='${fontPath}':text='TERNAK AKUN  •  AAR GROUP':fontcolor=0x38bdf8:fontsize=26:borderw=3:bordercolor=black@0.7:x=(w-text_w)/2:y=1640:alpha='0.65+0.35*sin(t*3)'`,
      ];

      // Kinetic Typography: each phrase slides up smoothly with ease-out + fade-in + alternating neon highlight
      chunkFiles.forEach((file, idx) => {
        const tStart = Number((idx * chunkDur).toFixed(2));
        const tEnd = Number(((idx + 1) * chunkDur).toFixed(2));
        const color = idx === 0 || idx === chunkFiles.length - 1 ? "0xfacc15" : "white";
        const slideY = `(h-text_h)/2+60+75*pow(max(0,1-(t-${tStart})/0.28),2)`;
        const fadeAlpha = `min(1,max(0,(t-${tStart})/0.18))*min(1,max(0,(${tEnd}-t)/0.14))`;
        textFilters.push(
          `drawtext=fontfile='${fontPath}':textfile='${escapeFilterPath(file)}':fontcolor=${color}:fontsize=72:borderw=9:bordercolor=black@0.95:shadowx=5:shadowy=6:shadowcolor=black@0.75:line_spacing=18:x=(w-text_w)/2:y='${slideY}':alpha='${fadeAlpha}':enable='between(t,${tStart},${tEnd})'`,
        );
      });

      const ffmpegArgs: string[] = ["-y"];

      if (hasBg && input.backgroundFilePath) {
        ffmpegArgs.push("-loop", "1", "-i", input.backgroundFilePath);
      } else {
        // Input 0: Low-res canvas for ultra-fast silky animated aurora plasma motion graphics
        ffmpegArgs.push("-f", "lavfi", "-i", `color=c=0x090d16:s=135x240:r=30:d=${duration}`);
      }

      // Input 1: Animated top progress bar strip (1080x14 cyan bar moved via overlay x)
      ffmpegArgs.push("-f", "lavfi", "-i", `color=c=0x22d3ee:s=1080x14:r=30:d=${duration}`);

      // Input 2: Audio (Gemini TTS Voiceover or silent AAC)
      if (hasVoiceover) {
        ffmpegArgs.push("-i", wavFile);
      } else {
        ffmpegArgs.push("-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo");
      }

      // Build filter_complex:
      // [0:v] -> animated aurora plasma (135x240 -> 1080x1920 bicubic) OR Ken Burns photo -> kinetic typography -> overlay moving progress bar [1:v]
      const baseMotion = hasBg
        ? `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,zoompan=z='min(zoom+0.001,1.15)':d=${duration * 30}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,eq=brightness=-0.08:contrast=1.1[bg]`
        : `[0:v]geq=r='clip(18+45*sin(X/28+T*1.4)+35*cos(Y/42-T*1.1),0,255)':g='clip(24+55*sin(Y/35+T*1.2)+40*cos((X+Y)/40-T*0.9),0,255)':b='clip(58+85*cos(X/30-T*1.3)+55*sin(Y/32+T*1.5),0,255)',scale=1080:1920:flags=bicubic[bg]`;

      const filterComplex = [
        baseMotion,
        `[bg]${textFilters.join(",")}[txt]`,
        `[txt][1:v]overlay=x='-1080+1080*t/${duration}':y=0:shortest=1[vout]`,
      ].join(";");

      ffmpegArgs.push(
        "-filter_complex",
        filterComplex,
        "-map",
        "[vout]",
        "-map",
        "2:a",
        "-t",
        String(duration),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        input.outputPath,
      );

      await execFileAsync(binaries.ffmpegPath, ffmpegArgs, { timeout: 120_000 });

      const fileBuf = await fs.readFile(input.outputPath);
      const checksumSha256 = crypto.createHash("sha256").update(fileBuf).digest("hex");

      return {
        outputPath: input.outputPath,
        durationSeconds: duration,
        width: 1080,
        height: 1920,
        sizeBytes: fileBuf.length,
        checksumSha256,
        hasVoiceover,
      };
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  async inspectVideoFile(
    filePath: string,
    thumbnailOutputPath?: string,
  ): Promise<VideoInspectionResult> {
    const binaries = await detectFfmpegBinaries();
    if (!binaries.ffprobe) {
      return {
        ffmpegAvailable: false,
        durationSeconds: null,
        width: null,
        height: null,
        codec: null,
        thumbnailPath: null,
        warnings: [
          "FFmpeg/ffprobe binary is not installed in PATH. Video metadata extraction and thumbnail generation skipped (fallback metadata-only mode).",
        ],
      };
    }

    const warnings: string[] = [];
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        filePath,
      ],
      { timeout: 15_000 },
    );

    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string };
      streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }>;
    };
    const videoStream = parsed.streams?.find((s) => s.codec_type === "video");
    const durationSeconds = parsed.format?.duration ? Math.round(Number(parsed.format.duration)) : null;

    let createdThumbnail: string | null = null;
    if (thumbnailOutputPath && binaries.ffmpeg) {
      try {
        await fs.mkdir(path.dirname(thumbnailOutputPath), { recursive: true });
        await execFileAsync(
          "ffmpeg",
          ["-y", "-i", filePath, "-ss", "00:00:01", "-vframes", "1", "-vf", "scale=480:-1", thumbnailOutputPath],
          { timeout: 20_000 },
        );
        createdThumbnail = thumbnailOutputPath;
      } catch {
        warnings.push("Thumbnail extraction failed; source video preserved intact.");
      }
    }

    return {
      ffmpegAvailable: true,
      durationSeconds,
      width: videoStream?.width ?? null,
      height: videoStream?.height ?? null,
      codec: videoStream?.codec_name ?? null,
      thumbnailPath: createdThumbnail,
      warnings,
    };
  }

  async generateVideo(input: GenerateVideoInput): Promise<MediaAssetDescriptor> {
    return {
      storageKey: `rendered/videos/${input.contentPostId}.mp4`,
      mimeType: "video/mp4",
      durationSeconds: input.targetDurationSeconds,
      width: input.aspectRatio === "16:9" ? 1920 : 1080,
      height: input.aspectRatio === "9:16" ? 1920 : 1080,
      sizeBytes: 0,
      isMock: true,
    };
  }

  async renderTemplate(input: RenderTemplateInput): Promise<MediaAssetDescriptor> {
    return {
      storageKey: input.outputKey,
      mimeType: "video/mp4",
      durationSeconds: 30,
      width: 1080,
      height: 1920,
      sizeBytes: 0,
      isMock: true,
    };
  }

  async generateSubtitles(input: GenerateSubtitlesInput): Promise<GenerateSubtitlesOutput> {
    const clean = input.scriptText.replace(/\r?\n/g, " ").trim().slice(0, 120);
    const content =
      input.format === "vtt"
        ? `WEBVTT\n\n00:00:00.000 --> 00:00:${String(Math.min(input.durationSeconds, 59)).padStart(2, "0")}.000\n${clean}\n`
        : `1\n00:00:00,000 --> 00:00:${String(Math.min(input.durationSeconds, 59)).padStart(2, "0")},000\n${clean}\n`;
    return { format: input.format, content, isMock: false };
  }

  async validateMedia(input: ValidateMediaInput): Promise<ValidateMediaOutput> {
    const errors: string[] = [];
    if (!input.storageKey) {
      errors.push("storageKey is required");
    }
    return { valid: errors.length === 0, errors, isMock: false };
  }
}

/**
 * Local Disk Object Storage Adapter (S3-compatible boundary for local Windows development).
 * Enforces path-traversal protection so keys cannot escape the storage root.
 */
export class LocalDiskObjectStorageAdapter implements ObjectStorageAdapter {
  public readonly adapterName = "local-disk-storage";
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  public resolveLocalPath(key: string): string {
    const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
    const resolved = path.resolve(this.rootDir, normalized);
    if (!resolved.startsWith(this.rootDir)) {
      throw new Error("Invalid storage key: path traversal blocked");
    }
    return resolved;
  }

  async putObject(key: string, body: Buffer, _contentType: string): Promise<{ key: string; isMock: boolean }> {
    const fullPath = this.resolveLocalPath(key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, body);
    return { key, isMock: false };
  }

  async getSignedReadUrl(key: string): Promise<{ url: string; isMock: boolean }> {
    return { url: `/media/files/${encodeURIComponent(key)}`, isMock: false };
  }

  async deleteObject(key: string): Promise<{ deleted: boolean; isMock: boolean }> {
    const fullPath = this.resolveLocalPath(key);
    try {
      await fs.unlink(fullPath);
      return { deleted: true, isMock: false };
    } catch {
      return { deleted: false, isMock: false };
    }
  }
}

/**
 * MOCK Media Engine for Sprint 0 unit tests.
 */
export class MockMediaEngine implements MediaEngine {
  public readonly engineName = "mock-ffmpeg-engine";

  async generateVideo(input: GenerateVideoInput): Promise<MediaAssetDescriptor> {
    return {
      storageKey: `mock/videos/${input.contentPostId}.mp4`,
      mimeType: "video/mp4",
      durationSeconds: input.targetDurationSeconds,
      width: 1080,
      height: 1920,
      sizeBytes: 0,
      isMock: true,
    };
  }

  async renderTemplate(input: RenderTemplateInput): Promise<MediaAssetDescriptor> {
    return {
      storageKey: input.outputKey,
      mimeType: "video/mp4",
      durationSeconds: 30,
      width: 1080,
      height: 1920,
      sizeBytes: 0,
      isMock: true,
    };
  }

  async generateSubtitles(input: GenerateSubtitlesInput): Promise<GenerateSubtitlesOutput> {
    return {
      format: input.format,
      content: `1\n00:00:00,000 --> 00:00:05,000\n[MOCK SUBTITLE] ${input.scriptText.slice(0, 60)}\n`,
      isMock: true,
    };
  }

  async validateMedia(input: ValidateMediaInput): Promise<ValidateMediaOutput> {
    const errors: string[] = [];
    if (!input.storageKey) {
      errors.push("storageKey is required");
    }
    return {
      valid: errors.length === 0,
      errors,
      isMock: true,
    };
  }
}

export class MockObjectStorageAdapter implements ObjectStorageAdapter {
  public readonly adapterName = "mock-s3-storage";

  async putObject(key: string): Promise<{ key: string; isMock: boolean }> {
    return { key, isMock: true };
  }

  async getSignedReadUrl(key: string): Promise<{ url: string; isMock: boolean }> {
    return { url: `https://mock-storage.local/${key}`, isMock: true };
  }

  async deleteObject(_key: string): Promise<{ deleted: boolean; isMock: boolean }> {
    return { deleted: true, isMock: true };
  }
}
