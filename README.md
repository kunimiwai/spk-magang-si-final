# SPK Magang SI

Sistem Pendukung Keputusan rekomendasi tempat magang berdasarkan peminatan untuk mahasiswa Sistem Informasi UIN Raden Fatah Palembang.

Implementasi ini merupakan repository baru yang berdiri sendiri. Prototipe HTML **SPK Magang SI** menjadi acuan antarmuka dan alur. Data contoh yang tertanam pada prototipe tidak disalin sebagai data operasional atau dianggap sebagai data institusi yang telah diverifikasi.

## Teknologi

| Komponen | Teknologi |
|---|---|
| Web | Next.js 16, React 19, TypeScript |
| API | NestJS 11, TypeScript |
| Database | MySQL 8.4 |
| ORM/migrasi | Prisma 6 |
| Clustering | Python 3.12, NumPy |
| Deployment lokal | Docker Compose |

## Modul

- Landing page dan login.
- Peran Admin/Prodi, Mahasiswa, dan DPM. Mitra tidak memiliki akun.
- Pengelolaan akun, data mahasiswa, data mitra, kriteria, dan versi bobot; impor akun mahasiswa dari XLSX, XLS, dan CSV (maksimal 500 baris/5 MB).
- Nilai mata kuliah peminatan DTA, PSI, dan SIA; maksimal satu mata kuliah semester 5 dan maksimal dua mata kuliah semester 6, dengan minimal satu nilai terisi, sesuai batas pada prototipe.
- K-Means dengan standardisasi z-score, inisialisasi farthest-first deterministik, evaluasi SSE dan silhouette, minimal lima mitra aktif dengan skor lengkap, serta perhitungan ulang otomatis ketika data mitra berubah.
- SAW dengan tiga kriteria sesuai prototipe: kesesuaian bidang (benefit, 0,50), kecocokan nilai (benefit, 0,30), dan jarak (cost, 0,20). Bobot disimpan per versi dan dapat diuji sensitivitas ±20%.
- Rekomendasi personal, snapshot perhitungan, peringkat, penjelasan normalisasi, dan label klaster.
- Pengajuan magang, unggah proposal PDF/DOCX, unggah transkrip PDF/JPG/PNG, pemeriksaan berkas, penerusan ke mitra melalui kanal eksternal, pencatatan keputusan mitra, dan penetapan DPM.
- Catatan bimbingan, notifikasi, dan audit log.
- Dokumen disimpan di volume privat dan diakses melalui endpoint terotorisasi. Transkrip dibatasi 5 MB dan proposal 10 MB. Kata sandi sementara impor dibuat acak dan hanya dikembalikan satu kali kepada Admin; email kosong mengikuti format prototipe NIM@spk.test.

## Menjalankan aplikasi dengan Docker

Persyaratan: Docker Desktop dengan Docker Compose.

1. Salin **.env.example** menjadi **.env**.
2. Ganti seluruh nilai contoh, terutama **MYSQL_PASSWORD**, **MYSQL_ROOT_PASSWORD**, dan **JWT_ACCESS_SECRET**. Gunakan kata sandi basis data yang aman dan karakter alfanumerik agar aman sebagai URL.
3. Jalankan:

    docker compose up --build -d

4. Buat kriteria dan bobot awal sesuai prototipe:

    docker compose run --rm migrate npx tsx apps/api/prisma/seed-reference.ts

5. Buat akun Admin pertama menggunakan **BOOTSTRAP_ADMIN_EMAIL** dan **BOOTSTRAP_ADMIN_PASSWORD** pada .env:

    docker compose run --rm migrate npx tsx apps/api/prisma/seed.ts

6. Buka **http://localhost:3000** dan masuk menggunakan kredensial Admin dari .env.

API tersedia pada **http://localhost:4000/api**; layanan clustering hanya tersedia di jaringan internal Docker. MySQL dipetakan ke port lokal **3307**. Proposal dan transkrip berada pada named volume **private_docs**, bukan folder publik web.

## Seed simulasi opsional (lokal saja)

Setelah menjalankan seed referensi dan admin, pada database kosong selain admin/kriteria:

    docker compose run --rm -e ALLOW_DEMO_SEED=1 migrate npx tsx apps/api/prisma/seed-demo.ts

Seed ini menyalin 31 mitra, 45 profil mahasiswa dan nilai, 3 DPM, serta 4 contoh pengajuan dari prototipe HTML terbaru. Dokumen contoh diberi label SIMULASI. Kata sandi demo acak dicetak satu kali, tidak sama dengan kata sandi HTML. Admin tetap memakai kredensial sebelumnya. Seed menolak database yang telah memiliki data operasional/demo; tidak menghapus atau menimpa data. Status semua mitra perlu konfirmasi dan verifikasi belum ada; skor, jarak, serta syarat nilai adalah estimasi. Jangan gunakan data ini untuk keputusan nyata. Setelah seed, jalankan K-Means dan SAW dari dashboard.

### Reset seluruh mahasiswa demo menjadi 400 akun baru (opsional, destruktif)

Untuk database demo lokal yang sudah menjalankan seed demo awal. Menghapus semua akun mahasiswa demo lama, baik batch 45, 350, 395 maupun jumlah lain, kemudian membuat 400 akun baru (200 angkatan 2023 dan 200 angkatan 2024). Nama fiktif tetap 400 identitas unik dengan variasi 1–4 kata (16 satu kata, 204 dua kata, 152 tiga kata, 28 empat kata), diacak antarangkatan. Email menggunakan semua kata nama dipisahkan titik, domain @spk.test. NIM baru memakai rentang akhiran 3001–3200; password NIM masing-masing disimpan sebagai hash scrypt. Versi ini dapat mengganti batch 400 versi sebelumnya. Jangan gunakan pada data operasional atau deployment publik.

Backup database dan volume dokumen terlebih dahulu. Pengajuan, catatan bimbingan terkait, profil, hasil SAW dan notifikasi mahasiswa lama ikut dihapus. File dokumen privat tetap berada di volume tanpa referensi lama; notifikasi admin/DPM lama mungkin masih tersisa. Admin, DPM, mitra, kriteria, bobot, hasil K-Means, audit log dan volume dipertahankan.

    docker compose -p spk-magang-demo stop web api
    docker compose -p spk-magang-demo up -d mysql
    docker compose -p spk-magang-demo build migrate
    docker compose -p spk-magang-demo run --rm --no-deps -e ALLOW_DEMO_SEED=1 -e REPLACE_DEMO_STUDENTS=1 migrate npx tsx apps/api/prisma/seed-demo-students.ts
    docker compose -p spk-magang-demo up -d

Gunakan nama project Compose yang sama dengan database sebelumnya. Jalankan baris terakhir hanya setelah seed sukses. Script memerlukan penanda demo awal dan menolak mahasiswa dengan email di luar @spk.test; semua penggantian berlangsung dalam satu transaksi. Pengulangan setelah sukses tidak menghapus batch baru. Tidak perlu reset volume. Jalankan SAW kembali sesuai kebutuhan.

## Pengembangan lokal tanpa Docker

- Node.js 22 dan npm 10.
- Python 3.12.
- MySQL 8.4.
- Atur DATABASE_URL, JWT_ACCESS_SECRET, CLUSTERING_URL, PRIVATE_UPLOAD_DIR, dan API_INTERNAL_URL.
- Instal dependensi: **npm ci**.
- Generate Prisma Client: **npm run db:generate --workspace @spk-magang/api**.
- Terapkan migrasi: **npm run db:migrate --workspace @spk-magang/api**.
- Seed referensi dan Admin: jalankan script yang sama dengan perintah Docker dari direktori apps/api.
- Jalankan web dan API melalui **npm run dev:web** serta **npm run dev:api**.
- Jalankan clustering dari services/clustering setelah memasang requirements.txt.

## Perhitungan

### Nilai relevan mahasiswa

Konversi nilai mata kuliah peminatan mengikuti prototipe: A=4, B=3, C=2, D=1, E=0. Nilai relevan adalah rerata bobot nilai yang diisi dikalikan 25.

### K-Means

Masukan klaster adalah skor mitra DTA, PSI, dan SIA. Setiap fitur distandardisasi menggunakan z-score populasi. Inisialisasi pusat dimulai dari baris pertama dan pusat berikutnya dipilih dari data dengan jarak terjauh ke pusat terdekat. Iterasi dibatasi 100 kali. Label klaster dipetakan ke bidang dominan secara satu-ke-satu, mengikuti pendekatan prototipe.

### SAW

Alternatif yang berstatus belum tersedia dikecualikan; status perlu konfirmasi tetap ditampilkan dengan peringatan. Nilai SAW menggunakan:
- Bidang: skor mitra pada peminatan mahasiswa, dinormalisasi dengan nilai maksimum.
- Nilai: min(1, nilai_relevan / nilai_minimum), lalu dinormalisasi dengan maksimum alternatif.
- Jarak: jarak minimum alternatif dibagi jarak mitra.

Skor akhir merupakan penjumlahan nilai normalisasi yang dikalikan bobot aktif. Rekomendasi bukan keputusan penerimaan; keputusan akhir tetap berasal dari mitra.

## Pengujian

- API: **npm test --workspace @spk-magang/api**.
- Build API: **npm run build --workspace @spk-magang/api**.
- Build web: **npm run build --workspace @spk-magang/web**.
- Clustering: pasang dependensi uji dengan **python -m pip install -r services/clustering/requirements-dev.txt**, lalu jalankan **pytest services/clustering**.
- CI GitHub Actions menjalankan instalasi terkunci melalui npm ci, audit dependensi produksi (gagal jika ada temuan high), validasi skema Prisma, migrasi MySQL, pengujian algoritma API, build API/web, pengujian Python, validasi Docker Compose, serta build dan smoke test stack lengkap.

## Status implementasi

Fondasi, skema/migrasi, autentikasi, hak akses, master data, impor mahasiswa, perhitungan inti, analisis K-Means/SAW, alur pengajuan, dokumen privat, notifikasi, dan antarmuka peran telah diimplementasikan. Status CI terakhir perlu diperiksa pada tab Actions. Sistem belum boleh dianggap siap produksi sebelum seluruh pengujian integrasi dan penerimaan pengguna dijalankan, kebijakan deployment/backup/restore ditetapkan, konfigurasi keamanan produksi ditinjau, serta data mitra dan akun institusi dimasukkan dan diverifikasi oleh pihak berwenang.
