// Local synthetic demo only. Never use predictable NIM passwords for real accounts.
import { PrismaClient, UserRole, Prisma } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { INTERESTS, SUBJECTS, validateRelevantGrades } from "../src/students/student-subjects";

const prisma = new PrismaClient();
const ACTION = "DEMO_STUDENTS_400_REPLACED";
const FIRST = ["Aulia", "Raka", "Nadia", "Farhan", "Nabila", "Fikri", "Zahra", "Rizal", "Amira", "Dimas", "Putri", "Ilham", "Salsa", "Bagas", "Intan", "Ardi", "Tiara", "Hafiz", "Nayla", "Reza", "Kayla", "Rafi", "Aisyah", "Fajar", "Dinda"];
const LAST = ["Nugraha", "Fauziah", "Aditya", "Febrianti", "Wibowo", "Anggraini", "Firmansyah", "Maharani", "Setiawan", "Amalia", "Prasetyo", "Wulandari", "Akbar", "Safitri", "Hakim", "Rosalina"];
const YEARS = [2023, 2024] as const;
const PER_YEAR = 200;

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
    const nim = String(year).slice(2) + "05145" + String(2001 + i);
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
    throw new Error("Reset khusus demo lokal: set ALLOW_DEMO_SEED=1 dan REPLACE_DEMO_STUDENTS=1.");
  }
  const fixtures = makeFixtures();
  if (fixtures.length !== 400 || new Set(fixtures.map(f => f.nim)).size !== 400 ||
      new Set(fixtures.map(f => f.email)).size !== 400) throw new Error("Fixture tidak unik atau jumlah salah.");
  const users: Prisma.UserCreateManyInput[] = fixtures.map(f => ({
    id: randomBytes(15).toString("hex"), name: f.name, email: f.email,
    passwordHash: hash(f.nim), role: UserRole.MAHASISWA, isActive: true,
  }));
  const profiles: Prisma.StudentProfileCreateManyInput[] = fixtures.map((f, i) => ({
    id: randomBytes(15).toString("hex"), userId: users[i].id!, nim: f.nim,
    interest: f.interest, entryYear: f.entryYear, relevantGrades: f.relevantGrades,
  }));
  const result = await prisma.$transaction(async tx => {
    const originalDemo = await tx.auditLog.findFirst({ where: { action: "DEMO_SEED_CREATED", entityType: "demo" } });
    const admin = await tx.user.findFirst({ where: { role: UserRole.ADMIN, isActive: true } });
    if (!originalDemo || !admin) throw new Error("Database bukan demo awal atau tidak memiliki admin aktif.");
    const students = await tx.user.findMany({ where: { role: UserRole.MAHASISWA },
      select: { id: true, name: true, email: true, studentProfile: { select: { nim: true, entryYear: true } } } });
    // Only reset demo identities. Refuse non-demo email accounts, even with an existing demo marker.
    if (students.some(s => !s.email.toLowerCase().endsWith("@spk.test"))) {
      throw new Error("Ada akun mahasiswa dengan email di luar domain demo @spk.test; reset dibatalkan untuk melindungi data nyata.");
    }
    if (await tx.studentProfile.count({ where: { user: { role: { not: UserRole.MAHASISWA } } } }))
      throw new Error("Ada profil mahasiswa milik role lain; reset dibatalkan.");
    const expected = new Map(fixtures.map(f => [f.nim, f]));
    const completed = await tx.auditLog.findFirst({ where: { action: ACTION, entityType: "demo" } });
    if (completed && students.length === 400 && students.every(s => {
      const f = s.studentProfile && expected.get(s.studentProfile.nim);
      return f && s.name === f.name && s.email === f.email && s.studentProfile!.entryYear === f.entryYear;
    })) return { already: true, removed: 0, applications: 0, runs: 0 };
    if (completed) throw new Error("Seed 400 telah dijalankan tetapi identitas/jumlah berubah. Tidak melakukan reset ulang otomatis.");
    if (await tx.user.findFirst({ where: { role: { not: UserRole.MAHASISWA }, email: { in: fixtures.map(f => f.email) } } }))
      throw new Error("Email baru bertabrakan dengan akun non-mahasiswa.");
    const ids = students.map(s => s.id);
    // Delete dependent data before users; profile and notification deletion cascade.
    // Retain the private document volume and unrelated records.
    const applications = await tx.application.deleteMany({ where: { studentId: { in: ids } } });
    await tx.guidanceNote.deleteMany({ where: { authorId: { in: ids } } });
    const runs = await tx.recommendationRun.deleteMany({ where: { studentId: { in: ids } } });
    const removed = await tx.user.deleteMany({ where: { id: { in: ids }, role: UserRole.MAHASISWA } });
    if (removed.count !== students.length) throw new Error("Jumlah akun yang dihapus tidak sesuai.");
    const createdUsers = await tx.user.createMany({ data: users });
    const createdProfiles = await tx.studentProfile.createMany({ data: profiles });
    if (createdUsers.count !== 400 || createdProfiles.count !== 400 ||
        await tx.studentProfile.count() !== 400 || await tx.user.count({ where: { role: UserRole.MAHASISWA } }) !== 400)
      throw new Error("Jumlah akhir bukan 400; transaksi dibatalkan.");
    for (const year of YEARS) {
      if (await tx.studentProfile.count({ where: { entryYear: year } }) !== PER_YEAR)
        throw new Error("Jumlah per angkatan tidak sesuai; transaksi dibatalkan.");
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: ACTION, entityType: "demo", metadata: {
      synthetic: true, removed: removed.count, applicationsRemoved: applications.count, recommendationRunsRemoved: runs.count,
      students: 400, cohorts: { "2023": 200, "2024": 200 }, emailDomain: "spk.test", passwordPolicy: "NIM_DEMO_ONLY",
    } } });
    return { already: false, removed: removed.count, applications: applications.count, runs: runs.count };
  }, { timeout: 120000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  console.log(result.already ? "Seed 400 sudah dijalankan; tidak ada perubahan." :
    "Reset selesai. Akun mahasiswa lama dihapus: " + result.removed + "; 400 akun baru dibuat. Pengajuan lama dihapus: " +
    result.applications + "; riwayat SAW lama dihapus: " + result.runs);
  console.log("Total: 400 mahasiswa SIMULASI (2023: 200; 2024: 200).");
  for (const year of YEARS) {
    const f = fixtures.find(row => row.entryYear === year)!;
    console.log("Contoh login " + year + ": " + f.email + " / NIM " + f.nim);
  }
  console.log("Password = NIM masing-masing, khusus demo lokal. Admin, DPM, mitra dan bobot tidak diubah.");
}

main().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => prisma.$disconnect());
