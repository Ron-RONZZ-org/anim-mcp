# ----- Build Stage -----
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

# ----- Production Stage -----
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

# resvg needs real fonts on disk; without them text renders as blank glyphs.
# Liberation matches the ronzz.ORG plot/figure house style.
RUN apk add --no-cache fontconfig font-dejavu font-liberation

COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist

# ronzz.ORG: the shared output directory the wiki writer mounts read-only.
RUN mkdir -p /animations && chown node:node /animations

# ronzz.ORG defaults: HTTP transport, all interfaces inside the compose network.
ENV MCP_TRANSPORT=http \
    MCP_BIND=0.0.0.0 \
    PORT=8000 \
    ANIM_OUTPUT_DIR=/animations

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8000/health >/dev/null || exit 1

USER node
ENTRYPOINT ["node", "dist/index.js"]
