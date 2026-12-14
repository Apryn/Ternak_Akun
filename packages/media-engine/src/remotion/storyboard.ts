import { z } from "zod";
import type {
  CharacterMood,
  CharacterProp,
  StoryBeat,
  StoryEnvironment,
} from "./StoryExplainer.js";
import type { TradingVisualType } from "./TradingVisuals.js";

export const explainerThemeSchema = z.enum([
  "cosmic",
  "vintage_paper",
  "editorial_cream",
  "storm_dark",
  "emerald_terminal",
  "crimson_alert",
]);
export type ExplainerTheme = z.infer<typeof explainerThemeSchema>;

export const visualTypeSchema = z.enum([
  "candlestick_chart",
  "risk_scale",
  "psychology_gauge",
  "equity_curve",
  "shield_checklist",
  "breakout_rocket",
  "bar_comparison",
  "radar_scanner",
  "clock_patience",
  "donut_allocation",
]);

export interface ExplainerScene {
  kicker: string;
  headline: string;
  statValue?: string;
  statLabel?: string;
  subtitle: string;
  narration: string;
  visualType: TradingVisualType;
  leftLabel?: string;
  rightLabel?: string;
}

export interface EditorialStoryboard {
  theme: ExplainerTheme;
  accentColor: string;
  scenes: ExplainerScene[];
}

const rawSceneSchema = z.object({
  kicker: z.string().nullish(),
  headline: z.string().nullish(),
  statValue: z.string().nullish(),
  statLabel: z.string().nullish(),
  subtitle: z.string().nullish(),
  narration: z.string().nullish(),
  visualType: z.string().nullish(),
  leftLabel: z.string().nullish(),
  rightLabel: z.string().nullish(),
});

const rawStoryboardSchema = z.object({
  theme: z.string().nullish(),
  accentColor: z.string().nullish(),
  scenes: z.array(rawSceneSchema).min(2),
});

const ROTATION_VISUALS: TradingVisualType[] = [
  "candlestick_chart",
  "psychology_gauge",
  "risk_scale",
  "breakout_rocket",
  "bar_comparison",
  "radar_scanner",
  "equity_curve",
  "clock_patience",
  "donut_allocation",
  "shield_checklist",
];

const ALL_THEMES: ExplainerTheme[] = [
  "emerald_terminal",
  "storm_dark",
  "editorial_cream",
  "crimson_alert",
  "cosmic",
  "vintage_paper",
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function normalizeVisualType(val: string | null | undefined, idx: number): TradingVisualType {
  const parsed = visualTypeSchema.safeParse(val);
  return parsed.success ? parsed.data : ROTATION_VISUALS[idx % ROTATION_VISUALS.length]!;
}

export async function generateEditorialStoryboard(params: {
  title: string;
  hook?: string;
  scriptText?: string;
  cta?: string;
  geminiApiKey?: string;
}): Promise<EditorialStoryboard> {
  if (params.geminiApiKey) {
    const prompt = [
      `You are a Motion Graphics Director creating a 4-scene Indonesian TikTok educational video (Vox / MotionFormat style).`,
      `Topic: ${params.title}`,
      params.hook ? `Hook: ${params.hook}` : "",
      params.scriptText ? `Context: ${params.scriptText}` : "",
      params.cta ? `CTA: ${params.cta}` : "",
      ``,
      `Keep all trading/finance advice strictly educational (risk management, psychology, chart literacy). NEVER promise guaranteed profits or anti-ban.`,
      `Pick 4 DIFFERENT visualType values across the 4 scenes from: "candlestick_chart", "risk_scale", "psychology_gauge", "equity_curve", "shield_checklist", "breakout_rocket", "bar_comparison", "radar_scanner", "clock_patience", "donut_allocation".`,
      `Choose the most visually fitting theme from: "emerald_terminal", "storm_dark", "editorial_cream", "crimson_alert", "cosmic", "vintage_paper".`,
      `Wrap 1-2 emphasis words in *asterisks* inside headline and subtitle.`,
      `Return ONLY valid JSON:`,
      `{`,
      `  "theme": "emerald_terminal" | "storm_dark" | "editorial_cream" | "crimson_alert" | "cosmic" | "vintage_paper",`,
      `  "accentColor": "#facc15",`,
      `  "scenes": [`,
      `    {`,
      `      "kicker": "EDUKASI TRADING",`,
      `      "headline": "Kenapa 90% trader *gagal* di awal?",`,
      `      "statValue": "90%",`,
      `      "statLabel": "TANPA RISK MANAGEMENT",`,
      `      "subtitle": "Bukan salah indikator, tapi *emosi & risiko*",`,
      `      "narration": "Tahukah kamu kenapa sembilan puluh persen trader pemula gagal di tiga bulan pertama?",`,
      `      "visualType": "psychology_gauge",`,
      `      "leftLabel": "DISIPLIN",`,
      `      "rightLabel": "FOMO"`,
      `    }`,
      `  ]`,
      `}`,
    ]
      .filter(Boolean)
      .join("\n");

    const candidateModels = Array.from(
      new Set([
        process.env.GEMINI_MODEL || "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-flash-latest",
      ]),
    );

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18_000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(params.geminiApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.75,
                responseMimeType: "application/json",
                ...(model.includes("2.5-flash")
                  ? { thinkingConfig: { thinkingBudget: 0 } }
                  : {}),
              },
            }),
            signal: controller.signal,
          },
        );
        clearTimeout(timer);
        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = rawStoryboardSchema.parse(JSON.parse(rawText));
            const themeRes = explainerThemeSchema.safeParse(parsed.theme);
            const accent =
              parsed.accentColor && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor)
                ? parsed.accentColor
                : "#facc15";
            return {
              theme: themeRes.success ? themeRes.data : "storm_dark",
              accentColor: accent,
              scenes: parsed.scenes.slice(0, 4).map((s, idx) => ({
                kicker: (s.kicker || "EDUKASI TRADING").slice(0, 45),
                headline: (s.headline || params.title).slice(0, 110),
                statValue: s.statValue ? s.statValue.slice(0, 24) : undefined,
                statLabel: s.statLabel ? s.statLabel.slice(0, 45) : undefined,
                subtitle: (s.subtitle || params.title).slice(0, 100),
                narration: (s.narration || s.headline || params.title).slice(0, 240),
                visualType: normalizeVisualType(s.visualType, idx),
                leftLabel: s.leftLabel ? s.leftLabel.slice(0, 20) : undefined,
                rightLabel: s.rightLabel ? s.rightLabel.slice(0, 20) : undefined,
              })),
            };
          }
        }
      } catch {
        clearTimeout(timer);
      }
    }
  }

  // Rich 4-scene dynamic fallback — rotates theme & 4 distinct visuals per topic hash so videos never look identical!
  const seed = hashString(params.title + (params.hook ?? ""));
  const chosenTheme = ALL_THEMES[seed % ALL_THEMES.length]!;
  const v0 = ROTATION_VISUALS[seed % ROTATION_VISUALS.length]!;
  const v1 = ROTATION_VISUALS[(seed + 2) % ROTATION_VISUALS.length]!;
  const v2 = ROTATION_VISUALS[(seed + 5) % ROTATION_VISUALS.length]!;
  const v3 = ROTATION_VISUALS[(seed + 7) % ROTATION_VISUALS.length]!;
  const hook = params.hook || params.title;
  const cta = params.cta || "Save & Follow untuk edukasi trading disiplin tiap hari!";
  return {
    theme: chosenTheme,
    accentColor: chosenTheme === "emerald_terminal" ? "#34d399" : chosenTheme === "crimson_alert" ? "#fb7185" : "#facc15",
    scenes: [
      {
        kicker: "EDUKASI TRADING",
        headline: `*${params.title.slice(0, 60)}*`,
        statValue: "90%",
        statLabel: "ABAIKAN MANAJEMEN RISIKO",
        subtitle: "Pahami *psikologi & struktur* sebelum entry",
        narration: hook,
        visualType: v0,
        leftLabel: "DISIPLIN",
        rightLabel: "FOMO",
      },
      {
        kicker: "ANALISA CHART",
        headline: "Baca *struktur pasar* dengan tenang",
        statValue: "1 : 2",
        statLabel: "RISK REWARD IDEAL",
        subtitle: "Tunggu *konfirmasi area kunci*, bukan menebak",
        narration: "Selalu tandai area support dan resistance sebelum mengambil keputusan di pasar.",
        visualType: v1,
        leftLabel: "SUPPORT ZONE",
        rightLabel: "RESISTANCE",
      },
      {
        kicker: "MANAJEMEN MODAL",
        headline: "Batasi risiko maksimal *1% - 2%*",
        statValue: "1% - 2%",
        statLabel: "PER TRANSAKSI",
        subtitle: "Modal aman = *kesempatan belajar* lebih panjang",
        narration: "Batasi risiko maksimal satu sampai dua persen per transaksi agar akun tetap sehat.",
        visualType: v2,
        leftLabel: "RISIKO 1%",
        rightLabel: "REWARD 2%+",
      },
      {
        kicker: "DISIPLIN JANGKA PANJANG",
        headline: "Konsisten lebih kuat dari *untung sesaat*",
        statValue: "STOP LOSS",
        statLabel: "WAJIB DIPASANG",
        subtitle: "*Save & Follow* untuk edukasi harian",
        narration: cta,
        visualType: v3,
        leftLabel: "DISIPLIN PLAN",
        rightLabel: "OVERTRADING",
      },
    ],
  };
}

export interface StoryStoryboard {
  episodeLabel: string;
  beats: StoryBeat[];
}

const rawStoryBeatSchema = z.object({
  environment: z.string().nullish(),
  mood: z.string().nullish(),
  prop: z.string().nullish(),
  narration: z.string().nullish(),
  cameraZoom: z.string().nullish(),
});

const rawStorySchema = z.object({
  episodeLabel: z.string().nullish(),
  hoodieColor: z.string().nullish(),
  beats: z.array(rawStoryBeatSchema).min(3),
});

const VALID_ENVS: StoryEnvironment[] = [
  "rainy_street",
  "coffee_shop",
  "sunny_office",
  "rooftop_sunset",
  "trading_desk",
  "midnight_bedroom",
];
const VALID_MOODS: CharacterMood[] = ["stressed", "shocked", "sad", "thinking", "happy"];
const VALID_PROPS: CharacterProp[] = ["phone_red", "phone_green", "coffee", "laptop", "none"];
const HOODIE_PALETTE = ["#94a3b8", "#38bdf8", "#a855f7", "#34d399", "#f97316", "#f43f5e"];
const CHARACTER_NAMES = ["Raka", "Sari", "Budi", "Dimas", "Nadia", "Fajar", "Tania", "Andi"];
const OPENING_SCENARIOS: Array<{ env: StoryEnvironment; desc: string }> = [
  { env: "rainy_street", desc: "sore hujan deras di halte bus sepulang kerja" },
  { env: "coffee_shop", desc: "siang hari di kedai kopi sambil membuka HP" },
  { env: "sunny_office", desc: "jam istirahat siang di kantor dekat jendela" },
  { env: "rooftop_sunset", desc: "sore senja di rooftop kota sambil mengevaluasi hari" },
  { env: "trading_desk", desc: "pagi hari di depan meja monitor sebelum sesi market buka" },
  { env: "midnight_bedroom", desc: "larut malam di kamar kos menatap layar HP" },
];

export async function generateStoryStoryboard(params: {
  title: string;
  hook?: string;
  scriptText?: string;
  cta?: string;
  geminiApiKey?: string;
}): Promise<StoryStoryboard> {
  const seed = hashString(params.title + Math.floor(Date.now() / 1000).toString());
  const defaultHoodie = HOODIE_PALETTE[seed % HOODIE_PALETTE.length]!;
  const hasGlasses = seed % 2 === 1;
  const protagonist = CHARACTER_NAMES[seed % CHARACTER_NAMES.length]!;
  const opening = OPENING_SCENARIOS[seed % OPENING_SCENARIOS.length]!;
  const episodeNum = String((seed % 24) + 1).padStart(2, "0");

  if (params.geminiApiKey) {
    const prompt = [
      `Kamu adalah penulis skrip cerita pendek viral TikTok Indonesia bergaya "Bull Clips555" (karakter animasi berekspresi yang bercerita sampai akhir agar penonton tidak skip).`,
      `Topik / Pesan Edukasi: ${params.title}`,
      params.scriptText ? `Konteks: ${params.scriptText}` : "",
      `Tokoh utama WAJIB bernama: ${protagonist}.`,
      `Adegan 1 WAJIB dimulai dengan latar "${opening.env}" (${opening.desc}) — JANGAN gunakan klise "jam dua malam di kamar kos" kecuali latarnya memang midnight_bedroom!`,
      ``,
      `Buat CERITA PENDEK 5 ADEGAN (beats) dalam Bahasa Indonesia sehari-hari yang natural, unik, dan relate dengan trader Indonesia:`,
      `1. Adegan 1 (Hook kuat & situasi awal di ${opening.desc}): langsung masuk cerita dengan konflik menarik.`,
      `2. Adegan 2 (Kesalahan / konflik): kesalahan umum yang bikin penonton merasa "gue banget".`,
      `3. Adegan 3 (Titik balik emosional): momen sadar akibat keputusan terburu-buru.`,
      `4. Adegan 4 (Perubahan & pelajaran edukatif nyata): solusi disiplin & manajemen risiko (tanpa janji pasti profit!).`,
      `5. Adegan 5 (Penutup berkesan + pancingan episode berikutnya): kalimat tajam yang bikin orang follow.`,
      ``,
      `Pilih untuk tiap adegan (variasikan antar adegan agar tidak monoton!):`,
      `- environment: "rainy_street" | "coffee_shop" | "sunny_office" | "rooftop_sunset" | "trading_desk" | "midnight_bedroom"`,
      `- mood: "stressed" | "shocked" | "sad" | "thinking" | "happy"`,
      `- prop: "phone_red" | "phone_green" | "coffee" | "none"`,
      `- cameraZoom: "in" | "out" | "pan"`,
      `- narration: 12-22 kata Bahasa Indonesia lisan yang mengalir enak dibacakan voiceover.`,
      ``,
      `Return ONLY valid JSON:`,
      `{ "episodeLabel": "EPISODE ${episodeNum}", "hoodieColor": "${defaultHoodie}", "beats": [ { "environment": "${opening.env}", "mood": "...", "prop": "...", "cameraZoom": "...", "narration": "..." } ] }`,
    ]
      .filter(Boolean)
      .join("\n");

    const candidateModels = Array.from(
      new Set(["gemini-2.5-flash-lite", process.env.GEMINI_MODEL || "gemini-2.5-flash", "gemini-flash-latest"]),
    );

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20_000);
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(params.geminiApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.85,
                responseMimeType: "application/json",
                ...(model.includes("2.5-flash")
                  ? { thinkingConfig: { thinkingBudget: 0 } }
                  : {}),
              },
            }),
            signal: controller.signal,
          },
        );
        clearTimeout(timer);
        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = rawStorySchema.parse(JSON.parse(rawText));
            const hoodie =
              parsed.hoodieColor && /^#[0-9a-fA-F]{6}$/.test(parsed.hoodieColor)
                ? parsed.hoodieColor
                : defaultHoodie;
            return {
              episodeLabel: (parsed.episodeLabel || `EPISODE ${episodeNum}`).slice(0, 24).toUpperCase(),
              beats: parsed.beats.slice(0, 5).map((b, idx) => ({
                episodeTag: `PART ${idx + 1}`,
                environment: VALID_ENVS.includes(b.environment as StoryEnvironment)
                  ? (b.environment as StoryEnvironment)
                  : VALID_ENVS[idx % VALID_ENVS.length]!,
                mood: VALID_MOODS.includes(b.mood as CharacterMood)
                  ? (b.mood as CharacterMood)
                  : VALID_MOODS[idx % VALID_MOODS.length]!,
                prop: VALID_PROPS.includes(b.prop as CharacterProp)
                  ? (b.prop as CharacterProp)
                  : VALID_PROPS[idx % VALID_PROPS.length]!,
                hoodieColor: hoodie,
                hasGlasses,
                cameraZoom:
                  b.cameraZoom === "in" || b.cameraZoom === "out" || b.cameraZoom === "pan"
                    ? b.cameraZoom
                    : idx % 2 === 0
                      ? "in"
                      : "out",
                narration: (b.narration || params.title).slice(0, 220),
              })),
            };
          }
        }
      } catch {
        clearTimeout(timer);
      }
    }
  }

  // Fallback 5-beat relatable Indonesian trading story (varied opening per topic)
  return {
    episodeLabel: `EPISODE ${episodeNum}`,
    beats: [
      {
        episodeTag: "PART 1",
        environment: opening.env,
        mood: "stressed",
        prop: "phone_red",
        hoodieColor: defaultHoodie,
        hasGlasses,
        cameraZoom: "in",
        narration: `Saat ${opening.desc}, ${protagonist} menatap layar HP-nya sambil memikirkan ${params.title}.`,
      },
      {
        episodeTag: "PART 2",
        environment: VALID_ENVS[(seed + 1) % VALID_ENVS.length]!,
        mood: "shocked",
        prop: "phone_red",
        hoodieColor: defaultHoodie,
        hasGlasses,
        cameraZoom: "pan",
        narration: "Bukannya berhenti saat rugi, dia malah ikut emosi dan masuk posisi tanpa rencana.",
      },
      {
        episodeTag: "PART 3",
        environment: "rainy_street",
        mood: "sad",
        prop: "phone_red",
        hoodieColor: defaultHoodie,
        hasGlasses,
        cameraZoom: "out",
        narration: "Di bawah hujan deras di halte, dia sadar modalnya tergerus karena FOMO.",
      },
      {
        episodeTag: "PART 4",
        environment: "coffee_shop",
        mood: "thinking",
        prop: "coffee",
        hoodieColor: defaultHoodie,
        hasGlasses,
        cameraZoom: "in",
        narration: "Sejak hari itu dia mulai mencatat jurnal, membatasi risiko, dan menunggu konfirmasi tenang.",
      },
      {
        episodeTag: "PART 5",
        environment: "rooftop_sunset",
        mood: "happy",
        prop: "phone_green",
        hoodieColor: defaultHoodie,
        hasGlasses,
        cameraZoom: "out",
        narration: "Ternyata bertahan jauh lebih penting daripada cepat kaya. Mau lanjut episode berikutnya?",
      },
    ],
  };
}
