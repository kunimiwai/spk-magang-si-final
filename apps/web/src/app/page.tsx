const metrics = [
  { label: "Mahasiswa terdaftar", value: "—", detail: "Data aktual dimuat dari API" },
  { label: "Mitra terdaftar", value: "—", detail: "Status verifikasi perlu diperhatikan" },
  { label: "Pengajuan diproses", value: "—", detail: "Menunggu pemeriksaan atau keputusan" },
  { label: "DPM aktif", value: "—", detail: "Berdasarkan akun DPM" },
];

const modules = [
  ["Data Mahasiswa", "Kelola profil, NIM, peminatan, dan nilai relevan."],
  ["Data Tempat Magang", "Kelola profil mitra, skor bidang, jarak, dan status verifikasi."],
  ["Kriteria dan Bobot", "Atur parameter penilaian untuk perhitungan SAW."],
  ["Analisis K-Means", "Kelompokkan profil mitra dan tinjau metrik hasil klaster."],
  ["Analisis SAW", "Hitung skor preferensi dan urutan alternatif."],
  ["Pengajuan dan DPM", "Periksa proposal, catat keputusan mitra, dan tetapkan pembimbing."],
];

export default function HomePage() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">UIN<small>RADEN FATAH<br />PALEMBANG</small></div>
        <div className="brand-title">SPK Magang SI</div>
        <div className="brand-subtitle">Rekomendasi Tempat Magang Berdasarkan Peminatan</div>
        <div className="nav-label">Menu Admin/Prodi</div>
        {["Dashboard", "Data Mahasiswa", "Data Tempat Magang", "Kriteria dan Bobot", "Analisis K-Means", "Analisis SAW", "Hasil Rekomendasi", "Pengajuan dan DPM", "Kelola Akun", "Basis Data MySQL"].map((item, index) =>
          <button className={index === 0 ? "nav-item active" : "nav-item"} key={item}>{item}</button>
        )}
        <p className="muted" style={{fontSize: 11, marginTop: 28}}>Capstone Project<br />Sistem Informasi UIN Raden Fatah Palembang</p>
      </aside>
      <main className="main">
        <header className="topbar"><strong>Dashboard</strong><small>Fondasi antarmuka · Data belum terhubung</small></header>
        <section className="banner">
          <h1>Dashboard SPK Magang SI</h1>
          <p>Sistem Pendukung Keputusan Rekomendasi Tempat Magang untuk Mahasiswa Sistem Informasi.</p>
        </section>
        <div className="content">
          <div className="stat-grid">
            {metrics.map((metric) => <section className="stat" key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small className="muted">{metric.detail}</small></section>)}
          </div>
          <section className="panel" style={{marginTop: 16}}>
            <h2>Modul Sistem</h2>
            <div className="stat-grid">
              {modules.map(([title, description]) => <article className="stat" key={title}><strong style={{fontSize: 16}}>{title}</strong><p className="muted" style={{fontSize: 13, marginBottom: 0}}>{description}</p></article>)}
            </div>
          </section>
          <section className="panel">
            <h2>Status Implementasi</h2>
            <p className="muted">Ini adalah kerangka awal antarmuka, bukan aplikasi operasional. Login, data persisten, API, K-Means, SAW, dokumen, dan notifikasi belum diimplementasikan pada tahap ini.</p>
            <span className="pill">Baseline UI</span>
          </section>
        </div>
      </main>
    </div>
  );
}
