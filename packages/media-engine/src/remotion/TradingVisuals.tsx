import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export type TradingVisualType =
  | "candlestick_chart"
  | "risk_scale"
  | "psychology_gauge"
  | "equity_curve"
  | "shield_checklist"
  | "breakout_rocket"
  | "bar_comparison"
  | "radar_scanner"
  | "clock_patience"
  | "donut_allocation";

interface VisualProps {
  visualType: TradingVisualType;
  accentColor: string;
  leftLabel?: string;
  rightLabel?: string;
  statValue?: string;
}

const CANDLES = [
  { x: 65, open: 380, close: 320, high: 295, low: 410, up: true },
  { x: 125, open: 320, close: 355, high: 305, low: 385, up: false },
  { x: 185, open: 355, close: 280, high: 260, low: 375, up: true },
  { x: 245, open: 280, close: 225, high: 205, low: 300, up: true },
  { x: 305, open: 225, close: 265, high: 210, low: 290, up: false },
  { x: 365, open: 265, close: 185, high: 165, low: 280, up: true },
  { x: 425, open: 185, close: 135, high: 110, low: 205, up: true },
  { x: 485, open: 135, close: 165, high: 120, low: 190, up: false },
  { x: 545, open: 165, close: 95, high: 72, low: 180, up: true },
];

const CandlestickScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "SUPPORT ZONE",
  rightLabel = "RESISTANCE",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lineProgress = interpolate(frame, [10, 65], [900, 0], { extrapolateRight: "clamp" });
  const zoneOpacity = interpolate(frame, [15, 35], [0, 1], { extrapolateRight: "clamp" });

  return (
    <svg viewBox="0 0 640 520" width="100%" height="100%">
      <defs>
        <linearGradient id="resGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="supGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      {/* Chart grid lines */}
      {[90, 180, 270, 360, 440].map((y) => (
        <line key={y} x1="25" y1={y} x2="615" y2={y} stroke="rgba(148,163,184,0.16)" strokeWidth="1.5" />
      ))}

      {/* Resistance & Support glowing bands */}
      <g opacity={zoneOpacity}>
        <rect x="25" y="70" width="590" height="44" rx="8" fill="url(#resGrad)" />
        <line x1="25" y1="92" x2="615" y2="92" stroke="#f87171" strokeWidth="2.5" strokeDasharray="10 8" />
        <text x="42" y="60" fill="#fca5a5" fontSize="18" fontWeight="800" letterSpacing="2">
          {rightLabel.toUpperCase()}
        </text>

        <rect x="25" y="365" width="590" height="48" rx="8" fill="url(#supGrad)" />
        <line x1="25" y1="388" x2="615" y2="388" stroke="#4ade80" strokeWidth="2.5" strokeDasharray="10 8" />
        <text x="42" y="438" fill="#86efac" fontSize="18" fontWeight="800" letterSpacing="2">
          {leftLabel.toUpperCase()}
        </text>
      </g>

      {/* Animated Candlesticks growing one-by-one */}
      {CANDLES.map((c, idx) => {
        const s = spring({
          frame: Math.max(0, frame - idx * 5),
          fps,
          config: { damping: 12, stiffness: 180 },
        });
        const top = Math.min(c.open, c.close);
        const h = Math.max(12, Math.abs(c.close - c.open)) * s;
        const fill = c.up ? "#22c55e" : "#ef4444";
        return (
          <g key={idx} opacity={s}>
            <line
              x1={c.x}
              y1={c.high}
              x2={c.x}
              y2={c.high + (c.low - c.high) * s}
              stroke={fill}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect
              x={c.x - 16}
              y={top}
              width="32"
              height={h}
              rx="5"
              fill={fill}
              stroke="rgba(255,255,255,0.25)"
              strokeWidth="1.5"
            />
          </g>
        );
      })}

      {/* Animated Trendline / Moving Average drawing across candles */}
      <path
        d="M 55 370 Q 170 330 250 255 T 430 165 T 575 88"
        fill="none"
        stroke={accentColor}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="900"
        strokeDashoffset={lineProgress}
      />
      <circle
        cx="545"
        cy="95"
        r={10 + Math.sin(frame / 5) * 4}
        fill={accentColor}
        opacity={frame > 42 ? 0.95 : 0}
      />
    </svg>
  );
};

const RiskScaleScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "RISIKO 1%",
  rightLabel = "REWARD 2%+",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const tiltSpring = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 10, stiffness: 90 } });
  const angle = interpolate(tiltSpring, [0, 1], [14, -10]) + Math.sin(frame / 18) * 2;

  return (
    <svg viewBox="0 0 640 520" width="100%" height="100%">
      {/* Pedestal */}
      <rect x="295" y="190" width="50" height="230" rx="12" fill="#334155" />
      <rect x="190" y="410" width="260" height="32" rx="14" fill="#475569" />
      <circle cx="320" cy="195" r="24" fill={accentColor} />

      {/* Rotating Balance Beam */}
      <g transform={`rotate(${angle}, 320, 195)`}>
        <rect x="95" y="185" width="450" height="20" rx="10" fill="#e2e8f0" />

        {/* Left Pan (Risk - Red) */}
        <line x1="135" y1="205" x2="105" y2="310" stroke="#94a3b8" strokeWidth="4" />
        <line x1="135" y1="205" x2="165" y2="310" stroke="#94a3b8" strokeWidth="4" />
        <rect x="75" y="305" width="120" height="18" rx="9" fill="#ef4444" />
        <rect x="95" y="255" width="80" height="48" rx="12" fill="#dc2626" stroke="#fca5a5" strokeWidth="3" />
        <text x="135" y="286" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">
          1R
        </text>
        <text x="135" y="352" textAnchor="middle" fill="#fca5a5" fontSize="18" fontWeight="800">
          {leftLabel.slice(0, 14).toUpperCase()}
        </text>

        {/* Right Pan (Reward - Green/Gold) */}
        <line x1="505" y1="205" x2="475" y2="310" stroke="#94a3b8" strokeWidth="4" />
        <line x1="505" y1="205" x2="535" y2="310" stroke="#94a3b8" strokeWidth="4" />
        <rect x="445" y="305" width="120" height="18" rx="9" fill="#22c55e" />
        <rect x="458" y="218" width="94" height="85" rx="14" fill="#16a34a" stroke="#86efac" strokeWidth="3" />
        <text x="505" y="270" textAnchor="middle" fill="#ffffff" fontSize="30" fontWeight="900">
          2R+
        </text>
        <text x="505" y="352" textAnchor="middle" fill="#86efac" fontSize="18" fontWeight="800">
          {rightLabel.slice(0, 14).toUpperCase()}
        </text>
      </g>
    </svg>
  );
};

const PsychologyGaugeScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "DISIPLIN",
  rightLabel = "FOMO / PANIK",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const needleSpring = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 9, stiffness: 80 } });
  const needleAngle = interpolate(needleSpring, [0, 1], [-75, 58]) + Math.sin(frame / 10) * 6;

  return (
    <svg viewBox="0 0 640 500" width="100%" height="100%">
      {/* Gauge Arcs: Green -> Yellow -> Red */}
      <path d="M 100 360 A 220 220 0 0 1 245 153" fill="none" stroke="#22c55e" strokeWidth="36" strokeLinecap="round" />
      <path d="M 265 147 A 220 220 0 0 1 375 147" fill="none" stroke="#facc15" strokeWidth="36" strokeLinecap="round" />
      <path d="M 395 153 A 220 220 0 0 1 540 360" fill="none" stroke="#ef4444" strokeWidth="36" strokeLinecap="round" />

      {/* Animated Needle */}
      <g transform={`rotate(${needleAngle}, 320, 360)`}>
        <polygon points="310,360 330,360 323,165 317,165" fill="#ffffff" />
        <circle cx="320" cy="360" r="28" fill={accentColor} stroke="#0f172a" strokeWidth="6" />
      </g>

      {/* Labels */}
      <text x="115" y="425" textAnchor="middle" fill="#86efac" fontSize="22" fontWeight="800">
        {leftLabel.slice(0, 14).toUpperCase()}
      </text>
      <text x="520" y="425" textAnchor="middle" fill="#fca5a5" fontSize="22" fontWeight="800">
        {rightLabel.slice(0, 14).toUpperCase()}
      </text>
    </svg>
  );
};

const EquityCurveScene: React.FC<{ leftLabel?: string; rightLabel?: string }> = ({
  leftLabel = "DISIPLIN PLAN",
  rightLabel = "ASAL ENTRY",
}) => {
  const frame = useCurrentFrame();
  const drawOffset = interpolate(frame, [5, 70], [800, 0], { extrapolateRight: "clamp" });

  return (
    <svg viewBox="0 0 640 500" width="100%" height="100%">
      {[90, 180, 270, 360, 440].map((y) => (
        <line key={y} x1="40" y1={y} x2="600" y2={y} stroke="rgba(148,163,184,0.16)" strokeWidth="1.5" />
      ))}
      <line x1="40" y1="60" x2="40" y2="440" stroke="#64748b" strokeWidth="3" />
      <line x1="40" y1="440" x2="600" y2="440" stroke="#64748b" strokeWidth="3" />

      {/* Steady Green Discipline Curve */}
      <path
        d="M 50 380 L 130 355 L 210 330 L 290 290 L 370 250 L 460 190 L 580 105"
        fill="none"
        stroke="#22c55e"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="800"
        strokeDashoffset={drawOffset}
      />
      {/* Volatile Red FOMO Crash Curve */}
      <path
        d="M 50 380 L 130 240 L 210 340 L 290 200 L 370 390 L 460 350 L 580 430"
        fill="none"
        stroke="#ef4444"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="800"
        strokeDashoffset={drawOffset}
      />

      {/* Legend Pills */}
      <g opacity={interpolate(frame, [20, 35], [0, 1], { extrapolateRight: "clamp" })}>
        <circle cx="80" cy="70" r="9" fill="#22c55e" />
        <text x="100" y="78" fill="#86efac" fontSize="22" fontWeight="800">
          {leftLabel.slice(0, 18).toUpperCase()}
        </text>
        <circle cx="370" cy="70" r="9" fill="#ef4444" />
        <text x="390" y="78" fill="#fca5a5" fontSize="22" fontWeight="800">
          {rightLabel.slice(0, 18).toUpperCase()}
        </text>
      </g>
    </svg>
  );
};

const ShieldChecklistScene: React.FC<{ accentColor: string; statValue?: string }> = ({
  accentColor,
  statValue = "STOP LOSS",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const shieldSpring = spring({ frame, fps, config: { damping: 11, stiffness: 150 } });
  const checkDraw = interpolate(frame, [14, 34], [180, 0], { extrapolateRight: "clamp" });
  const ringPulse = 1 + Math.sin(frame / 10) * 0.06;

  return (
    <svg viewBox="0 0 600 540" width="100%" height="100%">
      <circle
        cx="300"
        cy="260"
        r={210 * ringPulse}
        fill="none"
        stroke={accentColor}
        strokeWidth="3"
        strokeDasharray="14 12"
        opacity="0.45"
      />
      <g transform={`translate(300 260) scale(${shieldSpring}) translate(-300 -260)`}>
        <path
          d="M 300 70 L 455 130 V 265 C 455 365 385 435 300 475 C 215 435 145 365 145 265 V 130 Z"
          fill="#0f172a"
          stroke={accentColor}
          strokeWidth="10"
        />
        <path
          d="M 235 268 L 282 318 L 378 212"
          fill="none"
          stroke="#22c55e"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="180"
          strokeDashoffset={checkDraw}
        />
        <text x="300" y="400" textAnchor="middle" fill={accentColor} fontSize="26" fontWeight="900" letterSpacing="3">
          {statValue.slice(0, 16).toUpperCase()}
        </text>
      </g>
    </svg>
  );
};

const BreakoutRocketScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "KONSOLIDASI",
  rightLabel = "BREAKOUT",
}) => {
  const frame = useCurrentFrame();
  const pathOffset = interpolate(frame, [6, 60], [750, 0], { extrapolateRight: "clamp" });
  const pulse = 1 + Math.sin(frame / 6) * 0.14;

  return (
    <svg viewBox="0 0 640 500" width="100%" height="100%">
      {/* Triangle consolidation zone */}
      <polygon points="50,210 340,260 50,360" fill="rgba(56,189,248,0.12)" />
      <line x1="50" y1="210" x2="360" y2="262" stroke="#38bdf8" strokeWidth="3" strokeDasharray="10 8" />
      <line x1="50" y1="360" x2="360" y2="262" stroke="#38bdf8" strokeWidth="3" strokeDasharray="10 8" />

      {/* Price bouncing inside triangle then breaking out sharply */}
      <path
        d="M 65 335 L 135 232 L 200 315 L 265 250 L 325 275 L 380 230 L 455 155 L 555 75"
        fill="none"
        stroke="#22c55e"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="750"
        strokeDashoffset={pathOffset}
      />

      {/* Glowing Breakout Beacon */}
      <g opacity={frame > 32 ? 1 : 0}>
        <circle cx="380" cy="230" r={16 * pulse} fill={accentColor} opacity="0.35" />
        <circle cx="380" cy="230" r="9" fill={accentColor} />
        <circle cx="555" cy="75" r={18 * pulse} fill="#22c55e" opacity="0.35" />
        <circle cx="555" cy="75" r="10" fill="#4ade80" />
      </g>

      <text x="80" y="405" fill="#94a3b8" fontSize="20" fontWeight="800" letterSpacing="2">
        {leftLabel.slice(0, 16).toUpperCase()}
      </text>
      <text x="410" y="125" fill="#86efac" fontSize="24" fontWeight="900" letterSpacing="2">
        {rightLabel.slice(0, 14).toUpperCase()}
      </text>
    </svg>
  );
};

const BarComparisonScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "TANPA PLAN",
  rightLabel = "PAKE PLAN",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const b1 = spring({ frame: Math.max(0, frame - 5), fps, config: { damping: 12, stiffness: 120 } });
  const b2 = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 12, stiffness: 120 } });
  const b3 = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 12, stiffness: 120 } });

  const h1 = 110 * b1;
  const h2 = 220 * b2;
  const h3 = 330 * b3;

  return (
    <svg viewBox="0 0 640 500" width="100%" height="100%">
      <line x1="60" y1="410" x2="580" y2="410" stroke="#64748b" strokeWidth="4" />

      <rect x="105" y={410 - h1} width="105" height={h1} rx="14" fill="#ef4444" />
      <text x="157" y={395 - h1} textAnchor="middle" fill="#fca5a5" fontSize="26" fontWeight="900">
        -35%
      </text>
      <text x="157" y="450" textAnchor="middle" fill="#cbd5e1" fontSize="18" fontWeight="800">
        {leftLabel.slice(0, 12).toUpperCase()}
      </text>

      <rect x="268" y={410 - h2} width="105" height={h2} rx="14" fill={accentColor} />
      <text x="320" y={395 - h2} textAnchor="middle" fill={accentColor} fontSize="26" fontWeight="900">
        1:1
      </text>
      <text x="320" y="450" textAnchor="middle" fill="#cbd5e1" fontSize="18" fontWeight="800">
        NETRAL
      </text>

      <rect x="430" y={410 - h3} width="105" height={h3} rx="14" fill="#22c55e" />
      <text x="482" y={395 - h3} textAnchor="middle" fill="#86efac" fontSize="28" fontWeight="900">
        1:3+
      </text>
      <text x="482" y="450" textAnchor="middle" fill="#86efac" fontSize="18" fontWeight="800">
        {rightLabel.slice(0, 12).toUpperCase()}
      </text>
    </svg>
  );
};

const RadarScannerScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "TREND",
  rightLabel = "VOLUME",
}) => {
  const frame = useCurrentFrame();
  const sweepAngle = (frame * 5.5) % 360;

  return (
    <svg viewBox="0 0 600 540" width="100%" height="100%">
      {[75, 145, 215].map((r) => (
        <circle key={r} cx="300" cy="270" r={r} fill="none" stroke="rgba(56,189,248,0.28)" strokeWidth="2.5" />
      ))}
      <line x1="85" y1="270" x2="515" y2="270" stroke="rgba(56,189,248,0.2)" strokeWidth="2" />
      <line x1="300" y1="55" x2="300" y2="485" stroke="rgba(56,189,248,0.2)" strokeWidth="2" />

      {/* Rotating Radar Sweep */}
      <g transform={`rotate(${sweepAngle}, 300, 270)`}>
        <path d="M 300 270 L 300 55 A 215 215 0 0 1 465 132 Z" fill={accentColor} opacity="0.22" />
        <line x1="300" y1="270" x2="300" y2="55" stroke={accentColor} strokeWidth="5" />
      </g>

      {/* Pulsing Signal Blips */}
      <circle cx="385" cy="180" r={10 + Math.sin(frame / 4) * 4} fill="#22c55e" />
      <text x="405" y="185" fill="#86efac" fontSize="18" fontWeight="800">
        {leftLabel.slice(0, 12).toUpperCase()}
      </text>
      <circle cx="210" cy="340" r={10 + Math.cos(frame / 5) * 4} fill={accentColor} />
      <text x="120" y="346" fill={accentColor} fontSize="18" fontWeight="800">
        {rightLabel.slice(0, 12).toUpperCase()}
      </text>
      <circle cx="300" cy="270" r="12" fill="#ffffff" />
    </svg>
  );
};

const ClockPatienceScene: React.FC<{ accentColor: string; statValue?: string }> = ({
  accentColor,
  statValue = "SABAR",
}) => {
  const frame = useCurrentFrame();
  const minAngle = frame * 6;
  const hourAngle = frame * 0.8;
  const ringPulse = 1 + Math.sin(frame / 8) * 0.05;

  return (
    <svg viewBox="0 0 600 540" width="100%" height="100%">
      <circle
        cx="300"
        cy="265"
        r={215 * ringPulse}
        fill="none"
        stroke={accentColor}
        strokeWidth="3"
        strokeDasharray="12 12"
        opacity="0.4"
      />
      <circle cx="300" cy="265" r="185" fill="#0f172a" stroke={accentColor} strokeWidth="10" />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="300"
          y1="95"
          x2="300"
          y2="115"
          stroke="#94a3b8"
          strokeWidth="5"
          strokeLinecap="round"
          transform={`rotate(${i * 30}, 300, 265)`}
        />
      ))}
      <line
        x1="300"
        y1="265"
        x2="300"
        y2="165"
        stroke="#ffffff"
        strokeWidth="12"
        strokeLinecap="round"
        transform={`rotate(${hourAngle}, 300, 265)`}
      />
      <line
        x1="300"
        y1="265"
        x2="300"
        y2="125"
        stroke={accentColor}
        strokeWidth="7"
        strokeLinecap="round"
        transform={`rotate(${minAngle}, 300, 265)`}
      />
      <circle cx="300" cy="265" r="16" fill={accentColor} />
      <text x="300" y="495" textAnchor="middle" fill={accentColor} fontSize="24" fontWeight="900" letterSpacing="4">
        {statValue.slice(0, 16).toUpperCase()}
      </text>
    </svg>
  );
};

const DonutAllocationScene: React.FC<{ accentColor: string; leftLabel?: string; rightLabel?: string }> = ({
  accentColor,
  leftLabel = "MODAL AMAN 98%",
  rightLabel = "RISIKO 2%",
}) => {
  const frame = useCurrentFrame();
  const circ = 2 * Math.PI * 165;
  const fillSafe = interpolate(frame, [5, 45], [circ, circ * 0.08], { extrapolateRight: "clamp" });

  return (
    <svg viewBox="0 0 600 540" width="100%" height="100%">
      <circle cx="300" cy="255" r="165" fill="none" stroke="#1e293b" strokeWidth="42" />
      <circle
        cx="300"
        cy="255"
        r="165"
        fill="none"
        stroke="#22c55e"
        strokeWidth="42"
        strokeDasharray={circ}
        strokeDashoffset={fillSafe}
        strokeLinecap="round"
        transform="rotate(-90 300 255)"
      />
      <circle
        cx="300"
        cy="255"
        r="165"
        fill="none"
        stroke="#ef4444"
        strokeWidth="42"
        strokeDasharray={`${circ * 0.06} ${circ}`}
        transform="rotate(-90 300 255)"
      />
      <text x="300" y="250" textAnchor="middle" fill="#ffffff" fontSize="64" fontWeight="900">
        98%
      </text>
      <text x="300" y="292" textAnchor="middle" fill={accentColor} fontSize="22" fontWeight="800" letterSpacing="2">
        {leftLabel.slice(0, 16).toUpperCase()}
      </text>
      <text x="300" y="485" textAnchor="middle" fill="#fca5a5" fontSize="22" fontWeight="800">
        ● {rightLabel.slice(0, 18).toUpperCase()}
      </text>
    </svg>
  );
};

export const TradingVisual: React.FC<VisualProps> = ({
  visualType,
  accentColor,
  leftLabel,
  rightLabel,
  statValue,
}) => {
  switch (visualType) {
    case "candlestick_chart":
      return <CandlestickScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "risk_scale":
      return <RiskScaleScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "psychology_gauge":
      return <PsychologyGaugeScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "equity_curve":
      return <EquityCurveScene leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "breakout_rocket":
      return <BreakoutRocketScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "bar_comparison":
      return <BarComparisonScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "radar_scanner":
      return <RadarScannerScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "clock_patience":
      return <ClockPatienceScene accentColor={accentColor} statValue={statValue} />;
    case "donut_allocation":
      return <DonutAllocationScene accentColor={accentColor} leftLabel={leftLabel} rightLabel={rightLabel} />;
    case "shield_checklist":
    default:
      return <ShieldChecklistScene accentColor={accentColor} statValue={statValue} />;
  }
};
