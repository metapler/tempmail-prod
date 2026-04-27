import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { prisma } from "@tempmail/database";
import { sanitizeEmailHtml } from "@tempmail/mail-core";
import { rateLimitPreHandler } from "../lib/rate-limit";

const messageRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get("/:id", {
    preHandler: rateLimitPreHandler(120, 60),
    handler: async (request, reply) => {
    const { id } = request.params as { id: string };

    const message = await prisma.message.findUnique({
      where: { id },
      select: {
        id: true,
        fromHeader: true,
        toHeader: true,
        subject: true,
        textBody: true,
        htmlBody: true,
        receivedAt: true,
      },
    });

    if (!message) {
      return reply.status(404).send({ error: "Message not found" });
    }

    return reply.send({
      id: message.id,
      from: message.fromHeader,
      to: message.toHeader,
      subject: message.subject,
      textBody: message.textBody,
      htmlBody: message.htmlBody ? sanitizeEmailHtml(message.htmlBody) : null,
      receivedAt: message.receivedAt.toISOString(),
    });
  },
});
};

export default messageRoutes;
