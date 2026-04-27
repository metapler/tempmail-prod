# syntax=docker/dockerfile:1
FROM node:22-slim AS builder
WORKDIR /app
RUN npm install -g pnpm@9.0.0
COPY pnpm-workspace.yaml package.json .gitignore ./
COPY pnpm-lock.yaml* ./
COPY apps/smtp/package.json ./apps/smtp/
COPY packages/ ./packages/
RUN pnpm install --frozen-lockfile || pnpm install
COPY apps/smtp/ ./apps/smtp/
RUN pnpm --filter @tempmail/smtp build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/apps/smtp/dist ./dist
COPY --from=builder /app/apps/smtp/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
EXPOSE 2525
CMD ["node", "dist/index.js"]
