"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type User = { id: string; name?: string; email: string; role: "ADMIN" | "MAHASISWA" | "DPM" };
type AnyRow = Record<string, any>;
const API = "/api/backend/";
const SUBJECTS: Record<string, string[]> = {
  DTA: ["Pemodelan Data", "Artificial Intelijen & Sistem Data", "Bisnis Intelijen", "Machine Learning"],
  PSI: ["Pemrograman Web Lanjutan", "Pemrograman Mobile", "Testing dan Implementasi", "Sistem Komputasi Awan"],
  SIA: ["Perencanaan Strategis SI", "Manajemen Layanan Teknologi Informasi", "Manajemen Resiko & Keamanan IT", "Enterprise Resource Planning (ERP)"],
};
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(API + path, { ...init, cache: "no-store" });
  const type = response.headers.get("content-type") || "";
  if (!response.ok) {
    const data = type.includes("json") ? await response.json() : null;
    throw new Error(data?.message || "Permintaan gagal");
  }
  if (type.includes("application/pdf") || type.includes("wordprocessingml") || type.startsWith("image/")) return response.blob() as T;
  if (response.status === 204) return undefined as T;
  const body = await response.text();
  return body.trim() ? JSON.parse(body) as T : null as T;
}
const json = (data: unknown): RequestInit => ({ headers: { "content-type": "application/json" }, body: JSON.stringify(data) });

function Btn({ children, onClick, disabled, secondary = false }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; secondary?: boolean }) {
  return <button type="button" className={secondary ? "btn secondary" : "btn"} onClick={onClick} disabled={disabled}>{children}</button>;
}
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}
function Status({ value }: { value: string }) { return <span className="status">{value.replaceAll("_", " ")}</span>; }


const FIELD_COLORS: Record<string,string> = { DTA:"#f5a623", PSI:"#2f6bff", SIA:"#7048d6" };
function InterestDonut({summary}:{summary:AnyRow|null|undefined}) {
  const total=Number(summary?.total||0);
  let offset=0; const circumference=2*Math.PI*48;
  return <div style={{display:"flex",gap:20,alignItems:"center",flexWrap:"wrap",marginBottom:16}}><svg viewBox="0 0 132 132" width="150" role="img" aria-label="Distribusi peminatan mahasiswa"><circle cx="66" cy="66" r="48" fill="none" stroke="#94a3b8" strokeOpacity=".2" strokeWidth="20"/>{["DTA","PSI","SIA"].map(key=>{const count=Number(summary?.byInterest?.find((r:AnyRow)=>r.interest===key)?.count||0),length=total?count/total*circumference:0,start=offset;offset+=length;return <circle key={key} cx="66" cy="66" r="48" fill="none" stroke={FIELD_COLORS[key]} strokeWidth="20" strokeDasharray={length+" "+(circumference-length)} strokeDashoffset={-start} transform="rotate(-90 66 66)"/>})}<text x="66" y="64" textAnchor="middle" fill="currentColor" fontSize="23" fontWeight="700">{total}</text><text x="66" y="79" textAnchor="middle" fill="currentColor" fontSize="10">Mahasiswa</text></svg><div>{["DTA","PSI","SIA"].map(key=><p key={key}><span style={{color:FIELD_COLORS[key]}}>●</span> {key}</p>)}</div></div>;
}
function ClusterOverview({assignments}:{assignments:AnyRow[]}) {
  const points=assignments.filter(a=>Array.isArray(a.scores)&&a.scores.length===3);
  if(!points.length)return null;
  const groups=[...new Set(points.map(a=>a.cluster))].sort((a,b)=>a-b);
  return <><div className="stats">{groups.map(group=>{const rows=points.filter(a=>a.cluster===group),label=rows[0].interest;return <div className="stat" key={group} style={{borderTop:"3px solid "+(FIELD_COLORS[label]||"#94a3b8")}}><span>Cluster {group+1} · {label}</span><b>{rows.length} mitra</b><small>{(rows.length/points.length*100).toFixed(1)}% · Rerata DTA/PSI/SIA: {[0,1,2].map(i=>(rows.reduce((sum,a)=>sum+Number(a.scores[i]),0)/rows.length).toFixed(1)).join(" / ")}</small></div>})}</div><svg viewBox="0 0 360 250" width="100%" style={{maxWidth:520}} role="img" aria-label="Scatter plot skor DTA dan PSI, warna menunjukkan cluster"><rect x="42" y="12" width="300" height="200" fill="none" stroke="#94a3b8"/>{[0,25,50,75,100].map(v=><g key={v} fill="currentColor" fontSize="10"><text x={42+v*3} y="228" textAnchor="middle">{v}</text><text x="35" y={216-v*2} textAnchor="end">{v}</text></g>)}{points.map(a=><circle key={a.id} cx={42+Number(a.scores[0])*3} cy={212-Number(a.scores[1])*2} r="5" fill={FIELD_COLORS[a.interest]||"#94a3b8"} stroke="#fff" strokeWidth=".6"><title>{a.name} · {a.interest}</title></circle>)}<text x="192" y="246" textAnchor="middle" fontSize="11" fill="currentColor">Skor DTA</text><text x="10" y="112" textAnchor="middle" fontSize="11" fill="currentColor" transform="rotate(-90 10 112)">Skor PSI</text></svg><p className="muted">Plot menampilkan dua dari tiga dimensi. Pengelompokan tetap menggunakan DTA, PSI, dan SIA. Klaster hanya insight analitik, bukan filter SAW.</p></>;
}

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [boot, setBoot] = useState(true);
  const [page, setPage] = useState("Dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [students, setStudents] = useState<AnyRow[]>([]);
  const [studentPage, setStudentPage] = useState(1);
  const [studentTotal, setStudentTotal] = useState(0);
  const [studentSummary, setStudentSummary] = useState<AnyRow | null>(null);
  const [cohort, setCohort] = useState("ALL");
  const [partnerPage, setPartnerPage] = useState(1);
  const [partnerTotal, setPartnerTotal] = useState(0);
  const [accountPage, setAccountPage] = useState(1);
  const [accountTotal, setAccountTotal] = useState(0);
  const [accountSearch, setAccountSearch] = useState("");
  const [accountRoleFilter, setAccountRoleFilter] = useState("ALL");
  const [partners, setPartners] = useState<AnyRow[]>([]);
  const [applications, setApplications] = useState<AnyRow[]>([]);
  const [notifications, setNotifications] = useState<AnyRow[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [analysisMenuOpen, setAnalysisMenuOpen] = useState(false);
  const [accounts, setAccounts] = useState<AnyRow[]>([]);
  const [criteria, setCriteria] = useState<AnyRow | null>(null);
  const [profile, setProfile] = useState<AnyRow | null>(null);
  const [grades, setGrades] = useState<Record<string, number>>({});
  const [interest, setInterest] = useState("DTA");
  const [recommendations, setRecommendations] = useState<AnyRow | null>(null);
  const [cluster, setCluster] = useState<AnyRow | null>(null);
  const [sawResults, setSawResults] = useState<AnyRow | null>(null);
  const [sawStudentNim, setSawStudentNim] = useState("");
  const [recommendationSort, setRecommendationSort] = useState("new");
  const [weights, setWeights] = useState<Record<string, number>>({ bidang: .5, nilai: .3, jarak: .2 });
  const [partner, setPartner] = useState<AnyRow>({ name: "", category: "", address: "", sourceDescription: "", distanceKm: 5, minimumGrade: 70, availability: "PERLU_KONFIRMASI", verification: "BELUM_ADA", scoreDta: 50, scorePsi: 50, scoreSia: 50 });
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [account, setAccount] = useState<AnyRow>({ name: "", email: "", password: "", role: "MAHASISWA", nim: "", interest: "DTA", entryYear: 2026, nidn: "" });
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<AnyRow | null>(null);

  const loadAdmin = useCallback(async () => {
    const values = await Promise.all([
      api<any>("students?page="+studentPage), api<any>("students/summary"), api<any>("partners?page="+partnerPage), api<any>("applications"), api<any>("users?page="+accountPage), api<any>("criteria"),
    ]);
    setStudents(values[0].items || []); setStudentTotal(values[0].total || 0);
    setStudentSummary(values[1]);
    setPartners(values[2].items || []); setPartnerTotal(values[2].total || 0);
    setApplications(values[3] || []);
    setAccounts(values[4].items || []); setAccountTotal(values[4].total || 0);
    setCriteria(values[5]);
    if (values[5]?.weightVersion?.weights) {
      setWeights(Object.fromEntries(values[5].weightVersion.weights.map((w: AnyRow) => [w.code, Number(w.weight)])));
    }
  }, [studentPage, partnerPage, accountPage]);
  const loadStudent = useCallback(async () => {
    const values = await Promise.all([api<any>("students/me"), api<any>("applications")]);
    setProfile(values[0]); setInterest(values[0].interest); setGrades(values[0].relevantGrades || {});
    setApplications(values[1] || []);
  }, []);
  const loadDpm = useCallback(async () => setApplications(await api<any>("applications")), []);

  useEffect(() => {
    let live = true;
    api<any>("auth/me").then(async principal => {
      if (!live) return;
      const next = { ...principal, name: principal.name ?? principal.email.split("@")[0] } as User;
      setUser(next);
      setPage(next.role === "ADMIN" ? "Dashboard" : next.role === "MAHASISWA" ? "Rekomendasi" : "Mahasiswa Bimbingan");
    }).catch(() => {}).finally(() => { if (live) setBoot(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!user) return;
    const loader = user.role === "ADMIN" ? loadAdmin : user.role === "MAHASISWA" ? loadStudent : loadDpm;
    loader().catch(e => setError(e.message));
  }, [user, loadAdmin, loadStudent, loadDpm]);

  useEffect(() => {
    if (!user || user.role !== "ADMIN" || (page !== "Analisis K-Means" && page !== "Dashboard")) return;
    api<any>("analysis/kmeans/latest").then(setCluster).catch(e => setError(e.message));
  }, [user, page]);

  useEffect(() => {
    if (!user || user.role !== "MAHASISWA" || page !== "Rekomendasi") return;
    api<any>("recommendations/me").then(setRecommendations).catch(e => setError(e.message));
  }, [user, page]);

  useEffect(() => {
    if (!user || page !== "Dashboard") return;
    api<any>("notifications").then(setNotifications).catch(e => setError(e.message));
  }, [user, page]);

  const act = async (fn: () => Promise<any>, success: string) => {
    setBusy(true); setError(""); setNotice("");
    try {
      await fn(); setNotice(success);
      if (user?.role === "ADMIN") {
        await loadAdmin();
        if (page === "Data Tempat Magang") setCluster(null);
        if (["Data Tempat Magang", "Kelola Akun", "Kriteria dan Bobot"].includes(page)) setSawResults(null);
      }
      if (user?.role === "MAHASISWA") await loadStudent();
      if (user?.role === "DPM") await loadDpm();
      if (user) setNotifications(await api<any>("notifications"));
    } catch (e) { setError(e instanceof Error ? e.message : "Operasi gagal"); }
    finally { setBusy(false); }
  };

  const login = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await api<any>("auth/login", { method: "POST", ...json({ email, password }) });
      setUser(result.user); setPage(result.user.role === "ADMIN" ? "Dashboard" : result.user.role === "MAHASISWA" ? "Rekomendasi" : "Mahasiswa Bimbingan");
    } catch (e) { setError(e instanceof Error ? e.message : "Login gagal"); }
    finally { setBusy(false); }
  };
  const markAllNotificationsRead = async () => {
    await act(() => api("notifications/read-all", { method: "PATCH" }), "Notifikasi ditandai telah dibaca.");
    setNotifications(await api<any>("notifications"));
  };
  const markNotificationRead = async (id: string) => {
    try {
      await api("notifications/" + id + "/read", { method: "PATCH" });
      setNotifications(await api<any>("notifications"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notifikasi gagal diperbarui");
    }
  };
  const logout = async () => {
    await fetch("/api/logout", { method: "POST" }); setImportResult(null); setUser(null); setPage("Dashboard"); setNotice("Anda telah keluar.");
  };
  const download = async (id: string) => {
    try {
      const blob = await api<Blob>("applications/" + id + "/proposal");
      const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
      anchor.href = url; anchor.download = "proposal-" + id + (blob.type.includes("wordprocessingml") ? ".docx" : ".pdf"); anchor.click(); URL.revokeObjectURL(url);
    } catch (e) { setError(e instanceof Error ? e.message : "Unduh gagal"); }
  };
  const previewDocument = (path: string) => {
    const link = document.createElement("a");
    link.href = "/api/backend/" + path;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  };
  const downloadTranscript = async (id: string) => {
    try { const blob = await api<Blob>("students/" + id + "/transcript"); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "transkrip-" + id; a.click(); URL.revokeObjectURL(url); } catch (e) { setError(e instanceof Error ? e.message : "Unduh transkrip gagal"); }
  };
  const uploadTranscript = async (file?: File) => {
    if (!file) return; const form = new FormData(); form.append("file", file);
    await act(() => api("students/me/transcript", { method: "POST", body: form }), "Transkrip berhasil diunggah.");
  };
  const upload = async (id: string, file?: File) => {
    if (!file) return;
    const form = new FormData(); form.append("file", file);
    await act(() => api("applications/" + id + "/proposal", { method: "POST", body: form }), "Proposal berhasil diunggah.");
  };

  const importStudents = async (file?: File) => {
    if (!file) return;
    setImportResult(null);
    const form = new FormData(); form.append("file", file);
    await act(async () => {
      const result = await api<any>("users/import-students", { method: "POST", body: form });
      setImportResult(result);
      return result;
    }, "Proses impor mahasiswa selesai.");
  };

  const runAllSaw = async () => act(async () => {
    const result = await api<any>("recommendations/run-all", { method: "POST" });
    setSawResults(result);
    setSawStudentNim(result.results?.[0]?.nim ?? "");
    return result;
  }, "Perhitungan SAW seluruh mahasiswa selesai.");

  const adminNav = ["Dashboard", "Data Mahasiswa", "Data Tempat Magang", "Kriteria dan Bobot", "Hasil Rekomendasi", "Pengajuan dan DPM", "Kelola Akun", "Basis Data MySQL"];
  const nav = user?.role === "ADMIN" ? adminNav : user?.role === "MAHASISWA" ? ["Profil dan Nilai", "Rekomendasi", "Pengajuan Saya", "Catatan DPM"] : ["Mahasiswa Bimbingan"];
  const topRecommendations = (sawResults?.results || [])
    .flatMap((entry: AnyRow) => (entry.result?.items || []).slice(0, 1).map((item: AnyRow) => ({ nim: entry.nim, interest: entry.interest, ...item })))
    .sort((a: AnyRow, b: AnyRow) => Number(b.score) - Number(a.score))
    .slice(0, 5);

  const cohortSummary = cohort === "ALL" ? studentSummary : studentSummary?.byYear?.find((y:AnyRow)=>String(y.year)===cohort);
  const cohortApps = cohort === "ALL" ? applications : applications.filter(a=>String(a.student?.studentProfile?.entryYear)===cohort);
  const content = () => {
    if (user?.role === "ADMIN") {
      if (page === "Dashboard") return <>
        <label className="field"><span>Angkatan (statistik mahasiswa dan pengajuan)</span><select value={cohort} onChange={e=>setCohort(e.target.value)}><option value="ALL">Semua angkatan</option>{(studentSummary?.byYear||[]).map((y:AnyRow)=><option key={y.year} value={y.year}>{y.year}</option>)}</select></label>
        <div className="stats">{[["Mahasiswa", cohortSummary?.total ?? 0,"Data Mahasiswa"], ["Mitra", partnerTotal,"Data Tempat Magang"], ["Pengajuan", cohortApps.length,"Pengajuan dan DPM"], ["Dalam proses", cohortApps.filter(a => ["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN","LENGKAP","DITERUSKAN"].includes(a.status)).length,"Pengajuan dan DPM"]].map(x => <button type="button" className="stat" style={{textAlign:"left",cursor:"pointer",color:"inherit"}} key={String(x[0])} onClick={()=>setPage(String(x[2]))}><span>{x[0]}</span><b>{x[1]}</b></button>)}</div>
        <Panel title="Distribusi peminatan mahasiswa"><InterestDonut summary={cohortSummary}/><Table headers={["Peminatan","Jumlah","Proporsi"]}>{["DTA","PSI","SIA"].map(interest=>{const count=cohortSummary?.byInterest?.find((item:AnyRow)=>item.interest===interest)?.count||0;return <tr key={interest}><td>{interest}</td><td>{count}</td><td>{cohortSummary?.total?((count/cohortSummary.total)*100).toFixed(1)+"%":"0%"}</td></tr>;})}</Table></Panel>
        <Panel title="Ringkasan K-Means">{cluster?.run?<><p className="muted">Klaster {cluster.run.clusterCount} · Mitra dianalisis {cluster.assignments?.length||0} · SSE {Number(cluster.run.sse).toFixed(4)} · Silhouette {Number(cluster.run.silhouette).toFixed(4)}</p><p className="muted">Hasil terakhir tersimpan beserta statistik standardisasi dan evaluasi jumlah klaster.</p><ClusterOverview assignments={cluster.assignments||[]}/></>:<p className="muted">Belum ada hasil K-Means. Tambahkan minimal lima mitra aktif dengan skor DTA, PSI, dan SIA lengkap, lalu jalankan analisis.</p>}<Btn secondary onClick={()=>setPage("Analisis K-Means")}>Buka analisis K-Means</Btn></Panel>
        <Panel title="Rekomendasi SAW terbaru">{topRecommendations.length?<Table headers={["NIM","Peminatan","Mitra terbaik","Skor"]}>{topRecommendations.map((item:AnyRow)=><tr key={item.nim}><td>{item.nim}</td><td>{item.interest}</td><td>{item.partner?.name}</td><td>{Number(item.score).toFixed(4)}</td></tr>)}</Table>:<p className="muted">Belum ada hasil SAW. Jalankan perhitungan untuk mahasiswa yang sudah mengisi nilai peminatan.</p>}<Btn secondary onClick={()=>setPage("Analisis SAW")}>Buka analisis SAW</Btn></Panel>
        <Panel title="Notifikasi terbaru">{notifications.length?notifications.slice(0,5).map(n=><article className="note-card" key={n.id}><p>{n.message}</p><small>{new Date(n.createdAt).toLocaleString("id-ID")} · {n.readAt?"Dibaca":"Belum dibaca"}</small></article>):<p className="muted">Belum ada notifikasi.</p>}</Panel>
        <Panel title="Pengajuan terbaru"><Table headers={["Mahasiswa", "Mitra", "Status", "DPM"]}>{cohortApps.slice(0, 8).map(a => <tr key={a.id}><td>{a.student?.name}</td><td>{a.partner?.name}</td><td><Status value={a.status}/></td><td>{a.dpm?.name || "—"}</td></tr>)}</Table></Panel>
      </>;
      if (page === "Data Mahasiswa") return <>
        <Panel title="Tabel konversi nilai"><Table headers={["Huruf","Rentang skor resmi","Bobot resmi","Nilai konversi sistem","Keterangan"]}>
          <tr><td>A</td><td>80–100</td><td>4,00</td><td>100</td><td>Lulus</td></tr>
          <tr><td>B</td><td>70–79,99</td><td>3,00</td><td>75</td><td>Lulus</td></tr>
          <tr><td>C</td><td>51–69,99</td><td>2,00</td><td>50</td><td>Lulus</td></tr>
          <tr><td>D</td><td>25–50,99</td><td>1,00</td><td>25</td><td>Tidak lulus</td></tr>
          <tr><td>E</td><td>0–24,99</td><td>0,00</td><td>0</td><td>Tidak lulus</td></tr>
        </Table><p className="muted">Nilai relevan adalah rata-rata bobot mata kuliah peminatan dikali 25. Nilai D dan E tetap diperhitungkan.</p></Panel>
        <Panel title="Data mahasiswa"><Table headers={["NIM","Nama","Email","Angkatan","Peminatan","Nilai huruf mata kuliah","Nilai relevan","Transkrip"]}>{students.map(s => <tr key={s.id}><td>{s.nim}</td><td>{s.user.name}</td><td>{s.user.email}</td><td>{s.entryYear}</td><td>{s.interest}</td><td>{Object.entries(s.relevantGrades||{}).map(([course,value])=>course+": "+({4:"A",3:"B",2:"C",1:"D",0:"E"} as AnyRow)[Number(value)]).join(" | ")||"—"}</td><td>{s.relevantGrade===null?"—":Number(s.relevantGrade).toFixed(2)}</td><td>{s.transcriptPath?<>{<Btn secondary onClick={()=>previewDocument("students/"+s.id+"/transcript/preview")}>Lihat</Btn>}<Btn secondary onClick={()=>downloadTranscript(s.id)}>Unduh</Btn></>:"Belum ada"}</td></tr>)}</Table><PageControls page={studentPage} pageSize={20} total={studentTotal} onChange={setStudentPage}/></Panel>
      </>;
      if (page === "Data Tempat Magang") return <>
        <Panel title={editingPartnerId ? "Edit mitra" : "Tambah mitra"}><form className="form-grid" onSubmit={e => { e.preventDefault(); act(() => api(editingPartnerId ? "partners/" + editingPartnerId : "partners", { method: editingPartnerId ? "PATCH" : "POST", ...json({ ...partner, distanceKm: Number(partner.distanceKm), minimumGrade: Number(partner.minimumGrade), scoreDta: Number(partner.scoreDta), scorePsi: Number(partner.scorePsi), scoreSia: Number(partner.scoreSia) }) }), editingPartnerId ? "Mitra berhasil diperbarui." : "Mitra berhasil ditambahkan.").then(() => { setEditingPartnerId(null); setPartner({name:"",category:"",address:"",sourceDescription:"",distanceKm:5,minimumGrade:70,availability:"PERLU_KONFIRMASI",verification:"BELUM_ADA",scoreDta:50,scorePsi:50,scoreSia:50}); }); }}>
          {(["name", "category", "address", "sourceDescription", "distanceKm", "minimumGrade", "scoreDta", "scorePsi", "scoreSia"] as string[]).map(k => <label className="field" key={k}><span>{({name:"Nama mitra",category:"Jenis instansi",address:"Alamat",sourceDescription:"Sumber data / catatan verifikasi",distanceKm:"Jarak (km)",minimumGrade:"Nilai minimum",scoreDta:"Skor DTA",scorePsi:"Skor PSI",scoreSia:"Skor SIA"} as AnyRow)[k]}</span><input required={["name","address","distanceKm","minimumGrade","scoreDta","scorePsi","scoreSia"].includes(k)} min={["distanceKm"].includes(k)?"0.01":["minimumGrade"].includes(k)?"0.01":["scoreDta","scorePsi","scoreSia"].includes(k)?"0":undefined} max={["minimumGrade","scoreDta","scorePsi","scoreSia"].includes(k)?"100":undefined} type={["distanceKm","minimumGrade","scoreDta","scorePsi","scoreSia"].includes(k) ? "number" : "text"} step="0.01" value={partner[k]} onChange={e => setPartner({ ...partner, [k]: e.target.value })}/></label>)}
          <label className="field"><span>Status lowongan</span><select value={partner.availability} onChange={e=>setPartner({...partner,availability:e.target.value})}><option value="PERLU_KONFIRMASI">Perlu konfirmasi</option><option value="TERSEDIA">Tersedia</option><option value="TIDAK_TERSEDIA">Belum tersedia</option></select></label>
          <label className="field"><span>Verifikasi data</span><select value={partner.verification} onChange={e=>setPartner({...partner,verification:e.target.value})}><option value="RESMI">Resmi</option><option value="SEKUNDER">Sekunder</option><option value="BELUM_ADA">Belum ada</option></select></label>
          <div className="full"><button className="btn" disabled={busy}>{editingPartnerId ? "Simpan perubahan" : "Simpan mitra"}</button>{editingPartnerId&&<button className="btn secondary" type="button" onClick={()=>{setEditingPartnerId(null);setPartner({name:"",category:"",address:"",sourceDescription:"",distanceKm:5,minimumGrade:70,availability:"PERLU_KONFIRMASI",verification:"BELUM_ADA",scoreDta:50,scorePsi:50,scoreSia:50});}}>Batal edit</button>}</div>
        </form></Panel>
        <Panel title="Daftar mitra"><p className="muted">Data simulasi atau estimasi tidak boleh dianggap terverifikasi. Ukur ulang jarak dari titik acuan yang disepakati, validasi skor bidang dan nilai minimum, serta konfirmasi lowongan.</p><Table headers={["Mitra","Jenis","Alamat","DTA","PSI","SIA","Jarak","Nilai minimum","Lowongan","Verifikasi","Aksi"]}>{partners.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.category}</td><td>{p.address}</td><td>{p.scoreDta}</td><td>{p.scorePsi}</td><td>{p.scoreSia}</td><td>{p.distanceKm}</td><td>{p.minimumGrade}</td><td><Status value={p.availability}/></td><td><Status value={p.verification}/></td><td><Btn secondary onClick={()=>{setEditingPartnerId(p.id);setPartner({name:p.name,category:p.category||"",address:p.address||"",sourceDescription:p.sourceDescription||"",distanceKm:Number(p.distanceKm),minimumGrade:Number(p.minimumGrade),availability:p.availability,verification:p.verification,scoreDta:Number(p.scoreDta),scorePsi:Number(p.scorePsi),scoreSia:Number(p.scoreSia)});window.scrollTo({top:0,behavior:"smooth"});}}>Edit</Btn><Btn secondary onClick={()=>act(()=>api("partners/"+p.id,{method:"DELETE"}),"Mitra dinonaktifkan.")}>Arsipkan</Btn></td></tr>)}</Table><PageControls page={partnerPage} pageSize={50} total={partnerTotal} onChange={setPartnerPage}/></Panel>
      </>;
      if (page === "Kriteria dan Bobot") return <>
        <Panel title="Kriteria SAW"><Table headers={["Kode","Kriteria","Jenis"]}>{criteria?.criteria?.map((c:AnyRow)=><tr key={c.id}><td>{c.code}</td><td>{c.name}</td><td>{c.type}</td></tr>)}</Table></Panel>
        <Panel title={"Bobot aktif · Versi " + (criteria?.weightVersion?.version ?? "belum ada")}><form className="form-grid" onSubmit={e=>{e.preventDefault();act(()=>api("criteria/weight-versions",{method:"POST",...json({description:"Pembaruan bobot Admin/Prodi",weights:Object.entries(weights).map(([code,weight])=>({code,weight:Number(weight)}))})}),"Versi bobot baru tersimpan.");}}>
          {["bidang","nilai","jarak"].map(k=><label className="field" key={k}><span>Bobot {k}</span><input type="number" min="0" step="0.01" value={weights[k]??0} onChange={e=>setWeights({...weights,[k]:Number(e.target.value)})}/></label>)}
          <p className="muted full">Bobot awal prototipe: bidang 0,50; nilai 0,30; jarak 0,20. Total bobot dinormalisasi otomatis menjadi 1 saat disimpan.</p><div className="full"><button className="btn">Simpan bobot versi baru</button></div>
        </form></Panel>
      </>;
      if (page === "Analisis K-Means") return <Panel title="Pengelompokan mitra"><p>Skor bidang DTA, PSI, dan SIA distandardisasi dengan z-score. Jumlah klaster awal 3. Sistem menghitung ulang otomatis setelah perubahan data mitra; tombol di bawah dapat digunakan untuk menjalankan ulang secara manual.</p><Btn disabled={busy} onClick={()=>act(async()=>{const result=await api<any>("analysis/kmeans/run",{method:"POST",...json({clusters:3})});setCluster(result);return result;},"K-Means selesai.")}>Jalankan K-Means</Btn>{cluster&&<><h3>Standardisasi z-score</h3><Table headers={["Variabel","Rerata","Simpangan baku"]}>{["DTA","PSI","SIA"].map((feature,index)=><tr key={feature}><td>{feature}</td><td>{Number(cluster.run.parameters?.standardization?.means?.[index]??0).toFixed(4)}</td><td>{Number(cluster.run.parameters?.standardization?.standardDeviations?.[index]??0).toFixed(4)}</td></tr>)}</Table><p className="muted">SSE {Number(cluster.run.sse).toFixed(4)} · Silhouette {Number(cluster.run.silhouette).toFixed(4)} · Iterasi tersimpan pada hasil analisis.</p><p className="muted">Jumlah klaster akhir ditetapkan 3 karena terdapat tiga peminatan (DTA, PSI, SIA). Nilai k lain ditampilkan sebagai pembanding; apabila silhouette k lain lebih tinggi, alasan pemilihan k = 3 perlu dijelaskan dalam laporan penelitian.</p><h3>Evaluasi jumlah klaster</h3><Table headers={["Jumlah klaster","SSE","Silhouette","Iterasi"]}>{(cluster.run.parameters?.evaluation||[]).map((row:AnyRow)=><tr key={row.clusters}><td>{row.clusters}</td><td>{Number(row.sse).toFixed(4)}</td><td>{row.clusters===1?"—":Number(row.silhouette).toFixed(4)}</td><td>{row.iterations}</td></tr>)}</Table><h3>Hasil pengelompokan mitra</h3><ClusterOverview assignments={cluster.assignments||[]}/><Table headers={["Mitra","Klaster","Label dominan"]}>{(cluster.assignments||[]).map((row:AnyRow)=><tr key={row.id}><td>{row.name}</td><td>{row.cluster+1}</td><td>{row.interest}</td></tr>)}</Table></>}</Panel>;
      if (page === "Analisis SAW") return <Panel title="Analisis SAW per mahasiswa">
        <p>Perhitungan menggunakan tiga kriteria: kesesuaian bidang (benefit), kecocokan nilai (benefit), dan jarak (cost). Setiap hasil menyimpan matriks input, normalisasi, bobot, dan peringkat.</p>
        <Btn disabled={busy} onClick={runAllSaw}>Hitung SAW seluruh mahasiswa</Btn>
        {sawResults&&<><label className="field"><span>Pilih mahasiswa</span><select value={sawStudentNim} onChange={e=>setSawStudentNim(e.target.value)}>{sawResults.results.map((entry:AnyRow)=><option key={entry.nim} value={entry.nim}>{entry.nim} · {entry.interest}</option>)}</select></label>
          {(()=>{const entry=sawResults.results.find((item:AnyRow)=>item.nim===sawStudentNim);if(!entry)return <p className="muted">Belum ada mahasiswa yang memiliki nilai peminatan.</p>;return <><p className="muted">Nilai relevan: {entry.result.relevantGrade} · Peminatan: {entry.interest}</p>
            <Table headers={["Kriteria","Jenis","Bobot"]}>{(criteria?.weightVersion?.weights||[]).map((w:AnyRow)=><tr key={w.code}><td>{w.code}</td><td>{w.type}</td><td>{Number(w.weight).toFixed(2)}</td></tr>)}</Table>
            <p className="muted">Normalisasi benefit: r = x / x maksimum. Normalisasi cost: r = x minimum / x. Kecocokan nilai: x = min(1, nilai relevan / nilai minimum mitra).</p>
            <Table headers={["Rank","Mitra","x bidang","x nilai","x jarak","r bidang","r nilai","r jarak","w·r bidang","w·r nilai","w·r jarak","Skor V"]}>{entry.result.items.map((item:AnyRow)=><tr key={item.id}><td>{item.rank}</td><td>{item.partner.name}</td><td>{item.partner.fieldScore}</td><td>{Math.min(1,Number(entry.result.relevantGrade)/Number(item.partner.minimumGrade)).toFixed(4)}</td><td>{item.partner.distanceKm}</td><td>{Number(item.normalized.bidang).toFixed(4)}</td><td>{Number(item.normalized.nilai).toFixed(4)}</td><td>{Number(item.normalized.jarak).toFixed(4)}</td><td>{Number(item.weighted.bidang).toFixed(4)}</td><td>{Number(item.weighted.nilai).toFixed(4)}</td><td>{Number(item.weighted.jarak).toFixed(4)}</td><td><b>{Number(item.score).toFixed(4)}</b></td></tr>)}</Table>
          </>;})()}
        </>}
      </Panel>;
      if (page === "Hasil Rekomendasi") return <Panel title="Hasil rekomendasi SAW"><p>Jalankan perhitungan untuk seluruh mahasiswa yang sudah mengisi nilai mata kuliah peminatan. Setiap hasil disimpan sebagai run terpisah dengan versi bobot dan snapshot input.</p><Btn disabled={busy} onClick={runAllSaw}>Hitung SAW seluruh mahasiswa</Btn>{sawResults&&<><label className="field"><span>Urutkan hasil</span><select value={recommendationSort} onChange={e=>setRecommendationSort(e.target.value)}><option value="new">Data terbaru</option><option value="score">Skor tertinggi</option></select></label>{[...sawResults.results].sort((a:AnyRow,b:AnyRow)=>recommendationSort==="score"?Number(b.result.items?.[0]?.score||0)-Number(a.result.items?.[0]?.score||0):new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()).map((entry:AnyRow)=><div className="note-card" key={entry.nim}><b>{entry.nim} · {entry.interest}</b><small className="muted">Diperbarui {new Date(entry.updatedAt).toLocaleString("id-ID")}</small><Table headers={["Peringkat","Mitra","Skor SAW","Klaster"]}>{(entry.result.items||[]).slice(0,3).map((r:AnyRow)=><tr key={r.id}><td>{r.rank}</td><td>{r.partner.name}</td><td>{Number(r.score).toFixed(4)}</td><td>{r.clusterLabel||"Belum dianalisis"}</td></tr>)}</Table></div>)}</>}</Panel>;
      if (page === "Pengajuan dan DPM") return <>
        <Panel title="Pengajuan mahasiswa"><Table headers={["Mahasiswa","Peminatan","Mitra","Status berkas","Transkrip","Proposal","Diteruskan","Status pengajuan","DPM","Tindakan Admin"]}>{applications.map(a=><tr key={a.id}>
          <td>{a.student?.name}</td><td>{a.interestSnapshot}</td><td>{a.partner?.name}</td>
          <td><Status value={a.status==="LENGKAP"||a.status==="DITERUSKAN"||a.status==="DITERIMA"||a.status==="DITOLAK"?"LENGKAP":a.status==="PERLU_PERBAIKAN"?"PERLU_PERBAIKAN":"MENUNGGU_PEMERIKSAAN"}/></td>
          <td>{a.student?.studentProfile?.transcriptPath?<><Btn secondary onClick={()=>previewDocument("students/"+a.student.id+"/transcript/preview")}>Lihat</Btn><Btn secondary onClick={()=>downloadTranscript(a.student.id)}>Unduh</Btn></>:"Belum ada"}</td>
          <td>{a.proposalPath?<>{a.proposalPath.toLowerCase().endsWith(".pdf")&&<Btn secondary onClick={()=>previewDocument("applications/"+a.id+"/proposal/preview")}>Lihat</Btn>}<Btn secondary onClick={()=>download(a.id)}>Unduh</Btn></>:"Belum ada"}</td>
          <td>{a.forwardedAt?new Date(a.forwardedAt).toLocaleDateString("id-ID"):"Belum"}</td>
          <td><Status value={a.status}/></td><td>{a.dpm?.name||"—"}</td>
          <td className="actions">
            {["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN"].includes(a.status)&&<><Btn secondary onClick={()=>act(()=>api("applications/"+a.id+"/review",{method:"POST",...json({status:"PERLU_PERBAIKAN",note:"Mohon perbaiki dokumen."})}),"Pengajuan dikembalikan.")}>Kembalikan</Btn><Btn disabled={!a.proposalPath||!a.student?.studentProfile?.transcriptPath} onClick={()=>act(()=>api("applications/"+a.id+"/review",{method:"POST",...json({status:"LENGKAP"})}),"Berkas dinyatakan lengkap.")}>Lengkap</Btn></>}
            {a.status==="LENGKAP"&&<Btn disabled={!a.proposalPath||!a.student?.studentProfile?.transcriptPath} onClick={()=>act(()=>api("applications/"+a.id+"/forward",{method:"POST"}),"Pengajuan diteruskan.")}>Teruskan</Btn>}
            {a.status==="DITERUSKAN"&&<><Btn onClick={()=>act(()=>api("applications/"+a.id+"/partner-decision",{method:"POST",...json({decision:"DITERIMA"})}),"Penerimaan dicatat.")}>Diterima</Btn><Btn secondary onClick={()=>act(()=>api("applications/"+a.id+"/partner-decision",{method:"POST",...json({decision:"DITOLAK"})}),"Penolakan dicatat.")}>Ditolak</Btn></>}
            {a.status==="DITERIMA"&&(!a.dpm||!a.dpm.isActive)&&<DpmAssign accounts={accounts} onAssign={id=>act(()=>api("applications/"+a.id+"/assign-dpm",{method:"POST",...json({dpmUserId:id})}),"DPM ditetapkan.")}/>}
          </td>
        </tr>)}</Table><p className="muted">Transkrip dan proposal wajib diunggah sebelum berkas dinyatakan lengkap. Mitra tidak memiliki akun. Admin/Prodi meneruskan proposal melalui email atau surat, lalu mencatat keputusan yang diterima.</p></Panel>
        <Panel title="Beban bimbingan DPM"><Table headers={["DPM","Email","Mahasiswa bimbingan"]}>{accounts.filter(a=>a.role==="DPM").map(dpm=><tr key={dpm.id}><td>{dpm.name}</td><td>{dpm.email}</td><td>{applications.filter(a=>a.dpm?.id===dpm.id).length}</td></tr>)}</Table></Panel>
      </>;
      if (page === "Kelola Akun") return <>
        <Panel title={editingAccountId ? "Edit akun" : "Buat akun"}>
          <form className="form-grid" onSubmit={e=>{e.preventDefault();const payload=editingAccountId?{name:account.name,email:account.email,password:account.password||undefined,...(account.role==="MAHASISWA"?{nim:account.nim,interest:account.interest,entryYear:Number(account.entryYear)}:{})}:{...account,email:account.email.trim()||(account.role==="MAHASISWA"&&account.nim?account.nim+"@spk.test":account.email)};act(()=>api(editingAccountId?"users/"+editingAccountId:"users",{method:editingAccountId?"PATCH":"POST",...json(payload)}),editingAccountId?"Akun berhasil diperbarui.":"Akun berhasil dibuat.").then(()=>{setEditingAccountId(null);setAccount({name:"",email:"",password:"",role:"MAHASISWA",nim:"",interest:"DTA",entryYear:2026,nidn:""});});}}>
            <label className="field"><span>Nama</span><input required value={account.name} onChange={e=>setAccount({...account,name:e.target.value})}/></label>
            <label className="field"><span>Email {account.role==="MAHASISWA"?"(opsional; default NIM@spk.test)":""}</span><input required={account.role!=="MAHASISWA"} type="email" value={account.email} onChange={e=>setAccount({...account,email:e.target.value})}/></label>
            <label className="field"><span>Kata sandi {editingAccountId?"(kosongkan jika tidak diubah)":"(min. 12)"}</span><input required={!editingAccountId} minLength={12} maxLength={128} type="password" value={account.password} onChange={e=>setAccount({...account,password:e.target.value})}/></label>
            {!editingAccountId&&<label className="field"><span>Peran</span><select value={account.role} onChange={e=>setAccount({...account,role:e.target.value})}><option value="MAHASISWA">Mahasiswa</option><option value="DPM">DPM</option><option value="ADMIN">Admin/Prodi</option></select></label>}
            {account.role==="MAHASISWA"&&<><label className="field"><span>NIM</span><input required pattern="[0-9]{8,14}" value={account.nim} onChange={e=>setAccount({...account,nim:e.target.value})}/></label><label className="field"><span>Peminatan</span><select value={account.interest} onChange={e=>setAccount({...account,interest:e.target.value})}><option>DTA</option><option>PSI</option><option>SIA</option></select></label><label className="field"><span>Angkatan</span><input required type="number" min="2000" max="2099" value={account.entryYear} onChange={e=>setAccount({...account,entryYear:Number(e.target.value)})}/></label></>}
            
            <div className="full"><button className="btn">{editingAccountId?"Simpan perubahan":"Buat akun"}</button>{editingAccountId&&<button className="btn secondary" type="button" onClick={()=>{setEditingAccountId(null);setAccount({name:"",email:"",password:"",role:"MAHASISWA",nim:"",interest:"DTA",entryYear:2026,nidn:""});}}>Batal</button>}</div>
          </form>
        </Panel>
        <Panel title="Impor mahasiswa dari Excel/CSV">
          <p className="muted">Format kolom: nim, nama, angkatan, peminatan (DTA/PSI/SIA), serta opsional email dan password. Format file: XLSX, XLS, atau CSV; maksimal 500 baris dan 5 MB. Jika email kosong, sistem menggunakan NIM@spk.test. Jika password kosong, sistem membuat kata sandi sementara acak.</p>
          <label className="upload">Pilih file Excel/CSV<input type="file" accept=".xlsx,.xls,.csv" onChange={e=>importStudents(e.target.files?.[0])}/></label>
          {importResult&&<div className="note-card"><b>Hasil impor: {importResult.created} akun dibuat, {importResult.failed} baris gagal.</b>
            {importResult.credentials?.length>0&&<><p className="warning">Simpan kata sandi sementara berikut sekarang. Nilai ini hanya ditampilkan pada hasil impor dan tidak dapat dipulihkan dari sistem.</p><Table headers={["NIM","Email","Kata sandi sementara"]}>{importResult.credentials.map((item:AnyRow)=><tr key={item.nim}><td>{item.nim}</td><td>{item.email}</td><td><code>{item.temporaryPassword}</code></td></tr>)}</Table></>}
            {importResult.errors?.length>0&&<ul>{importResult.errors.map((item:string,index:number)=><li key={index}>{item}</li>)}</ul>}
          </div>}
        </Panel>
        <Panel title="Daftar akun">
          <div className="form-grid">
            <label className="field"><span>Cari nama, email, NIM, atau NIDN</span><input value={accountSearch} onChange={e=>setAccountSearch(e.target.value)} placeholder="Ketik kata kunci…"/></label>
            <label className="field"><span>Filter peran</span><select value={accountRoleFilter} onChange={e=>setAccountRoleFilter(e.target.value)}><option value="ALL">Semua peran</option><option value="ADMIN">Admin/Prodi</option><option value="MAHASISWA">Mahasiswa</option><option value="DPM">DPM</option></select></label>
          </div>
          <Table headers={["Nama","Email","Peran","NIM","Angkatan","Peminatan","Status","Aksi"]}>{accounts.filter(a=>(accountRoleFilter==="ALL"||a.role===accountRoleFilter)&&[a.name,a.email,a.studentProfile?.nim].some(value=>String(value||"").toLowerCase().includes(accountSearch.trim().toLowerCase()))).map(a=><tr key={a.id}><td>{a.name}</td><td>{a.email}</td><td>{a.role}</td><td>{a.studentProfile?.nim||"—"}</td><td>{a.studentProfile?.entryYear||"—"}</td><td>{a.studentProfile?.interest||"—"}</td><td>{a.isActive?"Aktif":"Nonaktif"}</td><td>{a.isActive&&<><Btn secondary onClick={()=>{setEditingAccountId(a.id);setAccount({name:a.name,email:a.email,password:"",role:a.role,nim:a.studentProfile?.nim||"",interest:a.studentProfile?.interest||"DTA",entryYear:a.studentProfile?.entryYear||2026,nidn:a.dpmProfile?.nidn||""});window.scrollTo({top:0,behavior:"smooth"});}}>Edit</Btn><Btn secondary onClick={()=>act(()=>api("users/"+a.id,{method:"DELETE"}),"Akun dinonaktifkan.")}>Nonaktifkan</Btn></>}</td></tr>)}</Table><PageControls page={accountPage} pageSize={50} total={accountTotal} onChange={setAccountPage}/></Panel>
      </>;
      if (page === "Basis Data MySQL") return <Panel title="Struktur basis data MySQL 8.4"><Table headers={["Tabel","Kolom utama"]}>
        <tr><td>users</td><td>id, name, email, password_hash, role, is_active, created_at, updated_at</td></tr>
        <tr><td>student_profiles</td><td>id, user_id, nim, interest, entry_year, relevant_grades, transcript_path</td></tr>
        <tr><td>dpm_profiles</td><td>id, user_id, nidn, is_active</td></tr>
        <tr><td>partners</td><td>id, name, category, address, distance_km, minimum_grade, availability, verification, source_description, source_checked_at, score_dta, score_psi, score_sia, is_active</td></tr>
        <tr><td>criteria / weight_versions / criterion_weights</td><td>kriteria, versi bobot, nilai bobot per kriteria dan versi</td></tr>
        <tr><td>cluster_runs / cluster_results</td><td>jumlah klaster, seed, SSE, silhouette, input_version, parameter evaluasi, partner_id, cluster_no, cluster_label</td></tr>
        <tr><td>recommendation_runs / recommendation_results</td><td>student_id, weight_version_id, input_snapshot, partner_id, score, rank, cluster_no, explanation</td></tr>
        <tr><td>applications</td><td>student_id, partner_id, dpm_user_id, interest_snapshot, status, proposal_path, forwarded_at, partner_decision_at, partner_decision_note</td></tr>
        <tr><td>guidance_notes</td><td>application_id, author_id, note, created_at</td></tr>
        <tr><td>notifications</td><td>user_id, message, target, read_at, created_at</td></tr>
        <tr><td>audit_logs</td><td>actor_id, action, entity_type, entity_id, metadata, created_at</td></tr>
      </Table><p className="muted">Skema dan constraint berada pada apps/api/prisma/schema.prisma serta apps/api/prisma/migrations. Data contoh HTML tidak dimasukkan sebagai data operasional.</p></Panel>;
    }

    if (user?.role === "MAHASISWA") {
      if (page === "Profil dan Nilai") return <Panel title="Profil peminatan dan nilai"><form className="form-grid" onSubmit={e=>{e.preventDefault();act(()=>api("students/me",{method:"PUT",...json({interest,relevantGrades:grades})}),"Profil dan nilai tersimpan.");}}>
        <div className="full note-card"><p><b>Nama:</b> {user.name||user.email}</p><p><b>NIM:</b> {profile?.nim||"—"} · <b>Angkatan:</b> {profile?.entryYear||"—"}</p><p><b>Nilai relevan{Object.keys(grades).length?" (pratinjau)":""}:</b> {Object.keys(grades).length?(Object.values(grades).reduce((sum,value)=>sum+Number(value),0)/Object.keys(grades).length*25).toFixed(2):"Belum diisi"} dari {Object.keys(grades).length} nilai {Object.keys(grades).length?"("+Object.entries(grades).map(([course,value])=>course+": "+({4:"A",3:"B",2:"C",1:"D",0:"E"} as AnyRow)[Number(value)]).join(" | ")+")":""}</p></div>
        <label className="field"><span>Peminatan</span><select value={interest} onChange={e=>{setInterest(e.target.value);setGrades({});}}><option>DTA</option><option>PSI</option><option>SIA</option></select></label>
        <p className="muted full">Konversi nilai: A=4, B=3, C=2, D=1, E=0. Nilai relevan adalah rata-rata bobot nilai dikali 25. Isi minimal satu nilai. Semester 5 menyediakan satu mata kuliah dan semester 6 maksimal dua dari tiga mata kuliah.</p>
        <div className="full"><b>Semester 5 · 1 mata kuliah</b></div>
        {SUBJECTS[interest]?.slice(0,1).map(subject=><label className="field" key={subject}><span>{subject}</span><select value={grades[subject]===undefined?"":String(grades[subject])} onChange={e=>{const next={...grades};if(e.target.value===""){delete next[subject];}else{next[subject]=Number(e.target.value);}setGrades(next);setError("");}}><option value="">Belum diisi</option>{[["A (4,00)",4],["B (3,00)",3],["C (2,00)",2],["D (1,00)",1],["E (0,00)",0]].map(x=><option key={x[1]} value={x[1]}>{x[0]}</option>)}</select></label>)}
        <div className="full"><b>Semester 6 · pilih maksimal 2 dari 3 mata kuliah</b></div>
        {SUBJECTS[interest]?.slice(1).map(subject=><label className="field" key={subject}><span>{subject}</span><select value={grades[subject]===undefined?"":String(grades[subject])} onChange={e=>{const next={...grades};const selectedSem6=Object.keys(grades).filter(key=>SUBJECTS[interest].indexOf(key)>0&&key!==subject).length;if(e.target.value!==""&&selectedSem6>=2){setError("Maksimal dua mata kuliah semester 6. Kosongkan salah satu nilai terlebih dahulu.");return;}if(e.target.value===""){delete next[subject];}else{next[subject]=Number(e.target.value);}setGrades(next);setError("");}}><option value="">Belum diisi</option>{[["A (4,00)",4],["B (3,00)",3],["C (2,00)",2],["D (1,00)",1],["E (0,00)",0]].map(x=><option key={x[1]} value={x[1]}>{x[0]}</option>)}</select></label>)}
        <div className="full"><button className="btn">Simpan profil dan nilai</button><label className="upload">Unggah transkrip (PDF/JPG/PNG)<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e=>uploadTranscript(e.target.files?.[0])}/></label>{profile?.transcriptPath&&<><span className="muted">Transkrip sudah tersimpan.</span><Btn secondary onClick={()=>previewDocument("students/me/transcript/preview")}>Lihat transkrip</Btn><Btn secondary onClick={()=>downloadTranscript("me")}>Unduh transkrip</Btn></>}</div>
      </form></Panel>;
      if (page === "Rekomendasi") return <>
        <Panel title="Rekomendasi tempat magang"><p className="muted">Peminatan {recommendations?.interest||profile?.interest||"—"} · Nilai relevan {recommendations?.relevantGrade??"Belum tersedia"}</p>
          {recommendations?.items?.length ? <div className="recommend-grid">{recommendations.items.slice(0,3).map((r:AnyRow)=><article className="recommend-card" key={r.id}><span className="rank">Peringkat {r.rank}</span><h3>{r.partner.name}</h3><b>Skor {Number(r.score).toFixed(3)}</b><p>{r.partner.category} · {r.partner.distanceKm} km</p><p>Skor bidang {r.partner.fieldScore} · Klaster {r.clusterLabel||"Belum dianalisis"}</p><p>Nilai minimum {r.partner.minimumGrade} · {r.meetsMinimumGrade?"Memenuhi":"Belum memenuhi"}</p><Status value={r.partner.availability}/>{r.partner.verification!=="RESMI"&&<p className="warning">Data mitra perlu dikonfirmasi Admin/Prodi.</p>}<Btn disabled={busy||applications.some(a=>["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN","LENGKAP","DITERUSKAN","DITERIMA"].includes(a.status))} onClick={()=>act(()=>api("applications",{method:"POST",...json({partnerId:r.partner.id})}),"Pengajuan berhasil dibuat.")}>Ajukan</Btn></article>)}</div> : <p>Lengkapi nilai mata kuliah peminatan terlebih dahulu untuk melihat rekomendasi.</p>}
        </Panel>
        <Panel title="Uji sensitivitas bobot"><Table headers={["Kriteria","Skenario","Peringkat 1 sama dengan dasar"]}>{(recommendations?.sensitivity||[]).flatMap((s:AnyRow)=>s.scenarios.map((x:AnyRow)=><tr key={s.criterion+x.factor}><td>{s.criterion}</td><td>{x.factor>1?"+20%":"-20%"}</td><td>{x.matchesBase?"Ya":"Tidak"}</td></tr>))}</Table></Panel>
      </>;
      if (page === "Pengajuan Saya") return <Panel title="Riwayat pengajuan"><Table headers={["Mitra","Status","Tahapan proses","Proposal","Aksi"]}>{applications.map(a=><tr key={a.id}><td>{a.partner?.name}</td><td><Status value={a.status}/></td><td><ApplicationProgress application={a}/></td><td>{a.proposalPath?"Sudah diunggah":"Belum diunggah"}</td><td>{["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN"].includes(a.status)&&<label className="upload">Unggah PDF/DOCX<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>upload(a.id,e.target.files?.[0])}/></label>}{a.proposalPath&&<>{a.proposalPath.toLowerCase().endsWith(".pdf")&&<Btn secondary onClick={()=>previewDocument("applications/"+a.id+"/proposal/preview")}>Lihat</Btn>}<Btn secondary onClick={()=>download(a.id)}>Unduh</Btn></>}</td></tr>)}</Table><p className="muted">Pengajuan aktif diproses satu per satu. Jika ditolak, mahasiswa dapat mengajukan ke mitra lain.</p></Panel>;
      if (page === "Catatan DPM") return <>
        <Panel title="Dosen Pembimbing Magang">{applications.filter(a=>a.dpm).length?applications.filter(a=>a.dpm).map(a=><article className="note-card" key={a.id}><b>{a.dpm.name}</b><p>Membimbing magang di {a.partner?.name}</p></article>):<p className="muted">Belum ada DPM. DPM ditetapkan Admin/Prodi setelah mitra menerima pengajuanmu.</p>}</Panel>
        <Panel title="Catatan dari DPM">{applications.flatMap(a=>(a.notes||[]).map((n:AnyRow)=><article className="note-card" key={n.id}><b>{a.dpm?.name||"DPM"} · {a.partner?.name}</b><p>{n.note}</p><small>{new Date(n.createdAt).toLocaleString("id-ID")}</small></article>))}{applications.some(a=>(a.notes||[]).length>0)?null:<p className="muted">Belum ada catatan dari DPM.</p>}</Panel>
      </>;
    }
    if (user?.role === "DPM") return <Panel title="Mahasiswa bimbingan"><Table headers={["Mahasiswa","NIM","Peminatan","Mitra","Status","Proposal","Catatan","Tambah catatan"]}>{applications.map(a=><tr key={a.id}><td>{a.student?.name}</td><td>{a.student?.studentProfile?.nim}</td><td>{a.interestSnapshot}</td><td>{a.partner?.name}</td><td><Status value={a.status}/></td><td>{a.proposalPath?<>{a.proposalPath.toLowerCase().endsWith(".pdf")&&<Btn secondary onClick={()=>previewDocument("applications/"+a.id+"/proposal/preview")}>Lihat</Btn>}<Btn secondary onClick={()=>download(a.id)}>Unduh</Btn></>:"Belum ada"}</td><td>{(a.notes||[]).map((n:AnyRow)=><p key={n.id}>{n.note}</p>)}</td><td><GuidanceInput disabled={a.status!=="DITERIMA"} onSubmit={note=>act(()=>api("applications/"+a.id+"/guidance-notes",{method:"POST",...json({note})}),"Catatan bimbingan tersimpan.")}/></td></tr>)}</Table></Panel>;
    return null;
  };

  if (boot) return <main className="loading">Memuat sistem…</main>;
  if (!user) return <main className="landing">
    <nav className="landing-nav"><b>🎓 SPK Magang SI</b><span>UIN RADEN FATAH PALEMBANG</span></nav>
    <section className="hero"><div className="hero-inner"><p>PROGRAM STUDI SISTEM INFORMASI · UIN RADEN FATAH PALEMBANG</p><h1>Temukan tempat magang yang paling sesuai dengan peminatanmu</h1><p>Sistem pendukung keputusan yang membandingkan mitra berdasarkan kesesuaian bidang, nilai mata kuliah peminatan, dan jarak.</p><div className="hero-features"><span>K-Means · Pengelompokan mitra</span><span>SAW · Perankingan alternatif</span><span>Alur pengajuan dan bimbingan</span></div></div></section>
    <section className="landing-content"><div><h2>Bagaimana rekomendasi disusun</h2><div className="landing-grid"><article><b>Pengelompokan K-Means</b><p>Profil mitra dikelompokkan berdasarkan kemiripan skor bidang DTA, PSI, dan SIA.</p></article><article><b>Perankingan SAW</b><p>Mitra dibandingkan berdasarkan kesesuaian bidang, kecocokan nilai, dan jarak.</p></article><article><b>Keputusan tetap di mitra</b><p>Sistem memberi rekomendasi. Penerimaan magang tetap ditentukan oleh mitra.</p></article></div><h2>Alur penggunaan</h2><ol><li>Admin/Prodi membuat akun dan mengelola data mitra.</li><li>Mahasiswa mengisi nilai mata kuliah peminatan.</li><li>Sistem menghitung rekomendasi.</li><li>Mahasiswa memilih mitra dan mengunggah proposal.</li><li>Admin/Prodi memeriksa dan meneruskan berkas ke mitra.</li><li>Setelah diterima, mahasiswa ditetapkan kepada DPM.</li></ol></div>
    <form className="login-card" onSubmit={login}><h2>Masuk ke Sistem</h2><p>Gunakan akun yang diberikan Admin/Prodi.</p>{error&&<p className="error">{error}</p>}{notice&&<p className="success">{notice}</p>}<label className="field"><span>Email</span><input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="field"><span>Kata sandi</span><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="btn login-btn" disabled={busy}>{busy?"Memproses…":"Masuk"}</button></form></section>
    <footer>Capstone Project Sistem Informasi · UIN Raden Fatah Palembang · Tahun Ajaran 2026/2027</footer>
  </main>;

  return <div className="app-shell"><aside className="sidebar"><div className="logo">UIN<small>RADEN FATAH<br/>PALEMBANG</small></div><h2>SPK Magang SI</h2><p>Rekomendasi Tempat Magang Berdasarkan Peminatan</p><div className="nav-label">{user.role==="ADMIN"?"Menu Admin/Prodi":user.role==="MAHASISWA"?"Menu Mahasiswa":"Menu DPM"}</div>{user.role==="ADMIN"?<>{adminNav.map(item=><button key={item} className={page===item?"nav active":"nav"} onClick={()=>setPage(item)}>{item}</button>)}<button className={page==="Analisis K-Means"||page==="Analisis SAW"?"nav active":"nav"} onClick={()=>setAnalysisMenuOpen(!analysisMenuOpen)}>📊 Proses Analisis <span>{analysisMenuOpen?"▴":"▾"}</span></button>{analysisMenuOpen&&["Analisis K-Means","Analisis SAW"].map(item=><button key={item} className={page===item?"nav active":"nav"} style={{paddingLeft:28}} onClick={()=>setPage(item)}>{item}</button>)}</>:nav.map(item=><button key={item} className={page===item?"nav active":"nav"} onClick={()=>setPage(item)}>{item}</button>)}<div className="sidebar-foot">Capstone Project<br/>Sistem Informasi UIN Raden Fatah Palembang</div></aside><main className="main"><header className="topbar"><div><b>{page}</b><small>Sistem Pendukung Keputusan Rekomendasi Tempat Magang</small></div><div className="user-menu"><button className="bell" onClick={()=>{setShowNotifications(!showNotifications);api<any>("notifications").then(setNotifications).catch(e=>setError(e.message));}}>🔔 {notifications.filter(n=>!n.readAt).length ? "(" + notifications.filter(n=>!n.readAt).length + ")" : ""}</button>{showNotifications&&<div className="notification-menu"><div className="notification-head"><b>Notifikasi</b><button onClick={markAllNotificationsRead}>Tandai dibaca</button></div>{notifications.length?notifications.slice(0,10).map(n=><button className={n.readAt?"notification":"notification unread"} key={n.id} onClick={()=>markNotificationRead(n.id)}>{n.message}<small>{new Date(n.createdAt).toLocaleString("id-ID")}</small></button>):<p className="muted">Belum ada notifikasi.</p>}</div>}<span>{user.name||user.email}</span><Btn secondary onClick={logout}>Keluar</Btn></div></header><section className="page-banner"><h1>{page}</h1><p>Sistem Informasi · UIN Raden Fatah Palembang</p></section><section className="content">{error&&<div className="alert error">{error}</div>}{notice&&<div className="alert success">{notice}</div>}{content()}</section></main></div>;
}

function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
function PageControls({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number)=>void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:12,marginTop:12}}>
    <Btn secondary disabled={page<=1} onClick={()=>onChange(page-1)}>Sebelumnya</Btn>
    <span className="muted">Halaman {page} dari {pages} · {total} data</span>
    <Btn secondary disabled={page>=pages} onClick={()=>onChange(page+1)}>Selanjutnya</Btn>
  </div>;
}

function ApplicationProgress({ application }: { application: AnyRow }) {
  const status = application.status as string;
  const reviewed = ["LENGKAP", "DITERUSKAN", "DITERIMA", "DITOLAK"].includes(status);
  const forwarded = ["DITERUSKAN", "DITERIMA", "DITOLAK"].includes(status);
  const decided = status === "DITERIMA" || status === "DITOLAK";
  const steps = [
    { label: "Diajukan", done: true },
    { label: "Berkas diperiksa", done: reviewed, warning: status === "PERLU_PERBAIKAN" },
    { label: "Diteruskan ke mitra", done: forwarded },
    { label: status === "DITOLAK" ? "Ditolak mitra" : "Keputusan mitra", done: decided, failed: status === "DITOLAK" },
    { label: "DPM ditetapkan", done: Boolean(application.dpm) },
  ];
  return <div className="progress-steps">{steps.map((step,index)=><span key={step.label} className={step.failed?"failed":step.warning?"warning-step":step.done?"complete":""}>{step.done?(step.failed?"×":"✓"):"○"} {step.label}</span>)}</div>;
}

function DpmAssign({ accounts, onAssign }: { accounts: AnyRow[]; onAssign: (id: string)=>void }) {
  const [value,setValue]=useState("");
  return <span className="assign"><select value={value} onChange={e=>setValue(e.target.value)}><option value="">Pilih DPM</option>{accounts.filter(a=>a.role==="DPM"&&a.isActive).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button className="btn small" disabled={!value} onClick={()=>onAssign(value)}>Tetapkan</button></span>;
}
function GuidanceInput({ disabled, onSubmit }: { disabled: boolean; onSubmit: (note: string)=>void }) {
  const [value,setValue]=useState("");
  return <span className="assign"><input value={value} disabled={disabled} placeholder="Catatan bimbingan" onChange={e=>setValue(e.target.value)}/><button className="btn small" disabled={disabled||value.trim().length<3} onClick={()=>{onSubmit(value.trim());setValue("");}}>Simpan</button></span>;
}
