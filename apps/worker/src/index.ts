import { Worker, Job } from "bullmq";
import { simpleParser } from "mailparser";
import Redis from "ioredis";
import { config } from "@tempmail/config";
import { prisma } from "@tempmail/database";
import { normalizeAddress } from "@tempmail/mail-core";

const redis = new Redis(config.redis.url);

async function processInboundEmail(job: Job) {
  const { raw, envelope } = job.data as {
    raw: string;
    envelope: { mailFrom?: string; rcptTo: { address: string; localPart: string; domain: string } };
  };

  const rawBuffer = Buffer.from(raw, "base64");

  let parsed: any;
  try {
    parsed = await simpleParser(rawBuffer);
  } catch (err: any) {
    console.error("Failed to parse email:", err.message);
    throw err;
  }

  const normalized = envelope.rcptTo;
  const domain = await prisma.domain.findUnique({
    where: { domain: normalized.domain },
  });

  if (!domain) {
    throw new Error("Domain not found after enqueue");
  }

  const inbox = await prisma.inbox.upsert({
    where: { address: normalized.address },
    create: {
      localPart: normalized.localPart,
      domainId: domain.id,
      address: normalized.address,
      source: "smtp_auto",
    },
    update: {},
  });

  function addressText(addr: typeof parsed.from): string | null {
    if (!addr) return null;
    if (Array.isArray(addr)) return addr.map((a) => a.text).join(", ");
    return (addr as any).text ?? null;
  }

  const message = await prisma.message.create({
    data: {
      inboxId: inbox.id,
      mailFrom: envelope.mailFrom ?? addressText(parsed.from),
      rcptTo: normalized.address,
      subject: parsed.subject ?? null,
      fromHeader: addressText(parsed.from),
      toHeader: addressText(parsed.to),
      textBody: parsed.text ?? null,
      htmlBody: typeof parsed.html === "string" ? parsed.html : null,
      rawSize: rawBuffer.length,
    },
  });

  if (parsed.attachments && parsed.attachments.length > 0) {
    await prisma.attachment.createMany({
      data: parsed.attachments.map((att: { filename?: string; contentType?: string; size: number }) => ({
        messageId: message.id,
        filename: att.filename ?? null,
        mimeType: att.contentType ?? "application/octet-stream",
        sizeBytes: att.size,
        storageKey: null,
      })),
    });
  }

  await redis.publish(
    `inbox:${normalized.address}`,
    JSON.stringify({
      event: "message.created",
      messageId: message.id,
      address: normalized.address,
      receivedAt: message.receivedAt.toISOString(),
    })
  );
}

const worker = new Worker("inbound-email", processInboundEmail, {
  connection: { url: config.redis.url },
  concurrency: 5,
});

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

async function runCleanup() {
  const now = new Date();

  // Delete expired generated inboxes
  const deletedInboxes = await prisma.inbox.deleteMany({
    where: {
      source: "generated",
      expiresAt: { lt: now },
    },
  });
  console.log(`Deleted ${deletedInboxes.count} expired generated inboxes`);

  // Soft-delete old messages
  const messageRetention = new Date(
    now.getTime() - config.retention.messageRetentionHours * 60 * 60 * 1000
  );
  const deletedMessages = await prisma.message.updateMany({
    where: {
      deletedAt: null,
      receivedAt: { lt: messageRetention },
    },
    data: { deletedAt: now },
  });
  console.log(`Soft-deleted ${deletedMessages.count} old messages`);

  // Hard delete messages with deletedAt older than retention
  const hardDeleteCutoff = new Date(
    now.getTime() - config.retention.messageRetentionHours * 60 * 60 * 1000
  );
  const hardDeletedMessages = await prisma.message.deleteMany({
    where: {
      deletedAt: { lt: hardDeleteCutoff },
    },
  });
  console.log(`Hard-deleted ${hardDeletedMessages.count} messages`);

  // Delete orphan attachments (cascade should handle, but double-check)
  // Prisma deleteMany on messages with onDelete: Cascade handles attachments automatically
}

const CLEANUP_INTERVAL_MINUTES = Number(process.env.CLEANUP_INTERVAL_MINUTES || "15");

setInterval(() => {
  runCleanup().catch((err) => console.error("Cleanup failed:", err));
}, CLEANUP_INTERVAL_MINUTES * 60 * 1000);

// Run immediately on start
runCleanup().catch((err) => console.error("Initial cleanup failed:", err));

console.log("Email worker started");

