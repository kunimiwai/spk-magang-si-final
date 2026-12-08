# Standar UI SPK Magang SI

Seluruh role dan halaman menggunakan standar global di globals.css.
- Tombol dan input: tinggi minimum 40px, radius 8px, font 13px, gap 8px; teks panjang boleh membungkus.
- Btn: biru utama, secondary untuk lihat/unduh/reset, danger untuk arsip/nonaktif/tolak. Upload mengikuti ukuran tombol.
- ActionGroup: horizontal responsif; stack untuk kolom tabel agar tombol sama lebar.
- Toolbar: menyatukan pencarian, filter dan aksi. SearchBar selalu menampilkan Cari/Reset.
- Status: teks dan warna semantik (berhasil, proses, perhatian, gagal, netral).
- Table: header konsisten, sel rata tengah, dapat digulir horizontal. Panel, kartu, form, navigasi, login dan notifikasi mengikuti token bersama.
- Mode terang/gelap dan layar kecil tetap didukung.

## Checklist uji manual
Admin: Dashboard, Data Mahasiswa, Data Tempat Magang, Kriteria dan Bobot, Analisis K-Means, Analisis SAW, Hasil Rekomendasi, Pengajuan dan DPM, Kelola Akun, Basis Data MySQL.
Mahasiswa: profil dan nilai, rekomendasi, transkrip, status pengajuan, proposal PDF/DOCX, kirim ulang, Catatan DPM.
DPM: mahasiswa bimbingan, akses proposal, catatan bimbingan.
Umum: login, landing, sidebar, notifikasi, layar kecil, navigasi keyboard, mode gelap.

Tidak ada perubahan API, database, algoritma, seed atau hak akses. Validasi visual perlu dilakukan setelah build.

Proposal: tombol Lihat tersedia untuk PDF (pratinjau asli pada tab baru) dan DOCX (pratinjau teks lokal di dialog). File asli selalu dapat diunduh; DOCX tidak dirender sebagai dokumen Word penuh. Akses tetap memakai endpoint unduh yang memeriksa hak akses. Uji PDF, DOCX, berkas rusak, dan akses tanpa izin.
