# SPK Magang SI

Sistem Pendukung Keputusan rekomendasi tempat magang berdasarkan peminatan untuk mahasiswa Sistem Informasi UIN Raden Fatah Palembang.

Repository ini merupakan implementasi baru yang berdiri sendiri. Acuan kebutuhan dan antarmuka utama adalah prototipe HTML **SPK Magang SI** yang diberikan dalam percakapan. Data contoh pada prototipe hanya berfungsi sebagai ilustrasi dan tidak dianggap sebagai data institusi, mahasiswa, atau mitra yang telah terverifikasi.

## Ruang lingkup aplikasi

- Autentikasi dan hak akses Admin/Prodi, Mahasiswa, dan DPM.
- Pengelolaan data mahasiswa, mitra magang, kriteria, dan bobot.
- Pengelompokan profil mitra menggunakan K-Means.
- Perankingan rekomendasi mitra menggunakan SAW.
- Pengajuan mahasiswa, pemeriksaan proposal, penerusan berkas, pencatatan keputusan mitra, dan penetapan DPM.
- Catatan bimbingan dan notifikasi.
- Hasil analisis, uji sensitivitas bobot, serta informasi basis data.

Mitra tidak memerlukan akun. Admin/Prodi meneruskan berkas kepada mitra melalui kanal di luar sistem dan mencatat keputusan yang diterima.

## Arsitektur target

| Komponen | Teknologi |
|---|---|
| Web client | Next.js + TypeScript |
| API | NestJS + TypeScript |
| Database | MySQL 8.4 |
| ORM dan migrasi | Prisma |
| Mesin K-Means | Python |
| Perhitungan SAW | NestJS API |
| Lingkungan lokal | Docker Compose |

K-Means dijalankan ulang ketika data mitra yang menjadi masukan berubah. SAW dihitung berdasarkan profil mahasiswa, alternatif mitra yang memenuhi ketentuan, dan bobot kriteria aktif.

## Struktur repository

- `apps/web`: aplikasi web Next.js.
- `apps/api`: API NestJS dan akses data Prisma.
- `services/clustering`: layanan Python untuk K-Means.
- `docs`: kebutuhan, arsitektur, keputusan, dan panduan.
- `infra`: konfigurasi infrastruktur pendukung.

## Status

Tahap awal: baseline kebutuhan dan fondasi repository. Fitur dinyatakan selesai hanya setelah implementasi, pengujian, dan verifikasi alur terkait tersedia. Jangan menggunakan data demo sebagai data produksi.

## Prinsip pengembangan

1. Validasi hak akses dilakukan di backend, bukan hanya dengan menyembunyikan menu.
2. Perhitungan rekomendasi harus dapat ditelusuri: input, bobot, versi data, hasil klaster, skor SAW, dan peringkat.
3. Perubahan data mitra dan bobot harus memiliki jejak audit.
4. Data pribadi dan dokumen pengajuan tidak boleh dipublikasikan.
5. Status mitra yang belum terverifikasi tidak boleh ditampilkan sebagai lowongan tersedia.
