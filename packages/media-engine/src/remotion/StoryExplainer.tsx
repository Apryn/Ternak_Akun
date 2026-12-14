import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type StoryEnvironment =
  | "rainy_street"
  | "midnight_bedroom"
  | "coffee_shop"
  | "trading_desk"
  | "sunny_office"
  | "rooftop_sunset";
export type CharacterMood = "sad" | "shocked" | "stressed" | "thinking" | "happy";
export type CharacterProp = "phone_red" | "phone_green" | "laptop" | "coffee" | "none";

export interface StoryBeat {
  episodeTag: string;
  environment: StoryEnvironment;
  mood: CharacterMood;
  prop: CharacterProp;
  hoodieColor: string;
  hasGlasses?: boolean;
  narration: string;
  cameraZoom: "in" | "out" | "pan";
}

export interface StoryExplainerProps {
  title: string;
  episodeLabel: string;
  beats: StoryBeat[];
  audioDataUri?: string;
  bgmDataUri?: string;
}

const FONT_STACK = "'Segoe UI', 'Impact', 'Arial Black', -apple-system, sans-serif";

const RAIN_DROPS = Array.from({ length: 65 }, (_, i) => ({
  x: (i * 53 + 17) % 1080,
  startY: (i * 97) % 1920,
  len: 45 + (i % 4) * 28,
  speed: 34 + (i % 5) * 9,
  opacity: 0.25 + (i % 3) * 0.16,
}));

const EnvironmentBackdrop: React.FC<{ env: StoryEnvironment; cameraZoom: "in" | "out" | "pan" }> = ({
  env,
  cameraZoom,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const scale =
    cameraZoom === "in"
      ? interpolate(frame, [0, durationInFrames], [1.0, 1.12])
      : cameraZoom === "out"
        ? interpolate(frame, [0, durationInFrames], [1.12, 1.0])
        : 1.06;
  const tx = cameraZoom === "pan" ? interpolate(frame, [0, durationInFrames], [-25, 25]) : 0;

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: -40,
          transform: `scale(${scale}) translateX(${tx}px)`,
        }}
      >
        {env === "rainy_street" ? (
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <linearGradient id="rainSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="55%" stopColor="#334155" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
            </defs>
            <rect width="1080" height="1920" fill="url(#rainSky)" />
            {/* Distant school/office building silhouette */}
            <rect x="60" y="540" width="960" height="580" fill="#64748b" opacity="0.45" />
            <polygon points="40,540 540,420 1040,540" fill="#7f1d1d" opacity="0.55" />
            {/* Bus stop / Halte */}
            <rect x="520" y="880" width="490" height="320" fill="#14532d" opacity="0.82" />
            <rect x="500" y="850" width="530" height="42" rx="8" fill="#1e293b" />
            <rect x="590" y="780" width="260" height="56" rx="8" fill="#0f172a" stroke="#94a3b8" strokeWidth="4" />
            <text x="720" y="818" textAnchor="middle" fill="#e2e8f0" fontSize="30" fontWeight="900" letterSpacing="4">
              HALTE
            </text>
            {/* Fence */}
            {Array.from({ length: 14 }, (_, i) => (
              <rect key={i} x={80 + i * 32} y="920" width="8" height="280" fill="#0f172a" opacity="0.7" />
            ))}
            {/* Wet Road + Striped Curb */}
            <rect x="0" y="1200" width="1080" height="720" fill="#1e293b" />
            {Array.from({ length: 10 }, (_, i) => (
              <rect
                key={i}
                x={i * 110}
                y="1200"
                width="55"
                height="28"
                fill={i % 2 === 0 ? "#e2e8f0" : "#0f172a"}
              />
            ))}
            {/* Overhead Power Lines */}
            <path d="M 0 260 Q 540 340 1080 230" fill="none" stroke="#0f172a" strokeWidth="5" opacity="0.75" />
            <path d="M 0 320 Q 540 390 1080 290" fill="none" stroke="#0f172a" strokeWidth="4" opacity="0.65" />
          </svg>
        ) : env === "midnight_bedroom" ? (
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <linearGradient id="nightRoom" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#090d1a" />
                <stop offset="65%" stopColor="#131c31" />
                <stop offset="100%" stopColor="#070a12" />
              </linearGradient>
              <radialGradient id="screenGlow" cx="50%" cy="62%" r="48%">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="1080" height="1920" fill="url(#nightRoom)" />
            {/* Window with moonlight */}
            <rect x="110" y="210" width="380" height="520" rx="14" fill="#0f172a" stroke="#334155" strokeWidth="14" />
            <circle cx="240" cy="340" r="46" fill="#fef08a" opacity="0.85" />
            <line x1="300" y1="210" x2="300" y2="730" stroke="#334155" strokeWidth="10" />
            <line x1="110" y1="470" x2="490" y2="470" stroke="#334155" strokeWidth="10" />
            {/* Digital 02:14 Clock on Wall */}
            <rect x="650" y="290" width="290" height="110" rx="18" fill="#020617" stroke="#1e293b" strokeWidth="6" />
            <text x="795" y="366" textAnchor="middle" fill="#f43f5e" fontSize="62" fontWeight="900" fontFamily="monospace">
              02:14
            </text>
            <rect width="1080" height="1920" fill="url(#screenGlow)" />
          </svg>
        ) : env === "coffee_shop" ? (
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <linearGradient id="cafeWall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3f2718" />
                <stop offset="60%" stopColor="#26160d" />
                <stop offset="100%" stopColor="#140b06" />
              </linearGradient>
              <radialGradient id="lampGlow" cx="50%" cy="22%" r="45%">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="1080" height="1920" fill="url(#cafeWall)" />
            <rect width="1080" height="1920" fill="url(#lampGlow)" />
            {/* Hanging warm pendant lamps */}
            <line x1="270" y1="0" x2="270" y2="270" stroke="#0f172a" strokeWidth="6" />
            <polygon points="210,330 330,330 295,260 245,260" fill="#1c1917" />
            <circle cx="270" cy="336" r="24" fill="#fde047" />
            <line x1="810" y1="0" x2="810" y2="270" stroke="#0f172a" strokeWidth="6" />
            <polygon points="750,330 870,330 835,260 785,260" fill="#1c1917" />
            <circle cx="810" cy="336" r="24" fill="#fde047" />
            {/* Wooden table */}
            <rect x="0" y="1380" width="1080" height="540" fill="#451a03" />
            <rect x="0" y="1380" width="1080" height="16" fill="#78350f" />
          </svg>
        ) : env === "sunny_office" ? (
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <linearGradient id="officeSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" />
                <stop offset="45%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#1e293b" />
              </linearGradient>
            </defs>
            <rect width="1080" height="1920" fill="#e2e8f0" />
            {/* Panoramic Office Window */}
            <rect x="70" y="160" width="940" height="720" rx="18" fill="url(#officeSky)" stroke="#334155" strokeWidth="18" />
            {/* City towers */}
            <rect x="130" y="420" width="150" height="460" fill="#1e3a5f" opacity="0.7" />
            <rect x="330" y="310" width="180" height="570" fill="#0f2942" opacity="0.75" />
            <rect x="570" y="380" width="160" height="500" fill="#1e3a5f" opacity="0.7" />
            <rect x="780" y="270" width="170" height="610" fill="#0f2942" opacity="0.8" />
            {/* Office wall & desk */}
            <rect x="0" y="880" width="1080" height="1040" fill="#1e293b" />
            <rect x="0" y="1360" width="1080" height="560" fill="#0f172a" />
          </svg>
        ) : env === "rooftop_sunset" ? (
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <linearGradient id="sunsetSky" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#311042" />
                <stop offset="40%" stopColor="#be185d" />
                <stop offset="72%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#1e1b4b" />
              </linearGradient>
            </defs>
            <rect width="1080" height="1920" fill="url(#sunsetSky)" />
            {/* Giant Setting Sun */}
            <circle cx="540" cy="760" r="210" fill="#fde047" opacity="0.85" />
            {/* City Skyline Silhouette */}
            <rect x="0" y="920" width="160" height="500" fill="#0f0720" />
            <rect x="190" y="820" width="140" height="600" fill="#14092b" />
            <rect x="360" y="880" width="180" height="540" fill="#0f0720" />
            <rect x="580" y="790" width="150" height="630" fill="#14092b" />
            <rect x="760" y="860" width="160" height="560" fill="#0f0720" />
            <rect x="930" y="810" width="150" height="610" fill="#14092b" />
            {/* Rooftop Railing */}
            <rect x="0" y="1280" width="1080" height="18" fill="#334155" />
            <rect x="0" y="1300" width="1080" height="620" fill="#090d16" />
          </svg>
        ) : (
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <defs>
              <linearGradient id="deskBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#071321" />
                <stop offset="60%" stopColor="#0b1d2e" />
                <stop offset="100%" stopColor="#030712" />
              </linearGradient>
            </defs>
            <rect width="1080" height="1920" fill="url(#deskBg)" />
            {/* Background Dual Trading Monitors */}
            <rect x="90" y="340" width="420" height="260" rx="18" fill="#020617" stroke="#1e293b" strokeWidth="10" />
            <path d="M 120 540 L 180 480 L 240 505 L 320 420 L 410 445 L 480 375" fill="none" stroke="#22c55e" strokeWidth="8" />
            <rect x="570" y="340" width="420" height="260" rx="18" fill="#020617" stroke="#1e293b" strokeWidth="10" />
            <path d="M 600 410 L 670 460 L 750 430 L 820 510 L 900 490 L 960 550" fill="none" stroke="#38bdf8" strokeWidth="8" />
            {/* Desk surface */}
            <rect x="0" y="1400" width="1080" height="520" fill="#0f172a" />
            <rect x="0" y="1400" width="1080" height="10" fill="#06b6d4" opacity="0.6" />
          </svg>
        )}
      </div>

      {/* Animated Falling Rain Overlay on rainy_street */}
      {env === "rainy_street" ? (
        <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
          {RAIN_DROPS.map((d, i) => {
            const y = (d.startY + frame * d.speed) % 2050 - 100;
            return (
              <line
                key={i}
                x1={d.x}
                y1={y}
                x2={d.x - 10}
                y2={y + d.len}
                stroke="#e2e8f0"
                strokeWidth="3.2"
                strokeLinecap="round"
                opacity={d.opacity}
              />
            );
          })}
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Expressive 3D-shaded Capsule/Hoodie Mascot (inspired by viral storytelling shorts like Bull Clips555)
 * with live breathing, blinking, animated mouth, facial expressions, and glowing props.
 */
const StoryCharacter: React.FC<{
  mood: CharacterMood;
  prop: CharacterProp;
  hoodieColor: string;
  hasGlasses?: boolean;
}> = ({ mood, prop, hoodieColor, hasGlasses }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({ frame, fps, config: { damping: 13, stiffness: 130 } });
  const breatheY = Math.sin(frame / 11) * 10;
  const shakeX = mood === "stressed" || mood === "shocked" ? Math.sin(frame * 1.4) * 5 : 0;
  const isBlinking = frame % 75 > 70;
  const mouthOpen = 6 + Math.abs(Math.sin(frame / 3.5)) * 10;

  return (
    <div
      style={{
        position: "absolute",
        bottom: 180,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        transform: `translate(${shakeX}px, ${(1 - enter) * 120 + breatheY}px) scale(${0.86 + enter * 0.14})`,
        opacity: enter,
      }}
    >
      <svg viewBox="0 0 700 840" width="760" height="900">
        <defs>
          <radialGradient id="hoodGrad" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor={hoodieColor} />
            <stop offset="100%" stopColor="#1e293b" />
          </radialGradient>
          <radialGradient id="faceGrad" cx="42%" cy="38%" r="62%">
            <stop offset="0%" stopColor="#fde6c4" />
            <stop offset="100%" stopColor="#d4b08c" />
          </radialGradient>
        </defs>

        {/* Torso / Hoodie Body */}
        <path
          d="M 165 540 C 165 445 535 445 535 540 L 560 840 L 140 840 Z"
          fill="url(#hoodGrad)"
          stroke="#090d16"
          strokeWidth="12"
        />
        {/* Hoodie Pocket / Jacket Vest */}
        <rect
          x="215"
          y="555"
          width="270"
          height="245"
          rx="42"
          fill="#0f172a"
          stroke="#334155"
          strokeWidth="8"
        />

        {/* Big Cute Round Hoodie Head */}
        <circle
          cx="350"
          cy="310"
          r="225"
          fill="url(#hoodGrad)"
          stroke="#090d16"
          strokeWidth="14"
        />
        {/* Inner Hoodie Rim */}
        <circle
          cx="350"
          cy="322"
          r="168"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="12"
        />
        {/* Face */}
        <circle
          cx="350"
          cy="322"
          r="158"
          fill="url(#faceGrad)"
          stroke="#090d16"
          strokeWidth="10"
        />

        {/* Eyebrows based on Mood */}
        {mood === "sad" || mood === "stressed" ? (
          <>
            <line x1="255" y1="278" x2="310" y2="245" stroke="#0f172a" strokeWidth="18" strokeLinecap="round" />
            <line x1="445" y1="278" x2="390" y2="245" stroke="#0f172a" strokeWidth="18" strokeLinecap="round" />
          </>
        ) : mood === "shocked" ? (
          <>
            <path d="M 255 248 Q 285 225 312 248" fill="none" stroke="#0f172a" strokeWidth="16" strokeLinecap="round" />
            <path d="M 388 248 Q 415 225 445 248" fill="none" stroke="#0f172a" strokeWidth="16" strokeLinecap="round" />
          </>
        ) : mood === "thinking" ? (
          <>
            <line x1="255" y1="256" x2="312" y2="256" stroke="#0f172a" strokeWidth="16" strokeLinecap="round" />
            <path d="M 388 244 Q 418 228 446 248" fill="none" stroke="#0f172a" strokeWidth="16" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M 255 256 Q 285 238 312 256" fill="none" stroke="#0f172a" strokeWidth="15" strokeLinecap="round" />
            <path d="M 388 256 Q 415 238 445 256" fill="none" stroke="#0f172a" strokeWidth="15" strokeLinecap="round" />
          </>
        )}

        {/* Eyes (with blinking!) */}
        {isBlinking ? (
          <>
            <line x1="265" y1="322" x2="310" y2="322" stroke="#0f172a" strokeWidth="10" strokeLinecap="round" />
            <line x1="390" y1="322" x2="435" y2="322" stroke="#0f172a" strokeWidth="10" strokeLinecap="round" />
          </>
        ) : mood === "happy" ? (
          <>
            <path d="M 266 325 Q 288 298 310 325" fill="none" stroke="#0f172a" strokeWidth="12" strokeLinecap="round" />
            <path d="M 390 325 Q 412 298 434 325" fill="none" stroke="#0f172a" strokeWidth="12" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="288" cy="322" rx={mood === "shocked" ? 20 : 16} ry={mood === "shocked" ? 26 : 22} fill="#0f172a" />
            <circle cx="282" cy="313" r="5" fill="#ffffff" />
            <ellipse cx="412" cy="322" rx={mood === "shocked" ? 20 : 16} ry={mood === "shocked" ? 26 : 22} fill="#0f172a" />
            <circle cx="406" cy="313" r="5" fill="#ffffff" />
          </>
        )}

        {/* Optional Round Glasses for character variety */}
        {hasGlasses ? (
          <g>
            <circle cx="288" cy="322" r="42" fill="rgba(56,189,248,0.12)" stroke="#0f172a" strokeWidth="9" />
            <circle cx="412" cy="322" r="42" fill="rgba(56,189,248,0.12)" stroke="#0f172a" strokeWidth="9" />
            <line x1="330" y1="322" x2="370" y2="322" stroke="#0f172a" strokeWidth="9" />
          </g>
        ) : null}

        {/* Sweat drop for stressed/shocked */}
        {mood === "stressed" || mood === "shocked" ? (
          <path
            d="M 468 250 C 482 280 492 295 468 312 C 444 295 454 280 468 250 Z"
            fill="#38bdf8"
            transform={`translate(0, ${(frame * 1.4) % 18})`}
          />
        ) : null}

        {/* Mouth (animated talking!) */}
        {mood === "sad" || mood === "stressed" ? (
          <path d="M 305 408 Q 350 375 395 408" fill="none" stroke="#0f172a" strokeWidth="11" strokeLinecap="round" />
        ) : mood === "shocked" ? (
          <ellipse cx="350" cy="402" rx="22" ry={18 + mouthOpen * 0.5} fill="#0f172a" />
        ) : mood === "happy" ? (
          <path d="M 300 385 Q 350 432 400 385" fill="none" stroke="#0f172a" strokeWidth="11" strokeLinecap="round" />
        ) : (
          <line x1="316" y1="396" x2="384" y2="396" stroke="#0f172a" strokeWidth="10" strokeLinecap="round" />
        )}

        {/* Hands + Smartphone / Prop */}
        {prop === "phone_red" || prop === "phone_green" ? (
          <g transform={`translate(0, ${Math.sin(frame / 9) * 6})`}>
            {/* Stick arms holding phone */}
            <path d="M 155 660 L 235 610" stroke="#090d16" strokeWidth="22" strokeLinecap="round" />
            <path d="M 545 660 L 420 615" stroke="#090d16" strokeWidth="22" strokeLinecap="round" />
            {/* Smartphone */}
            <rect
              x="215"
              y="505"
              width="125"
              height="185"
              rx="18"
              fill="#020617"
              stroke="#475569"
              strokeWidth="8"
              transform="rotate(-10 277 597)"
            />
            {prop === "phone_red" ? (
              <path
                d="M 240 555 L 265 585 L 285 570 L 315 635"
                fill="none"
                stroke="#ef4444"
                strokeWidth="7"
                strokeLinecap="round"
                transform="rotate(-10 277 597)"
              />
            ) : (
              <path
                d="M 240 635 L 265 605 L 285 615 L 315 550"
                fill="none"
                stroke="#22c55e"
                strokeWidth="7"
                strokeLinecap="round"
                transform="rotate(-10 277 597)"
              />
            )}
          </g>
        ) : prop === "coffee" ? (
          <g transform={`translate(0, ${Math.sin(frame / 10) * 5})`}>
            <rect x="445" y="590" width="84" height="96" rx="14" fill="#f8fafc" stroke="#090d16" strokeWidth="8" />
            <rect x="440" y="618" width="94" height="36" fill="#d97706" />
          </g>
        ) : null}
      </svg>
    </div>
  );
};

/**
 * Chunky Word-by-Word Viral TikTok Subtitle (exact Bull Clips555 orange/white bold outline style!)
 */
const ViralSubtitle: React.FC<{ narration: string }> = ({ narration }) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  const words = narration.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const chunks: string[] = [];
  for (let i = 0; i < words.length; i += 2) {
    chunks.push(words.slice(i, i + 2).join(" "));
  }
  const safeChunks = chunks.length > 0 ? chunks : [""];
  const framesPerChunk = Math.max(8, durationInFrames / safeChunks.length);
  const currentIdx = Math.min(safeChunks.length - 1, Math.floor(frame / framesPerChunk));
  const localFrame = frame - currentIdx * framesPerChunk;
  const pop = spring({ frame: localFrame, fps, config: { damping: 12, stiffness: 260 } });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 330,
        left: 48,
        right: 48,
        textAlign: "center",
        pointerEvents: "none",
      }}
    >
      <span
        style={{
          display: "inline-block",
          fontFamily: FONT_STACK,
          fontSize: 78,
          fontWeight: 900,
          textTransform: "uppercase",
          letterSpacing: "0.02em",
          color: currentIdx % 2 === 0 ? "#fb923c" : "#ffffff",
          WebkitTextStroke: "4px #050814",
          textShadow: "0 8px 24px rgba(0,0,0,0.95), 0 0 12px rgba(0,0,0,0.9)",
          transform: `scale(${0.78 + pop * 0.22})`,
        }}
      >
        {safeChunks[currentIdx]}
      </span>
    </div>
  );
};

export const StoryExplainer: React.FC<StoryExplainerProps> = ({
  episodeLabel,
  beats,
  audioDataUri,
  bgmDataUri,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const safeBeats = beats.length > 0 ? beats : [];
  const framesPerBeat = Math.max(30, Math.floor(durationInFrames / Math.max(1, safeBeats.length)));
  const progress = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);

  return (
    <AbsoluteFill style={{ backgroundColor: "#050814", overflow: "hidden" }}>
      {bgmDataUri ? <Audio src={bgmDataUri} volume={0.18} /> : null}
      {audioDataUri ? <Audio src={audioDataUri} volume={1.0} /> : null}

      {safeBeats.map((beat, idx) => {
        const from = idx * framesPerBeat;
        const dur =
          idx === safeBeats.length - 1 ? Math.max(30, durationInFrames - from) : framesPerBeat;
        return (
          <Sequence key={idx} from={from} durationInFrames={dur}>
            <EnvironmentBackdrop env={beat.environment} cameraZoom={beat.cameraZoom} />
            <StoryCharacter
              mood={beat.mood}
              prop={beat.prop}
              hoodieColor={beat.hoodieColor}
              hasGlasses={beat.hasGlasses}
            />
            <ViralSubtitle narration={beat.narration} />
          </Sequence>
        );
      })}

      {/* Episode Pill Top Left */}
      <div
        style={{
          position: "absolute",
          top: 96,
          left: 52,
          padding: "10px 26px",
          borderRadius: 999,
          backgroundColor: "rgba(5, 8, 20, 0.72)",
          border: "2px solid rgba(251, 146, 60, 0.7)",
          fontFamily: FONT_STACK,
          fontSize: 26,
          fontWeight: 900,
          color: "#fb923c",
          letterSpacing: "0.08em",
        }}
      >
        {episodeLabel}
      </div>

      {/* Subtle Top Progress Bar */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 10, background: "rgba(255,255,255,0.14)" }}>
        <div style={{ height: "100%", width: `${progress}%`, backgroundColor: "#fb923c" }} />
      </div>
    </AbsoluteFill>
  );
};
