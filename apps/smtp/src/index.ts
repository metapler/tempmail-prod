import { SMTPServer, SMTPServerDataStream, SMTPServerSession } from "smtp-server";
import { Queue } from "bullmq";
import { config } from "@tempmail/config";
import { prisma } from "@tempmail/database";
import { normalizeAddress, isAllowedLocalPart, isReservedLocalPart } from "@tempmail/mail-core";

const emailQueue = new Queue("inbound-email", {
  connection: { url: config.redis.url },
});

const server = new SMTPServer({
  authOptional: true,
  disabledCommands: ["AUTH"],
  size: config.smtp.maxEmailBytes,
  hideSTARTTLS: false,

  async onRcptTo(address, _session, callback) {
    try {
      const normalized = normalizeAddress(address.address);
      const domain = await prisma.domain.findUnique({
        where: { domain: normalized.domain },
      });

      if (!domain || domain.status !== "active") {
        return callback(new Error("550 Domain not accepted"));
      }

      if (!isAllowedLocalPart(normalized.localPart) || isReservedLocalPart(normalized.localPart)) {
        return callback(new Error("550 Invalid recipient"));
      }

      (_session as any).envelope = {
        ...(_session as any).envelope,
        rcptToNormalized: normalized,
      };

      return callback();
    } catch (err: any) {
      return callback(new Error("550 Invalid recipient"));
    }
  },

  onData(stream: SMTPServerDataStream, session: SMTPServerSession, callback: (err?: Error | null) => void) {
    const chunks: Buffer[] = [];
    let size = 0;
    const maxSize = config.smtp.maxEmailBytes;

    stream.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxSize) {
        stream.destroy(new Error("Message too large"));
        return;
      }
      chunks.push(chunk);
    });

    stream.on("end", async () => {
      try {
        const raw = Buffer.concat(chunks);
        const normalized = (session as any).envelope?.rcptToNormalized;

        if (!normalized) {
          return callback(new Error("550 Invalid envelope"));
        }

        await emailQueue.add("inbound-email", {
          raw: raw.toString("base64"),
          envelope: {
            mailFrom: (session as any).envelope?.mailFrom?.address,
            rcptTo: normalized,
          },
        });

        callback();
      } catch (err: any) {
        callback(err);
      }
    });

    stream.on("error", (err: Error) => callback(err));
  },
});

server.listen(config.smtp.port, config.smtp.host, () => {
  console.log(`SMTP server listening on ${config.smtp.host}:${config.smtp.port}`);
});

