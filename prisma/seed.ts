import "dotenv/config";
import * as bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const ADMIN_EMAIL = "adminuser@admin.com";
const ADMIN_PASSWORD = "manager";
// Convention in your schema: role `0` = normal user; set `1` for admin.
const ADMIN_ROLE = 10;
const SALT_ROUNDS = 10;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL in environment");
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  const existing = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
    select: { id: true },
  });

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);

  if (existing) {
    console.log(`❌ Admin already exists: ${ADMIN_EMAIL}`);
    return;
  }

  await prisma.user.create({
    data: {
      id: "admin",
      role: ADMIN_ROLE,
      email: ADMIN_EMAIL,
      password: passwordHash,
      lastName: "管理者",
      firstName: "",
      tel: "0000000000",
      verifyEmailAt: new Date(),
      verifyEmailToken: null,
    },
  });

  await prisma.$disconnect();
  console.log(`✅ Seed done. Admin ensured: ${ADMIN_EMAIL}`);
}

main().catch(async (e) => {
  console.error("❌ Seed failed:", e);
  process.exitCode = 1;
});

