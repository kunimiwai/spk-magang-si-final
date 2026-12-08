// Read only the main document XML. Never render HTML or fetch external relationships.
const MAX_FILE=10*1024*1024;
const MAX_XML=12*1024*1024;
const MAX_CHARS=250000;
const WORD_NS=new Set(["http://schemas.openxmlformats.org/wordprocessingml/2006/main","http://purl.oclc.org/ooxml/wordprocessingml/main"]);
export async function readProposalDocx(buffer:ArrayBuffer):Promise<{paragraphs:string[];truncated:boolean}> {
  if(buffer.byteLength>MAX_FILE||buffer.byteLength<22)throw new Error("Ukuran atau format DOCX tidak valid.");
  const v=new DataView(buffer);
  const invalid=()=>new Error("Struktur DOCX tidak valid atau tidak didukung.");
  const u16=(offset:number)=>{if(offset<0||offset+2>v.byteLength)throw invalid();return v.getUint16(offset,true);};
  const u32=(offset:number)=>{if(offset<0||offset+4>v.byteLength)throw invalid();return v.getUint32(offset,true);};
  let eocd=-1;
  for(let i=v.byteLength-22;i>=Math.max(0,v.byteLength-65557);i--){
    if(u32(i)===0x06054b50&&i+22+u16(i+20)===v.byteLength){eocd=i;break;}
  }
  if(eocd<0||u16(eocd+4)!==0||u16(eocd+6)!==0||u16(eocd+8)!==u16(eocd+10))throw invalid();
  const entries=u16(eocd+10), directorySize=u32(eocd+12), directoryStart=u32(eocd+16), directoryEnd=directoryStart+directorySize;
  if(entries>10000||directoryEnd>eocd||directoryStart>directoryEnd)throw invalid();
  let pos=directoryStart;
  let xml:Uint8Array|undefined;
  const decoder=new TextDecoder("utf-8",{fatal:true});
  for(let i=0;i<entries;i++){
    if(pos+46>directoryEnd||u32(pos)!==0x02014b50)throw invalid();
    const flags=u16(pos+8),method=u16(pos+10),compressed=u32(pos+20),uncompressed=u32(pos+24);
    const nameLen=u16(pos+28),extraLen=u16(pos+30),commentLen=u16(pos+32),local=u32(pos+42);
    const next=pos+46+nameLen+extraLen+commentLen;
    if(next>directoryEnd)throw invalid();
    const nameBytes=new Uint8Array(buffer,pos+46,nameLen);
    // Target name is ASCII. Do not decode unrelated file names or load other entries.
    const target=nameLen===17&&Array.from(nameBytes).map(b=>String.fromCharCode(b)).join("")==="word/document.xml";
    if(target){
      if(xml||flags&1||uncompressed>MAX_XML||compressed>MAX_FILE||local+30>directoryStart||u32(local)!==0x04034b50||u16(local+8)!==method||u16(local+6)&1)throw invalid();
      const localNameLen=u16(local+26),dataStart=local+30+localNameLen+u16(local+28);
      if(dataStart+compressed>directoryStart||localNameLen!==nameLen)throw invalid();
      if(!nameBytes.every((b,j)=>b===v.getUint8(local+30+j)))throw invalid();
      if(method===0){if(compressed!==uncompressed)throw invalid();xml=new Uint8Array(buffer.slice(dataStart,dataStart+compressed));}
      else if(method===8){
        if(typeof DecompressionStream==="undefined")throw new Error("Browser belum mendukung pratinjau DOCX. Gunakan Chrome atau Edge terbaru.");
        const stream=new Blob([buffer.slice(dataStart,dataStart+compressed)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        const reader=stream.getReader(),chunks:Uint8Array[]=[];
        let size=0;
        try {
          for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>MAX_XML||size>uncompressed)throw invalid();chunks.push(part.value);}
        }finally{await reader.cancel().catch(()=>undefined);reader.releaseLock();}
        if(size!==uncompressed)throw invalid();
        xml=new Uint8Array(size);let offset=0;for(const chunk of chunks){xml.set(chunk,offset);offset+=chunk.byteLength;}
      }else throw invalid();
    }
    pos=next;
  }
  if(!xml)throw new Error("Isi utama dokumen Word tidak ditemukan.");
  const source=decoder.decode(xml);
  if(/<!\s*(DOCTYPE|ENTITY)\b/i.test(source))throw invalid();
  const doc=new DOMParser().parseFromString(source,"application/xml");
  if(doc.getElementsByTagNameNS("*","parsererror").length)throw invalid();
  const body=Array.from(doc.getElementsByTagNameNS("*","body")).find(e=>WORD_NS.has(e.namespaceURI||""));
  if(!body)throw invalid();
  const paragraphs:string[]=[];let total=0,truncated=false;
  for(const paragraph of Array.from(body.getElementsByTagNameNS("*","p"))){
    if(!WORD_NS.has(paragraph.namespaceURI||""))continue;
    let text="";
    for(const element of Array.from(paragraph.getElementsByTagName("*"))){
      if(!WORD_NS.has(element.namespaceURI||""))continue;
      if(element.localName==="t")text+=element.textContent||"";
      else if(element.localName==="tab")text+="\t";
      else if(element.localName==="br"||element.localName==="cr")text+="\n";
    }
    if(paragraphs.length>=5000||total+text.length>MAX_CHARS){truncated=true;break;}
    paragraphs.push(text);total+=text.length;
  }
  return {paragraphs,truncated};
}
