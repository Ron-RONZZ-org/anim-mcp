/**
 * ronzz.ORG output policy for anim-mcp.
 *
 * The server writes every deliverable under ANIM_OUTPUT_DIR (default: the
 * working directory) with a deterministic, collision-free name:
 *
 *     <slug>-<YYYYMMDDTHHMMSSZ>-<6hex>.<ext>
 *
 * The wiki writer mounts the same directory read-only and uploads by the
 * returned absolute path, so the name must be unique and URL-safe.
 */

import { mkdir, access } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { dirname, join, resolve } from "node:path";

export function outputDir(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.ANIM_OUTPUT_DIR?.trim() || process.cwd());
}

/** Lowercase ASCII slug: letters/digits, single hyphens, no leading/trailing hyphen. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Compact UTC stamp: 20261129T150000Z. */
export function utcStamp(date: Date = new Date()): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z").replace(/[-:]/g, "");
}

async function exists(path: string): Promise<boolean> {
  return access(path)
    .then(() => true)
    .catch(() => false);
}

/**
 * Allocate an output path inside ANIM_OUTPUT_DIR. The slug is sanitised here,
 * so a caller cannot escape the directory; the directory is created if needed.
 */
export async function allocateOutputPath(
  name: string,
  extension: "svg" | "png",
  env: NodeJS.ProcessEnv = process.env
): Promise<string> {
  const slug = slugify(name);
  if (slug === "") {
    throw new Error("the animation name has no usable ASCII characters for a file name");
  }

  const dir = outputDir(env);
  await mkdir(dir, { recursive: true });

  for (;;) {
    const candidate = join(dir, `${slug}-${utcStamp()}-${randomBytes(3).toString("hex")}.${extension}`);
    // Defence in depth: join() with a sanitised slug cannot escape, but assert it.
    if (dirname(candidate) !== dir) {
      throw new Error(`refusing to write outside ANIM_OUTPUT_DIR: ${candidate}`);
    }
    if (!(await exists(candidate))) return candidate;
  }
}
