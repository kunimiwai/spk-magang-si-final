# Baseline Kebutuhan SPK Magang SI

Status: **Baseline awal — perlu validasi pada tahap analisis rinci.**

Sumber utama: prototipe HTML SPK Magang SI yang diberikan pengguna. Dokumen ini merangkum perilaku yang terlihat pada prototipe; bagian yang belum dijelaskan oleh sumber tidak dianggap sebagai keputusan final.

## 1. Aktor dan batas akses

### Admin/Prodi
- Mengelola data mahasiswa dan mitra tempat magang.
- Mengelola kriteria dan bobot.
- Menjalankan/melihat analisis K-Means dan SAW.
- Melihat hasil rekomendasi.
- Memeriksa kelengkapan proposal mahasiswa.
- Meneruskan berkas ke mitra dan mencatat keputusan mitra.
- Menetapkan DPM setelah mitra menerima mahasiswa.
- Mengelola akun, termasuk impor akun mahasiswa dari Excel/CSV.
- Melihat informasi struktur basis data.

### Mahasiswa
- Mengelola profil peminatan dan nilai mata kuliah relevan.
- Melihat rekomendasi mitra dan alasan rekomendasi.
- Mengajukan magang dan mengunggah proposal.
- Melihat status dan riwayat pengajuan.
- Melihat catatan DPM dan notifikasi.

### DPM
- Melihat mahasiswa yang ditetapkan kepadanya.
- Melihat tempat magang dan catatan bimbingan.
- Menambahkan catatan bimbingan.
- Tidak menjalankan K-Means atau SAW dan tidak mengelola penempatan.

## 2. Data dan analisis keputusan

- Peminatan yang ditampilkan: DTA, PSI, dan SIA.
- Nilai mata kuliah relevan memakai konversi A=4, B=3, C=2, D=1, E=0; maksimal satu mata kuliah semester 5 dan maksimal dua mata kuliah semester 6, dengan minimal satu nilai terisi.
- Impor mahasiswa menerima XLSX, XLS, dan CSV dengan kolom NIM, nama, angkatan, peminatan, serta email/password opsional.
- Profil mitra memiliki nilai kesesuaian bidang, jarak, nilai minimum, status lowongan, dan informasi sumber/verifikasi.
- K-Means mengelompokkan profil mitra; prototipe menghitung ulang klaster setelah data mitra ditambah, diubah, atau dihapus, dan mempertahankan minimal lima mitra agar analisis dapat dijalankan.
- SAW menghasilkan skor dan urutan alternatif berdasarkan kriteria serta bobot.
- Antarmuka menampilkan alasan rekomendasi, termasuk kesesuaian peminatan, klaster, jarak, dan pemenuhan nilai minimum.
- Tersedia uji sensitivitas dengan perubahan bobot ±20%.
- Rincian formula, normalisasi, penanganan nilai kosong, dan aturan kelayakan harus ditetapkan serta diuji sebelum hasil dipakai sebagai keputusan operasional.

## 3. Alur pengajuan

1. Mahasiswa memilih mitra dari rekomendasi dan mengajukan magang.
2. Admin/Prodi memeriksa proposal.
3. Jika belum sesuai, berkas dikembalikan agar diperbaiki.
4. Jika lengkap, Admin/Prodi meneruskan proposal kepada mitra melalui email atau surat.
5. Admin/Prodi mencatat keputusan mitra.
6. Jika diterima, Admin/Prodi menetapkan DPM.
7. Mahasiswa dan DPM menerima informasi terkait.
8. DPM mencatat bimbingan.

Mitra tidak memiliki akun pada prototipe. Keputusan mitra dicatat oleh Admin/Prodi setelah diterima melalui kanal eksternal.

## 4. Aturan yang tampak pada prototipe

- Mahasiswa tidak dapat mengajukan pengajuan lain selama pengajuan aktif masih diproses.
- Jika mitra menolak, mahasiswa dapat mengajukan ke mitra lain.
- DPM ditetapkan setelah mitra menerima mahasiswa.
- Proposal wajib tersedia sebelum berkas dinyatakan lengkap.
- DPM hanya melihat mahasiswa yang ditetapkan kepadanya.
- Status mitra yang belum terverifikasi perlu dikonfirmasi; tidak boleh diasumsikan tersedia.
- Mitra tidak mempunyai akun sistem.

Aturan tersebut perlu dipindahkan menjadi validasi server-side dan pengujian integrasi, bukan hanya perilaku antarmuka.

## 5. Area yang belum ditentukan sumber

Prototipe tidak cukup untuk menetapkan kebijakan berikut secara pasti:
- Kebijakan retensi dan penghapusan dokumen.
- Format final rubrik skor dan definisi seluruh kriteria.
- Kebijakan multi-pengajuan dan periode magang.
- Mekanisme reset kata sandi dan verifikasi email.
- Persetujuan final atas perubahan bobot dan hasil analisis.
- Detail audit, backup, pemulihan, serta deployment produksi.

Keputusan tersebut harus didokumentasikan sebelum implementasi terkait.
