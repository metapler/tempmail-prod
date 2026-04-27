import fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "@tempmail/config";
import domainRoutes from "./routes/domains.js";
import inboxRoutes from "./routes/inboxes.js";
import messageRoutes from "./routes/messages.js";
import eventRoutes from "./routes/events.js";

const app = fastify({
  logger: true,
});

app.setErrorHandler((error: any, _request, reply) => {
  app.log.error(error);
  reply.status(error.statusCode ?? 500).send({
    error: error.statusCode ? error.message : "Internal Server Error",
    code: error.code ?? "INTERNAL_ERROR",
  });
});

app.setNotFoundHandler((_request, reply) => {
  reply.status(404).send({
    error: "Not Found",
    code: "NOT_FOUND",
  });
});

async function build() {
  await app.register(cors, {
    origin: config.api.corsOrigin,
    credentials: true,
  });

  app.get("/health", async () => ({ ok: true }));

  await app.register(
    async function v1Routes(fastifyInstance) {
      fastifyInstance.get("/health", async () => ({ ok: true }));
      await fastifyInstance.register(domainRoutes, {
        prefix: "/domains",
      });
      await fastifyInstance.register(inboxRoutes, {
        prefix: "/inboxes",
      });
      await fastifyInstance.register(messageRoutes, {
        prefix: "/messages",
      });
      await fastifyInstance.register(eventRoutes, {
        prefix: "/inboxes",
      });
    },
    { prefix: "/v1" }
  );

  return app;
}

async function start() {
  const server = await build();

  try {
    await server.listen({ port: config.api.port, host: config.api.host });
    server.log.info(`API listening on ${config.api.host}:${config.api.port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }

  const shutdown = async (signal: string) => {
    server.log.info(`Received ${signal}, shutting down gracefully...`);
    await server.close();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start();
