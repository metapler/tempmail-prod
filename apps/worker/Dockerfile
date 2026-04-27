# syntax=docker/dockerfile:1
FROM node:22-slim AS builder
WORKDIR /app
RUN npm install -g pnpm@9.0.0
COPY pnpm-workspace.yaml package.json .gitignore ./
COPY pnpm-lock.yaml* ./
COPY apps/worker/package.json ./apps/worker/
COPY packages/ ./packages/
RUN pnpm install --frozen-lockfile || pnpm install
COPY apps/worker/ ./apps/worker/
RUN pnpm --filter @tempmail/worker build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/apps/worker/dist ./dist
COPY --from=builder /app/apps/worker/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/database/prisma ./prisma
CMD ["node", "dist/index.js"]
