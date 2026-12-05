# Keamanan Data dan Dokumen

- Jangan menyimpan password plaintext. Gunakan algoritma hash password adaptif dengan konfigurasi yang layak.
- Jangan mengirim password, token, atau isi dokumen ke log.
- Login dibatasi berdasarkan alamat peer API dan alamat email pada proses API tunggal. Pada alur Docker Compose melalui Next.js, batas alamat peer bersifat agregat untuk trafik yang diteruskan oleh layanan web; batas per email tetap berlaku. Untuk deployment multi-replica atau pembatasan per alamat klien yang akurat, gunakan reverse proxy yang menghapus header IP kiriman klien lalu menyisipkan header tepercaya, konfigurasi trust proxy secara eksplisit, dan pindahkan penghitung percobaan ke penyimpanan bersama seperti Redis.
- Dependensi transitif rentan pada rantai konfigurasi Prisma dipatok melalui npm overrides ke deepmerge-ts 8.0.1 dan effect 3.22.1. CI menjalankan audit dependensi produksi dan menggagalkan build bila masih ada temuan high.
- Token akses berlaku satu jam, diverifikasi dengan HMAC, dan principal diperiksa kembali terhadap status akun aktif pada setiap request.
- Dokumen proposal dan transkrip bersifat privat; simpan di storage privat, bukan direktori publik.
- Unduhan/pratinjau dokumen harus melalui API yang memeriksa autentikasi, peran, dan hak akses terhadap mahasiswa/pengajuan.
- Validasi ekstensi, MIME berdasarkan isi, ukuran, dan nama file; nama penyimpanan dibuat oleh server. Proposal menerima PDF/DOCX hingga 10 MB; transkrip menerima PDF/JPG/PNG hingga 5 MB.
- Impor spreadsheet dibatasi 5 MB dan 500 baris. Kata sandi sementara yang dibuat sistem bersifat acak, hanya dikirim satu kali pada respons impor, dan tidak disimpan dalam bentuk plaintext.
- Status keputusan mitra dan penetapan DPM harus dicatat sebagai peristiwa audit.
- Jangan mengisi basis data produksi dengan contoh institusi atau identitas yang tertanam pada prototipe HTML.
- Kredensial lokal dan produksi disimpan di environment/secret manager, tidak di repository.
