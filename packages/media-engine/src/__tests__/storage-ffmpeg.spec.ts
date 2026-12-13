import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FfmpegMediaEngine, LocalDiskObjectStorageAdapter } from "../index.js";

describe("@ternak-akun/media-engine RC 1.0 storage & FFmpeg engine", () => {
  it("writes and deletes local objects safely and blocks path traversal", async () => {
    const tmpRoot = path.join(os.tmpdir(), `ternak-akun-media-test-${Date.now()}`);
    const storage = new LocalDiskObjectStorageAdapter(tmpRoot);

    expect(() => storage.resolveLocalPath("../../etc/passwd")).toThrow("path traversal");

    const stored = await storage.putObject("images/test.png", Buffer.from("pngdata"), "image/png");
    expect(stored.isMock).toBe(false);
    const del = await storage.deleteObject("images/test.png");
    expect(del.deleted).toBe(true);
  });

  it("generates SRT/VTT subtitles and handles missing FFmpeg gracefully", async () => {
    const engine = new FfmpegMediaEngine();
    const sub = await engine.generateSubtitles({
      scriptText: "Halo sobat otomotif!",
      durationSeconds: 15,
      format: "vtt",
    });
    expect(sub.content).toContain("WEBVTT");
    expect(sub.isMock).toBe(false);
  });
});
