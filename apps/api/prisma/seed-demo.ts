// Optional local demo only. Data derived from SPK Magang SI (2)(1).html.
import { PrismaClient, UserRole, ApplicationStatus } from "@prisma/client";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { resolve, join } from "node:path";
import { SUBJECTS, type Interest } from "../src/students/student-subjects";

const prisma = new PrismaClient();
type Fixture = { partners: {n:string;j:string;a:string;f:number[];km:number;min:number;v:string}[]; students: {name:string;nim:string;interest:Interest;year:number;positions:number[];points:number[]}[]; applications:{student:number;partner:string;dpm:number|null}[] };
const written:string[]=[];
function hash(password:string) { const salt=randomBytes(16).toString("hex");return "scrypt$"+salt+"$"+scryptSync(password,salt,64).toString("hex"); }
function demoPdf(label:string):Buffer {
  const stream="BT /F1 14 Tf 30 120 Td ("+label+") Tj ET";
  const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 160] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>","<< /Length "+Buffer.byteLength(stream)+" >>\nstream\n"+stream+"\nendstream","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let pdf="%PDF-1.4\n";const offsets:number[]=[];
  objs.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});
  const start=Buffer.byteLength(pdf);pdf+="xref\n0 6\n0000000000 65535 f \n"+offsets.map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n"+start+"\n%%EOF\n";return Buffer.from(pdf);
}
async function main() {
  if(process.env.ALLOW_DEMO_SEED!=="1")throw new Error("Seed simulasi hanya diaktifkan dengan ALLOW_DEMO_SEED=1.");
  const password=randomBytes(18).toString("base64url");
  const fixtures=JSON.parse(await readFile(new URL("./demo-fixtures.json",import.meta.url),"utf8")) as Fixture;
  const root=resolve(process.env.PRIVATE_UPLOAD_DIR??"./private-uploads");
  const admin=await prisma.user.findFirst({where:{role:UserRole.ADMIN,isActive:true}});
  if(!admin)throw new Error("Buat admin dan seed kriteria terlebih dahulu.");
  if(await prisma.partner.count()||await prisma.studentProfile.count()||await prisma.dpmProfile.count()||await prisma.application.count()||await prisma.user.count({where:{role:{not:UserRole.ADMIN}}}))throw new Error("Seed demo hanya boleh pada database kosong selain akun admin dan kriteria. Tidak ada data yang dihapus atau ditimpa.");
  await mkdir(root,{recursive:true,mode:0o700});
  const docs=new Map<number,{transcript:string;proposal:string}>();
  for(const a of fixtures.applications.filter(a=>a.dpm!==null)){
    const transcript="transcript-"+randomUUID()+".pdf",proposal="proposal-"+randomUUID()+".pdf";
    for(const [file,label] of [[transcript,"TRANSKRIP SIMULASI - BUKAN DOKUMEN RESMI"],[proposal,"PROPOSAL SIMULASI - BUKAN DOKUMEN RESMI"]]){
      const path=join(root,file);await writeFile(path,demoPdf(label),{flag:"wx",mode:0o600});written.push(path);
    } docs.set(a.student,{transcript,proposal});
  }
  await prisma.$transaction(async tx=>{
    const partnerIds=new Map<string,string>();
    for(const p of fixtures.partners){const row=await tx.partner.create({data:{name:p.n,category:p.j,address:p.a,scoreDta:p.f[0],scorePsi:p.f[1],scoreSia:p.f[2],distanceKm:p.km,minimumGrade:p.min,availability:"PERLU_KONFIRMASI",verification:"BELUM_ADA",sourceDescription:"SIMULASI HTML; label sumber asal: "+p.v+". Skor, jarak, nilai minimum dan lowongan belum diverifikasi."}});partnerIds.set(p.n,row.id);}
    const dpms:string[]=[];
    for(let i=1;i<=3;i++){const d=await tx.user.create({data:{name:"Dosen Simulasi "+i,email:"dpm"+i+"@spk.test",role:UserRole.DPM,passwordHash:hash(password),dpmProfile:{create:{}}}});dpms.push(d.id);}
    const ids:string[]=[];
    for(const [i,st] of fixtures.students.entries()){const relevantGrades=Object.fromEntries(st.positions.map((p,j)=>[SUBJECTS[st.interest][p],st.points[j]]));const u=await tx.user.create({data:{name:st.name,email:st.nim+"@spk.test",role:UserRole.MAHASISWA,passwordHash:hash(password),studentProfile:{create:{nim:st.nim,interest:st.interest,entryYear:st.year,relevantGrades,transcriptPath:docs.get(i)?.transcript}}}});ids.push(u.id);}
    for(const a of fixtures.applications){const accepted=a.dpm!==null;await tx.application.create({data:{studentId:ids[a.student],partnerId:partnerIds.get(a.partner)!,interestSnapshot:fixtures.students[a.student].interest,status:accepted?ApplicationStatus.DITERIMA:ApplicationStatus.MENUNGGU_PEMERIKSAAN,dpmUserId:accepted?dpms[a.dpm!-1]:null,proposalPath:docs.get(a.student)?.proposal,forwardedAt:accepted?new Date():null,partnerDecisionAt:accepted?new Date():null,partnerDecisionNote:accepted?"SIMULASI: bukan keputusan mitra yang nyata.":null}});}
    await tx.notification.create({data:{userId:admin.id,message:"SIMULASI: pengajuan magang masuk dan perlu diperiksa.",target:"applications"}});
    await tx.auditLog.create({data:{actorId:admin.id,action:"DEMO_SEED_CREATED",entityType:"demo",metadata:{partners:fixtures.partners.length,students:fixtures.students.length,dpms:3,applications:fixtures.applications.length}}});
  },{timeout:120000});
  console.log("Seed DEMO: 31 mitra, 45 mahasiswa, 3 DPM, 4 pengajuan.");
  console.log("Password sementara seluruh akun DEMO (simpan sendiri): "+password);
  console.log("Contoh email mahasiswa: "+fixtures.students[0].nim+"@spk.test; DPM: dpm1@spk.test. Admin tidak diubah.");
}
main().catch(async err=>{for(const path of written)await unlink(path).catch(()=>{});console.error(err);process.exitCode=1;}).finally(()=>prisma.$disconnect());
