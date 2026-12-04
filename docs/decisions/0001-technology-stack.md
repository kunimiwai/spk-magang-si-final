# ADR 0001: Stack Teknologi

- Status: Accepted
- Konteks: implementasi baru harus mendukung antarmuka web, API terpisah, basis data relasional, serta perhitungan K-Means dan SAW.
- Keputusan:
  - Next.js + TypeScript untuk web.
  - NestJS + TypeScript untuk API.
  - MySQL 8.4 sebagai basis data.
  - Prisma sebagai ORM dan pengelola migrasi.
  - Python untuk layanan K-Means.
  - SAW dihitung pada API.
  - Docker Compose untuk lingkungan pengembangan lokal.
- Konsekuensi: kontrak API dan skema data perlu dijaga konsisten antara web, API, dan layanan Python. Seluruh perhitungan harus memiliki pengujian numerik dan data uji deterministik.
