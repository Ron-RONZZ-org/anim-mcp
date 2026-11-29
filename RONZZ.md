# anim-mcp — ronzz.ORG fork of nakkas

`anim-mcp` is the animation service behind the **Veramiko Animator** model on
[llm.ronzz.org](https://llm.ronzz.org). It renders a declarative JSON scene to a
standalone **animated SVG** (CSS `@keyframes` + SMIL, no JavaScript), plus PNG
previews and filmstrips, and writes the deliverable to a shared directory that
the wiki writer uploads to RonzzWikiBase.

Upstream: [arikusi/nakkas](https://github.com/arikusi/nakkas) (MIT).

## Fork chain

```
arikusi/nakkas                          upstream
  └─ github.com/Ron-RONZZ-org/nakkas    upstream-facing fork (PR-able changes only)
       └─ forgejo.ronzz.org/ronzz-org/anim-mcp   this product fork
            └─ github.com/Ron-RONZZ-org/anim-mcp  push mirror, GitHub Actions CI
```

`main` here always contains `Ron-RONZZ-org/nakkas@main` plus the `ronzz:` commits
below. Upstream changes land in the middle fork first, are reviewed/tested there,
and are then merged here. Never rebase this repository directly onto `arikusi`.

## Divergences from upstream

| Area | Upstream | Here |
|---|---|---|
| Tool names | `render_svg`, `preview`, `save`, `describe_config` | `render_animation`, `preview_animation_frame`, `save_animation`, `describe_animation_schema` (no collision with the wiki writer's `render-svg` when both connections are attached to one model) |
| Save contract | `outputPath` from the caller, auto-increment on collision | `name` slug; writes `<slug>-<UTCstamp>-<6hex>.<svg\|png>` under `ANIM_OUTPUT_DIR` and returns the absolute path |
| Save safety | `sanitize` opt-in | always on: script/event-handler/external-href/external-url/CSS-import are rejected with the element path |
| Transport | stdio | HTTP by default (`MCP_TRANSPORT=http`), stdio still available |
| Fonts | DejaVu | DejaVu + Liberation (house figure style) |
| Limits | opt-in, off | set in deployment (`NAKKAS_MAX_*`); see `docker-compose.anim.yml` |

## Upstream contributions

Four upstream PRs were opened from `Ron-RONZZ-org/nakkas`; they are the base of
the code here:

- `feat(http)` — stateless Streamable HTTP transport
- `feat(tools)` — `describe_config`
- `feat(limits)` — configurable render limits
- `feat(save)` — opt-in save guard

When one merges upstream, rebase the middle fork's `main` onto
`arikusi/nakkas@main`, drop the duplicated commit (`git range-diff` to verify),
then rebase this repository's `main` onto the middle fork's `main`.

## Deployment defaults

| Variable | Value |
|---|---|
| `MCP_TRANSPORT` | `http` |
| `MCP_BIND` / `PORT` | `0.0.0.0` / `8000` |
| `MCP_ALLOWED_HOSTS` | `anim-mcp` |
| `MCP_ALLOWED_ORIGINS` | `https://llm.ronzz.org` |
| `ANIM_OUTPUT_DIR` | `/animations` |
| `NAKKAS_MAX_CANVAS_WIDTH` / `_HEIGHT` | `1600` / `1600` |
| `NAKKAS_MAX_ELEMENTS` | `300` |
| `NAKKAS_MAX_BYTES` | `2097152` |
| `NAKKAS_SANITIZE` | `1` (the product save is always guarded regardless) |

The wiki writer mounts `/opt/openwebui/animations` at `/animations` read-only and
lists it in `uploadDirs`; the model uploads with
`upload-file(filepath=<returned path>, …)`.

## Build & release

CI (`.github/workflows/ronzz-ci.yml`) runs typecheck + tests + build, builds the
`linux/arm64` image and boots it against `/health`:

```
ghcr.io/ron-ronzz-org/anim-mcp:v<upstream-version>-ronzz<N>
```

Tag a release with `git tag v0.5.0-ronzz1 && git push github v0.5.0-ronzz1`.

## License

MIT, inherited from nakkas. Upstream copyright is preserved in `LICENSE`; the
ronzz.ORG modifications are released under the same licence.
