import { PrismaClient, UserRole } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name = process.env.BOOTSTRAP_ADMIN_NAME ?? "Administrator";
  if (!email || !password || password.length < 16) {
    throw new Error("Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (minimum 16 characters)");
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new Error("Bootstrap admin already exists; refusing to overwrite an account");
  }
  const salt = randomBytes(16).toString("hex");
  const passwordHash = "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
  await prisma.user.create({ data: { name, email, passwordHash, role: UserRole.ADMIN } });
  console.log("Bootstrap administrator created.");
}

main().finally(async () => prisma.$disconnect());
