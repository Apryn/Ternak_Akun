import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { ExplainerScene, ExplainerTheme } from "./storyboard.js";
import { TradingVisual } from "./TradingVisuals.js";

export interface MotionFormatExplainerProps {
  theme: ExplainerTheme;
  accentColor: string;
  scenes: ExplainerScene[];
  audioDataUri?: string;
  bgmDataUri?: string;
  backgroundDataUri?: string;
  brandLabel?: string;
}

const THEME_STYLES: Record<
  ExplainerTheme,
  {
    bgGradient: string;
    ink: string;
    mutedInk: string;
    highlightBg: string;
    highlightInk: string;
    cardBg: string;
    cardBorder: string;
    showStars: boolean;
    usePillHighlight: boolean;
  }
> = {
  cosmic: {
    bgGradient: "radial-gradient(circle at 50% 42%, #172a4a 0%, #0b1326 62%, #050914 100%)",
    ink: "#f8fafc",
    mutedInk: "#94a3b8",
    highlightBg: "transparent",
    highlightInk: "#facc15",
    cardBg: "rgba(15, 23, 42, 0.55)",
    cardBorder: "rgba(148, 163, 184, 0.25)",
    showStars: true,
    usePillHighlight: false,
  },
  vintage_paper: {
    bgGradient: "radial-gradient(circle at 50% 45%, #8f6b43 0%, #523922 60%, #26180d 100%)",
    ink: "#fef3c7",
    mutedInk: "#d6b88d",
    highlightBg: "#f59e0b",
    highlightInk: "#1c1208",
    cardBg: "rgba(38, 24, 13, 0.52)",
    cardBorder: "rgba(253, 230, 138, 0.35)",
    showStars: false,
    usePillHighlight: true,
  },
  editorial_cream: {
    bgGradient: "radial-gradient(circle at 50% 40%, #fbf7eb 0%, #ede4cc 75%, #dfd2b0 100%)",
    ink: "#111827",
    mutedInk: "#4b5563",
    highlightBg: "#facc15",
    highlightInk: "#0f172a",
    cardBg: "rgba(255, 255, 255, 0.72)",
    cardBorder: "rgba(17, 24, 39, 0.16)",
    showStars: false,
    usePillHighlight: true,
  },
  storm_dark: {
    bgGradient: "radial-gradient(circle at 50% 35%, #273459 0%, #111827 60%, #060913 100%)",
    ink: "#ffffff",
    mutedInk: "#cbd5e1",
    highlightBg: "#facc15",
    highlightInk: "#0f172a",
    cardBg: "rgba(15, 23, 42, 0.65)",
    cardBorder: "rgba(56, 189, 248, 0.35)",
    showStars: true,
    usePillHighlight: true,
  },
  emerald_terminal: {
    bgGradient: "radial-gradient(circle at 50% 35%, #064e3b 0%, #052e26 55%, #021410 100%)",
    ink: "#ecfdf5",
    mutedInk: "#6ee7b7",
    highlightBg: "#10b981",
    highlightInk: "#022c22",
    cardBg: "rgba(2, 44, 34, 0.65)",
    cardBorder: "rgba(52, 211, 153, 0.4)",
    showStars: false,
    usePillHighlight: true,
  },
  crimson_alert: {
    bgGradient: "radial-gradient(circle at 50% 38%, #4c0519 0%, #1f0710 58%, #090306 100%)",
    ink: "#fff1f2",
    mutedInk: "#fda4af",
    highlightBg: "#f43f5e",
    highlightInk: "#ffffff",
    cardBg: "rgba(76, 5, 25, 0.6)",
    cardBorder: "rgba(251, 113, 133, 0.4)",
    showStars: true,
    usePillHighlight: true,
  },
};

const STARS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 97 + 23) % 1060,
  y: (i * 173 + 41) % 1880,
  r: 1.5 + (i % 4) * 1.1,
  phase: i * 0.9,
}));

const SANS_FONT = "'Segoe UI', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
const SERIF_FONT = "'Georgia', 'Times New Roman', serif";

/**
 * Renders editorial text where *wrapped* words become italic serif accent or Vox highlight pills.
 */
const EditorialText: React.FC<{
  text: string;
  accentColor: string;
  highlightBg: string;
  highlightInk: string;
  usePill: boolean;
}> = ({ text, accentColor, highlightBg, highlightInk, usePill }) => {
  const parts = text.split(/(\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          const clean = part.slice(1, -1);
          if (usePill) {
            return (
              <span
                key={idx}
                style={{
                  backgroundColor: highlightBg,
                  color: highlightInk,
                  padding: "2px 18px 6px",
                  borderRadius: 12,
                  display: "inline-block",
                  margin: "0 4px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
                }}
              >
                {clean}
              </span>
            );
          }
          return (
            <span
              key={idx}
              style={{
                fontFamily: SERIF_FONT,
                fontStyle: "italic",
                fontWeight: 700,
                color: accentColor,
              }}
            >
              {clean}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

const SceneCanvas: React.FC<{
  scene: ExplainerScene;
  theme: ExplainerTheme;
  accentColor: string;
  sceneIndex: number;
  totalScenes: number;
}> = ({ scene, theme, accentColor, sceneIndex, totalScenes }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const style = THEME_STYLES[theme];

  // Entrance & exit transitions
  const enterSpring = spring({ frame, fps, config: { damping: 14, stiffness: 140 } });
  const exitOpacity = interpolate(
    frame,
    [Math.max(0, durationInFrames - 10), durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  // Organic camera & illustration motion
  const illusScale = interpolate(frame, [0, durationInFrames], [0.94, 1.07]);
  const illusFloatY = Math.sin(frame / 14) * 14;
  const illusRotate = Math.sin(frame / 26) * 2.2;
  const statSpring = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 12, stiffness: 170 },
  });
  const subSpring = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 15, stiffness: 160 },
  });

  return (
    <AbsoluteFill
      style={{
        opacity: exitOpacity,
        padding: "130px 72px 180px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "center",
        fontFamily: SANS_FONT,
      }}
    >
      {/* Top Editorial Header */}
      <div
        style={{
          width: "100%",
          textAlign: "center",
          transform: `translateY(${(1 - enterSpring) * -45}px)`,
          opacity: enterSpring,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 22,
          }}
        >
          <span
            style={{
              width: 34,
              height: 3,
              backgroundColor: accentColor,
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: style.mutedInk,
            }}
          >
            {scene.kicker} · {sceneIndex + 1}/{totalScenes}
          </span>
          <span
            style={{
              width: 34,
              height: 3,
              backgroundColor: accentColor,
              display: "inline-block",
            }}
          />
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: scene.headline.length > 36 ? 68 : 80,
            fontWeight: 900,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            color: style.ink,
            textShadow:
              theme === "editorial_cream" ? "none" : "0 10px 30px rgba(0,0,0,0.45)",
          }}
        >
          <EditorialText
            text={scene.headline}
            accentColor={accentColor}
            highlightBg={style.highlightBg}
            highlightInk={style.highlightInk}
            usePill={style.usePillHighlight}
          />
        </h1>
      </div>

      {/* Center Custom AI-Generated Vector SVG Artwork with Volumetric Glow */}
      <div
        style={{
          position: "relative",
          width: 780,
          height: 780,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: 680,
            height: 680,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${accentColor}44 0%, ${accentColor}12 45%, transparent 72%)`,
            filter: "blur(36px)",
            transform: `scale(${0.95 + Math.sin(frame / 18) * 0.08})`,
          }}
        />
        <div
          style={{
            position: "relative",
            width: 760,
            height: 620,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${enterSpring * illusScale}) translateY(${illusFloatY * 0.5}px)`,
            opacity: enterSpring,
            filter: "drop-shadow(0 28px 55px rgba(0,0,0,0.55))",
          }}
        >
          <TradingVisual
            visualType={scene.visualType}
            accentColor={accentColor}
            leftLabel={scene.leftLabel}
            rightLabel={scene.rightLabel}
            statValue={scene.statValue}
          />
        </div>
      </div>

      {/* Bottom Data Callout + Clean Frameless Editorial Subtitle (exact @motionformat8 style) */}
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        {scene.statValue ? (
          <div
            style={{
              transform: `scale(${0.75 + statSpring * 0.25})`,
              opacity: statSpring,
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontSize: 72,
                fontWeight: 900,
                lineHeight: 1,
                color: theme === "editorial_cream" ? "#ea580c" : accentColor,
                letterSpacing: "-0.02em",
                textShadow: theme === "editorial_cream" ? "none" : "0 8px 28px rgba(0,0,0,0.65)",
              }}
            >
              {scene.statValue}
            </div>
            {scene.statLabel ? (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 24,
                  fontWeight: 800,
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  color: style.mutedInk,
                }}
              >
                {scene.statLabel}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Clean frameless bottom caption with strong drop shadow */}
        <div
          style={{
            transform: `translateY(${(1 - subSpring) * 28}px)`,
            opacity: subSpring,
            textAlign: "center",
            maxWidth: 920,
            padding: "0 20px",
          }}
        >
          <span
            style={{
              fontSize: 44,
              fontWeight: 800,
              color: style.ink,
              lineHeight: 1.28,
              textShadow:
                theme === "editorial_cream"
                  ? "0 2px 12px rgba(255,255,255,0.8)"
                  : "0 4px 18px rgba(0,0,0,0.95), 0 2px 6px rgba(0,0,0,0.9)",
            }}
          >
            <EditorialText
              text={scene.subtitle}
              accentColor={accentColor}
              highlightBg={accentColor}
              highlightInk="#0f172a"
              usePill={false}
            />
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const MotionFormatExplainer: React.FC<MotionFormatExplainerProps> = ({
  theme,
  accentColor,
  scenes,
  audioDataUri,
  bgmDataUri,
  backgroundDataUri,
  brandLabel = "TERNAK AKUN · AAR GROUP",
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const style = THEME_STYLES[theme] ?? THEME_STYLES.cosmic;

  const safeScenes = scenes.length > 0 ? scenes : [];
  const framesPerScene = Math.max(
    30,
    Math.floor(durationInFrames / Math.max(1, safeScenes.length)),
  );
  const progress = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);

  return (
    <AbsoluteFill style={{ background: style.bgGradient, overflow: "hidden" }}>
      {/* Optional custom user photo background */}
      {backgroundDataUri ? (
        <>
          <Img
            src={backgroundDataUri}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.25,
              transform: `scale(${interpolate(frame, [0, durationInFrames], [1, 1.12])})`,
            }}
          />
        </>
      ) : null}

      {/* Twinkling Starfield for Cosmic / Storm themes */}
      {style.showStars ? (
        <svg
          width="1080"
          height="1920"
          viewBox="0 0 1080 1920"
          style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        >
          {STARS.map((s, i) => (
            <circle
              key={i}
              cx={s.x}
              cy={(s.y - frame * 0.35 + 1920) % 1920}
              r={s.r}
              fill="#ffffff"
              opacity={0.25 + 0.55 * Math.abs(Math.sin(frame / 18 + s.phase))}
            />
          ))}
        </svg>
      ) : null}

      {/* Subtle Editorial Paper / Film Grain Overlay */}
      <svg
        width="1080"
        height="1920"
        style={{
          position: "absolute",
          inset: 0,
          opacity: theme === "vintage_paper" ? 0.14 : 0.06,
          pointerEvents: "none",
          mixBlendMode: "overlay",
        }}
      >
        <filter id="editorialNoise">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="1080" height="1920" filter="url(#editorialNoise)" />
      </svg>

      {/* Voiceover + Soft Ambient BGM */}
      {bgmDataUri ? <Audio src={bgmDataUri} volume={0.18} /> : null}
      {audioDataUri ? <Audio src={audioDataUri} volume={1.0} /> : null}

      {/* Editorial Scenes */}
      {safeScenes.map((scene, idx) => {
        const from = idx * framesPerScene;
        const dur =
          idx === safeScenes.length - 1 ? Math.max(30, durationInFrames - from) : framesPerScene;
        return (
          <Sequence key={idx} from={from} durationInFrames={dur}>
            <SceneCanvas
              scene={scene}
              theme={theme}
              accentColor={accentColor}
              sceneIndex={idx}
              totalScenes={safeScenes.length}
            />
          </Sequence>
        );
      })}

      {/* Minimal Editorial Progress Bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 10,
          backgroundColor: "rgba(255,255,255,0.12)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progress}%`,
            backgroundColor: accentColor,
          }}
        />
      </div>

      {/* Subtle Bottom Brand Credit */}
      <div
        style={{
          position: "absolute",
          bottom: 64,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: SANS_FONT,
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: "0.22em",
          color: style.mutedInk,
          opacity: 0.7,
        }}
      >
        {brandLabel}
      </div>
    </AbsoluteFill>
  );
};
