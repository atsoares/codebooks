# Codebooks — Production Multi-Stage Dockerfile (Node 22 + Git for Blobless Clones)

FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

# Install git for deterministic blobless archive analysis (--filter=blob:none)
RUN apk add --no-cache git

ENV NODE_ENV=production
ENV PORT=3001

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm install -g tsx

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server
COPY --from=builder /app/src/types ./src/types
COPY --from=builder /app/src/lib/i18n.ts ./src/lib/i18n.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Ensure writable ephemeral cache directory for non-root user
RUN mkdir -p /app/.cache && chown -R node:node /app/.cache

# Run as non-root user for container security hardening
USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT:-3001}/api/health" || exit 1'

CMD ["tsx", "server/index.ts"]
