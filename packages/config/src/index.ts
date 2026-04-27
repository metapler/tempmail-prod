import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  // App
  PUBLIC_WEB_URL: z.string().url().default("http://localhost:3000"),
  API_URL: z.string().url().default("http://localhost:4000"),

  // API
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default("*"),

  // Web
  NEXT_PUBLIC_API_BASE_URL: z.string().default("http://localhost:4000"),

  // SMTP
  SMTP_HOST: z.string().default("0.0.0.0"),
  SMTP_PORT: z.coerce.number().default(2525),
  SMTP_PUBLIC_HOSTNAME: z.string().default("localhost"),
  MAX_EMAIL_BYTES: z.coerce.number().default(10 * 1024 * 1024),
  MAX_RECIPIENTS_PER_MESSAGE: z.coerce.number().default(5),

  // Database
  DATABASE_URL: z.string().startsWith("postgresql://").default("postgresql://tempmail:tempmail@localhost:5432/tempmail"),

  // Redis
  REDIS_URL: z.string().startsWith("redis://").default("redis://localhost:6379"),

  // Retention
  GENERATED_INBOX_TTL_MINUTES: z.coerce.number().default(1440),
  MESSAGE_RETENTION_HOURS: z.coerce.number().default(24),
  CUSTOM_INBOX_RETENTION_HOURS: z.coerce.number().default(72),

  // Rate Limit
  RATE_LIMIT_REDIS_PREFIX: z.string().default("rl:tempmail"),

  // DNS Verification
  CUSTOM_DOMAIN_TXT_PREFIX: z.string().default("_0xrains-verify"),
  CUSTOM_DOMAIN_MX_TARGET: z.string().default("mx.0xrains.com"),
});

function parseEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return result.data;
}

const raw = parseEnv();

export const config = {
  env: raw.NODE_ENV,
  isDev: raw.NODE_ENV === "development",
  isProd: raw.NODE_ENV === "production",

  app: {
    publicWebUrl: raw.PUBLIC_WEB_URL,
    apiUrl: raw.API_URL,
  },

  api: {
    host: raw.API_HOST,
    port: raw.API_PORT,
    corsOrigin: raw.CORS_ORIGIN,
  },

  web: {
    apiBaseUrl: raw.NEXT_PUBLIC_API_BASE_URL,
  },

  smtp: {
    host: raw.SMTP_HOST,
    port: raw.SMTP_PORT,
    publicHostname: raw.SMTP_PUBLIC_HOSTNAME,
    maxEmailBytes: raw.MAX_EMAIL_BYTES,
    maxRecipientsPerMessage: raw.MAX_RECIPIENTS_PER_MESSAGE,
  },

  database: {
    url: raw.DATABASE_URL,
  },

  redis: {
    url: raw.REDIS_URL,
  },

  retention: {
    generatedInboxTtlMinutes: raw.GENERATED_INBOX_TTL_MINUTES,
    messageRetentionHours: raw.MESSAGE_RETENTION_HOURS,
    customInboxRetentionHours: raw.CUSTOM_INBOX_RETENTION_HOURS,
  },

  rateLimit: {
    redisPrefix: raw.RATE_LIMIT_REDIS_PREFIX,
  },

  domainVerification: {
    txtPrefix: raw.CUSTOM_DOMAIN_TXT_PREFIX,
    mxTarget: raw.CUSTOM_DOMAIN_MX_TARGET,
  },
} as const;

export type Config = typeof config;

