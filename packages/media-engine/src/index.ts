import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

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

export async function detectFfmpegBinaries(): Promise<{ ffmpeg: boolean; ffprobe: boolean }> {
  const check = async (bin: string): Promise<boolean> => {
    try {
      await execFileAsync(bin, ["-version"], { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  };
  const [ffmpeg, ffprobe] = await Promise.all([check("ffmpeg"), check("ffprobe")]);
  return { ffmpeg, ffprobe };
}

/**
 * FFmpeg-backed Media Engine with safe runtime detection.
 * If FFmpeg/ffprobe binaries are not installed on the local machine, gracefully
 * returns `ffmpegAvailable: false` with clear warnings so basic upload & media management remain usable.
 */
export class FfmpegMediaEngine implements MediaEngine {
  public readonly engineName = "ffmpeg-media-engine";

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
