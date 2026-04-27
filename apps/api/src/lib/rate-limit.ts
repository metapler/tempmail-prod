import Redis from "ioredis";
import { config } from "@tempmail/config";
import { FastifyReply, FastifyRequest } from "fastify";

const redis = new Redis(config.redis.url);

export async function rateLimitCheck(
  key: string,
  max: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const now = Date.now();
  const windowKey = `${config.rateLimit.redisPrefix}:${key}:${Math.floor(now / 1000 / windowSeconds)}`;

  const pipeline = redis.pipeline();
  pipeline.incr(windowKey);
  pipeline.expire(windowKey, windowSeconds);
  const results = await pipeline.exec();

  const count = (results?.[0]?.[1] as number) ?? 1;
  const allowed = count <= max;
  const remaining = Math.max(0, max - count);
  const resetAt = Math.ceil(now / 1000 / windowSeconds) * windowSeconds * 1000;

  return { allowed, remaining, resetAt };
}

function getClientIp(request: FastifyRequest): string {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string") {
    return forwarded.split(",")[0].trim();
  }
  return request.ip ?? "unknown";
}

export function rateLimitPreHandler(max: number, windowSeconds: number) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const ip = getClientIp(request);
    const key = `${request.routeOptions.url}:${ip}`;
    const result = await rateLimitCheck(key, max, windowSeconds);
    if (!result.allowed) {
      return reply.status(429).send({
        error: "Rate limit exceeded",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfter: Math.ceil((result.resetAt - Date.now()) / 1000),
      });
    }
  };
}
