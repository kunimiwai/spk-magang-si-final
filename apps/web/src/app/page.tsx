"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ProposalPreview } from "./proposal-preview";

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

function Btn({ children, onClick, disabled, secondary = false, danger = false }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; secondary?: boolean; danger?: boolean }) {
  return <button type="button" className={"btn"+(danger?" danger":secondary?" secondary":"")} onClick={onClick} disabled={disabled}>{children}</button>;
}
function ActionGroup({children, stack=false}: {children:React.ReactNode; stack?:boolean}) {
  return <div className={"ui-actions"+(stack?" ui-actions-stack":"")}>{children}</div>;
}
function Toolbar({children}: {children:React.ReactNode}) { return <div className="ui-toolbar">{children}</div>; }
function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel"><h2>{title}</h2>{children}</section>;
}
function SearchBar({ label, placeholder, value, onSearch }: { label: string; placeholder: string; value: string; onSearch: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <form className="search-bar" onSubmit={e => { e.preventDefault(); onSearch(draft.trim()); }}><label className="field"><span>{label}</span><div className="search-input"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></svg><input type="search" maxLength={190} value={draft} placeholder={placeholder} onChange={e => { setDraft(e.target.value); if (!e.target.value) onSearch(""); }}/></div></label><ActionGroup><button className="btn" type="submit">Cari</button><Btn secondary disabled={!draft&&!value} onClick={()=>{setDraft("");onSearch("");}}>Reset</Btn></ActionGroup></form>;
}
function matchesSearch(query: string, ...values: unknown[]) {
  const text = values.filter(v => v != null).map(v => String(v).toLocaleLowerCase("id-ID").replaceAll("_", " ")).join(" ");
  return query.trim().toLocaleLowerCase("id-ID").replaceAll("_", " ").split(/\s+/).every(term => text.includes(term));
}
function Status({ value }: { value: string }) {
  const raw=String(value||"").toUpperCase();
  const tone=["DITERIMA","LENGKAP","TERSEDIA","RESMI","AKTIF","SUDAH_DIUNGGAH"].includes(raw)?"positive":["DITOLAK","DIBATALKAN","TIDAK_TERSEDIA"].includes(raw)?"negative":["PERLU_PERBAIKAN","PERLU_KONFIRMASI","BELUM_ADA","BELUM_DIUNGGAH"].includes(raw)?"attention":["NONAKTIF","DIARSIPKAN","SEKUNDER"].includes(raw)?"neutral":"ongoing";
  const label=raw.replaceAll("_"," ").toLowerCase();
  return <span className={"status "+tone}>{label?label.charAt(0).toUpperCase()+label.slice(1):"—"}</span>;
}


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
  const [proposalPreview, setProposalPreview] = useState<{id:string; title:string}|null>(null);
  const [boot, setBoot] = useState(true);
  const [loginView,setLoginView]=useState(false);
  const [showPassword,setShowPassword]=useState(false);
  const [sidebarOpen,setSidebarOpen]=useState(true);
  const [userMenu,setUserMenu]=useState(false);
  const [dashboardDetail,setDashboardDetail]=useState("");
  const [roleCounts,setRoleCounts]=useState<AnyRow[]>([]);
  const [dpms,setDpms]=useState<AnyRow[]>([]);
  const [partnerFormOpen,setPartnerFormOpen]=useState(false);
  const [accountFormOpen,setAccountFormOpen]=useState(false);
  const [page, setPage] = useState("Dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [students, setStudents] = useState<AnyRow[]>([]);
  const [studentPage, setStudentPage] = useState(1);
  const [studentTotal, setStudentTotal] = useState(0);
  const [studentSearch, setStudentSearch] = useState("");
  const [transcriptFilter, setTranscriptFilter] = useState("all");
  const [partnerSearch, setPartnerSearch] = useState("");
  const [recommendationSearch, setRecommendationSearch] = useState("");
  const [applicationSearch, setApplicationSearch] = useState("");
  const [dpmSearch, setDpmSearch] = useState("");
  const adminLoadSequence = useRef(0);
  const [studentSummary, setStudentSummary] = useState<AnyRow | null>(null);
  const [cohort, setCohort] = useState("ALL");
  const [partnerPage, setPartnerPage] = useState(1);
  const [partnerTotal, setPartnerTotal] = useState(0);
  const [partnerFilter,setPartnerFilter]=useState<"active"|"archived"|"all">("active");
  const [partnerCounts,setPartnerCounts]=useState({active:0,archived:0,all:0});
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
  const [sawProgress, setSawProgress] = useState<{state:string;processed:number;total:number;message?:string}|null>(null);
  const sawLoadRef = useRef<Promise<void>|null>(null);
  const [sawStudentNim, setSawStudentNim] = useState("");
  const [recommendationSort, setRecommendationSort] = useState("new");
  const [weights, setWeights] = useState<Record<string, number>>({ bidang: .5, nilai: .3, jarak: .2 });
  const [partner, setPartner] = useState<AnyRow>({ name: "", category: "", address: "", sourceDescription: "", distanceKm: 5, minimumGrade: 70, availability: "PERLU_KONFIRMASI", verification: "BELUM_ADA", scoreDta: 50, scorePsi: 50, scoreSia: 50 });
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [account, setAccount] = useState<AnyRow>({ name: "", email: "", password: "", role: "MAHASISWA", nim: "", interest: "DTA", entryYear: 2026, nidn: "" });
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<AnyRow | null>(null);

  const loadAdmin = useCallback(async () => {
    const sequence = ++adminLoadSequence.current;
    const values = await Promise.all([
      api<any>("students?page="+studentPage+(cohort==="ALL"?"":"&year="+cohort)+"&search="+encodeURIComponent(studentSearch)+"&transcript="+transcriptFilter), api<any>("students/summary"), api<any>("partners?page="+partnerPage+"&status="+partnerFilter+"&search="+encodeURIComponent(partnerSearch)), api<any>("applications"), api<any>("users?page="+accountPage+"&search="+encodeURIComponent(accountSearch)+"&role="+encodeURIComponent(accountRoleFilter)), api<any>("criteria"),api<any>("users/dpms"),
    ]);
    if (sequence !== adminLoadSequence.current) return;
    setStudents(values[0].items || []); setStudentTotal(values[0].total || 0);
    const lastStudentPage = Math.max(1, Math.ceil((values[0].total || 0)/20));
    if (studentPage > lastStudentPage) setStudentPage(lastStudentPage);
    setStudentSummary(values[1]);
    setPartners(values[2].items || []); setPartnerTotal(values[2].total || 0);
    setPartnerCounts(values[2].counts || {active:values[2].total||0,archived:0,all:values[2].total||0});
    const lastPartnerPage=Math.max(1,Math.ceil((values[2].total||0)/50));
    if(partnerPage>lastPartnerPage)setPartnerPage(lastPartnerPage);
    setApplications(values[3] || []);
    setAccounts(values[4].items || []); setAccountTotal(values[4].total || 0);setRoleCounts(values[4].byRole||[]);
    setCriteria(values[5]);setDpms(values[6]||[]);
    if (values[5]?.weightVersion?.weights) {
      setWeights(Object.fromEntries(values[5].weightVersion.weights.map((w: AnyRow) => [w.code, Number(w.weight)])));
    }
  }, [studentPage, partnerPage, partnerFilter, accountPage, cohort, accountSearch, accountRoleFilter, studentSearch, transcriptFilter, partnerSearch]);
  const loadSavedSaw=useCallback(async()=>{
    if(sawLoadRef.current)return sawLoadRef.current;
    const task=(async()=>{
      const results:AnyRow[]=[];
      let offset:number|null=0;
      while(offset!==null){
        const data:AnyRow=await api<AnyRow>("recommendations/latest?offset="+offset+"&limit=20");
        results.push(...(data.results||[]));
        const next=data.nextOffset;
        if(next!==null&&(!Number.isSafeInteger(next)||next<=offset))throw new Error("Halaman hasil SAW tidak valid.");
        offset=next;
      }
      setSawResults({total:results.length,results});
      setSawStudentNim(prev=>results.some(r=>r.nim===prev)?prev:results[0]?.nim||"");
    })();
    sawLoadRef.current=task;
    try{await task;}finally{if(sawLoadRef.current===task)sawLoadRef.current=null;}
  },[]);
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
    if (!user || user.role !== "ADMIN" || !["Analisis K-Means","Dashboard","Data Tempat Magang"].includes(page)) return;
    api<any>("analysis/kmeans/latest").then(setCluster).catch(e => setError(e.message));
  }, [user, page]);

  useEffect(() => {
    if (!user || user.role !== "MAHASISWA" || page !== "Rekomendasi") return;
    api<any>("recommendations/me").then(setRecommendations).catch(e => setError(e.message));
  }, [user, page]);

  useEffect(() => {
    if (!user) return;
    api<any>("notifications").then(setNotifications).catch(e => setError(e.message));
  }, [user, page]);

  useEffect(()=>{if(user?.role==="ADMIN"&&["Dashboard","Analisis SAW","Hasil Rekomendasi"].includes(page))loadSavedSaw().catch(e=>setError(e.message));},[user,page,loadSavedSaw]);
  const act = async (fn: () => Promise<any>, success: string) => {
    setBusy(true); setError(""); setNotice("");
    try {
      await fn(); setNotice(success);
      if (user?.role === "ADMIN") {
        await loadAdmin();
        if (page === "Data Tempat Magang") setCluster(await api<any>("analysis/kmeans/latest"));
        if (["Data Tempat Magang", "Kelola Akun", "Kriteria dan Bobot"].includes(page)) await loadSavedSaw();
      }
      if (user?.role === "MAHASISWA") {await loadStudent();if(page==="Rekomendasi")setRecommendations(await api<any>("recommendations/me"));}
      if (user?.role === "DPM") await loadDpm();
      if (user) setNotifications(await api<any>("notifications"));return true;
    } catch (e) { setError(e instanceof Error ? e.message : "Operasi gagal");return false; }
    finally { setBusy(false); }
  };

  const login = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await api<any>("auth/login", { method: "POST", ...json({ email, password }) });
      setPassword("");setNotice("");setUser(result.user); setPage(result.user.role === "ADMIN" ? "Dashboard" : result.user.role === "MAHASISWA" ? "Rekomendasi" : "Mahasiswa Bimbingan");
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
      const target=notifications.find(n=>n.id===id)?.target;if(target==="guidance"&&user?.role==="MAHASISWA")setPage("Catatan DPM");else if(target==="applications")setPage(user?.role==="ADMIN"?"Pengajuan dan DPM":user?.role==="DPM"?"Mahasiswa Bimbingan":"Rekomendasi");setShowNotifications(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Notifikasi gagal diperbarui");
    }
  };
  const logout = async () => {
    setProposalPreview(null);
    const response=await fetch("/api/logout",{method:"POST"});if(!response.ok){setError("Gagal keluar.");return;}window.location.reload();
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
  const viewProposal = (application: AnyRow) => {
    if (!application.proposalPath) return;
    if (String(application.proposalPath).toLowerCase().endsWith(".pdf")) {
      previewDocument("applications/"+application.id+"/proposal/preview");
    } else {
      setProposalPreview({id:application.id,title:application.student?.name||application.partner?.name||"Proposal magang"});
    }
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
    type Job={state:string;processed:number;total:number;message?:string};
    try {
      let job=await api<Job>("recommendations/run-all/start",{method:"POST"});
      setSawProgress(job);
      while(job.state==="running"){
        await new Promise(resolve=>setTimeout(resolve,2000));
        job=await api<Job>("recommendations/run-all/status");
        setSawProgress(job);
      }
      if(job.state!=="done")throw new Error(job.message||"Perhitungan tidak selesai. Periksa hasil tersimpan sebelum mengulang.");
      if(sawLoadRef.current)await sawLoadRef.current.catch(()=>{});
      await loadSavedSaw();
      return job;
    } finally {setSawProgress(null);}
  }, "Perhitungan SAW seluruh mahasiswa selesai.");
  const sawProgressView=sawProgress&&<div className="muted" role="status" aria-live="polite"><p>Memproses SAW: {sawProgress.processed} dari {sawProgress.total||"…"} mahasiswa{ sawProgress.total>0 ? " ("+Math.floor(sawProgress.processed/sawProgress.total*100)+"%)" : ""}.</p>{sawProgress.total>0?<progress max={sawProgress.total} value={sawProgress.processed}/>:<progress/>}<p>Proses berjalan bertahap. Jangan jalankan ulang.</p></div>;

  const adminNav = ["Dashboard", "Data Mahasiswa", "Data Tempat Magang", "Kriteria dan Bobot", "Hasil Rekomendasi", "Pengajuan dan DPM", "Kelola Akun", "Basis Data MySQL"];
  const nav = user?.role === "ADMIN" ? adminNav : user?.role === "MAHASISWA" ? ["Rekomendasi", "Catatan DPM"] : ["Mahasiswa Bimbingan"];
  const filteredSaw=(sawResults?.results||[]).filter((r:AnyRow)=>cohort==="ALL"||String(r.entryYear)===cohort);
  const topRecommendations = filteredSaw.filter((r:AnyRow)=>!r.stale)
    .flatMap((entry: AnyRow) => (entry.result?.items || []).slice(0, 1).map((item: AnyRow) => ({ nim: entry.nim,name:entry.name,interest:entry.interest,relevantGrade:entry.result.relevantGrade,...item })))
    .sort((a: AnyRow, b: AnyRow) => Number(b.score) - Number(a.score))
    .slice(0, 5);

  const cohortSummary = cohort === "ALL" ? studentSummary : studentSummary?.byYear?.find((y:AnyRow)=>String(y.year)===cohort);
  const cohortApps = cohort === "ALL" ? applications : applications.filter(a=>String(a.student?.studentProfile?.entryYear)===cohort);
  const cohortSelect=<label className="field cohort-filter"><span>Angkatan</span><select value={cohort} onChange={e=>{setCohort(e.target.value);setStudentPage(1);setSawStudentNim("");}}><option value="ALL">Semua angkatan</option>{(studentSummary?.byYear||[]).map((y:AnyRow)=><option key={y.year} value={y.year}>{y.year}</option>)}</select></label>;
  const searchedSaw = filteredSaw.filter((r:AnyRow)=>matchesSearch(recommendationSearch,r.name,r.nim,r.interest,r.entryYear,...(r.result?.items||[]).slice(0,3).map((item:AnyRow)=>item.partner?.name)));
  const searchedApps = cohortApps.filter(a=>matchesSearch(applicationSearch,a.student?.name,a.student?.email,a.student?.studentProfile?.nim,a.interestSnapshot,a.partner?.name,a.status,a.dpm?.name));
  const searchedDpms = dpms.filter(d=>matchesSearch(dpmSearch,d.name,d.email));
  const best=topRecommendations[0];
  const recent=[...filteredSaw].sort((a:AnyRow,b:AnyRow)=>new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()).slice(0,5);
  const activeApplication=applications.find(a=>["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN","LENGKAP","DITERUSKAN","DITERIMA"].includes(a.status));
  const transcriptLocked=activeApplication&&["LENGKAP","DITERUSKAN","DITERIMA"].includes(activeApplication.status);
  const profileDirty=!!profile&&(interest!==profile.interest||JSON.stringify(Object.entries(grades).sort())!==JSON.stringify(Object.entries(profile.relevantGrades||{}).sort()));
  const content = () => {
    if (user?.role === "ADMIN") {
      if(page==="Dashboard")return <>{cohortSelect}
        <div className="stats">{[["Total Mahasiswa SI",cohortSummary?.total??0,"mhs"],["Total Tempat Magang",partnerCounts.active,"mitra"],["Peminatan Tersedia",3,"pem"],["Rekomendasi Aktif",filteredSaw.filter((r:AnyRow)=>r.result.items?.length&&!r.stale).length,"rek"]].map(x=><button key={String(x[2])} className={"stat stat-action "+(dashboardDetail===x[2]?"selected":"")} onClick={()=>setDashboardDetail(dashboardDetail===x[2]?"":String(x[2]))}><div><span>{x[0]}</span><b>{x[1]}</b></div></button>)}</div>
        <p className="muted">Klik kartu untuk melihat rincian data.</p>
        {dashboardDetail&&<Panel title="Rincian statistik">{dashboardDetail==="mhs"?<><p>Mahasiswa aktif: {cohortSummary?.total||0}</p><Btn secondary onClick={()=>setPage("Data Mahasiswa")}>Lihat data mahasiswa</Btn></>:dashboardDetail==="mitra"?<><p>{partnerCounts.active} mitra aktif dari {partnerCounts.all} mitra terdaftar.</p><Btn secondary onClick={()=>setPage("Data Tempat Magang")}>Lihat data mitra</Btn></>:dashboardDetail==="pem"?<InterestDonut summary={cohortSummary}/>:<><p>{filteredSaw.filter((r:AnyRow)=>r.result.items?.length&&!r.stale).length} mahasiswa memiliki rekomendasi tersimpan.</p><Btn secondary onClick={()=>setPage("Hasil Rekomendasi")}>Lihat rekomendasi</Btn></>}</Panel>}
        <div className="dashboard-grid"><Panel title="Distribusi Peminatan Mahasiswa"><InterestDonut summary={cohortSummary}/><Table headers={["Peminatan","Jumlah","Proporsi"]}>{["DTA","PSI","SIA"].map(k=>{const n=cohortSummary?.byInterest?.find((r:AnyRow)=>r.interest===k)?.count||0;return <tr key={k}><td>{k}</td><td>{n}</td><td>{cohortSummary?.total?(n/cohortSummary.total*100).toFixed(1):0}%</td></tr>})}</Table></Panel>
        <Panel title="Rekomendasi Tempat Magang Terbaik">{best?<><div className="best-card"><div><small>{best.name||best.nim} · {best.interest}</small><h3>{best.partner?.name}</h3><span className="status">{best.clusterLabel||"Belum dianalisis"}</span></div><div className="best-score"><small>Skor SAW</small><b>{Number(best.score).toFixed(4)}</b><small>{Number(best.score)>=.9?"Sangat sesuai":Number(best.score)>=.75?"Sesuai":"Cukup sesuai"}</small></div></div><b>Alasan rekomendasi</b><ul className="reason-list"><li>Skor bidang {best.partner?.fieldScore} untuk {best.interest}</li><li>Nilai {Number(best.relevantGrade).toFixed(2)} {best.relevantGrade>=best.partner?.minimumGrade?"memenuhi":"belum memenuhi"} minimum {best.partner?.minimumGrade}</li><li>Jarak estimasi {best.partner?.distanceKm} km</li></ul><p className="muted">Ambang label bersifat demonstrasi, bukan jaminan penerimaan.</p></>:<p className="muted">Belum ada hasil SAW tersimpan.</p>}<ActionGroup>{best&&<Btn onClick={()=>{setSawStudentNim(best.nim);setPage("Analisis SAW")}}>Lihat detail</Btn>}<Btn secondary onClick={()=>setPage("Hasil Rekomendasi")}>Lihat semua</Btn></ActionGroup></Panel></div>
        <Panel title="Notifikasi terbaru">{notifications.length?notifications.slice(0,5).map(n=><button className="notification" key={n.id} onClick={()=>markNotificationRead(n.id)}>{n.message}<small>{new Date(n.createdAt).toLocaleString("id-ID")}</small></button>):<p className="muted">Belum ada notifikasi.</p>}</Panel>
        <div className="dashboard-grid"><Panel title="Hasil Analisis K-Means">{cluster?.run?<><p className="muted">SSE {Number(cluster.run.sse).toFixed(4)} · Silhouette {Number(cluster.run.silhouette).toFixed(4)}</p><ClusterOverview assignments={cluster.assignments||[]}/></>:<p className="muted">Belum ada hasil K-Means. Minimal lima mitra aktif dengan skor lengkap.</p>}<Btn secondary onClick={()=>setPage("Analisis K-Means")}>Lihat analisis</Btn></Panel>
        <Panel title="Hasil Rekomendasi Terbaru (SAW)"><Table headers={["Mahasiswa","Peminatan","Mitra terbaik","Skor","Diperbarui"]}>{recent.map((r:AnyRow)=><tr key={r.nim}><td>{r.name||r.nim}</td><td>{r.interest}</td><td>{r.result.items?.[0]?.partner.name||"—"}</td><td>{r.result.items?.length?Number(r.result.items[0].score).toFixed(4):"—"}{r.stale?" *":""}</td><td>{new Date(r.updatedAt).toLocaleDateString("id-ID")}</td></tr>)}</Table><p className="muted">* Hasil lama, hitung ulang bila data berubah. Pengajuan dalam proses: {cohortApps.filter(a=>["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN","LENGKAP","DITERUSKAN"].includes(a.status)).length}.</p><Btn secondary onClick={()=>setPage("Analisis SAW")}>Buka analisis SAW</Btn></Panel></div></>;
      if (page === "Data Mahasiswa") return <>{cohortSelect}
        <Panel title="Tabel konversi nilai"><Table headers={["Huruf","Rentang skor resmi","Bobot resmi","Nilai konversi sistem","Keterangan"]}>
          <tr><td>A</td><td>80–100</td><td>4,00</td><td>100</td><td>Lulus</td></tr>
          <tr><td>B</td><td>70–79,99</td><td>3,00</td><td>75</td><td>Lulus</td></tr>
          <tr><td>C</td><td>51–69,99</td><td>2,00</td><td>50</td><td>Lulus</td></tr>
          <tr><td>D</td><td>25–50,99</td><td>1,00</td><td>25</td><td>Tidak lulus</td></tr>
          <tr><td>E</td><td>0–24,99</td><td>0,00</td><td>0</td><td>Tidak lulus</td></tr>
        </Table><p className="muted">Nilai relevan adalah rata-rata bobot mata kuliah peminatan dikali 25. Nilai D dan E tetap diperhitungkan.</p></Panel>
        <Panel title="Data mahasiswa"><div className="list-toolbar ui-toolbar"><SearchBar label="Cari mahasiswa" placeholder="Nama, NIM, email atau peminatan" value={studentSearch} onSearch={q=>{setStudentSearch(q);setStudentPage(1);}}/><label className="field transcript-filter"><span>Status transkrip</span><select value={transcriptFilter} onChange={e=>{setTranscriptFilter(e.target.value);setStudentPage(1);}}><option value="all">Semua transkrip</option><option value="uploaded">Sudah unggah transkrip</option><option value="missing">Belum unggah transkrip</option></select></label></div><p className="muted search-result" aria-live="polite">{studentTotal} mahasiswa ditemukan.</p><Table headers={["No","NIM","Nama","Email","Angkatan","Peminatan","Nilai huruf mata kuliah","Nilai relevan","Transkrip"]}>{students.map((s,index) => <tr key={s.id}><td>{(studentPage-1)*20+index+1}</td><td>{s.nim}</td><td>{s.user.name}</td><td>{s.user.email}</td><td>{s.entryYear}</td><td>{s.interest}</td><td>{Object.entries(s.relevantGrades||{}).map(([course,value])=>course+": "+({4:"A",3:"B",2:"C",1:"D",0:"E"} as AnyRow)[Number(value)]).join(" | ")||"—"}</td><td>{s.relevantGrade===null?"—":Number(s.relevantGrade).toFixed(2)}</td><td>{s.transcriptPath?<><span className="transcript-state uploaded">Sudah diunggah</span><ActionGroup stack><Btn secondary onClick={()=>previewDocument("students/"+s.id+"/transcript/preview")}>Lihat</Btn><Btn secondary onClick={()=>downloadTranscript(s.id)}>Unduh</Btn></ActionGroup></>:<span className="transcript-state missing">Belum diunggah</span>}</td></tr>)}</Table>{!students.length&&<p className="empty-state">Tidak ada mahasiswa yang sesuai dengan pencarian dan filter.</p>}<PageControls page={studentPage} pageSize={20} total={studentTotal} onChange={setStudentPage}/></Panel>
      </>;
      if (page === "Data Tempat Magang") return <><Panel title="Kelola mitra"><div className="partner-toolbar"><div className="partner-toolbar-text"><p className="muted">Mitra aktif dengan lowongan tersedia atau perlu konfirmasi ikut SAW. Mitra diarsipkan tidak ikut K-Means maupun SAW.</p><p className="muted">Total: <b>{partnerCounts.all}</b> · Aktif: <b>{partnerCounts.active}</b> · Diarsipkan: <b>{partnerCounts.archived}</b></p></div><Btn disabled={busy} onClick={()=>{setPartnerFormOpen(!partnerFormOpen);setEditingPartnerId(null)}}>{partnerFormOpen?"Tutup formulir":"Tambah data"}</Btn></div></Panel>{(partnerFormOpen||editingPartnerId)&&<>
        <Panel title={editingPartnerId ? "Edit mitra" : "Tambah mitra"}><form className="form-grid" onSubmit={e => { e.preventDefault(); act(() => api(editingPartnerId ? "partners/" + editingPartnerId : "partners", { method: editingPartnerId ? "PATCH" : "POST", ...json({ ...partner, distanceKm: Number(partner.distanceKm), minimumGrade: Number(partner.minimumGrade), scoreDta: Number(partner.scoreDta), scorePsi: Number(partner.scorePsi), scoreSia: Number(partner.scoreSia) }) }), editingPartnerId ? "Mitra berhasil diperbarui." : "Mitra berhasil ditambahkan.").then(ok => { if(!ok)return;setPartnerFormOpen(false);setEditingPartnerId(null); setPartner({name:"",category:"",address:"",sourceDescription:"",distanceKm:5,minimumGrade:70,availability:"PERLU_KONFIRMASI",verification:"BELUM_ADA",scoreDta:50,scorePsi:50,scoreSia:50}); }); }}>
          {(["name", "category", "address", "sourceDescription", "distanceKm", "minimumGrade", "scoreDta", "scorePsi", "scoreSia"] as string[]).map(k => <label className="field" key={k}><span>{({name:"Nama mitra",category:"Jenis instansi",address:"Alamat",sourceDescription:"Sumber data / catatan verifikasi",distanceKm:"Jarak (km)",minimumGrade:"Nilai minimum",scoreDta:"Skor DTA",scorePsi:"Skor PSI",scoreSia:"Skor SIA"} as AnyRow)[k]}</span><input required={["name","address","distanceKm","minimumGrade","scoreDta","scorePsi","scoreSia"].includes(k)} min={["distanceKm"].includes(k)?"0.01":["minimumGrade"].includes(k)?"0.01":["scoreDta","scorePsi","scoreSia"].includes(k)?"0":undefined} max={["minimumGrade","scoreDta","scorePsi","scoreSia"].includes(k)?"100":undefined} type={["distanceKm","minimumGrade","scoreDta","scorePsi","scoreSia"].includes(k) ? "number" : "text"} step="0.01" value={partner[k]} onChange={e => setPartner({ ...partner, [k]: e.target.value })}/></label>)}
          <label className="field"><span>Status lowongan</span><select value={partner.availability} onChange={e=>setPartner({...partner,availability:e.target.value})}><option value="PERLU_KONFIRMASI">Perlu konfirmasi</option><option value="TERSEDIA">Tersedia</option><option value="TIDAK_TERSEDIA">Belum tersedia</option></select></label>
          <label className="field"><span>Verifikasi data</span><select value={partner.verification} onChange={e=>setPartner({...partner,verification:e.target.value})}><option value="RESMI">Resmi</option><option value="SEKUNDER">Sekunder</option><option value="BELUM_ADA">Belum ada</option></select></label>
          <div className="full ui-form-actions"><button className="btn" disabled={busy}>{editingPartnerId ? "Simpan perubahan" : "Simpan mitra"}</button>{editingPartnerId&&<button className="btn secondary" type="button" onClick={()=>{setEditingPartnerId(null);setPartner({name:"",category:"",address:"",sourceDescription:"",distanceKm:5,minimumGrade:70,availability:"PERLU_KONFIRMASI",verification:"BELUM_ADA",scoreDta:50,scorePsi:50,scoreSia:50});}}>Batal edit</button>}</div>
        </form></Panel></>}
        <Panel title="Daftar mitra"><SearchBar label="Cari tempat magang" placeholder="Nama mitra, jenis atau alamat" value={partnerSearch} onSearch={q=>{setPartnerSearch(q);setPartnerPage(1);}}/><p className="muted search-result" aria-live="polite">{partnerTotal} mitra ditemukan.</p><div className="partner-filters" role="group" aria-label="Filter status mitra">{(["active","archived","all"] as const).map(filter=><button key={filter} type="button" className={"filter-btn "+(partnerFilter===filter?"selected":"")} aria-pressed={partnerFilter===filter} disabled={busy} onClick={()=>{setPartnerFilter(filter);setPartnerPage(1);setPartnerFormOpen(false);setEditingPartnerId(null);setNotice("");setError("");}}>{({active:"Aktif",archived:"Diarsipkan",all:"Semua"})[filter]} <span className="filter-count">{partnerCounts[filter]}</span></button>)}</div><p className="muted">Data simulasi atau estimasi tidak boleh dianggap terverifikasi. Ukur ulang jarak dari titik acuan yang disepakati, validasi skor bidang dan nilai minimum, serta konfirmasi lowongan.</p><Table headers={["Mitra","Jenis","Alamat","DTA","PSI","SIA","Jarak (km)","Nilai minimum","Lowongan","Verifikasi","Klaster","Status mitra","Aksi"]}>{partners.map(p=><tr key={p.id}><td className="partner-name">{p.name}</td><td>{p.category}</td><td className="partner-address">{p.address}</td><td>{p.scoreDta}</td><td>{p.scorePsi}</td><td>{p.scoreSia}</td><td>{p.distanceKm}</td><td>{p.minimumGrade}</td><td><select aria-label={"Status lowongan "+p.name} className="table-select" disabled={busy||!p.isActive} value={p.availability} onChange={e=>act(()=>api("partners/"+p.id,{method:"PATCH",...json({availability:e.target.value})}),"Status lowongan diperbarui.")}><option value="TERSEDIA">Tersedia</option><option value="PERLU_KONFIRMASI">Perlu konfirmasi</option><option value="TIDAK_TERSEDIA">Belum tersedia</option></select></td><td><Status value={p.verification}/></td><td>{p.isActive?(cluster?.assignments?.find((a:AnyRow)=>a.id===p.id)?.interest||"—"):"—"}</td><td><span className={"status partner-state "+(p.isActive?"state-active":"state-archived")}>{p.isActive?"Aktif":"Diarsipkan"}</span></td><td><ActionGroup stack>{p.isActive?<><Btn secondary disabled={busy} onClick={()=>{setPartnerFormOpen(true);setEditingPartnerId(p.id);setPartner({name:p.name,category:p.category||"",address:p.address||"",sourceDescription:p.sourceDescription||"",distanceKm:Number(p.distanceKm),minimumGrade:Number(p.minimumGrade),availability:p.availability,verification:p.verification,scoreDta:Number(p.scoreDta),scorePsi:Number(p.scorePsi),scoreSia:Number(p.scoreSia)});window.scrollTo({top:0,behavior:"smooth"});}}>Edit</Btn><Btn danger disabled={busy} onClick={()=>{if(window.confirm("Arsipkan mitra "+p.name+"?"))act(()=>api("partners/"+p.id,{method:"DELETE"}),"Mitra berhasil diarsipkan. Kamu dapat mengaktifkannya kembali dari filter Diarsipkan.");}}>Arsipkan</Btn></>:<Btn disabled={busy} onClick={()=>{if(window.confirm("Aktifkan kembali "+p.name+"? Status lowongan sebelumnya tetap digunakan."))act(()=>api("partners/"+p.id+"/restore",{method:"PATCH"}),"Mitra berhasil diaktifkan kembali. Hitung ulang SAW untuk memperbarui rekomendasi.");}}>Aktifkan Kembali</Btn>}</ActionGroup></td></tr>)}</Table>{!partners.length&&<p className="empty-state">{partnerSearch?"Tidak ada mitra yang sesuai dengan pencarian.":partnerFilter==="archived"?"Belum ada mitra yang diarsipkan.":"Tidak ada mitra pada filter ini."}</p>}<PageControls page={partnerPage} pageSize={50} total={partnerTotal} onChange={setPartnerPage}/></Panel>
      </>;
      if (page === "Kriteria dan Bobot") return <>
        <Panel title="Kriteria SAW"><Table headers={["Kode","Kriteria","Jenis","Sumber data"]}>{criteria?.criteria?.map((c:AnyRow)=><tr key={c.id}><td>{c.code}</td><td>{c.name}</td><td>{c.type}</td><td>{({bidang:"Skor DTA/PSI/SIA",nilai:"Nilai mahasiswa dibanding minimum mitra",jarak:"Jarak estimasi dari titik acuan"} as AnyRow)[String(c.code).toLowerCase()]||"—"}</td></tr>)}</Table></Panel>
        <Panel title={"Bobot aktif · Versi " + (criteria?.weightVersion?.version ?? "belum ada")}><form className="form-grid" onSubmit={e=>{e.preventDefault();act(()=>api("criteria/weight-versions",{method:"POST",...json({description:"Pembaruan bobot Admin/Prodi",weights:Object.entries(weights).map(([code,weight])=>({code,weight:Number(weight)}))})}),"Versi bobot baru tersimpan.");}}>
          {["bidang","nilai","jarak"].map(k=><label className="field" key={k}><span>Bobot {k}</span><input type="number" min="0" step="0.01" value={weights[k]??0} onChange={e=>setWeights({...weights,[k]:Number(e.target.value)})}/></label>)}
          <p className="muted full">Bobot awal prototipe: bidang 0,50; nilai 0,30; jarak 0,20. Total bobot saat ini: {Object.values(weights).reduce((sum,w)=>sum+Number(w),0).toFixed(2)}. Total dinormalisasi menjadi 1 saat disimpan.</p><div className="full ui-form-actions"><button className="btn" disabled={busy}>Simpan bobot versi baru</button></div>
        </form></Panel>
      </>;
      if (page === "Analisis K-Means") return <Panel title="Pengelompokan mitra"><p>Skor bidang DTA, PSI, dan SIA distandardisasi dengan z-score. Jumlah klaster awal 3. Sistem menghitung ulang otomatis setelah perubahan data mitra; tombol di bawah dapat digunakan untuk menjalankan ulang secara manual.</p><ActionGroup><Btn disabled={busy} onClick={()=>act(async()=>{const result=await api<any>("analysis/kmeans/run",{method:"POST",...json({clusters:3})});setCluster(result);return result;},"K-Means selesai.")}>Jalankan K-Means</Btn></ActionGroup>{cluster&&<><h3>Standardisasi z-score</h3><Table headers={["Variabel","Rerata","Simpangan baku"]}>{["DTA","PSI","SIA"].map((feature,index)=><tr key={feature}><td>{feature}</td><td>{Number(cluster.run.parameters?.standardization?.means?.[index]??0).toFixed(4)}</td><td>{Number(cluster.run.parameters?.standardization?.standardDeviations?.[index]??0).toFixed(4)}</td></tr>)}</Table><p className="muted">SSE {Number(cluster.run.sse).toFixed(4)} · Silhouette {Number(cluster.run.silhouette).toFixed(4)} · Iterasi tersimpan pada hasil analisis.</p><p className="muted">Skor data simulasi belum tervalidasi. Jumlah klaster akhir ditetapkan 3 karena terdapat tiga peminatan (DTA, PSI, SIA). Nilai k lain ditampilkan sebagai pembanding; apabila silhouette k lain lebih tinggi, alasan pemilihan k = 3 perlu dijelaskan dalam laporan penelitian.</p><h3>Evaluasi jumlah klaster</h3><Table headers={["Jumlah klaster","SSE","Silhouette","Iterasi"]}>{(cluster.run.parameters?.evaluation||[]).map((row:AnyRow)=><tr key={row.clusters}><td>{row.clusters}</td><td>{Number(row.sse).toFixed(4)}</td><td>{row.clusters===1?"—":Number(row.silhouette).toFixed(4)}</td><td>{row.iterations}</td></tr>)}</Table><h3>Hasil pengelompokan mitra</h3><ClusterOverview assignments={cluster.assignments||[]}/><Table headers={["Mitra","Klaster","Label dominan"]}>{(cluster.assignments||[]).map((row:AnyRow)=><tr key={row.id}><td>{row.name}</td><td>{row.cluster+1}</td><td>{row.interest}</td></tr>)}</Table></>}</Panel>;
      if(page==="Analisis SAW"){const entry=filteredSaw.find((r:AnyRow)=>r.nim===sawStudentNim)||filteredSaw[0];return <><Panel title="Analisis SAW per mahasiswa"><p>Benefit: r = x / x maksimum. Cost: r = x minimum / x. Kecocokan nilai: x = min(1, nilai relevan / nilai minimum mitra).</p><Toolbar>{cohortSelect}<label className="field ui-wide-filter"><span>Pilih mahasiswa</span><select value={entry?.nim||""} onChange={e=>setSawStudentNim(e.target.value)}>{filteredSaw.map((r:AnyRow)=><option key={r.nim} value={r.nim}>{r.name||r.nim} · {r.nim} · {r.interest}</option>)}</select></label><ActionGroup><Btn disabled={busy} onClick={runAllSaw}>Hitung SAW seluruh mahasiswa</Btn></ActionGroup></Toolbar>{sawProgressView}{entry&&<><p>Nilai relevan: {Number(entry.result.relevantGrade).toFixed(2)} · {entry.interest}</p>{entry.stale&&<p className="warning">Hasil tersimpan mungkin sudah tidak sesuai dengan data saat ini. Hitung ulang.</p>}<Table headers={["Kriteria","Jenis","Bobot perhitungan"]}>{(entry.result.criteria||[]).map((w:AnyRow)=><tr key={w.code}><td>{w.code}</td><td>{w.type}</td><td>{Number(w.weight).toFixed(2)}</td></tr>)}</Table></>}</Panel>{entry&&<><Panel title="1. Matriks keputusan (x) dan normalisasi (r)"><Table headers={["Mitra","x bidang","x nilai","x jarak","r bidang","r nilai","r jarak"]}>{entry.result.items.map((r:AnyRow)=><tr key={r.id}><td>{r.partner.name}</td><td>{r.partner.fieldScore}</td><td>{Math.min(1,Number(entry.result.relevantGrade)/Number(r.partner.minimumGrade)).toFixed(4)}</td><td>{r.partner.distanceKm}</td>{["bidang","nilai","jarak"].map(k=><td key={k}>{Number(r.normalized[k]).toFixed(4)}</td>)}</tr>)}</Table></Panel><Panel title="2. Skor terbobot dan peringkat"><Table headers={["Rank","Mitra","w · r bidang","w · r nilai","w · r jarak","Skor V"]}>{entry.result.items.map((r:AnyRow)=><tr key={r.id}><td>{r.rank}</td><td>{r.partner.name}</td>{["bidang","nilai","jarak"].map(k=><td key={k}>{Number(r.weighted[k]).toFixed(4)}</td>)}<td><b>{Number(r.score).toFixed(4)}</b></td></tr>)}</Table></Panel></>}</>;}
      if(page==="Hasil Rekomendasi")return <Panel title="Hasil rekomendasi SAW"><Toolbar>{cohortSelect}<SearchBar label="Cari hasil rekomendasi" placeholder="Nama, NIM, peminatan atau mitra rekomendasi" value={recommendationSearch} onSearch={setRecommendationSearch}/><label className="field ui-filter"><span>Urutkan hasil</span><select value={recommendationSort} onChange={e=>setRecommendationSort(e.target.value)}><option value="new">Data terbaru</option><option value="score">Skor tertinggi</option></select></label><ActionGroup><Btn disabled={busy} onClick={runAllSaw}>Hitung SAW seluruh mahasiswa</Btn></ActionGroup></Toolbar>{sawProgressView}<p className="muted search-result" aria-live="polite">{searchedSaw.length} hasil ditemukan.</p><Table headers={["No","Mahasiswa","Angkatan","Peminatan","Nilai","Rekomendasi 1","Rekomendasi 2","Rekomendasi 3","Diperbarui"]}>{[...searchedSaw].sort((a:AnyRow,b:AnyRow)=>recommendationSort==="score"?Number(b.result.items?.[0]?.score||0)-Number(a.result.items?.[0]?.score||0):new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()).map((r:AnyRow,i)=><tr key={r.nim}><td>{i+1}</td><td>{r.name||r.nim}<br/><small>{r.nim}</small></td><td>{r.entryYear}</td><td>{r.interest}</td><td>{Number(r.result.relevantGrade).toFixed(2)}</td>{[0,1,2].map(j=><td key={j}>{r.result.items[j]?r.result.items[j].partner.name+" ("+Number(r.result.items[j].score).toFixed(4)+")":"—"}</td>)}<td>{new Date(r.updatedAt).toLocaleString("id-ID")}{r.stale&&<p className="warning">Perlu hitung ulang</p>}</td></tr>)}</Table>{!searchedSaw.length&&<p className="empty-state">{recommendationSearch?"Tidak ada hasil rekomendasi yang sesuai.":"Belum ada hasil tersimpan."}</p>}</Panel>;
      if (page === "Pengajuan dan DPM") return <>{cohortSelect}
        <Panel title="Pengajuan mahasiswa"><SearchBar label="Cari pengajuan" placeholder="Nama mahasiswa, NIM, mitra, status atau DPM" value={applicationSearch} onSearch={setApplicationSearch}/><p className="muted search-result" aria-live="polite">{searchedApps.length} pengajuan ditemukan.</p><Table headers={["Mahasiswa","Peminatan","Mitra","Status berkas","Transkrip","Proposal","Diteruskan","Status pengajuan","DPM","Tindakan Admin"]}>{searchedApps.map(a=><tr key={a.id}>
          <td>{a.student?.name}<br/><small>{a.student?.studentProfile?.nim}</small></td><td>{a.interestSnapshot}</td><td>{a.partner?.name}</td>
          <td><Status value={a.status==="LENGKAP"||a.status==="DITERUSKAN"||a.status==="DITERIMA"||a.status==="DITOLAK"?"LENGKAP":a.status==="PERLU_PERBAIKAN"?"PERLU_PERBAIKAN":"MENUNGGU_PEMERIKSAAN"}/></td>
          <td>{a.student?.studentProfile?.transcriptPath?<ActionGroup stack><Btn secondary onClick={()=>previewDocument("students/"+a.student.id+"/transcript/preview")}>Lihat</Btn><Btn secondary onClick={()=>downloadTranscript(a.student.id)}>Unduh</Btn></ActionGroup>:<Status value="BELUM_DIUNGGAH"/>}</td>
          <td>{a.proposalPath?<ActionGroup stack><Btn secondary onClick={()=>viewProposal(a)}>Lihat</Btn><Btn secondary onClick={()=>download(a.id)}>Unduh</Btn></ActionGroup>:<Status value="BELUM_DIUNGGAH"/>}</td>
          <td>{a.forwardedAt?new Date(a.forwardedAt).toLocaleDateString("id-ID"):"Belum"}</td>
          <td><Status value={a.status}/></td><td>{a.dpm?.name||"—"}</td>
          <td className="actions"><ActionGroup stack>
            {a.status==="MENUNGGU_PEMERIKSAAN"&&<><Btn secondary disabled={busy} onClick={()=>act(()=>api("applications/"+a.id+"/review",{method:"POST",...json({status:"PERLU_PERBAIKAN",note:"Mohon perbaiki dokumen."})}),"Pengajuan dikembalikan.")}>Kembalikan</Btn><Btn disabled={busy||!a.proposalPath||!a.student?.studentProfile?.transcriptPath} onClick={()=>act(()=>api("applications/"+a.id+"/review",{method:"POST",...json({status:"LENGKAP"})}),"Berkas dinyatakan lengkap.")}>Lengkap</Btn></>}
            {a.status==="LENGKAP"&&<Btn disabled={busy||!a.proposalPath||!a.student?.studentProfile?.transcriptPath} onClick={()=>act(()=>api("applications/"+a.id+"/forward",{method:"POST"}),"Pengajuan diteruskan.")}>Teruskan</Btn>}
            {a.status==="DITERUSKAN"&&<><Btn disabled={busy} onClick={()=>act(()=>api("applications/"+a.id+"/partner-decision",{method:"POST",...json({decision:"DITERIMA"})}),"Penerimaan dicatat.")}>Diterima</Btn><Btn danger disabled={busy} onClick={()=>act(()=>api("applications/"+a.id+"/partner-decision",{method:"POST",...json({decision:"DITOLAK"})}),"Penolakan dicatat.")}>Ditolak</Btn></>}
            {a.status==="DITERIMA"&&(!a.dpm||!a.dpm.isActive)&&<DpmAssign accounts={dpms} onAssign={id=>act(()=>api("applications/"+a.id+"/assign-dpm",{method:"POST",...json({dpmUserId:id})}),"DPM ditetapkan.")}/>}
          </ActionGroup></td>
        </tr>)}</Table>{!searchedApps.length&&<p className="empty-state">Tidak ada pengajuan yang sesuai.</p>}<p className="muted">Transkrip dan proposal wajib diunggah sebelum berkas dinyatakan lengkap. Mitra tidak memiliki akun. Admin/Prodi meneruskan proposal melalui email atau surat, lalu mencatat keputusan yang diterima.</p></Panel>
        <Panel title="Beban bimbingan DPM"><SearchBar label="Cari DPM" placeholder="Nama atau email dosen" value={dpmSearch} onSearch={setDpmSearch}/><p className="muted search-result" aria-live="polite">{searchedDpms.length} DPM ditemukan.</p><Table headers={["DPM","Email","Mahasiswa bimbingan"]}>{searchedDpms.map(dpm=><tr key={dpm.id}><td>{dpm.name}</td><td>{dpm.email}</td><td>{applications.filter(a=>a.dpm?.id===dpm.id).length}</td></tr>)}</Table>{!searchedDpms.length&&<p className="empty-state">Tidak ada DPM yang sesuai.</p>}</Panel>
      </>;
      if (page === "Kelola Akun") return <><div className="stats">{[["Total akun","ALL"],["Admin/Prodi","ADMIN"],["DPM","DPM"],["Mahasiswa","MAHASISWA"]].map(([label,role])=><button key={role} className={"stat stat-action "+(accountRoleFilter===role?"selected":"")} onClick={()=>{setAccountRoleFilter(role);setAccountPage(1)}}><div><span>{label}</span><b>{role==="ALL"?roleCounts.reduce((n,r)=>n+r.count,0):roleCounts.find(r=>r.role===role)?.count||0}</b></div></button>)}</div><div className="dashboard-grid"><Panel title="Mahasiswa per angkatan"><Table headers={["Angkatan","Akun","Nilai diisi","Belum diisi"]}>{(studentSummary?.byYear||[]).map((r:AnyRow)=><tr key={r.year}><td>{r.year}</td><td>{r.total}</td><td>{r.graded}</td><td>{r.total-r.graded}</td></tr>)}</Table></Panel><Panel title="Mahasiswa per peminatan"><InterestDonut summary={studentSummary}/></Panel></div>
        <Toolbar><span className="muted">Kelola akun pengguna dan data mahasiswa.</span><ActionGroup><Btn onClick={()=>{setAccountFormOpen(!accountFormOpen);setEditingAccountId(null)}}>{accountFormOpen?"Tutup formulir":"Tambah akun"}</Btn></ActionGroup></Toolbar>{(accountFormOpen||editingAccountId)&&<Panel title={editingAccountId ? "Edit akun" : "Buat akun"}>
          <form className="form-grid" onSubmit={e=>{e.preventDefault();const payload=editingAccountId?{name:account.name,email:account.email,password:account.password||undefined,...(account.role==="MAHASISWA"?{nim:account.nim,interest:account.interest,entryYear:Number(account.entryYear)}:{})}:{...account,email:account.email.trim()||(account.role==="MAHASISWA"&&account.nim?account.nim+"@spk.test":account.email)};act(()=>api(editingAccountId?"users/"+editingAccountId:"users",{method:editingAccountId?"PATCH":"POST",...json(payload)}),editingAccountId?"Akun berhasil diperbarui.":"Akun berhasil dibuat.").then(ok=>{if(!ok)return;setAccountFormOpen(false);setEditingAccountId(null);setAccount({name:"",email:"",password:"",role:"MAHASISWA",nim:"",interest:"DTA",entryYear:2026,nidn:""});});}}>
            <label className="field"><span>Nama</span><input required value={account.name} onChange={e=>setAccount({...account,name:e.target.value})}/></label>
            <label className="field"><span>Email {account.role==="MAHASISWA"?"(opsional; default NIM@spk.test)":""}</span><input required={account.role!=="MAHASISWA"} type="email" value={account.email} onChange={e=>setAccount({...account,email:e.target.value})}/></label>
            <label className="field"><span>Kata sandi {editingAccountId?"(kosongkan jika tidak diubah)":"(min. 12)"}</span><input required={!editingAccountId} minLength={12} maxLength={128} type="password" value={account.password} onChange={e=>setAccount({...account,password:e.target.value})}/></label>
            {!editingAccountId&&<label className="field"><span>Peran</span><select value={account.role} onChange={e=>setAccount({...account,role:e.target.value})}><option value="MAHASISWA">Mahasiswa</option><option value="DPM">DPM</option><option value="ADMIN">Admin/Prodi</option></select></label>}
            {account.role==="MAHASISWA"&&<><label className="field"><span>NIM</span><input required pattern="[0-9]{8,14}" value={account.nim} onChange={e=>setAccount({...account,nim:e.target.value})}/></label><label className="field"><span>Peminatan</span><select value={account.interest} onChange={e=>setAccount({...account,interest:e.target.value})}><option>DTA</option><option>PSI</option><option>SIA</option></select></label><label className="field"><span>Angkatan</span><input required type="number" min="2000" max="2099" value={account.entryYear} onChange={e=>setAccount({...account,entryYear:Number(e.target.value)})}/></label></>}
            
            <div className="full ui-form-actions"><button className="btn" disabled={busy}>{editingAccountId?"Simpan perubahan":"Buat akun"}</button>{editingAccountId&&<button className="btn secondary" type="button" onClick={()=>{setEditingAccountId(null);setAccount({name:"",email:"",password:"",role:"MAHASISWA",nim:"",interest:"DTA",entryYear:2026,nidn:""});}}>Batal</button>}</div>
          </form>
        </Panel>}
        <Panel title="Impor mahasiswa dari Excel/CSV">
          <p className="muted">Format kolom: nim, nama, angkatan, peminatan (DTA/PSI/SIA), serta opsional email dan password. Format file: XLSX, XLS, atau CSV; maksimal 500 baris dan 5 MB. Jika email kosong, sistem menggunakan NIM@spk.test. Jika password kosong, sistem membuat kata sandi sementara acak.</p>
          <ActionGroup><label className={"upload"+(busy?" upload-disabled":"")}>Pilih file Excel/CSV<input type="file" aria-label="Pilih file Excel atau CSV" disabled={busy} accept=".xlsx,.xls,.csv" onChange={e=>{importStudents(e.target.files?.[0]);e.target.value="";}}/></label></ActionGroup>
          {importResult&&<div className="note-card"><b>Hasil impor: {importResult.created} akun dibuat, {importResult.failed} baris gagal.</b>
            {importResult.credentials?.length>0&&<><p className="warning">Simpan kata sandi sementara berikut sekarang. Nilai ini hanya ditampilkan pada hasil impor dan tidak dapat dipulihkan dari sistem.</p><Table headers={["NIM","Email","Kata sandi sementara"]}>{importResult.credentials.map((item:AnyRow)=><tr key={item.nim}><td>{item.nim}</td><td>{item.email}</td><td><code>{item.temporaryPassword}</code></td></tr>)}</Table></>}
            {importResult.errors?.length>0&&<ul>{importResult.errors.map((item:string,index:number)=><li key={index}>{item}</li>)}</ul>}
          </div>}
        </Panel>
        <Panel title="Daftar akun">
          <div className="ui-toolbar">
            <SearchBar label="Cari akun" placeholder="Nama, email, NIM atau NIDN" value={accountSearch} onSearch={q=>{setAccountPage(1);setAccountSearch(q);}}/>
            <label className="field ui-filter"><span>Filter peran</span><select value={accountRoleFilter} onChange={e=>{setAccountPage(1);setAccountRoleFilter(e.target.value)}}><option value="ALL">Semua peran</option><option value="ADMIN">Admin/Prodi</option><option value="MAHASISWA">Mahasiswa</option><option value="DPM">DPM</option></select></label>
          </div>
          <Table headers={["Nama","Email","Peran","NIM","Angkatan","Peminatan","Status","Aksi"]}>{accounts.map(a=><tr key={a.id}><td>{a.name}</td><td>{a.email}</td><td>{a.role}</td><td>{a.studentProfile?.nim||"—"}</td><td>{a.studentProfile?.entryYear||"—"}</td><td>{a.studentProfile?.interest||"—"}</td><td><Status value={a.isActive?"AKTIF":"NONAKTIF"}/></td><td>{a.isActive?<ActionGroup stack><Btn secondary onClick={()=>{setAccountFormOpen(true);setEditingAccountId(a.id);setAccount({name:a.name,email:a.email,password:"",role:a.role,nim:a.studentProfile?.nim||"",interest:a.studentProfile?.interest||"DTA",entryYear:a.studentProfile?.entryYear||2026,nidn:a.dpmProfile?.nidn||""});window.scrollTo({top:0,behavior:"smooth"});}}>Edit</Btn><Btn danger disabled={busy} onClick={()=>{if(window.confirm("Nonaktifkan akun "+a.name+"?"))act(()=>api("users/"+a.id,{method:"DELETE"}),"Akun dinonaktifkan.");}}>Nonaktifkan</Btn></ActionGroup>:<span className="muted">—</span>}</td></tr>)}</Table><PageControls page={accountPage} pageSize={50} total={accountTotal} onChange={setAccountPage}/></Panel>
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
      const profilePanel = <Panel title="Profil peminatan dan nilai"><form className="form-grid student-profile-form" onSubmit={e=>{e.preventDefault();act(()=>api("students/me",{method:"PUT",...json({interest,relevantGrades:grades})}),"Profil dan nilai tersimpan.");}}>
        <div className="full student-identity"><div><span className="muted">Nama mahasiswa</span><strong>{user.name||user.email}</strong></div><div><span className="muted">NIM</span><strong>{profile?.nim||"—"}</strong></div><div><span className="muted">Angkatan</span><strong>{profile?.entryYear||"—"}</strong></div><p className="student-grade-summary"><b>Nilai relevan{Object.keys(grades).length?" (pratinjau)":""}:</b> {Object.keys(grades).length?(Object.values(grades).reduce((sum,value)=>sum+Number(value),0)/Object.keys(grades).length*25).toFixed(2):"Belum diisi"} dari {Object.keys(grades).length} nilai {Object.keys(grades).length?"("+Object.entries(grades).map(([course,value])=>course+": "+({4:"A",3:"B",2:"C",1:"D",0:"E"} as AnyRow)[Number(value)]).join(" | ")+")":""}</p></div>
        <label className="field"><span>Peminatan</span><select value={interest} onChange={e=>{setInterest(e.target.value);setGrades({});}}><option>DTA</option><option>PSI</option><option>SIA</option></select></label>
        <p className="muted full">Konversi nilai: A=4, B=3, C=2, D=1, E=0. Nilai relevan adalah rata-rata bobot nilai dikali 25. Isi minimal satu nilai. Semester 5 menyediakan satu mata kuliah dan semester 6 maksimal dua dari tiga mata kuliah.</p>
        <div className="full student-section-heading"><b>Semester 5</b><span className="muted">1 mata kuliah</span></div>
        {SUBJECTS[interest]?.slice(0,1).map(subject=><label className="field" key={subject}><span>{subject}</span><select value={grades[subject]===undefined?"":String(grades[subject])} onChange={e=>{const next={...grades};if(e.target.value===""){delete next[subject];}else{next[subject]=Number(e.target.value);}setGrades(next);setError("");}}><option value="">Belum diisi</option>{[["A (4,00)",4],["B (3,00)",3],["C (2,00)",2],["D (1,00)",1],["E (0,00)",0]].map(x=><option key={x[1]} value={x[1]}>{x[0]}</option>)}</select></label>)}
        <div className="full student-section-heading"><b>Semester 6</b><span className="muted">Pilih maksimal 2 dari 3 mata kuliah</span></div>
        {SUBJECTS[interest]?.slice(1).map(subject=><label className="field" key={subject}><span>{subject}</span><select value={grades[subject]===undefined?"":String(grades[subject])} onChange={e=>{const next={...grades};const selectedSem6=Object.keys(grades).filter(key=>SUBJECTS[interest].indexOf(key)>0&&key!==subject).length;if(e.target.value!==""&&selectedSem6>=2){setError("Maksimal dua mata kuliah semester 6. Kosongkan salah satu nilai terlebih dahulu.");return;}if(e.target.value===""){delete next[subject];}else{next[subject]=Number(e.target.value);}setGrades(next);setError("");}}><option value="">Belum diisi</option>{[["A (4,00)",4],["B (3,00)",3],["C (2,00)",2],["D (1,00)",1],["E (0,00)",0]].map(x=><option key={x[1]} value={x[1]}>{x[0]}</option>)}</select></label>)}
        <div className="full student-save-actions ui-actions"><button className="btn" disabled={busy||!Object.keys(grades).length}>Simpan profil dan nilai</button><Btn secondary onClick={()=>{setInterest(profile?.interest||"DTA");setGrades(profile?.relevantGrades||{});setError("");}}>Reset perubahan</Btn></div>{profileDirty&&<p className="warning full">Ada perubahan belum disimpan. Simpan atau reset nilai sebelum mengunggah transkrip. Rekomendasi memakai nilai terakhir yang tersimpan.</p>}
        <section className="full student-transcript"><div className="student-transcript-head"><div><h3>Transkrip nilai</h3><p className="muted">Format PDF, JPG, atau PNG · maksimal 5 MB</p></div><span className={"transcript-state "+(profile?.transcriptPath?"uploaded":"missing")}>{profile?.transcriptPath?"Sudah diunggah":"Belum diunggah"}</span></div>
        <div className="student-transcript-actions ui-actions"><label className={"upload "+(busy||transcriptLocked||profileDirty?"upload-disabled":"")}>{profile?.transcriptPath?"Ganti transkrip":"Unggah transkrip"}<input type="file" aria-label="Unggah transkrip nilai" disabled={busy||!!transcriptLocked||profileDirty} accept="application/pdf,image/jpeg,image/png" onChange={e=>{uploadTranscript(e.target.files?.[0]);e.target.value="";}}/></label>{profile?.transcriptPath&&<><Btn secondary onClick={()=>previewDocument("students/me/transcript/preview")}>Lihat transkrip</Btn><Btn secondary onClick={()=>downloadTranscript("me")}>Unduh transkrip</Btn></>}</div>{transcriptLocked&&<p className="muted">Transkrip terkunci karena berkas sudah diperiksa.</p>}</section>
      </form></Panel>;
      if(page==="Profil dan Nilai")return profilePanel;
      if (page === "Rekomendasi") return <>{profilePanel}
        <Panel title="Rekomendasi tempat magang"><p className="muted">Peminatan {recommendations?.interest||profile?.interest||"—"} · Nilai relevan {recommendations?.relevantGrade??"Belum tersedia"}</p>
          {recommendations?.items?.length ? <><div className="best-card"><div><small>Rekomendasi utama</small><h3>{recommendations.items[0].partner.name}</h3><ul className="reason-list"><li>Skor bidang {recommendations.items[0].partner.fieldScore} · {recommendations.interest}</li><li>{recommendations.items[0].meetsMinimumGrade?"Memenuhi":"Belum memenuhi"} nilai minimum {recommendations.items[0].partner.minimumGrade}</li><li>Jarak estimasi {recommendations.items[0].partner.distanceKm} km</li></ul></div><div className="best-score"><small>Skor SAW</small><b>{Number(recommendations.items[0].score).toFixed(4)}</b></div></div>{activeApplication&&<p className="warning">Pengajuan ke {activeApplication.partner?.name} masih aktif atau sudah diterima. Pengajuan baru terkunci.</p>}<div className="recommend-grid">{recommendations.items.slice(0,3).map((r:AnyRow)=><article className="recommend-card" key={r.id}><span className="rank">Peringkat {r.rank}</span><h3>{r.partner.name}</h3><b>Skor {Number(r.score).toFixed(3)}</b><p>{r.partner.category} · {r.partner.distanceKm} km</p><p>Skor bidang {r.partner.fieldScore} · Klaster {r.clusterLabel||"Belum dianalisis"}</p><p>Nilai minimum {r.partner.minimumGrade} · {r.meetsMinimumGrade?"Memenuhi":"Belum memenuhi"}</p><Status value={r.partner.availability}/>{r.partner.verification!=="RESMI"&&<p className="warning">Data mitra perlu dikonfirmasi Admin/Prodi.</p>}<Btn disabled={busy||!!activeApplication||applications.some(a=>a.partner?.id===r.partner.id&&a.status==="DITOLAK")} onClick={()=>act(()=>api("applications",{method:"POST",...json({partnerId:r.partner.id})}),"Pengajuan berhasil dibuat.")}>{activeApplication?"Terkunci":applications.some(a=>a.partner?.id===r.partner.id&&a.status==="DITOLAK")?"Sudah ditolak":"Ajukan"}</Btn></article>)}</div></> : <p>Lengkapi nilai mata kuliah peminatan terlebih dahulu untuk melihat rekomendasi.</p>}
        </Panel>
        <Panel title="Status pengajuan saya">
          {applications.length ? <div className="student-application-list">{applications.map(a=>{
            const canUpload=["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN"].includes(a.status);
            const hasProposal=Boolean(a.proposalPath);
            const hasTranscript=Boolean(profile?.transcriptPath);

            return <article className="student-application-card" key={a.id}>
              <header className="student-application-header">
                <div><span className="muted">Tempat magang yang diajukan</span><h3>{a.partner?.name||"Tempat magang"}</h3>{a.createdAt&&<p className="muted">Diajukan {new Date(a.createdAt).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</p>}</div>
                <Status value={a.status}/>
              </header>
              <section className="student-application-section" aria-label="Tahapan pengajuan">
                <h4>Tahapan pengajuan</h4>
                <StudentApplicationTimeline application={a}/>
              </section>
              <section className="student-application-section" aria-label="Kelengkapan dokumen">
                <h4>Kelengkapan dokumen</h4>
                <div className="application-documents">
                  <div className="application-document"><div><strong>Transkrip nilai</strong><p className="muted">Dikelola pada bagian profil dan nilai.</p></div><span className={"transcript-state "+(hasTranscript?"uploaded":"missing")}>{hasTranscript?"Sudah diunggah":"Belum diunggah"}</span></div>
                  <div className="application-document"><div><strong>Proposal magang</strong><p className="muted">PDF atau DOCX</p></div><span className={"transcript-state "+(hasProposal?"uploaded":"missing")}>{hasProposal?"Sudah diunggah":"Belum diunggah"}</span></div>
                </div>
              </section>
              {a.partnerDecisionNote&&<div className="application-note"><strong>Catatan pengajuan</strong><p>{a.partnerDecisionNote}</p></div>}
              {a.dpm&&<div className="application-note"><strong>Dosen pembimbing magang</strong><p>{a.dpm.name}</p></div>}
              {(canUpload||hasProposal||a.status==="PERLU_PERBAIKAN")&&<section className="student-application-section application-action-section" aria-label="Tindakan proposal">
                <div className="application-action-info"><h4>Proposal magang</h4><p className="muted">{canUpload?"Unggah atau perbarui berkas sebelum diperiksa. Maksimal 10 MB.":"Berkas yang telah diunggah dapat diakses kembali."}</p></div>
                <div className="student-application-actions ui-actions">
                  {canUpload&&<label className={"upload "+(busy?"upload-disabled":"")}>{hasProposal?"Ganti proposal":"Unggah proposal"}<input type="file" aria-label={hasProposal?"Ganti proposal magang":"Unggah proposal magang"} disabled={busy} accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>{upload(a.id,e.target.files?.[0]);e.target.value="";}}/></label>}
                  {hasProposal&&<><Btn secondary onClick={()=>viewProposal(a)}>Lihat proposal</Btn><Btn secondary onClick={()=>download(a.id)}>Unduh proposal</Btn></>}
                  {a.status==="PERLU_PERBAIKAN"&&<Btn disabled={busy||!hasProposal||!hasTranscript} onClick={()=>act(()=>api("applications/"+a.id+"/resubmit",{method:"POST"}),"Berkas dikirim ulang.")}>Kirim ulang berkas</Btn>}
                </div>
              </section>}
            </article>;
          })}</div>:<div className="student-application-empty"><strong>Belum ada pengajuan magang</strong><p className="muted">Pilih tempat magang dari hasil rekomendasi untuk memulai pengajuan.</p></div>}
        </Panel>
        <Panel title="Uji sensitivitas bobot"><Table headers={["Kriteria","Skenario","Peringkat 1","Sama dengan dasar"]}><tr><td>Dasar</td><td>Bobot aktif</td><td>{recommendations?.items?.[0]?.partner.name||"—"}</td><td>Ya</td></tr>{(recommendations?.sensitivity||[]).flatMap((s:AnyRow)=>s.scenarios.map((x:AnyRow)=><tr key={s.criterion+x.factor}><td>{s.criterion}</td><td>{x.factor>1?"+20%":"-20%"}</td><td>{x.topPartnerName||"—"}</td><td>{x.matchesBase?"Ya":"Tidak"}</td></tr>))}</Table></Panel>
      </>;
      if (page === "Pengajuan Saya") return <Panel title="Riwayat pengajuan"><Table headers={["Mitra","Status","Tahapan proses","Proposal","Aksi"]}>{applications.map(a=><tr key={a.id}><td>{a.partner?.name}</td><td><Status value={a.status}/></td><td><ApplicationProgress application={a}/></td><td><Status value={a.proposalPath?"SUDAH_DIUNGGAH":"BELUM_DIUNGGAH"}/></td><td><ActionGroup stack>{["MENUNGGU_PEMERIKSAAN","PERLU_PERBAIKAN"].includes(a.status)&&<label className="upload">Unggah PDF/DOCX<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>upload(a.id,e.target.files?.[0])}/></label>}{a.proposalPath&&<><Btn secondary onClick={()=>viewProposal(a)}>Lihat</Btn><Btn secondary onClick={()=>download(a.id)}>Unduh</Btn></>}</ActionGroup></td></tr>)}</Table><p className="muted">Pengajuan aktif diproses satu per satu. Jika ditolak, mahasiswa dapat mengajukan ke mitra lain.</p></Panel>;
      if (page === "Catatan DPM") return <>
        <Panel title="Dosen Pembimbing Magang">{applications.filter(a=>a.dpm).length?applications.filter(a=>a.dpm).map(a=><article className="note-card" key={a.id}><b>{a.dpm.name}</b><p>Membimbing magang di {a.partner?.name}</p></article>):<p className="muted">Belum ada DPM. DPM ditetapkan Admin/Prodi setelah mitra menerima pengajuanmu.</p>}</Panel>
        <Panel title="Catatan dari DPM">{applications.flatMap(a=>(a.notes||[]).map((n:AnyRow)=><article className="note-card" key={n.id}><b>{a.dpm?.name||"DPM"} · {a.partner?.name}</b><p>{n.note}</p><small>{new Date(n.createdAt).toLocaleString("id-ID")}</small></article>))}{applications.some(a=>(a.notes||[]).length>0)?null:<p className="muted">Belum ada catatan dari DPM.</p>}</Panel>
      </>;
    }
    if (user?.role === "DPM") return <Panel title="Mahasiswa bimbingan"><p>Jumlah mahasiswa bimbingan: <b>{applications.length}</b>. DPM tidak terlibat dalam K-Means maupun SAW.</p><Table headers={["Mahasiswa","NIM","Peminatan","Mitra","Status","Proposal","Catatan","Tambah catatan"]}>{applications.map(a=><tr key={a.id}><td>{a.student?.name}</td><td>{a.student?.studentProfile?.nim}</td><td>{a.interestSnapshot}</td><td>{a.partner?.name}</td><td><Status value={a.status}/></td><td>{a.proposalPath?<ActionGroup stack><Btn secondary onClick={()=>viewProposal(a)}>Lihat</Btn><Btn secondary onClick={()=>download(a.id)}>Unduh</Btn></ActionGroup>:<Status value="BELUM_DIUNGGAH"/>}</td><td>{(a.notes||[]).map((n:AnyRow)=><p key={n.id}><small>{new Date(n.createdAt).toLocaleString("id-ID")}</small><br/>{n.note}</p>)}</td><td><GuidanceInput disabled={busy||a.status!=="DITERIMA"} onSubmit={note=>act(()=>api("applications/"+a.id+"/guidance-notes",{method:"POST",...json({note})}),"Catatan bimbingan tersimpan.")}/></td></tr>)}</Table></Panel>;
    return null;
  };

  if (boot) return <main className="loading">Memuat sistem…</main>;
  if(!user&&loginView)return <main className="login-layout"><section className="login-intro"><div className="logo">UIN<small>RADEN FATAH<br/>PALEMBANG</small></div><h1>SPK Magang SI</h1><p>Sistem Pendukung Keputusan Rekomendasi Tempat Magang Berdasarkan Peminatan.</p><ul><li>Pengelompokan profil mitra dengan K-Means</li><li>Perankingan alternatif dengan SAW</li><li>Pengajuan, penetapan DPM dan bimbingan</li></ul></section><section className="login-side"><form className="login-card" onSubmit={login}><Btn secondary onClick={()=>{setLoginView(false);setError("");}}>← Kembali ke beranda</Btn><h2>Masuk</h2><p>Gunakan akun yang diberikan Admin/Prodi.</p>{error&&<p className="error">{error}</p>}<label className="field"><span>Email</span><input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="field"><span>Kata sandi</span><div className="password-row"><input required type={showPassword?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" className="btn secondary" aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword?"Sembunyikan":"Tampilkan"}</button></div></label><button className="btn login-btn" disabled={busy}>{busy?"Memproses…":"Masuk"}</button></form></section></main>;
  if(!user)return <main className="landing"><nav className="landing-nav"><b>SPK Magang SI</b><span>UIN RADEN FATAH PALEMBANG</span><Btn onClick={()=>setLoginView(true)}>Masuk →</Btn></nav><section className="hero"><div className="hero-inner"><p>PROGRAM STUDI SISTEM INFORMASI · UIN RADEN FATAH PALEMBANG</p><h1>Temukan tempat magang yang sesuai dengan peminatanmu</h1><p>Sistem Pendukung Keputusan menggunakan K-Means dan SAW untuk membantu mahasiswa menentukan alternatif tempat magang.</p><div className="hero-features"><Btn onClick={()=>setLoginView(true)}>Masuk ke Sistem →</Btn><Btn secondary onClick={()=>document.getElementById("alur")?.scrollIntoView({behavior:"smooth"})}>Lihat Alur Penggunaan</Btn></div></div></section><section className="landing-content landing-wide"><div><h2>Bagaimana rekomendasi disusun</h2><div className="landing-grid"><article><b>K-Means</b><p>Pengelompokan profil mitra berdasarkan skor DTA, PSI, dan SIA.</p></article><article><b>SAW</b><p>Perankingan alternatif berdasarkan bidang, nilai dan jarak.</p></article><article><b>Pengajuan dan DPM</b><p>Keputusan penerimaan tetap ditentukan mitra.</p></article></div><h2 id="alur">Alur penggunaan</h2><ol><li>Admin mengelola akun dan mitra.</li><li>Mahasiswa mengisi nilai peminatan dan transkrip.</li><li>Sistem menghitung rekomendasi.</li><li>Mahasiswa memilih mitra dan mengunggah proposal.</li><li>Admin memeriksa kedua berkas dan meneruskan ke mitra.</li><li>Setelah diterima, Admin menetapkan DPM.</li></ol></div></section><footer>Sistem Informasi · UIN Raden Fatah Palembang</footer></main>;

  return <div className={"app-shell "+(!sidebarOpen?"sidebar-hidden":"")}><aside className="sidebar"><div className="logo">UIN<small>RADEN FATAH<br/>PALEMBANG</small></div><h2>SPK Magang SI</h2><p>Rekomendasi Tempat Magang Berdasarkan Peminatan</p><div className="nav-label">{user.role==="ADMIN"?"Menu Admin/Prodi":user.role==="MAHASISWA"?"Menu Mahasiswa":"Menu DPM"}</div>{user.role==="ADMIN"?<>{adminNav.slice(0,4).map(item=><button key={item} className={page===item?"nav active":"nav"} onClick={()=>setPage(item)}>{item}</button>)}<button className={page==="Analisis K-Means"||page==="Analisis SAW"?"nav active":"nav"} onClick={()=>setAnalysisMenuOpen(!analysisMenuOpen)}>Proses Analisis <span>{analysisMenuOpen?"▴":"▾"}</span></button>{analysisMenuOpen&&["Analisis K-Means","Analisis SAW"].map(item=><button key={item} className={page===item?"nav active":"nav"} style={{paddingLeft:28}} onClick={()=>setPage(item)}>{item}</button>)}{adminNav.slice(4).map(item=><button key={item} className={page===item?"nav active":"nav"} onClick={()=>setPage(item)}>{item}</button>)}</>:nav.map(item=><button key={item} className={page===item?"nav active":"nav"} onClick={()=>setPage(item)}>{item}</button>)}<div className="sidebar-foot">Sistem Informasi<br/>UIN Raden Fatah Palembang</div></aside><main className="main"><header className="topbar"><button className="btn secondary sidebar-toggle" aria-label="Tampilkan/sembunyikan sidebar" aria-expanded={sidebarOpen} onClick={()=>setSidebarOpen(!sidebarOpen)}>☰</button><div className="topbar-heading"><b>{page}</b><small>Sistem Pendukung Keputusan Rekomendasi Tempat Magang</small></div><div className="user-menu"><button className="btn secondary bell" aria-expanded={showNotifications} onClick={()=>{setUserMenu(false);setShowNotifications(!showNotifications);api<any>("notifications").then(setNotifications).catch(e=>setError(e.message));}}>Notifikasi {notifications.filter(n=>!n.readAt).length ? "(" + notifications.filter(n=>!n.readAt).length + ")" : ""}</button>{showNotifications&&<div className="notification-menu"><div className="notification-head"><b>Notifikasi</b><Btn secondary onClick={markAllNotificationsRead}>Tandai dibaca</Btn></div>{notifications.length?notifications.slice(0,10).map(n=><button className={n.readAt?"notification":"notification unread"} key={n.id} onClick={()=>markNotificationRead(n.id)}>{n.message}<small>{new Date(n.createdAt).toLocaleString("id-ID")}</small></button>):<p className="muted">Belum ada notifikasi.</p>}</div>}<button className="btn secondary account-trigger" aria-expanded={userMenu} onClick={()=>{setUserMenu(!userMenu);setShowNotifications(false)}}>{user.name||user.email} ▾</button>{userMenu&&<div className="notification-menu account-dropdown"><p>{user.role==="ADMIN"?"Admin/Prodi":user.role}</p><Btn secondary onClick={logout}>Keluar</Btn></div>}</div></header><section className="page-banner"><h1>{page}</h1><p>Sistem Informasi · UIN Raden Fatah Palembang</p></section><section className="content">{error&&<div className="alert error">{error}</div>}{notice&&<div className="alert success">{notice}</div>}{content()}</section></main>{proposalPreview&&<ProposalPreview key={proposalPreview.id} id={proposalPreview.id} title={proposalPreview.title} onClose={()=>setProposalPreview(null)} onDownload={()=>download(proposalPreview.id)}/>}</div>;
}

function Table({ headers, children }: { headers: string[]; children: React.ReactNode }) {
  return <div className="table-wrap" role="region" aria-label={"Tabel "+headers.join(", ")} tabIndex={0}><table><thead><tr>{headers.map(h=><th scope="col" key={h} className={["Aksi","Tindakan Admin","Tambah catatan"].includes(h)?"ui-action-heading":undefined}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
function PageControls({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number)=>void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="pagination ui-actions">
    <Btn secondary disabled={page<=1} onClick={()=>onChange(page-1)}>Sebelumnya</Btn>
    <span className="muted">Halaman {page} dari {pages} · {total} data</span>
    <Btn secondary disabled={page>=pages} onClick={()=>onChange(page+1)}>Selanjutnya</Btn>
  </div>;
}

function StudentApplicationTimeline({ application }: { application: AnyRow }) {
  const status=String(application.status);
  const reviewed=["LENGKAP","DITERUSKAN","DITERIMA","DITOLAK"].includes(status);
  const forwarded=["DITERUSKAN","DITERIMA","DITOLAK"].includes(status)||Boolean(application.forwardedAt);
  const decided=status==="DITERIMA"||status==="DITOLAK";
  const cancelled=status==="DIBATALKAN";
  const steps=[
    {label:"Diajukan", state:"done", detail:"Pengajuan dibuat"},
    {label:"Pemeriksaan berkas", state:status==="PERLU_PERBAIKAN"?"attention":reviewed?"done":status==="MENUNGGU_PEMERIKSAAN"?"current":"pending", detail:status==="PERLU_PERBAIKAN"?"Perlu perbaikan":reviewed?"Berkas lengkap":status==="MENUNGGU_PEMERIKSAAN"?"Menunggu admin":"Belum diperiksa"},
    {label:"Diteruskan ke mitra", state:forwarded?"done":status==="LENGKAP"?"current":"pending", detail:forwarded?"Sudah diteruskan":status==="LENGKAP"?"Menunggu diteruskan":"Belum diteruskan"},
    {label:"Keputusan mitra", state:status==="DITOLAK"?"failed":decided?"done":status==="DITERUSKAN"?"current":"pending", detail:status==="DITOLAK"?"Ditolak":status==="DITERIMA"?"Diterima":status==="DITERUSKAN"?"Menunggu keputusan":"Belum ada keputusan"},
    {label:"Penetapan DPM", state:application.dpm?"done":status==="DITERIMA"?"current":"pending", detail:application.dpm?"Sudah ditetapkan":status==="DITOLAK"||cancelled?"Tidak dilanjutkan":status==="DITERIMA"?"Menunggu DPM":"Belum ditetapkan"},
  ];
  return <ol className="student-application-timeline">{steps.map((step,i)=><li key={step.label} className={"timeline-step "+step.state} aria-current={step.state==="current"||step.state==="attention"?"step":undefined}><span className="timeline-number" aria-hidden="true">{step.state==="done"?"✓":step.state==="failed"?"×":i+1}</span><div className="timeline-text"><strong>{step.label}</strong><small>{step.detail}</small></div></li>)}</ol>;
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
  return <div className="assign ui-assignment"><select aria-label="Pilih dosen pembimbing" value={value} onChange={e=>setValue(e.target.value)}><option value="">Pilih DPM</option>{accounts.filter(a=>a.role==="DPM"&&a.isActive).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><Btn disabled={!value} onClick={()=>onAssign(value)}>Tetapkan</Btn></div>;
}
function GuidanceInput({ disabled, onSubmit }: { disabled: boolean; onSubmit: (note: string)=>void }) {
  const [value,setValue]=useState("");
  return <div className="assign ui-assignment"><textarea aria-label="Catatan bimbingan" rows={2} value={value} disabled={disabled} placeholder="Catatan bimbingan" onChange={e=>setValue(e.target.value)}/><Btn disabled={disabled||value.trim().length<3} onClick={()=>{onSubmit(value.trim());setValue("");}}>Simpan</Btn></div>;
}
