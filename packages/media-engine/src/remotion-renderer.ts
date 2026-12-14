import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  generateEditorialStoryboard,
  generateStoryStoryboard,
} from "./remotion/storyboard.js";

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

async function synthesizeGeminiTtsDataUri(
  text: string,
  apiKey: string,
): Promise<{ audioDataUri: string; durationSeconds: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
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
    const wav = buildWavFromPcm16Mono(pcm, 24000);
    const durationSeconds = Math.max(10, Math.ceil(pcm.length / (24000 * 2)) + 1);
    return {
      audioDataUri: `data:audio/wav;base64,${wav.toString("base64")}`,
      durationSeconds,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function synthesizeIndonesianNeuralTts(
  text: string,
): Promise<{ audioDataUri: string; durationSeconds: number } | null> {
  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(
      "id-ID-ArdiNeural",
      OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
    );
    const { audioStream } = tts.toStream(text);
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      audioStream.on("data", (chunk: Buffer) => chunks.push(chunk));
      audioStream.on("end", () => resolve());
      audioStream.on("error", (err: Error) => reject(err));
    });
    const mp3Buf = Buffer.concat(chunks);
    if (mp3Buf.length < 1000) return null;
    const durationSeconds = Math.max(10, Math.ceil(mp3Buf.length / 12000) + 1);
    return {
      audioDataUri: `data:audio/mpeg;base64,${mp3Buf.toString("base64")}`,
      durationSeconds,
    };
  } catch {
    return null;
  }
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

  let voice = await synthesizeIndonesianNeuralTts(fullNarration);
  if (!voice && input.geminiApiKey) {
    voice = await synthesizeGeminiTtsDataUri(fullNarration, input.geminiApiKey);
  }
  if (voice?.audioDataUri) {
    inputProps.audioDataUri = voice.audioDataUri;
  }

  const durationSeconds = Math.min(
    Math.max(voice?.durationSeconds ?? input.durationSeconds ?? scenesCount * 4, 12),
    60,
  );
  const durationInFrames = durationSeconds * fps;

  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps,
    browserExecutable,
  });

  await fs.mkdir(path.dirname(input.outputPath), { recursive: true });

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

  const fileBuf = await fs.readFile(input.outputPath);
  const checksumSha256 = crypto.createHash("sha256").update(fileBuf).digest("hex");

  return {
    outputPath: input.outputPath,
    durationSeconds,
    width: 1080,
    height: 1920,
    sizeBytes: fileBuf.length,
    checksumSha256,
    hasVoiceover: Boolean(voice),
    renderer: styleMode === "story" ? "remotion-story" : "remotion-motionformat",
    theme: themeName,
    scenesCount,
  };
}
