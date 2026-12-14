import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { resolveFfmpegPath } from "./index.js";
import {
  generateEditorialStoryboard,
  generateStoryStoryboard,
} from "./remotion/storyboard.js";

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let cachedServeUrl: string | null = null;

function detectLocalBrowser(): string | undefined {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  return candidates.find((p) => fsSync.existsSync(p));
}

async function getRemotionBundleUrl(): Promise<string> {
  if (cachedServeUrl) return cachedServeUrl;
  const entryPoint = path.resolve(__dirname, "remotion", "index.js");
  cachedServeUrl = await bundle({
    entryPoint,
    webpackOverride: (config) => config,
  });
  return cachedServeUrl;
}

function buildWavFromPcm16Mono(pcm: Buffer, sampleRate = 24000): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function sanitizeNarrationForTts(text: string): string {
  return text
    .replace(/&/g, " dan ")
    .replace(/[<>]/g, " ")
    .replace(/[*#_`~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoTtsChunks(text: string, maxLen = 175): string[] {
  const clean = sanitizeNarrationForTts(text);
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if (!s) continue;
    if ((current + " " + s).trim().length <= maxLen) {
      current = (current + " " + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        const words = s.split(/\s+/);
        let part = "";
        for (const w of words) {
          if ((part + " " + w).trim().length <= maxLen) {
            part = (part + " " + w).trim();
          } else {
            if (part) chunks.push(part);
            part = w;
          }
        }
        current = part;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function synthesizeGeminiTtsBuffer(
  text: string,
  apiKey: string,
  voiceGender: "male" | "female" = "male",
): Promise<{ audioBuffer: Buffer; ext: "wav"; durationSeconds: number; engine: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 75_000);
  try {
    const voiceName = voiceGender === "female" ? "Kore" : "Puck";
    const prompt = `Bacakan narasi edukasi trading bahasa Indonesia berikut dengan gaya bercerita TikTok yang natural, hangat, jelas, dan bertempo pas:\n\n${sanitizeNarrationForTts(text)}`;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
          },
        }),
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string } }> } }>;
    };
    const b64 = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData?.data;
    if (!b64) return null;
    const pcm = Buffer.from(b64, "base64");
    if (pcm.length < 4000) return null;
    const wav = buildWavFromPcm16Mono(pcm, 24000);
    const durationSeconds = Math.max(10, Math.ceil(pcm.length / (24000 * 2)) + 1);
    return {
      audioBuffer: wav,
      ext: "wav",
      durationSeconds,
      engine: `gemini-tts-${voiceName.toLowerCase()}`,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function synthesizeIndonesianNeuralTtsBuffer(
  text: string,
  voiceGender: "male" | "female" = "male",
): Promise<{ audioBuffer: Buffer; ext: "mp3"; durationSeconds: number; engine: string } | null> {
  const clean = sanitizeNarrationForTts(text);
  try {
    const tts = new MsEdgeTTS();
    const voiceName = voiceGender === "female" ? "id-ID-GadisNeural" : "id-ID-ArdiNeural";
    await tts.setMetadata(
      voiceName,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    );
    const { audioStream } = tts.toStream(clean);
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      audioStream.on("data", (chunk: Buffer) => chunks.push(chunk));
      audioStream.on("end", () => resolve());
      audioStream.on("error", (err: Error) => reject(err));
    });
    const mp3Buf = Buffer.concat(chunks);
    if (mp3Buf.length < 3000) return null;
    const durationSeconds = Math.max(10, Math.ceil(mp3Buf.length / 6000) + 1);
    return { audioBuffer: mp3Buf, ext: "mp3", durationSeconds, engine: `msedge-${voiceName}` };
  } catch {
    return null;
  }
}

async function synthesizeGoogleTranslateTtsBuffer(
  text: string,
): Promise<{ audioBuffer: Buffer; ext: "mp3"; durationSeconds: number; engine: string } | null> {
  try {
    const parts = splitIntoTtsChunks(text, 175);
    const buffers: Buffer[] = [];
    for (const part of parts) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      try {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=id&client=tw-ob&q=${encodeURIComponent(part)}`;
        const res = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 500) buffers.push(buf);
      } catch {
        clearTimeout(timer);
      }
    }
    const merged = Buffer.concat(buffers);
    if (merged.length < 2000) return null;
    // Google TTS MP3 is ~32kbps (~4000 bytes/sec)
    const durationSeconds = Math.max(10, Math.ceil(merged.length / 4000) + 1);
    return { audioBuffer: merged, ext: "mp3", durationSeconds, engine: "google-id-tts" };
  } catch {
    return null;
  }
}

async function synthesizeVoiceoverWaterfall(
  text: string,
  voiceGender: "male" | "female",
  geminiApiKey?: string,
): Promise<{ audioBuffer: Buffer; ext: "mp3" | "wav"; durationSeconds: number; engine: string } | null> {
  // Tier 1: Fast Indonesian neural voice (msedge-tts)
  const edge = await synthesizeIndonesianNeuralTtsBuffer(text, voiceGender);
  if (edge) return edge;

  // Tier 2: Studio-grade Gemini 2.5 Flash Preview TTS (natural Indonesian storyteller)
  if (geminiApiKey) {
    const gemini = await synthesizeGeminiTtsBuffer(text, geminiApiKey, voiceGender);
    if (gemini) return gemini;
  }

  // Tier 3: Instant guaranteed chunked Google Indonesian TTS
  const gtts = await synthesizeGoogleTranslateTtsBuffer(text);
  if (gtts) return gtts;

  return null;
}

export async function synthesizeIndonesianNeuralTts(
  text: string,
  voiceGender: "male" | "female" = "male",
): Promise<{ audioDataUri: string; durationSeconds: number } | null> {
  const res = await synthesizeIndonesianNeuralTtsBuffer(text, voiceGender);
  if (!res) return null;
  return {
    audioDataUri: `data:audio/mpeg;base64,${res.audioBuffer.toString("base64")}`,
    durationSeconds: res.durationSeconds,
  };
}

export interface RemotionRenderInput {
  title: string;
  hook?: string;
  scriptText?: string;
  cta?: string;
  durationSeconds?: number;
  outputPath: string;
  backgroundFilePath?: string;
  geminiApiKey?: string;
  videoStyle?: "story" | "infographic";
  voiceGender?: "male" | "female";
  enableBgm?: boolean;
}

export interface RemotionRenderOutput {
  outputPath: string;
  durationSeconds: number;
  width: number;
  height: number;
  sizeBytes: number;
  checksumSha256: string;
  hasVoiceover: boolean;
  renderer: "remotion-motionformat" | "remotion-story";
  theme: string;
  scenesCount: number;
}

export async function renderRemotionMotionGraphic(
  input: RemotionRenderInput,
): Promise<RemotionRenderOutput> {
  const styleMode = input.videoStyle ?? "story";
  const fps = 30;
  const serveUrl = await getRemotionBundleUrl();
  const browserExecutable = detectLocalBrowser();

  let compositionId = "MotionFormatExplainer";
  let inputProps: Record<string, unknown> = {};
  let fullNarration = "";
  let themeName = "story";
  let scenesCount = 4;

  if (styleMode === "story") {
    const story = await generateStoryStoryboard({
      title: input.title,
      hook: input.hook,
      scriptText: input.scriptText,
      cta: input.cta,
      geminiApiKey: input.geminiApiKey,
    });
    fullNarration = story.beats.map((b) => b.narration).join(". ").slice(0, 900);
    compositionId = "StoryExplainer";
    themeName = "story_character";
    scenesCount = story.beats.length;
    inputProps = {
      title: input.title,
      episodeLabel: story.episodeLabel,
      beats: story.beats,
    };
  } else {
    const storyboard = await generateEditorialStoryboard({
      title: input.title,
      hook: input.hook,
      scriptText: input.scriptText,
      cta: input.cta,
      geminiApiKey: input.geminiApiKey,
    });
    fullNarration = storyboard.scenes.map((s) => s.narration).join(". ").slice(0, 750);
    compositionId = "MotionFormatExplainer";
    themeName = storyboard.theme;
    scenesCount = storyboard.scenes.length;

    let backgroundDataUri: string | undefined;
    if (input.backgroundFilePath && fsSync.existsSync(input.backgroundFilePath)) {
      const ext = path.extname(input.backgroundFilePath).toLowerCase();
      const mime =
        ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      const imgBuf = await fs.readFile(input.backgroundFilePath);
      backgroundDataUri = `data:${mime};base64,${imgBuf.toString("base64")}`;
    }

    inputProps = {
      theme: storyboard.theme,
      accentColor: storyboard.accentColor,
      scenes: storyboard.scenes,
      backgroundDataUri,
      brandLabel: "TERNAK AKUN · AAR GROUP",
    };
  }

  // 3-tier Indonesian voiceover waterfall (msedge -> Gemini 2.5 Flash TTS -> Google ID TTS)
  // Muxed directly into final MP4 via FFmpeg (no base64 <Audio> limit, no sine drone!)
  const voiceRes = await synthesizeVoiceoverWaterfall(
    fullNarration,
    input.voiceGender ?? "male",
    input.geminiApiKey,
  );

  const durationSeconds = Math.min(
    Math.max(voiceRes?.durationSeconds ?? input.durationSeconds ?? scenesCount * 4, 14),
    65,
  );
  const durationInFrames = durationSeconds * fps;

  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps,
    browserExecutable,
  });

  await fs.mkdir(path.dirname(input.outputPath), { recursive: true });

  const ffmpegBin = resolveFfmpegPath();
  if (voiceRes && ffmpegBin) {
    const tmpDir = path.join(os.tmpdir(), `ta-mux-${crypto.randomBytes(4).toString("hex")}`);
    await fs.mkdir(tmpDir, { recursive: true });
    const rawVideoPath = path.join(tmpDir, "video-silent.mp4");
    const voicePath = path.join(tmpDir, `voice.${voiceRes.ext}`);
    try {
      await fs.writeFile(voicePath, voiceRes.audioBuffer);
      await renderMedia({
        composition: {
          ...composition,
          durationInFrames,
          fps,
          width: 1080,
          height: 1920,
        },
        serveUrl,
        codec: "h264",
        outputLocation: rawVideoPath,
        inputProps,
        browserExecutable,
        concurrency: 2,
      });
      // Mux video + broadcast-normalized Indonesian voiceover directly into final MP4
      await execFileAsync(
        ffmpegBin,
        [
          "-y",
          "-i",
          rawVideoPath,
          "-i",
          voicePath,
          "-map",
          "0:v:0",
          "-map",
          "1:a:0",
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-af",
          "loudnorm=I=-14:TP=-1.5:LRA=11",
          "-movflags",
          "+faststart",
          input.outputPath,
        ],
        { timeout: 30_000 },
      );
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    }
  } else {
    await renderMedia({
      composition: {
        ...composition,
        durationInFrames,
        fps,
        width: 1080,
        height: 1920,
      },
      serveUrl,
      codec: "h264",
      outputLocation: input.outputPath,
      inputProps,
      browserExecutable,
      concurrency: 2,
    });
  }

  const fileBuf = await fs.readFile(input.outputPath);
  const checksumSha256 = crypto.createHash("sha256").update(fileBuf).digest("hex");

  return {
    outputPath: input.outputPath,
    durationSeconds,
    width: 1080,
    height: 1920,
    sizeBytes: fileBuf.length,
    checksumSha256,
    hasVoiceover: Boolean(voiceRes),
    renderer: styleMode === "story" ? "remotion-story" : "remotion-motionformat",
    theme: themeName,
    scenesCount,
  };
}
