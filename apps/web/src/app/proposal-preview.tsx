"use client";
import { useEffect,useRef,useState } from "react";
import { readProposalDocx } from "./proposal-docx";

export function ProposalPreview({id,title,onClose,onDownload}:{id:string;title:string;onClose:()=>void;onDownload:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [data,setData]=useState<{paragraphs:string[];truncated:boolean}|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    const modal=dialog.current;
    modal?.showModal();
    return ()=>{if(modal?.open)modal.close();};
  },[]);
  useEffect(()=>{
    const controller=new AbortController();let active=true;
    (async()=>{
      const response=await fetch("/api/backend/applications/"+encodeURIComponent(id)+"/proposal",{cache:"no-store",signal:controller.signal});
      if(!response.ok)throw new Error("Proposal tidak dapat dibuka. Periksa sesi login dan ketersediaan berkas.");
      if(!response.headers.get("content-type")?.includes("wordprocessingml"))throw new Error("Format proposal telah berubah. Muat ulang data pengajuan.");
      const length=Number(response.headers.get("content-length")||0);
      if(length>10*1024*1024)throw new Error("Ukuran proposal melebihi batas.");
      const blob=await response.arrayBuffer();
      const result=await readProposalDocx(blob);
      if(active)setData(result);
    })().catch(e=>{if(active&&!controller.signal.aborted)setError(e instanceof Error?e.message:"Pratinjau gagal.");});
    return ()=>{active=false;controller.abort();};
  },[id]);
  return <dialog ref={dialog} className="proposal-preview-dialog" aria-labelledby="proposal-preview-title" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="proposal-preview-header"><div><h2 id="proposal-preview-title">Lihat proposal</h2><p className="muted">{title} · DOCX</p></div><button type="button" className="btn secondary" onClick={onClose}>Tutup</button></div>
    <p className="proposal-preview-info">Pratinjau teks dokumen. Tata letak, gambar, tabel, dan format asli mungkin tidak ditampilkan lengkap. Unduh proposal untuk melihat dokumen asli.</p>
    <div className="proposal-preview-body" aria-live="polite">
      {error?<p className="error alert">{error}</p>:data?<div className="proposal-preview-paper">{data.paragraphs.some(p=>p.trim())?data.paragraphs.map((p,i)=><p key={i}>{p||"\u00a0"}</p>):<p className="muted">Tidak ada teks yang dapat ditampilkan.</p>}{data.truncated&&<p className="warning">Pratinjau dibatasi. Unduh file untuk membaca seluruh dokumen.</p>}</div>:<p className="muted">Memuat proposal...</p>}
    </div>
    <div className="proposal-preview-footer"><button type="button" className="btn secondary" onClick={onClose}>Tutup</button><button type="button" className="btn" onClick={onDownload}>Unduh proposal asli</button></div>
  </dialog>;
}
