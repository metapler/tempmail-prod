import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { prisma } from "@tempmail/database";
import { config } from "@tempmail/config";
import {
  normalizeAddress,
  generateRandomLocalPart,
  isAllowedLocalPart,
  isReservedLocalPart,
  buildInboxUrl,
} from "@tempmail/mail-core";
import { rateLimitPreHandler } from "../lib/rate-limit";

const inboxRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.post("/generate", {
    preHandler: rateLimitPreHandler(20, 600),
    handler: async (request, reply) => {
    const body = request.body as { domain?: string };
    const domainName = body.domain || "kanop.site";

    const domain = await prisma.domain.findUnique({
      where: { domain: domainName },
    });
    if (!domain || domain.status !== "active") {
      return reply.status(400).send({ error: "Invalid or inactive domain" });
    }

    const localPart = generateRandomLocalPart(10);
    const address = `${localPart}@${domainName}`;

    const expiresAt = new Date(
      Date.now() + config.retention.generatedInboxTtlMinutes * 60 * 1000
    );

    const inbox = await prisma.inbox.upsert({
      where: { address },
      create: {
        localPart,
        domainId: domain.id,
        address,
        source: "generated",
        expiresAt,
      },
      update: {},
    });

    return reply.status(201).send({
      address: inbox.address,
      url: buildInboxUrl(config.app.publicWebUrl, inbox.address),
      expiresAt: inbox.expiresAt?.toISOString() ?? null,
    });
  },
});

  fastify.post("/custom", {
    preHandler: rateLimitPreHandler(20, 600),
    handler: async (request, reply) => {
    const body = request.body as { localPart?: string; domain?: string };
    const domainName = body.domain || "kanop.site";
    const localPart = body.localPart?.trim().toLowerCase() || "";

    if (!localPart || !isAllowedLocalPart(localPart)) {
      return reply.status(400).send({ error: "Invalid local part. Only letters, numbers, dots, underscores, and dashes are allowed." });
    }
    
    if (isReservedLocalPart(localPart)) {
      return reply.status(400).send({ error: `The username "${localPart}" is reserved by the system and cannot be used.` });
    }

    const domain = await prisma.domain.findUnique({
      where: { domain: domainName },
    });
    if (!domain || domain.status !== "active") {
      return reply.status(400).send({ error: "Invalid or inactive domain" });
    }

    const address = `${localPart}@${domainName}`;

    const inbox = await prisma.inbox.upsert({
      where: { address },
      create: {
        localPart,
        domainId: domain.id,
        address,
        source: "custom",
      },
      update: {},
    });

    return reply.status(201).send({
      address: inbox.address,
      url: buildInboxUrl(config.app.publicWebUrl, inbox.address),
    });
  },
});

  fastify.get("/resolve", {
    preHandler: rateLimitPreHandler(120, 60),
    handler: async (request, reply) => {
    const { address: addressQuery } = request.query as { address?: string };
    if (!addressQuery) {
      return reply.status(400).send({ error: "Address query parameter is required" });
    }

    let normalized: ReturnType<typeof normalizeAddress>;
    try {
      normalized = normalizeAddress(addressQuery);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }

    const domain = await prisma.domain.findUnique({
      where: { domain: normalized.domain },
    });
    if (!domain || domain.status !== "active") {
      return reply.status(404).send({ error: "Domain not found or inactive" });
    }

    let inbox = await prisma.inbox.findUnique({
      where: { address: normalized.address },
    });

    if (!inbox) {
      inbox = await prisma.inbox.create({
        data: {
          localPart: normalized.localPart,
          domainId: domain.id,
          address: normalized.address,
          source: "url",
        },
      });
    }

    return reply.send({
      address: inbox.address,
      exists: true,
      createdAt: inbox.createdAt.toISOString(),
    });
  },
});

  fastify.get("/:address/messages", {
    preHandler: rateLimitPreHandler(120, 60),
    handler: async (request, reply) => {
    const { address } = request.params as { address: string };

    let normalized: ReturnType<typeof normalizeAddress>;
    try {
      normalized = normalizeAddress(address);
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }

    const inbox = await prisma.inbox.findUnique({
      where: { address: normalized.address },
    });
    if (!inbox) {
      return reply.status(404).send({ error: "Inbox not found" });
    }

    await prisma.inbox.update({
      where: { id: inbox.id },
      data: { lastAccessedAt: new Date() },
    });

    const messages = await prisma.message.findMany({
      where: { inboxId: inbox.id, deletedAt: null },
      orderBy: { receivedAt: "desc" },
      select: {
        id: true,
        fromHeader: true,
        subject: true,
        receivedAt: true,
        htmlBody: true,
        textBody: true,
        _count: { select: { attachments: true } },
      },
    });

    return reply.send({
      messages: messages.map((m: (typeof messages)[number]) => ({
        id: m.id,
        from: m.fromHeader,
        subject: m.subject,
        receivedAt: m.receivedAt.toISOString(),
        hasHtml: !!m.htmlBody,
        hasText: !!m.textBody,
        attachmentCount: m._count.attachments,
      })),
    });
  },
});
};

export default inboxRoutes;
