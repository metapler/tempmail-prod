# syntax=docker/dockerfile:1
FROM node:22-slim AS builder
WORKDIR /app
RUN npm install -g pnpm@9.0.0
COPY pnpm-workspace.yaml package.json .gitignore ./
COPY pnpm-lock.yaml* ./
COPY apps/web/package.json ./apps/web/
COPY packages/ ./packages/
RUN pnpm install --frozen-lockfile || pnpm install
COPY apps/web/ ./apps/web/
RUN pnpm --filter @tempmail/web build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/apps/web/package.json ./package.json
COPY --from=builder /app/apps/web/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
USER node
EXPOSE 3000
CMD ["npx", "next", "start"]
