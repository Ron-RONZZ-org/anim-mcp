/**
 * Guards on the model-facing render_animation tool description.
 *
 * The description is the only field guidance the model gets (the slim
 * registration schema is deliberately opaque), so load-bearing lines are
 * pinned here: the radial-group +x orientation gotcha (v0.1.7 dogfood
 * finding: spokes drawn long on y render as a chord ring) and the design
 * guide. A size ceiling keeps the description from creeping past its
 * token budget one edit at a time.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
// The tool descriptions live in index.ts before the server factory split and
// in server.ts after it; read whichever exists so the guard survives the move.
const source = ["../src/server.ts", "../src/index.ts"]
  .map((relative) => {
    try {
      return readFileSync(join(here, relative), "utf8");
    } catch {
      return "";
    }
  })
  .join("\n");

function renderSvgDescription(): string {
  const start = source.indexOf("description: `Render animated SVG");
  expect(start).toBeGreaterThan(-1);
  const end = source.indexOf("`.trim()", start);
  expect(end).toBeGreaterThan(start);
  return source.slice(start, end);
}

describe("render_animation tool description", () => {
  const desc = renderSvgDescription();

  it("teaches the pattern-group +x outward orientation", () => {
    expect(desc).toContain("+x points outward");
    expect(desc).toMatch(/long along the x axis/);
  });

  it("carries the design guide", () => {
    expect(desc).toContain("Design guide");
    expect(desc).toContain("spacing unit");
    expect(desc).toContain("4.5:1");
    expect(desc).toContain("ease-out for entrances");
  });

  it("keeps the output block keys unchanged by the tool rename", () => {
    // The output block still keys on "preview"; renaming the preview tool must
    // not leak into the config schema the model has to send.
    expect(desc).toContain('"preview":true');
    expect(desc).not.toContain('"preview_animation_frame":');
  });

  it("stays inside the token budget (~1100 tokens)", () => {
    // ~3.8 chars per token on this kind of prose; the ronzz fork renames the
    // tools (render_animation is longer), so the ceiling is 4400; headroom
    // over the current size but blocks unbounded growth.
    expect(desc.length).toBeLessThan(4400);
  });
});
