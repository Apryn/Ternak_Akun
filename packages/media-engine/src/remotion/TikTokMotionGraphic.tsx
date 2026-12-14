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

export interface TikTokMotionProps {
  title: string;
  hook: string;
  points: string[];
  cta: string;
  audioDataUri?: string;
  backgroundDataUri?: string;
  brandLabel?: string;
}

const FONT_STACK =
  "'Segoe UI', 'Inter', -apple-system, BlinkMacSystemFont, 'Roboto', sans-serif";

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 73 + 40) % 1000,
  startY: (i * 137 + 100) % 1920,
  size: 6 + (i % 4) * 5,
  speed: 1.2 + (i % 5) * 0.45,
  hue: i % 2 === 0 ? "#22d3ee" : "#a855f7",
}));

const AnimatedBackground: React.FC<{ backgroundDataUri?: string }> = ({ backgroundDataUri }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const orb1X = 180 + Math.sin(frame / 35) * 220;
  const orb1Y = 380 + Math.cos(frame / 45) * 180;
  const orb2X = 820 + Math.cos(frame / 40) * 200;
  const orb2Y = 1280 + Math.sin(frame / 32) * 210;
  const orb3X = 540 + Math.sin(frame / 50) * 260;
  const orb3Y = 920 + Math.cos(frame / 38) * 160;
  const bgScale = interpolate(frame, [0, durationInFrames], [1.0, 1.15]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#050814", overflow: "hidden" }}>
      {backgroundDataUri ? (
        <>
          <Img
            src={backgroundDataUri}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${bgScale})`,
              filter: "brightness(0.45) contrast(1.12) saturate(1.15)",
            }}
          />
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(180deg, rgba(5,8,20,0.75) 0%, rgba(5,8,20,0.45) 45%, rgba(5,8,20,0.88) 100%)",
            }}
          />
        </>
      ) : (
        <>
          {/* Glowing Animated Aurora Orbs */}
          <div
            style={{
              position: "absolute",
              left: orb1X - 320,
              top: orb1Y - 320,
              width: 640,
              height: 640,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(6,182,212,0.52) 0%, rgba(6,182,212,0) 70%)",
              filter: "blur(60px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: orb2X - 340,
              top: orb2Y - 340,
              width: 680,
              height: 680,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(139,92,246,0.5) 0%, rgba(139,92,246,0) 70%)",
              filter: "blur(70px)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: orb3X - 280,
              top: orb3Y - 280,
              width: 560,
              height: 560,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(244,63,94,0.28) 0%, rgba(244,63,94,0) 70%)",
              filter: "blur(80px)",
            }}
          />
          {/* Subtle Moving Tech Grid */}
          <div
            style={{
              position: "absolute",
              inset: -80,
              backgroundImage:
                "linear-gradient(rgba(56,189,248,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.06) 1px, transparent 1px)",
              backgroundSize: "72px 72px",
              transform: `translateY(${(frame * 1.1) % 72}px)`,
            }}
          />
        </>
      )}

      {/* Rising Glowing Particles */}
      {PARTICLES.map((p, idx) => {
        const y = (p.startY - frame * p.speed + 1920 * 10) % 1920;
        const opacity = 0.25 + 0.35 * Math.sin(frame / 12 + idx);
        return (
          <div
            key={idx}
            style={{
              position: "absolute",
              left: p.x,
              top: y,
              width: p.size,
              height: p.size,
              borderRadius: "50%",
              backgroundColor: p.hue,
              opacity,
              boxShadow: `0 0 ${p.size * 2}px ${p.hue}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const HookScene: React.FC<{ title: string; hook: string }> = ({ title, hook }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeScale = spring({ frame, fps, config: { damping: 12, stiffness: 180 } });
  const words = hook.split(" ").filter(Boolean);
  const lineW = interpolate(frame, [8, 28], [0, 560], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: "0 76px",
        fontFamily: FONT_STACK,
      }}
    >
      {/* Top Glowing Badge */}
      <div
        style={{
          transform: `scale(${badgeScale})`,
          padding: "14px 34px",
          borderRadius: 999,
          background: "linear-gradient(90deg, rgba(6,182,212,0.28), rgba(139,92,246,0.28))",
          border: "2px solid rgba(56,189,248,0.65)",
          boxShadow: "0 0 36px rgba(6,182,212,0.35)",
          marginBottom: 44,
        }}
      >
        <span
          style={{
            color: "#38bdf8",
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
          }}
        >
          {title.slice(0, 34)}
        </span>
      </div>

      {/* Word-by-word Kinetic Headline */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "16px 20px",
          textAlign: "center",
          maxWidth: 920,
        }}
      >
        {words.map((word, idx) => {
          const s = spring({
            frame: Math.max(0, frame - idx * 3),
            fps,
            config: { damping: 13, stiffness: 200 },
          });
          const isAccent = idx < 2 || idx === words.length - 1;
          return (
            <span
              key={idx}
              style={{
                display: "inline-block",
                fontSize: words.length > 9 ? 74 : 88,
                fontWeight: 900,
                lineHeight: 1.12,
                color: isAccent ? "#facc15" : "#ffffff",
                textShadow: "0 10px 30px rgba(0,0,0,0.85)",
                transform: `translateY(${(1 - s) * 60}px) scale(${0.7 + s * 0.3})`,
                opacity: s,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      {/* Animated Glowing Accent Line */}
      <div
        style={{
          marginTop: 48,
          height: 8,
          width: lineW,
          borderRadius: 999,
          background: "linear-gradient(90deg, #06b6d4, #a855f7, #facc15)",
          boxShadow: "0 0 24px rgba(56,189,248,0.7)",
        }}
      />
    </AbsoluteFill>
  );
};

const PointsScene: React.FC<{ title: string; points: string[] }> = ({ title, points }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const headerOpacity = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const framesPerPoint = Math.max(20, Math.floor(durationInFrames / Math.max(1, points.length)));

  return (
    <AbsoluteFill
      style={{
        padding: "210px 68px 260px",
        justifyContent: "center",
        fontFamily: FONT_STACK,
      }}
    >
      <div style={{ opacity: headerOpacity, marginBottom: 42, textAlign: "center" }}>
        <span
          style={{
            color: "#38bdf8",
            fontSize: 28,
            fontWeight: 800,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
          }}
        >
          {title}
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        {points.map((point, idx) => {
          const appearAt = idx * Math.min(28, Math.floor(framesPerPoint * 0.55));
          const s = spring({
            frame: Math.max(0, frame - appearAt),
            fps,
            config: { damping: 14, stiffness: 150 },
          });
          const isActive = frame >= idx * framesPerPoint && frame < (idx + 1) * framesPerPoint;

          return (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 28,
                padding: "32px 34px",
                borderRadius: 28,
                background: isActive
                  ? "linear-gradient(135deg, rgba(14,116,144,0.45), rgba(30,41,59,0.88))"
                  : "rgba(15, 23, 42, 0.72)",
                border: isActive
                  ? "2.5px solid rgba(56,189,248,0.9)"
                  : "1.5px solid rgba(148,163,184,0.22)",
                boxShadow: isActive
                  ? "0 20px 50px rgba(6,182,212,0.28)"
                  : "0 12px 30px rgba(0,0,0,0.45)",
                transform: `translateY(${(1 - s) * 80}px) scale(${isActive ? 1.02 : 0.98})`,
                opacity: s,
              }}
            >
              <div
                style={{
                  minWidth: 78,
                  height: 78,
                  borderRadius: 22,
                  background: isActive
                    ? "linear-gradient(135deg, #22d3ee, #8b5cf6)"
                    : "rgba(56,189,248,0.16)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 34,
                  fontWeight: 900,
                  color: isActive ? "#050814" : "#38bdf8",
                  boxShadow: isActive ? "0 0 24px rgba(34,211,238,0.55)" : "none",
                }}
              >
                {String(idx + 1).padStart(2, "0")}
              </div>
              <div
                style={{
                  fontSize: points.length >= 4 ? 36 : 42,
                  fontWeight: 700,
                  lineHeight: 1.28,
                  color: "#f8fafc",
                }}
              >
                {point}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const CtaScene: React.FC<{ cta: string; brandLabel: string }> = ({ cta, brandLabel }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({ frame, fps, config: { damping: 12, stiffness: 160 } });
  const pulse = 1 + Math.sin(frame / 4) * 0.04;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        padding: "0 72px",
        fontFamily: FONT_STACK,
      }}
    >
      <div
        style={{
          width: "100%",
          padding: "64px 48px",
          borderRadius: 40,
          background: "linear-gradient(155deg, rgba(15,23,42,0.92), rgba(30,27,75,0.88))",
          border: "2.5px solid rgba(168,85,247,0.7)",
          boxShadow: "0 30px 80px rgba(139,92,246,0.35)",
          textAlign: "center",
          transform: `scale(${0.8 + cardSpring * 0.2})`,
          opacity: cardSpring,
        }}
      >
        <div
          style={{
            fontSize: 58,
            fontWeight: 900,
            lineHeight: 1.22,
            color: "#ffffff",
            marginBottom: 46,
          }}
        >
          {cta}
        </div>
        <div
          style={{
            display: "inline-block",
            transform: `scale(${pulse})`,
            padding: "24px 56px",
            borderRadius: 999,
            background: "linear-gradient(90deg, #06b6d4, #8b5cf6)",
            boxShadow: "0 14px 40px rgba(6,182,212,0.5)",
            color: "#ffffff",
            fontSize: 34,
            fontWeight: 900,
            letterSpacing: "0.08em",
          }}
        >
          SAVE &amp; FOLLOW
        </div>
        <div
          style={{
            marginTop: 36,
            fontSize: 24,
            fontWeight: 700,
            color: "#94a3b8",
            letterSpacing: "0.18em",
          }}
        >
          {brandLabel}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const StudioHud: React.FC<{ brandLabel: string }> = ({ brandLabel }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(100, (frame / Math.max(1, durationInFrames)) * 100);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", fontFamily: FONT_STACK }}>
      {/* Top Glowing Progress Bar */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 12, background: "rgba(255,255,255,0.12)" }}>
        <div
          style={{
            height: "100%",
            width: `${progress}%`,
            background: "linear-gradient(90deg, #06b6d4, #a855f7, #facc15)",
            boxShadow: "0 0 20px #22d3ee",
          }}
        />
      </div>

      {/* Bottom Animated Audio Equalizer + Brand */}
      <div
        style={{
          position: "absolute",
          bottom: 110,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 52 }}>
          {Array.from({ length: 14 }, (_, i) => {
            const h = 14 + Math.abs(Math.sin(frame * 0.25 + i * 0.7)) * 38;
            return (
              <div
                key={i}
                style={{
                  width: 9,
                  height: h,
                  borderRadius: 99,
                  background: i % 2 === 0 ? "#22d3ee" : "#a855f7",
                  boxShadow: "0 0 12px rgba(34,211,238,0.6)",
                }}
              />
            );
          })}
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.22em",
            color: "rgba(226,232,240,0.65)",
          }}
        >
          {brandLabel}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const TikTokMotionGraphic: React.FC<TikTokMotionProps> = ({
  title,
  hook,
  points,
  cta,
  audioDataUri,
  backgroundDataUri,
  brandLabel = "TERNAK AKUN · AAR GROUP",
}) => {
  const { durationInFrames, fps } = useVideoConfig();

  const hookFrames = Math.min(Math.round(fps * 3), Math.floor(durationInFrames * 0.3));
  const ctaFrames = Math.min(Math.round(fps * 2.8), Math.floor(durationInFrames * 0.25));
  const pointsFrames = Math.max(fps * 2, durationInFrames - hookFrames - ctaFrames);

  return (
    <AbsoluteFill>
      <AnimatedBackground backgroundDataUri={backgroundDataUri} />

      {audioDataUri ? <Audio src={audioDataUri} /> : null}

      <Sequence from={0} durationInFrames={hookFrames}>
        <HookScene title={title} hook={hook} />
      </Sequence>

      <Sequence from={hookFrames} durationInFrames={pointsFrames}>
        <PointsScene title={title} points={points.length > 0 ? points : [hook]} />
      </Sequence>

      <Sequence from={hookFrames + pointsFrames} durationInFrames={ctaFrames}>
        <CtaScene cta={cta} brandLabel={brandLabel} />
      </Sequence>

      <StudioHud brandLabel={brandLabel} />
    </AbsoluteFill>
  );
};
