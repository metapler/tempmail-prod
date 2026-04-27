import { FastifyInstance, FastifyPluginAsync } from "fastify";
import { prisma } from "@tempmail/database";
import { config } from "@tempmail/config";
import { normalizeDomain } from "@tempmail/mail-core";
import { resolveTxt, resolveMx } from "../lib/dns";
import { rateLimitPreHandler } from "../lib/rate-limit";

const domainRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.get("/public", async (_request, reply) => {
    const domains = await prisma.domain.findMany({
      where: { status: "active", type: "system" },
      select: { domain: true, type: true },
    });
    return reply.send({ domains });
  });

  fastify.post("/custom", {
    preHandler: rateLimitPreHandler(5, 3600),
    handler: async (request, reply) => {
    const body = request.body as { domain?: string };
    if (!body.domain || typeof body.domain !== "string") {
      return reply.status(400).send({ error: "Domain is required" });
    }

    const normalized = normalizeDomain(body.domain);
    const token = `${config.domainVerification.txtPrefix}-${Math.random().toString(36).slice(2)}`;

    const domain = await prisma.domain.upsert({
      where: { domain: normalized },
      create: {
        domain: normalized,
        type: "custom",
        status: "pending",
        verificationToken: token,
        verificationTxtName: `${config.domainVerification.txtPrefix}.${normalized}`,
      },
      update: {},
    });

    return reply.status(201).send({
      domain: domain.domain,
      status: domain.status,
      records: {
        txt: {
          name: domain.verificationTxtName,
          value: domain.verificationToken,
        },
        mx: {
          name: domain.domain,
          value: `10 ${config.domainVerification.mxTarget}`,
        },
      },
    });
  },
});

  fastify.post("/custom/:domain/verify", async (request, reply) => {
    const { domain: domainParam } = request.params as { domain: string };
    const normalized = normalizeDomain(domainParam);

    const domain = await prisma.domain.findUnique({
      where: { domain: normalized },
    });
    if (!domain) {
      return reply.status(404).send({ error: "Domain not found" });
    }
    if (domain.type !== "custom") {
      return reply.status(400).send({ error: "Not a custom domain" });
    }

    const txtName = `${config.domainVerification.txtPrefix}.${normalized}`;
    const txtRecords = await resolveTxt(txtName);
    const txtValues = txtRecords.flat();
    const txtValid = domain.verificationToken ? txtValues.includes(domain.verificationToken) : false;

    const mxRecords = await resolveMx(normalized);
    const mxValid = mxRecords.some(
      (mx) => mx.exchange === config.domainVerification.mxTarget
    );

    if (txtValid && mxValid) {
      await prisma.domain.update({
        where: { domain: normalized },
        data: { status: "active", verifiedAt: new Date() },
      });
      return reply.send({ domain: normalized, status: "active" });
    }

    await prisma.domain.update({
      where: { domain: normalized },
      data: { lastCheckedAt: new Date() },
    });

    return reply.send({
      domain: normalized,
      status: "pending",
      checks: { txt: txtValid, mx: mxValid },
    });
  });

  fastify.get("/custom/:domain/status", async (request, reply) => {
    const { domain: domainParam } = request.params as { domain: string };
    const normalized = normalizeDomain(domainParam);

    const domain = await prisma.domain.findUnique({
      where: { domain: normalized },
      select: {
        domain: true,
        status: true,
        type: true,
        verificationToken: true,
        verificationTxtName: true,
        lastCheckedAt: true,
        verifiedAt: true,
      },
    });
    if (!domain) {
      return reply.status(404).send({ error: "Domain not found" });
    }

    return reply.send(domain);
  });
};

export default domainRoutes;
