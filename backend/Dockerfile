# Stage 1: Build shared-types and backend
FROM node:22-alpine AS builder

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# Copy source and build shared-types before backend
COPY packages/shared-types ./packages/shared-types
COPY backend ./backend

RUN npm --workspace=packages/shared-types run build \
  && npm --workspace=backend run build \
  && npm prune --omit=dev

# Stage 2: Minimal production runtime
FROM node:22-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/package.json
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/backend/package.json ./backend/package.json
COPY --from=builder /app/backend/dist ./backend/dist

RUN chown -R node:node /app

USER node
WORKDIR /app/backend

EXPOSE 4000

CMD ["node", "dist/server.js"]
