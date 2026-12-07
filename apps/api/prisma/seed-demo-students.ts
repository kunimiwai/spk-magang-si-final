// Local synthetic demo only. Never use predictable NIM passwords for real accounts.
import { PrismaClient, UserRole, Prisma } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { readFile } from "node:fs/promises";
import { INTERESTS, SUBJECTS, validateRelevantGrades } from "../src/students/student-subjects";

const prisma = new PrismaClient();
const ACTION = "DEMO_STUDENTS_350_REPLACED";
const PREVIOUS_ACTION = "DEMO_STUDENTS_350_CREATED";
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
  if (process.env.ALLOW_DEMO_SEED !== "1" || process.env.REPLACE_DEMO_STUDENTS !== "1") {
    throw new Error("Khusus simulasi lokal; penghapusan membutuhkan ALLOW_DEMO_SEED=1 dan REPLACE_DEMO_STUDENTS=1.");
  }
  const originalDemo = await prisma.auditLog.findFirst({ where: { action: "DEMO_SEED_CREATED", entityType: "demo" } });
  const admin = await prisma.user.findFirst({ where: { role: UserRole.ADMIN, isActive: true } });
  if (!originalDemo || !admin) throw new Error("Seed demo awal dan admin aktif diperlukan.");
  const original = JSON.parse(await readFile(new URL("./demo-fixtures.json", import.meta.url), "utf8")) as {
    students: { nim: string; name: string }[];
  };
  const legacy = new Map(original.students.map(f => [f.nim, f]));
  const fixtures = makeFixtures();
  const next = new Map(fixtures.map(f => [f.nim, f]));
  if (legacy.size !== 45 || fixtures.length !== 350 || next.size !== 350 ||
      new Set(fixtures.map(f => f.email)).size !== 350 ||
      fixtures.some(f => legacy.has(f.nim))) throw new Error("Fixture tidak unik atau jumlah tidak sesuai.");
  const users: Prisma.UserCreateManyInput[] = fixtures.map(f => ({
    id: randomBytes(15).toString("hex"), name: f.name, email: f.email,
    passwordHash: hash(f.nim), role: UserRole.MAHASISWA, isActive: true,
  }));
  const profiles: Prisma.StudentProfileCreateManyInput[] = fixtures.map((f, i) => ({
    id: randomBytes(15).toString("hex"), userId: users[i].id!, nim: f.nim,
    interest: f.interest, entryYear: f.entryYear, relevantGrades: f.relevantGrades,
  }));
  const result = await prisma.$transaction(async tx => {
    const completed = await tx.auditLog.findFirst({ where: { action: ACTION, entityType: "demo" } });
    const previous = await tx.auditLog.findFirst({ where: { action: PREVIOUS_ACTION, entityType: "demo" } });
    const students = await tx.user.findMany({ where: { role: UserRole.MAHASISWA },
      select: { id: true, name: true, email: true, studentProfile: { select: { nim: true, entryYear: true } } } });
    if (await tx.studentProfile.count() !== students.length) throw new Error("Profil tidak cocok dengan jumlah akun mahasiswa; dibatalkan.");
    const oldIds: string[] = [];
    let newCount = 0;
    for (const student of students) {
      const p = student.studentProfile;
      if (!p) throw new Error("Akun tanpa profil terdeteksi; dibatalkan.");
      const old = legacy.get(p.nim);
      const fresh = next.get(p.nim);
      if (old && student.email === old.nim + "@spk.test" && student.name === old.name) {
        oldIds.push(student.id);
      } else if (fresh && student.email === fresh.email && student.name === fresh.name && p.entryYear === fresh.entryYear) {
        newCount++;
      } else {
        throw new Error("Ada akun mahasiswa di luar fixture demo atau identitas telah diubah; tidak ada data dihapus.");
      }
    }
    if (completed) {
      if (oldIds.length === 0 && newCount === 350) return { already: true, removed: 0, applications: 0, runs: 0, inserted: 0 };
      throw new Error("Batch penggantian telah tercatat, tetapi data berbeda; tidak melakukan reset ulang.");
    }
    if (oldIds.length !== 45 || newCount !== (previous ? 350 : 0)) {
      throw new Error("Jumlah fixture lama/tambahan tidak sesuai 45 atau 395 mahasiswa; penggantian dibatalkan.");
    }
    if (!previous) {
      const emailConflict = await tx.user.findFirst({ where: { email: { in: fixtures.map(f => f.email) } } });
      const nimConflict = await tx.studentProfile.findFirst({ where: { nim: { in: fixtures.map(f => f.nim) } } });
      if (emailConflict || nimConflict) throw new Error("Email atau NIM bertabrakan; penggantian dibatalkan.");
    }
    // Application deletion cascades to guidance notes; recommendation runs cascade to results.
    // Files on the private volume are retained, not deleted by this database-only reset.
    const applications = await tx.application.deleteMany({ where: { studentId: { in: oldIds } } });
    await tx.guidanceNote.deleteMany({ where: { authorId: { in: oldIds } } });
    const runs = await tx.recommendationRun.deleteMany({ where: { studentId: { in: oldIds } } });
    const removed = await tx.user.deleteMany({ where: { id: { in: oldIds }, role: UserRole.MAHASISWA } });
    if (removed.count !== 45) throw new Error("Jumlah penghapusan berbeda; transaksi dibatalkan.");
    if (!previous) {
      const createdUsers = await tx.user.createMany({ data: users });
      const createdProfiles = await tx.studentProfile.createMany({ data: profiles });
      if (createdUsers.count !== 350 || createdProfiles.count !== 350) throw new Error("Jumlah insert tidak lengkap.");
    }
    if (await tx.studentProfile.count() !== 350 || await tx.user.count({ where: { role: UserRole.MAHASISWA } }) !== 350)
      throw new Error("Jumlah akhir bukan 350; transaksi dibatalkan.");
    for (const year of YEARS) {
      if (await tx.studentProfile.count({ where: { entryYear: year } }) !== PER_YEAR)
        throw new Error("Jumlah angkatan tidak sesuai; transaksi dibatalkan.");
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: ACTION, entityType: "demo", metadata: {
      synthetic: true, removed: removed.count, applicationsRemoved: applications.count, recommendationRunsRemoved: runs.count,
      students: 350, cohorts: { "2023": 175, "2024": 175 }, emailDomain: "spk.test", passwordPolicy: "NIM_DEMO_ONLY",
      reusedPreviousBatch: Boolean(previous),
    } } });
    return { already: false, removed: removed.count, applications: applications.count, runs: runs.count, inserted: previous ? 0 : 350 };
  }, { timeout: 120000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  console.log(result.already ? "Penggantian sudah selesai sebelumnya; tidak ada perubahan." :
    "Penggantian selesai. Akun lama dihapus: " + result.removed + "; akun baru dibuat: " + result.inserted +
    "; pengajuan lama dihapus: " + result.applications + "; riwayat SAW lama dihapus: " + result.runs);
  console.log("Total: 350 mahasiswa SIMULASI (2023: 175; 2024: 175).");
  for (const year of YEARS) {
    const f = fixtures.find(row => row.entryYear === year)!;
    console.log("Contoh login " + year + ": " + f.email + " / NIM " + f.nim);
  }
  console.log("Password = NIM masing-masing, khusus demo lokal. Admin, DPM, mitra dan bobot tidak diubah.");
}

main().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => prisma.$disconnect());
