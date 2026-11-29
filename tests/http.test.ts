/**
 * Streamable HTTP transport: initialize, tools, artifact reuse, guards.
 * The server is started on an ephemeral port so the suite never collides with
 * a running nakkas instance.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { startHttp } from "../src/transports/http.js";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CONFIG = {
  canvas: { width: 200, height: 120 },
  elements: [{ type: "rect", width: 120, height: 60, fill: "#1f4e79" }],
};

type Started = Awaited<ReturnType<typeof startHttp>>;

function textOf(content: Array<{ type: string; text?: string }>): string {
  return content
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n");
}

describe("HTTP transport", () => {
  let started: Started;
  let client: Client;
  let saveDir: string;

  beforeAll(async () => {
    saveDir = await mkdtemp(join(tmpdir(), "anim-mcp-"));
    process.env.ANIM_OUTPUT_DIR = saveDir;
    started = await startHttp({ port: 0, bind: "127.0.0.1" });
    client = new Client({ name: "nakkas-http-test", version: "0.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${started.port}/mcp`))
    );
  });

  afterAll(async () => {
    await client.close();
    await started.close();
    delete process.env.ANIM_OUTPUT_DIR;
    await rm(saveDir, { recursive: true, force: true });
  });

  it("serves a health endpoint", async () => {
    const response = await fetch(`http://127.0.0.1:${started.port}/health`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string; name: string };
    expect(body).toMatchObject({ status: "ok", name: "nakkas" });
  });

  it("lists the four tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "describe_animation_schema",
      "preview_animation_frame",
      "render_animation",
      "save_animation",
    ]);
  });

  it("renders and reuses an artifact across requests", async () => {
    const rendered = await client.callTool({ name: "render_animation", arguments: CONFIG });
    expect(rendered.isError).toBeFalsy();
    expect(rendered.content.some((block) => block.type === "image")).toBe(true);

    const artifact = /artifact "(art-\d+)"/.exec(textOf(rendered.content as never))?.[1];
    expect(artifact).toBeDefined();

    const preview = await client.callTool({
      name: "preview_animation_frame",
      arguments: { artifact, width: 120 },
    });
    expect(preview.isError).toBeFalsy();
    expect(preview.content.some((block) => block.type === "image")).toBe(true);
  });

  it("rejects a cross-origin request when no origin is allowed", async () => {
    const response = await fetch(`http://127.0.0.1:${started.port}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    expect(response.status).toBe(403);
  });

  it("rejects a malformed JSON body", async () => {
    const response = await fetch(`http://127.0.0.1:${started.port}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    expect(response.status).toBe(400);
  });


  it("saves an animation under ANIM_OUTPUT_DIR", async () => {
    const rendered = await client.callTool({ name: "render_animation", arguments: CONFIG });
    const artifact = /artifact "(art-\d+)"/.exec(textOf(rendered.content as never))?.[1];
    expect(artifact).toBeDefined();

    const saved = await client.callTool({
      name: "save_animation",
      arguments: { artifact, name: "Bouncing Ball" },
    });
    expect(saved.isError).toBeFalsy();
    const savedPath = /Saved animation: (\S+)/.exec(textOf(saved.content as never))?.[1];
    expect(savedPath).toMatch(/\/bouncing-ball-\d{8}T\d{6}Z-[0-9a-f]{6}\.svg$/);
    expect(savedPath!.startsWith(saveDir + "/")).toBe(true);
    expect(await readFile(savedPath!, "utf8")).toContain("<svg");
  });

  it("refuses to save unsafe raw SVG", async () => {
    const saved = await client.callTool({
      name: "save_animation",
      arguments: {
        name: "unsafe",
        content: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      },
    });
    expect(saved.isError).toBe(true);
    expect(textOf(saved.content as never)).toContain("Refusing to save unsafe SVG");
  });
});
