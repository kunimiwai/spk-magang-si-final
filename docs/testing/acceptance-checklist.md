# Checklist Uji Penerimaan SPK Magang SI

Status: **Belum dijalankan pada lingkungan institusi.** Checklist ini disiapkan untuk UAT setelah aplikasi dijalankan dengan konfigurasi dan data yang disetujui.

## 1. Persiapan

- [ ] Salin `.env.example` ke `.env` dan ganti seluruh secret.
- [ ] Jalankan MySQL, API, web, dan layanan clustering melalui Docker Compose.
- [ ] Terapkan migrasi dan seed kriteria/bobot.
- [ ] Buat akun Admin awal melalui mekanisme bootstrap.
- [ ] Verifikasi bahwa basis data belum berisi data contoh HTML.
- [ ] Siapkan data mitra yang sumber, alamat, jarak, skor bidang, nilai minimum, dan status lowongannya telah diverifikasi.

## 2. Admin/Prodi

### Akun dan mahasiswa
- [ ] Login Admin dan pastikan nama akun ditampilkan dengan benar.
- [ ] Buat akun mahasiswa dengan NIM 8–14 digit, peminatan DTA/PSI/SIA, dan angkatan 2000–2099.
- [ ] Edit nama, email, NIM, peminatan, dan angkatan mahasiswa.
- [ ] Pastikan perubahan peminatan mengosongkan nilai lama agar tidak salah dipakai.
- [ ] Impor CSV/XLS/XLSX; uji baris valid, NIM duplikat, email duplikat, dan format salah.
- [ ] Simpan kata sandi sementara hasil impor sebelum meninggalkan halaman.
- [ ] Pastikan akun yang dinonaktifkan tidak dapat login.

### Mitra dan K-Means
- [ ] Tambahkan lima mitra aktif dengan alamat, jarak positif, nilai minimum positif, dan skor DTA/PSI/SIA lengkap.
- [ ] Pastikan nama mitra duplikat ditolak tanpa membedakan kapitalisasi.
- [ ] Ubah skor mitra dan pastikan hasil K-Means otomatis dihitung ulang.
- [ ] Pastikan hasil klaster menampilkan SSE, silhouette, evaluasi jumlah klaster, nama mitra, dan label dominan.
- [ ] Pastikan sistem menolak pengarsipan mitra berskor lengkap jika tindakan itu membuat jumlah mitra aktif dengan skor DTA/PSI/SIA lengkap kurang dari lima.
- [ ] Pastikan hasil klaster lama tidak digunakan ketika snapshot mitra telah berubah.

### SAW dan bobot
- [ ] Pastikan bobot awal bidang/nilai/jarak adalah 0,50/0,30/0,20.
- [ ] Simpan versi bobot baru dengan angka masukan yang tidak berjumlah 1 dan pastikan sistem menormalisasi total bobot tersimpan menjadi 1; total nol harus ditolak.
- [ ] Jalankan SAW seluruh mahasiswa dan periksa matriks input, normalisasi benefit/cost, nilai terbobot, skor, dan peringkat.
- [ ] Periksa uji sensitivitas ±20%.
- [ ] Pastikan mitra berstatus tidak tersedia tidak ikut dirangking, sedangkan perlu konfirmasi tetap dapat ditampilkan dengan penanda.

### Pengajuan dan DPM
- [ ] Periksa proposal mahasiswa.
- [ ] Kembalikan berkas dan pastikan mahasiswa menerima notifikasi.
- [ ] Pastikan berkas tidak dapat dinyatakan lengkap tanpa proposal.
- [ ] Teruskan proposal dan pastikan waktu penerusan tercatat.
- [ ] Catat keputusan mitra diterima/ditolak.
- [ ] Pastikan DPM hanya dapat ditetapkan setelah keputusan diterima.
- [ ] Pastikan Admin tidak dapat menonaktifkan DPM yang masih memiliki mahasiswa bimbingan.
- [ ] Pastikan beban bimbingan DPM sesuai daftar penugasan.

## 3. Mahasiswa

- [ ] Login dan periksa profil serta peminatan.
- [ ] Isi minimal satu nilai; semester 5 menyediakan satu mata kuliah dan semester 6 maksimal dua dari tiga mata kuliah.
- [ ] Pastikan nilai D dan E tetap dapat disimpan dan dihitung.
- [ ] Pastikan lebih dari dua nilai semester 6 ditolak.
- [ ] Unggah transkrip PDF/JPG/PNG maksimal 5 MB dan unduh kembali.
- [ ] Periksa rekomendasi, alasan, nilai relevan, status verifikasi mitra, dan sensitivitas bobot.
- [ ] Ajukan ke mitra yang tersedia atau perlu konfirmasi.
- [ ] Pastikan pengajuan aktif kedua ditolak sampai pengajuan sebelumnya selesai/ditolak.
- [ ] Unggah proposal PDF atau DOCX maksimal 10 MB.
- [ ] Periksa notifikasi perubahan status, penetapan DPM, dan catatan bimbingan.

## 4. DPM

- [ ] Login sebagai DPM dan pastikan hanya mahasiswa yang ditetapkan yang terlihat.
- [ ] Pastikan DPM tidak dapat membuka pengajuan milik DPM lain.
- [ ] Tambahkan catatan bimbingan pada pengajuan diterima.
- [ ] Pastikan catatan muncul pada akun mahasiswa dan notifikasi terkirim.
- [ ] Pastikan DPM tidak memiliki menu pengelolaan mitra, K-Means, SAW, atau penempatan.

## 5. Keamanan dan operasional

- [ ] Uji akses endpoint lintas peran dan kepemilikan.
- [ ] Uji pembatasan percobaan login.
- [ ] Uji unggahan file dengan ekstensi/MIME/isi yang tidak cocok.
- [ ] Uji file yang melampaui batas ukuran.
- [ ] Pastikan dokumen tidak dapat diakses melalui URL publik atau direktori web.
- [ ] Uji pemulihan basis data dari backup.
- [ ] Tetapkan retensi dokumen, monitoring, secret management, dan prosedur insiden.
- [ ] Lakukan UAT bersama pihak Prodi dan perwakilan mahasiswa/DPM.

## Kriteria penerimaan

Sistem baru dapat dinyatakan diterima setelah seluruh skenario kritis lulus, data mitra dan rubrik disahkan, hasil rekomendasi diverifikasi oleh pihak berwenang, serta backup/restore dan kontrol akses diuji pada lingkungan target.
