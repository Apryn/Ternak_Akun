import { describe, it, expect } from "vitest";
import { MockAiContentProvider } from "../index.js";

describe("@ternak-akun/ai-engine", () => {
  it("MockAiContentProvider implements full interface and clearly marks mock responses", async () => {
    const provider = new MockAiContentProvider();

    const topic = await provider.generateTopic({
      nicheName: "Personal Finance",
      pillarName: "Budgeting",
      targetAudience: "Young professionals",
    });
    expect(topic.isMock).toBe(true);
    expect(topic.provider).toBe("mock-ai-provider");

    const script = await provider.generateScript({
      topicTitle: topic.title,
      angle: topic.angle,
      durationSeconds: 30,
      tone: "informative",
    });
    expect(script.isMock).toBe(true);

    const caption = await provider.generateCaption({
      topicTitle: topic.title,
      scriptSummary: script.body,
      nicheName: "Personal Finance",
    });
    expect(caption.isMock).toBe(true);
    expect(caption.hashtags.length).toBeGreaterThan(0);

    const review = await provider.reviewContent({
      script: script.body,
      caption: caption.caption,
    });
    expect(review.isMock).toBe(true);
    expect(review.approved).toBe(true);
  });
});
