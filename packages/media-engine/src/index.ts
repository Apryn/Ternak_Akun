/**
 * FFmpeg Media Engine & S3-Compatible Object Storage Abstractions (Sprint 0 Foundation).
 * No actual FFmpeg execution or external S3 calls are performed in Sprint 0.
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

export interface MediaEngine {
  readonly engineName: string;
  generateVideo(input: GenerateVideoInput): Promise<MediaAssetDescriptor>;
  renderTemplate(input: RenderTemplateInput): Promise<MediaAssetDescriptor>;
  generateSubtitles(input: GenerateSubtitlesInput): Promise<GenerateSubtitlesOutput>;
  validateMedia(input: ValidateMediaInput): Promise<ValidateMediaOutput>;
}

export interface ObjectStorageAdapter {
  readonly adapterName: string;
  putObject(key: string, body: Buffer, contentType: string): Promise<{ key: string; isMock: boolean }>;
  getSignedReadUrl(key: string, expiresInSeconds?: number): Promise<{ url: string; isMock: boolean }>;
  deleteObject(key: string): Promise<{ deleted: boolean; isMock: boolean }>;
}

/**
 * MOCK Media Engine for Sprint 0 testing only.
 * Does NOT spawn FFmpeg or write media files.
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

/**
 * MOCK S3-Compatible Object Storage Adapter for Sprint 0 testing only.
 */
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
