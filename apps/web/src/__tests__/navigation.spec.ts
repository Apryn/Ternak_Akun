import { describe, it, expect } from "vitest";
import { NAV_ITEMS } from "../lib/navigation";

describe("@ternak-akun/web navigation", () => {
  it("contains all 9 required Sprint 0 dashboard navigation items", () => {
    const labels = NAV_ITEMS.map((item) => item.label);
    expect(labels).toEqual([
      "Overview",
      "Accounts",
      "AI Content Engine",
      "Content Library",
      "Scheduler",
      "Publishing Queue",
      "Analytics",
      "Account Health",
      "Settings",
    ]);
  });
});
