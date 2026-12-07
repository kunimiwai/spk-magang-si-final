// Local synthetic demo only. Never use predictable NIM passwords for real accounts.
import { PrismaClient, UserRole, Prisma } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { INTERESTS, SUBJECTS, validateRelevantGrades } from "../src/students/student-subjects";

const prisma = new PrismaClient();
const ACTION = "DEMO_STUDENTS_350_CREATED";
const FIRST = ["Aulia", "Raka", "Nadia", "Farhan", "Nabila", "Fikri", "Zahra", "Rizal", "Amira", "Dimas", "Putri", "Ilham", "Salsa", "Bagas", "Intan", "Ardi", "Tiara", "Hafiz", "Nayla", "Reza", "Kayla", "Rafi", "Aisyah", "Fajar", "Dinda"];
const LAST = ["Pratama", "Ramadhani", "Ananda", "Permata", "Saputra", "Hidayat", "Puspita", "Maulana", "Syahputra", "Lestari", "Kurniawan", "Rahmawati", "Utami", "Wijaya"];
const YEARS = [2023, 2024] as const;
const PER_YEAR = 175;

function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
}

function makeFixtures() {
  return YEARS.flatMap((year, cohort) => Array.from({ length: PER_YEAR }, (_, i) => {
    const index = cohort * PER_YEAR + i;
    const first = FIRST[index % FIRST.length];
    const last = LAST[Math.floor(index / FIRST.length)];
    // Reserve a separate four-digit suffix range for synthetic demo NIMs.
    const nim = String(year).slice(2) + "05145" + String(1001 + i);
    const name = first + " " + last;
    const email = (first + "." + last).toLowerCase() + "@spk.test";
    const interest = INTERESTS[index % INTERESTS.length];
    const subjects = SUBJECTS[interest];
    // 2024 cohort: semester 5 only; 2023: semester 5 and two semester 6 subjects.
    const positions = year === 2024 ? [0] : [0, 1 + i % 3, 1 + (i + 1) % 3];
    const grades = Object.fromEntries(positions.map((position, j) =>
      [subjects[position], [3, 4, 4, 2, 3, 4, 3, 2, 4][(i * 5 + j * 2 + cohort) % 9]]
    ));
    validateRelevantGrades(interest, grades);
    return { nim, name, email, interest, entryYear: year, relevantGrades: grades };
  }));
}

async function main() {
  if (process.env.ALLOW_DEMO_SEED !== "1") {
    throw new Error("Khusus database simulasi lokal. Aktifkan ALLOW_DEMO_SEED=1 secara eksplisit.");
  }
  const originalDemo = await prisma.auditLog.findFirst({ where: { action: "DEMO_SEED_CREATED", entityType: "demo" } });
  const admin = await prisma.user.findFirst({ where: { role: UserRole.ADMIN, isActive: true } });
  if (!originalDemo || !admin) throw new Error("Seed demo awal dan admin aktif diperlukan; database operasional tidak diizinkan.");
  const existingBatch = await prisma.auditLog.findFirst({ where: { action: ACTION, entityType: "demo" } });
  if (existingBatch) {
    console.log("Batch 350 mahasiswa sudah pernah ditambahkan. Tidak ada data diubah.");
    return;
  }
  const fixtures = makeFixtures();
  if (fixtures.length !== 350 || new Set(fixtures.map(f => f.email)).size !== 350 || new Set(fixtures.map(f => f.nim)).size !== 350) {
    throw new Error("Fixture tidak unik atau jumlah tidak sesuai.");
  }
  const users: Prisma.UserCreateManyInput[] = fixtures.map(f => ({
    id: randomBytes(15).toString("hex"), name: f.name, email: f.email,
    passwordHash: hash(f.nim), role: UserRole.MAHASISWA, isActive: true,
  }));
  const profiles: Prisma.StudentProfileCreateManyInput[] = fixtures.map((f, i) => ({
    id: randomBytes(15).toString("hex"), userId: users[i].id!, nim: f.nim,
    interest: f.interest, entryYear: f.entryYear, relevantGrades: f.relevantGrades,
  }));
  await prisma.$transaction(async tx => {
    if (await tx.auditLog.findFirst({ where: { action: ACTION, entityType: "demo" } })) {
      throw new Error("Batch telah dijalankan; tidak ada data ditimpa.");
    }
    const emailConflict = await tx.user.findFirst({ where: { email: { in: fixtures.map(f => f.email) } }, select: { email: true } });
    const nimConflict = await tx.studentProfile.findFirst({ where: { nim: { in: fixtures.map(f => f.nim) } }, select: { nim: true } });
    if (emailConflict || nimConflict) {
      throw new Error("Email atau NIM sudah digunakan. Seluruh batch dibatalkan; data lama tidak diubah.");
    }
    const createdUsers = await tx.user.createMany({ data: users });
    const createdProfiles = await tx.studentProfile.createMany({ data: profiles });
    if (createdUsers.count !== 350 || createdProfiles.count !== 350) throw new Error("Jumlah insert tidak lengkap.");
    await tx.auditLog.create({ data: { actorId: admin.id, action: ACTION, entityType: "demo", metadata: {
      synthetic: true, students: 350, cohorts: { "2023": 175, "2024": 175 }, emailDomain: "spk.test", passwordPolicy: "NIM_DEMO_ONLY",
    } } });
  }, { timeout: 120000 });
  console.log("350 akun mahasiswa SIMULASI berhasil dibuat (2023: 175; 2024: 175).");
  console.log("Total mahasiswa saat ini: " + await prisma.studentProfile.count());
  for (const year of YEARS) {
    const f = fixtures.find(row => row.entryYear === year)!;
    console.log("Contoh login " + year + ": " + f.email + " / NIM " + f.nim);
  }
  console.log("Password = NIM masing-masing (khusus demo lokal). Akun lama tidak diubah.");
}

main().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => prisma.$disconnect());
