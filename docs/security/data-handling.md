# Keamanan Data dan Dokumen

- Jangan menyimpan password plaintext. Gunakan algoritma hash password adaptif dengan konfigurasi yang layak.
- Jangan mengirim password, token, atau isi dokumen ke log.
- Dokumen proposal dan transkrip bersifat privat; simpan di storage privat, bukan direktori publik.
- Unduhan/pratinjau dokumen harus melalui API yang memeriksa autentikasi, peran, dan hak akses terhadap mahasiswa/pengajuan.
- Validasi ekstensi, MIME berdasarkan isi, ukuran, dan nama file; nama penyimpanan dibuat oleh server.
- Status keputusan mitra dan penetapan DPM harus dicatat sebagai peristiwa audit.
- Jangan mengisi basis data produksi dengan contoh institusi atau identitas yang tertanam pada prototipe HTML.
- Kredensial lokal dan produksi disimpan di environment/secret manager, tidak di repository.
