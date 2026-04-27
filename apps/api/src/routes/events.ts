import { FastifyInstance, FastifyPluginAsync } from "fastify";
import Redis from "ioredis";
import { config } from "@tempmail/config";
import { normalizeAddress } from "@tempmail/mail-core";

const subscriber = new Redis(config.redis.url);

const eventRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get("/:address/events", async (request, reply) => {
    const { address } = request.params as { address: string };

    let normalized: ReturnType<typeof normalizeAddress>;
    try {
      normalized = normalizeAddress(address);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    const channel = `inbox:${normalized.address}`;
    const keepaliveInterval = setInterval(() => {
      reply.raw.write(":keepalive\n\n");
    }, 25000);

    const onMessage = (chan: string, message: string) => {
      if (chan === channel) {
        reply.raw.write(`event: message.created\ndata: ${message}\n\n`);
      }
    };

    subscriber.subscribe(channel, (err) => {
      if (err) {
        request.log.error(err);
        reply.raw.end();
      }
    });
    subscriber.on("message", onMessage);

    request.raw.on("close", () => {
      clearInterval(keepaliveInterval);
      subscriber.unsubscribe(channel);
      subscriber.off("message", onMessage);
      reply.raw.end();
    });

    request.raw.on("error", () => {
      clearInterval(keepaliveInterval);
      subscriber.unsubscribe(channel);
      subscriber.off("message", onMessage);
      reply.raw.end();
    });

    // Keep handler alive
    await new Promise(() => {});
  });
};

export default eventRoutes;
