import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const SYSTEM_DOMAINS = ["kanop.site", "0xrains.com"];

async function main() {
  for (const domain of SYSTEM_DOMAINS) {
    await prisma.domain.upsert({
      where: { domain },
      create: {
        domain,
        type: "system",
        status: "active",
      },
      update: {},
    });
    console.log(`Seeded system domain: ${domain}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
