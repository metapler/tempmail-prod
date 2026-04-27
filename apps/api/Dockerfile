# Stage 1: Build
FROM node:22-slim AS builder

# Install OpenSSL & Procps (Penting untuk Prisma & Node)
RUN apt-get update -y && apt-get install -y openssl procps python3 make g++

WORKDIR /app

# Install pnpm secara global
RUN npm install -g pnpm

# Salin file konfigurasi utama monorepo
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./

# Salin package.json dari semua aplikasi dan packages (agar pnpm bisa resolve link)
COPY apps/api/package.json ./apps/api/
COPY packages/database/package.json ./packages/database/
COPY packages/mail-core/package.json ./packages/mail-core/
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/

# Install SEMUA dependencies (termasuk devDeps untuk build)
RUN pnpm install --frozen-lockfile

# Salin kode sumber untuk packages yang dibutuhkan API
COPY packages/ ./packages/
COPY apps/api/ ./apps/api/

# Generate Prisma Client sebelum build
RUN pnpm --filter @tempmail/database prisma generate

# Jalankan build
RUN pnpm --filter @tempmail/api build

# Stage 2: Runner (Agar hasil image kecil)
FROM node:22-slim AS runner
RUN apt-get update -y && apt-get install -y openssl
WORKDIR /app
COPY --from=builder /app ./

EXPOSE 4000
CMD ["pnpm", "--filter", "@tempmail/api", "start"]