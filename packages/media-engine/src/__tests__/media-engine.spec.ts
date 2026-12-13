import { describe, it, expect } from "vitest";
import { MockMediaEngine, MockObjectStorageAdapter } from "../index.js";

describe("@ternak-akun/media-engine", () => {
  it("MockMediaEngine fulfills all interface methods and marks outputs as mocks", async () => {
    const engine = new MockMediaEngine();

    const video = await engine.generateVideo({
      contentPostId: "post-1",
      templateId: "tpl-vertical-clean",
      scriptText: "Sample script text",
      aspectRatio: "9:16",
      targetDurationSeconds: 25,
    });
    expect(video.isMock).toBe(true);
    expect(video.width).toBe(1080);

    const subs = await engine.generateSubtitles({
      scriptText: "Sample script text",
      durationSeconds: 25,
      format: "srt",
    });
    expect(subs.isMock).toBe(true);

    const validation = await engine.validateMedia({ storageKey: video.storageKey });
    expect(validation.valid).toBe(true);
    expect(validation.isMock).toBe(true);
  });

  it("MockObjectStorageAdapter fulfills storage contract", async () => {
    const storage = new MockObjectStorageAdapter();
    const put = await storage.putObject("test/video.mp4", Buffer.from("mock"), "video/mp4");
    expect(put.isMock).toBe(true);
    const signed = await storage.getSignedReadUrl(put.key);
    expect(signed.url).toContain("mock-storage.local");
  });
});
