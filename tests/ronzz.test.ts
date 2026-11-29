import { describe, it, expect } from "vitest";
import { allocateOutputPath, outputDir, slugify, utcStamp } from "../src/ronzz/output.js";

describe("slugify", () => {
  it("makes a lowercase ASCII file slug", () => {
    expect(slugify("Bouncing Ball!")).toBe("bouncing-ball");
    expect(slugify("Café -- Évolution")).toBe("cafe-evolution");
    expect(slugify("a/b\\c")).toBe("a-b-c");
  });

  it("cannot escape the output directory", () => {
    expect(slugify("../../etc/passwd")).toBe("etc-passwd");
    expect(slugify("..")).toBe("");
    expect(slugify("   ")).toBe("");
  });
});

describe("utcStamp", () => {
  it("formats a compact UTC stamp", () => {
    expect(utcStamp(new Date("2026-11-29T15:00:00.123Z"))).toBe("20261129T150000Z");
  });
});

describe("allocateOutputPath", () => {
  it("writes inside ANIM_OUTPUT_DIR with a deterministic pattern", async () => {
    const dir = `/tmp/anim-mcp-test-${process.pid}`;
    const path = await allocateOutputPath("Bouncing Ball", "svg", { ANIM_OUTPUT_DIR: dir });
    expect(path.startsWith(dir + "/")).toBe(true);
    expect(path).toMatch(/\/bouncing-ball-\d{8}T\d{6}Z-[0-9a-f]{6}\.svg$/);
    expect(outputDir({ ANIM_OUTPUT_DIR: dir })).toBe(dir);
  });

  it("refuses a name with no usable characters", async () => {
    await expect(allocateOutputPath("…", "svg", { ANIM_OUTPUT_DIR: "/tmp" })).rejects.toThrow(
      /no usable ASCII/
    );
  });
});
