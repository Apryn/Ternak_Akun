import { describe, expect, it } from "vitest";
import {
  createAiContentProvider,
  evaluatePolicyHeuristics,
  type AiTaskType,
} from "../index.js";

describe("@ternak-akun/ai-engine RC 1.0 10-capability suite", () => {
  const provider = createAiContentProvider(undefined);

  const allTasks: AiTaskType[] = [
    "IDEA",
    "SCRIPT",
    "CAPTION",
    "HOOK",
    "CTA",
    "HASHTAGS",
    "VARIATION",
    "CALENDAR",
    "QUALITY_REVIEW",
    "POLICY_CHECK",
  ];

  it("executes all 10 AI capabilities transparently in mock mode when GEMINI_API_KEY is absent", async () => {
    expect(provider.isMock).toBe(true);
    for (const type of allTasks) {
      const res = await provider.executeTask({
        type,
        nicheName: "Otomotif",
        pillarName: "Perawatan Harian",
        topicTitle: "Tips Ganti Oli",
        scriptText: "Cek kondisi oli motor setiap 2000 km.",
        caption: "Jangan lupa servis berkala!",
      });
      expect(res.isMock).toBe(true);
      expect(res.promptVersion).toBe("v1.0.0");
      expect(res.output.summary.length).toBeGreaterThan(5);
    }
  });

  it("flags unverified anti-ban and fake engagement claims in policy compliance pre-check", () => {
    const risky = evaluatePolicyHeuristics("Cara 100% anti ban dan beli followers cepat!");
    expect(risky.riskLevel).toBe("HIGH");
    expect(risky.flags.length).toBeGreaterThanOrEqual(2);

    const safe = evaluatePolicyHeuristics("Tips rutin merawat mesin motor agar awet.");
    expect(safe.riskLevel).toBe("LOW");
    expect(safe.flags).toEqual([]);
  });
});
