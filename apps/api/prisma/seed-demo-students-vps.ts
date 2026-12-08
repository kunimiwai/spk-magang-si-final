// Public VPS demo: synthetic identities only, independent random credentials.
import { PrismaClient, UserRole, Prisma } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { statSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { INTERESTS, SUBJECTS, validateRelevantGrades } from "../src/students/student-subjects";

const prisma = new PrismaClient();
const ACTION = "DEMO_STUDENTS_400_SECURE_VPS_V1";
// Fixed synthetic fixture: varied Indonesian names, shuffled across both cohorts.
const NAMES = [
  "Yumna Raharja",
  "Shaka Fawwaz",
  "Atha Alghifari Wibowo",
  "Rangga Firmansyah",
  "Galang Fadhlan",
  "Hanifa Aprilia",
  "Akbar Rafiansyah Puspitasari",
  "Burhan Widodo",
  "Nanda Nuraini Budiarto",
  "Atha Adiwangsa",
  "Hanifa Andalas",
  "Kurnia Ananda",
  "Kamal Fadillah",
  "Akbar Alfaruq",
  "Arkan Ramadhan Mursyid",
  "Suci Fitriani Adelia",
  "Isna Putri",
  "Jelita Humairah Fauziah",
  "Fitri Azzura",
  "Malika Azzahira Maharani Wijaya",
  "Ridho Anugrah Wicaksono Amandari",
  "Wahyu Prasetya",
  "Salsabila Hanifah",
  "Rehan Kurniawan Mahardika",
  "Amira Anindita",
  "Rayhan Puspitasari",
  "Fitria Azzura",
  "Heru Ardiansyah Adelia",
  "Jelita Salsabila Saraswati",
  "Dwi Shiddiq Abimanyu Pratiwi",
  "Aditya",
  "Maira Nurhayati Salsabila Rinaldi",
  "Jefri Zayyan Wiratama",
  "Siti Qurrata Rasyid",
  "Rara Melinda Kartika Pranata",
  "Fitri Puspa Pahlevi",
  "Dimas Andalas",
  "Adi Fitrani",
  "Candra Aryasatya",
  "Indira Aprilia Adiningsih",
  "Tasya Sasmita",
  "Elsa Khairunnisa",
  "Ratu Aulia Pambudi",
  "Amel Melinda",
  "Jesica Hanifah",
  "Dwi Haqqi Daniswara",
  "Humaira Humairah",
  "Eko Daniswara",
  "Dani Sulaiman",
  "Winda Wulandari Wibowo",
  "Diah Puspa",
  "Bayu Alfatih Naufal",
  "Zahra Ananda",
  "Miko Halim",
  "Nia Nuraini Pahlevi",
  "Balqis",
  "Samuel Zulkarnain",
  "Kayla Azzura",
  "Zhafira Amalia",
  "Jelina Rahayu Alamsyah",
  "Hanif Aryasatya",
  "Rifa Khadijah Rinaldi",
  "Laila Wulandari",
  "Raysa Melinda Fauziah",
  "Dzaki Maulana Zulkarnain",
  "Khairina Khairunnisa Suhendra",
  "Indah Faiha",
  "Elina Anindita",
  "Ihsan Fauzi Pratama Utami",
  "Intan Qurrata",
  "Shania Hanifah Mahardika",
  "Hilda Faiha",
  "Beni Hidayat Adelia",
  "Ayu Azzahira Rachma Suryani",
  "Jelina Rahayu Utami",
  "Nadhira Cahyani Zulkarnain",
  "Adam Ridhwan",
  "Daffa Kurniawan Lesmana",
  "Fadli Sulaiman",
  "Rizka Syahira Ningsih Kusuma",
  "Nabila Khadijah Salsabila",
  "Mila Fitriani",
  "Fathan Ardiansyah Putra",
  "Meysa Hanifah",
  "Suci Lutfiana",
  "Humaira Zahira Daniswara",
  "Karina Azzura Hartono",
  "Aqila Maharani Salim",
  "Adelia Safitri",
  "Nasywa Hanifah Halim",
  "Shinta Ningsih",
  "Raka Sulaiman",
  "Hilmi Mulyani",
  "Andre Alamsyah Saraswati",
  "Adam Zainuddin Pambudi",
  "Mutia",
  "Alvin Mulyani",
  "Cahyani Azzahra Pratiwi",
  "Zaki",
  "Dzaki Nugroho",
  "Berliana Puspa Widodo",
  "Miftah Fadhlan Nirmala",
  "Nurul Ramadhani Salsabila Darmawan",
  "Fania Rukmini",
  "Lidia",
  "Samuel Rasyid Wicaksono Wisesa",
  "Zaskia Rania Martadinata",
  "Yuni Azzahra Yuliani",
  "Fira Nadhifah",
  "Talitha Alamsyah",
  "Zidan Pradana",
  "Feby Putri",
  "Arini Rukmini",
  "Miftah Rafiansyah Alamsyah",
  "Intan",
  "Hakim Ibrahim",
  "Rizka Azzura Saputri",
  "Shaka Alamsyah Rachman",
  "Haris Nurrahman Saraswati",
  "Lidia Maharani Siregar",
  "Akmal Hidayat Pertiwi",
  "Wildan Hidayati",
  "Bagas Athallah",
  "Karina Azizah",
  "Desi Amandari",
  "Pertiwi Ramadhani Fauziah",
  "Salman Hidayatullah Pertiwi",
  "Fathia Utami",
  "Khairina Khairunnisa Fadillah",
  "Azzam Wicaksono",
  "Elina Mutiara Saraswati",
  "Aji Rasyid Naufal",
  "Shafa Raharja",
  "Riska Puspa",
  "Yoga Hidayat",
  "Tria Ningsih Purnamasari",
  "Qonita Hani",
  "Ubaid Alfarizi Sumantri",
  "Yuni Aprilia Mahardika",
  "Ardi Ridhwan Wisesa",
  "Malik Alhakim Naufal",
  "Bunga Nabila Permata",
  "Pram",
  "Ghifari Munawar",
  "Citra",
  "Mahdi Zainuddin Hapsari",
  "Alfan Adinata",
  "Muhammad Rasyid",
  "Fahmi Rafiansyah",
  "Noval Alghifari",
  "Ahmad Fauzi Wibowo",
  "Habib Rasyid Daniswara",
  "Nizar Alamsyah",
  "Kayla Hamzah",
  "Bintang Alfatih",
  "Aurelia Azhari",
  "Zalfa",
  "Pram Danendra Sasmita",
  "Zulfikar Alfarizi",
  "Hasna",
  "Rafif Alfaruq Wiratama",
  "Rasyid Rafiansyah",
  "Sari Nuraini",
  "Alika Nuraini Hamzah",
  "Rania Anindita Fauziah",
  "Bima Ramadhan",
  "Guntur Pradana Putra",
  "Rina Puspa Lesmana",
  "Rian Hidayatullah",
  "Yusuf Fathurrahman Nurrahman Putra",
  "Yusuf Permata",
  "Dedi Kurniawan",
  "Agung Rafiansyah",
  "Rian Ardiansyah Putri",
  "Surya Rakhman",
  "Teguh Fathir",
  "Kesha Nabila Sasmita",
  "Raka Ardiansyah Kusuma",
  "Adi Fawwaz",
  "Fauzan Nugroho Amandari",
  "Rizky Ridhwan",
  "Nura Rahma",
  "Luthfia Qurrata",
  "Rama Fathir",
  "Haris Alfarizi",
  "Rangga Rasyid Ridhwan Wibowo",
  "Arya Ardiansyah Nursalim",
  "Olivia Puspa Mutiara Rakhman",
  "Dinda Amalia Ananda",
  "Salsa Saraswati",
  "Ahmad Akbar Hidayati",
  "Daffa Alghifari Pranata",
  "Lathifa Daniswara",
  "Tiara Wijaya",
  "Bunga Hani",
  "Azzam Nugroho Hidayati",
  "Randi Prasetya Pranata",
  "Elsa Kartika",
  "Vina Lutfiana Mardiana",
  "Dimas Nabil",
  "Hanan Kurniawan Widodo",
  "Tiara Qurrata Widodo",
  "Yogi Lesmana",
  "Rafi Aryasatya Hidayati",
  "Yoga Mahendra Rasyid",
  "Hilmi Ridhwan",
  "Abdullah Fawwaz",
  "Dedi Fadhlan Alfatih Amandari",
  "Vania Syahira",
  "Hasna Azzura",
  "Aqila Siregar",
  "Kamal Danendra",
  "Lisa Zahira Mardiana",
  "Hafiz Erlangga",
  "Arini Nurhayati Rakhman",
  "Putri Aulia",
  "Miko Shiddiq Munawar",
  "Irfan Prasetya Anggraini",
  "Damar Wicaksono Suhendra",
  "Zaid Saputra Azhari",
  "Alif Zainuddin Suryani",
  "Vina Wulandari Rahayu Pratiwi",
  "Syahrul Athallah Rinaldi",
  "Danis Mahendra",
  "Kafi Zayyan Abdurrahman Adelia",
  "Imam Santoso",
  "Alesha Nabila Pambudi",
  "Safira Safitri",
  "Haikal Nabil Pranata",
  "Andre Aryasatya",
  "Farah Kartika Pertiwi",
  "Tasya",
  "Anindya Cahyani",
  "Sakinah Nadzira Zulkarnain",
  "Arif Munawar",
  "Nanda Azizah Wijaya",
  "Amira Permata",
  "Iqbal Haqqi",
  "Alya Sasmita",
  "Irfan Ridhwan",
  "Aini Puspitasari",
  "Najwa Maharani",
  "Bintang Abdurrahman Kusuma",
  "Rara Azzura Mutiara Ghozali",
  "Dwi Maharani Nadhifah Ananda",
  "Firdaus Alghifari",
  "Mira Azzura Permata",
  "Surya Rahmat",
  "Firdaus Fathurrahman Akbar Hermawan",
  "Laras Sasmita",
  "Ratu Ramadhani Ramadani",
  "Nadia Syahira",
  "Rona Febrianti",
  "Abdan Firmansyah Salsabila",
  "Ismail Alfarizi Abimanyu Pertiwi",
  "Rizal Fawwaz Adelia",
  "Fajar Alfarizi",
  "Oki Alfarhan Budiarto",
  "Melati Azzahra",
  "Kirana Hapsari",
  "Cahyani Rukmini",
  "Aurelia Syahira",
  "Asya Puspa Jauhari",
  "Siti Azhari",
  "Lisa Syahira",
  "Taufik Fawwaz Adiningsih",
  "Haikal Syahputra",
  "Pandu Aryasatya",
  "Abizar Hidayatullah",
  "Erina Azzahra Kusuma",
  "Andini Fadhilah",
  "Rasyid Halim",
  "Raysa Nurhayati Rakhman",
  "Qonita Azizah Santoso",
  "Syifa Faiha Salim",
  "Reza Alamsyah",
  "Malika Melinda Wisesa",
  "Balqis Prameswari",
  "Farah Nabila Adiningsih",
  "Vania Aprilia Jauhari",
  "Bella Mutiara Naufal",
  "Hanif Abdurrahman Rahayu",
  "Galang Syahputra",
  "Rudi Akbar Azhari",
  "Riko Nurrahman",
  "Hendra Syahputra",
  "Annisa Rahayu",
  "Aisyah Amalia Dewantara",
  "Angga Rafiansyah",
  "Zhafira Nurfadilah",
  "Danis Kurniawan",
  "Farhan Nugroho Rasyid",
  "Dani Alfaruq Adiningsih",
  "Maira Ningsih Maharani Hartono",
  "Pandu Alfatih Halim",
  "Dinda Rania",
  "Rafif Abdurrahman Fauziah",
  "Sekar Nadhifah",
  "Rayhan",
  "Shinta Kartika",
  "Lukman Wibowo",
  "Hana Nurhayati",
  "Habib",
  "Dwi Rizqia Jauhari",
  "Nabila Salsabila Erlangga",
  "Gita Fitriani",
  "Wildan Hidayatullah Putri",
  "Icha Azizah Nadhifah Jauhari",
  "Nayla Nadine Wisesa",
  "Jesica Rizqia",
  "Mahdi Akbar Firmansyah Nugraha",
  "Bella Rakhman",
  "Rifqi Halim",
  "Mila Nadine",
  "Ega Pratiwi",
  "Ammar Nurrahman",
  "Fadila Anindita Rinaldi",
  "Reni Nadhifah Adiningsih",
  "Yumna Fadhilah Hidayati",
  "Kevin Pradana",
  "Kevin Adelia",
  "Rifa Amalia Salim",
  "Fadli Firmansyah Permata",
  "Salsabila Azzahra Widodo",
  "Zaid Nugroho",
  "Aditya Abimanyu Daniswara",
  "Salma Ramadhani Adelia",
  "Indira Puspa",
  "Naura Qurrata",
  "Ridho Rafiansyah Pranata",
  "Melinda Safitri Rasyid",
  "Ivan Alhakim",
  "Anisa Azzahira Mulyani",
  "Shafa Melinda Munawar",
  "Elang Firmansyah Rachman",
  "Nabil Hidayat",
  "Reza",
  "Fikri Akbar Ananda",
  "Melinda Rahayu",
  "Sakinah Maharani Halim",
  "Ubaid Nugroho",
  "Kirana Azzahira",
  "Umar Haqqi Nirmala",
  "Farhan Shiddiq Santoso",
  "Indah Cahyani",
  "Naura Halim",
  "Zulaika Nugraha",
  "Zidan Nugroho Pradipta",
  "Mira Nuraini",
  "Lukman Hidayat Haqqi Fauziah",
  "Damar Alfatih",
  "Putri Hanifah Faiha Salsabila",
  "Fathan Hidayat Anggraini",
  "Ilham Abdurrahman",
  "Feby Hanifah",
  "Ratih Cahyani Faiha Syahriani",
  "Nura Nurfadilah",
  "Berliana Haryanto",
  "Emil Hidayat",
  "Angga Amandari",
  "Syahrul Alhakim Wibowo",
  "Miftahul Humairah",
  "Nisa Hani Nursalim",
  "Azkia Nadzira",
  "Pertiwi Syahira",
  "Fitria Salsabila",
  "Zikri",
  "Abdullah Alfaruq",
  "Satria Rafiansyah Pratama Permata",
  "Abizar Fawwaz Erlangga",
  "Andini Wicaksana",
  "Arsyad Hidayat Daniswara",
  "Della Nadhifah Sasmita",
  "Jaka",
  "Anwar Alfatih",
  "Randi Alfatih Raharja",
  "Luthfi Alfatih",
  "Citra Anindita Oktaviani",
  "Naufal Abdurrahman",
  "Gilang Mahendra",
  "Zahra Hamzah",
  "Salman Alamsyah",
  "Azkia Wulandari",
  "Rafi Adiwangsa",
  "Nabil Wicaksono Ananda",
  "Emil Sulaiman",
  "Ratih Azizah",
  "Ammar Nabil",
  "Laila Wiratama",
  "Winda Fauziah",
  "Rendra Akbar",
  "Lestari Rahayu Daniswara",
  "Burhan Nurrahman",
  "Muhammad Pradana Fadhlan Ananda",
  "Bagas Rahmat",
  "Mizan Fathurrahman",
  "Wulan Alamsyah",
  "Nizar Hidayat Ramadani",
  "Yudha Fadillah Andalas",
  "Isna Suhendra"
];
const YEARS = [2023, 2024] as const;
const PER_YEAR = 200;

function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
}

function makeFixtures() {
  return YEARS.flatMap((year, cohort) => Array.from({ length: PER_YEAR }, (_, i) => {
    const index = cohort * PER_YEAR + i;
    const name = NAMES[index];
    // Reserve a separate four-digit suffix range for synthetic demo NIMs.
    const nim = String(year).slice(2) + "05145" + String(3001 + i);
    const email = name.toLowerCase().split(/\s+/).join(".") + "@spk.test";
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
    throw new Error("Reset khusus demo VPS: set ALLOW_DEMO_SEED=1 dan REPLACE_DEMO_STUDENTS=1.");
  }
  const fixtures = makeFixtures();
  if (fixtures.length !== 400 || new Set(fixtures.map(f => f.nim)).size !== 400 ||
      new Set(fixtures.map(f => f.email)).size !== 400) throw new Error("Fixture tidak unik atau jumlah salah.");
  const exportDir = "/seed-private";
  const directory = statSync(exportDir);
  if (!directory.isDirectory() || (directory.mode & 0o077) !== 0) throw new Error("Mount direktori privat /seed-private dengan izin 700.");
  const exportPath = join(exportDir, "akun-mahasiswa-" + randomBytes(8).toString("hex") + ".csv");
  const pendingPath = exportPath + ".pending";
  const passwords = fixtures.map(() => "Spk_" + randomBytes(24).toString("base64url"));
  const quote = (value: string | number) => '"' + String(value).replace(/"/g, '""') + '"';
  const csv = ["nama,nim,angkatan,email,password", ...fixtures.map((f, i) => [f.name, f.nim, f.entryYear, f.email, passwords[i]].map(quote).join(","))].join("\r\n") + "\r\n";
  const users: Prisma.UserCreateManyInput[] = fixtures.map((f, i) => ({
    id: randomBytes(15).toString("hex"), name: f.name, email: f.email,
    passwordHash: hash(passwords[i]), role: UserRole.MAHASISWA, isActive: true,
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
    if (students.length !== 45 || await tx.studentProfile.count() !== 45) throw new Error("Seed VPS hanya mengganti 45 mahasiswa demo awal. Jumlah lain ditolak untuk melindungi data.");
    if (await tx.user.findFirst({ where: { role: { not: UserRole.MAHASISWA }, email: { in: fixtures.map(f => f.email) } } }))
      throw new Error("Email baru bertabrakan dengan akun non-mahasiswa.");
    // Export before destructive work so credentials survive a successful DB commit.
    // A pending file is never advertised as valid until the transaction succeeds.
    writeFileSync(pendingPath, csv, { mode: 0o600, flag: "wx", flush: true });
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
      students: 400, cohorts: { "2023": 200, "2024": 200 }, emailDomain: "spk.test", passwordPolicy: "UNIQUE_RANDOM_192_BIT",
    } } });
    return { already: false, removed: removed.count, applications: applications.count, runs: runs.count };
  }, { timeout: 120000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  console.log(result.already ? "Seed 400 sudah dijalankan; tidak ada perubahan." :
    "Reset selesai. Akun mahasiswa lama dihapus: " + result.removed + "; 400 akun baru dibuat. Pengajuan lama dihapus: " +
    result.applications + "; riwayat SAW lama dihapus: " + result.runs);
  console.log("Total: 400 mahasiswa SIMULASI (2023: 200; 2024: 200).");
  if (!result.already) {
    renameSync(pendingPath, exportPath);
    console.log("CSV privat 400 akun: " + exportPath);
  } else {
    console.log("Tidak membuat password baru. Gunakan CSV dari proses seed pertama; jika tidak ada, reset password melalui admin.");
  }
  console.log("Password acak unik tidak ditampilkan di terminal. Admin, DPM, mitra dan bobot tidak diubah.");
}

main().catch(err => { console.error(err); process.exitCode = 1; }).finally(() => prisma.$disconnect());
