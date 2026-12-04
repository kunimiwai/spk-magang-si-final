# Arsitektur Sistem

## Konteks

Sistem dibangun sebagai aplikasi web dengan API terpisah dan mesin analisis klaster Python. Browser tidak mengakses database secara langsung.

## Komponen

1. **Next.js web**: antarmuka responsif untuk Admin/Prodi, Mahasiswa, dan DPM.
2. **NestJS API**: autentikasi, otorisasi, validasi, proses bisnis, audit, notifikasi, SAW, dan orkestrasi K-Means.
3. **MySQL 8.4**: penyimpanan data terstruktur.
4. **Prisma**: pemetaan model, query, dan migrasi database.
5. **Python clustering service**: menjalankan K-Means dengan input terstruktur dan mengembalikan label klaster serta metrik evaluasi.

## Aliran analisis

- Perubahan data mitra yang relevan menandai hasil klaster sebagai kedaluwarsa.
- API meminta layanan Python menghitung ulang klaster dari snapshot data mitra.
- Hasil analisis disimpan sebagai run yang dapat ditelusuri, termasuk parameter dan seed.
- Permintaan rekomendasi mengambil profil mahasiswa, alternatif yang memenuhi aturan kelayakan, skor bidang mitra, dan bobot aktif.
- API menghitung SAW dan menyimpan/menyajikan skor, peringkat, versi bobot, serta penjelasan.

Kegagalan layanan klaster tidak boleh diam-diam menghasilkan rekomendasi berdasarkan klaster lama tanpa penanda status.

## Keamanan dan integritas

- Semua endpoint memerlukan autentikasi kecuali endpoint publik yang secara eksplisit ditetapkan.
- Otorisasi berbasis peran dan kepemilikan data dilakukan di API.
- Dokumen proposal disimpan privat; akses melalui endpoint terotorisasi.
- Password disimpan sebagai hash adaptif, bukan plaintext.
- Perubahan data penting dan keputusan pengajuan dicatat pada audit log.
- Operasi yang mengubah status pengajuan menggunakan transaksi dan pemeriksaan transisi status.

## Lingkungan

Docker Compose menyediakan MySQL lokal. Kredensial hanya disimpan pada environment lokal dan tidak dikomit.
