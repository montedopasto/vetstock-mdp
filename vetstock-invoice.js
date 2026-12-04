/* VetStock: leitura de faturas no dispositivo. PDF.js 6.5.438 (Apache-2.0), dependências vendorizadas. */
(function src(){ 'use strict';
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/(\d)\s+(ml|mg|mcg|g|l)\b/g,'$1$2').replace(/[^a-z0-9]+/g,' ').trim();
const clean=s=>String(s??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
const unamb=(a)=>new Set(a.filter(Boolean)).size===1?a.find(Boolean):'';
const ownScript=typeof document==='undefined'?null:document.currentScript?.src;
const PARTS=/\s{2,}|\t+|\s*\|\s*|\s*;\s*/;
const LABEL_Q=/\b(?:qtd\.?|quant(?:idade)?\.?)\s*[:=]\s*([0-9][0-9.,]*)(?![\w.,])/i;
const LABEL_L=/\blote\s*[:=]\s*([A-Z0-9][A-Z0-9._/-]{0,59})/i;
const LABEL_E=/\bvalidade\s*[:=]\s*(\d{4}[-/.]\d{1,2}(?:[-/.]\d{1,2})?|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{1,2}[-/.]\d{4})(?![\d/.-])/i;
function date(value,partial=false){
 const v=clean(value), a=v.split(/[-/.]/); let y,m,d='';
 if(a.length===3&&a[0].length===4)[y,m,d]=a;
 else if(a.length===3&&a[2].length===4)[d,m,y]=a;
 else if(partial&&a.length===2&&a[0].length===4)[y,m]=a;
 else if(partial&&a.length===2&&a[1].length===4)[m,y]=a;
 else return '';
 if(!/^\d{4}$/.test(y)||+y<1900||+y>2200||!/^\d{1,2}$/.test(m)||+m<1||+m>12)return '';
 if(d&&(!/^\d{1,2}$/.test(d)||+d<1||+d>new Date(Date.UTC(+y,+m,0)).getUTCDate()))return '';
 return y+'-'+m.padStart(2,'0')+(d?'-'+d.padStart(2,'0'):'');
}
function quantity(value){
 const v=clean(value).replace(/\s*(?:un\.?|uni?d\.?|unidades|unds?\.?)$/i,'');
 if(!/^\d{1,7}(?:[.,]0{1,2})?$/.test(v))return null;
 const n=Number(v.replace(',','.'));return Number.isSafeInteger(n)&&n>0&&n<=1000000?n:null;
}
function total(value){
 const v=clean(value).replace(/\s*(?:EUR|€)\s*$/i,'').replace(/\u00a0/g,' ');
 if(/^\d+(?:[.,]\d{2})?$/.test(v))return v.replace(',','.');
 if(/^\d{1,3}(?:[ .]\d{3})+,\d{2}$/.test(v))return v.replace(/[ .]/g,'').replace(',','.');
 return '';
}
function headerFrom(lines){
 const numbers=[],dates=[],suppliers=[],totals=[];
 for(const raw of lines){
  const line=clean(raw);
  let m=line.match(/^\s*(?:n(?:[.º°o]|\s)*\s*(?:da\s+)?fatura|fatura(?:\s+n[.º°o ]*)?)\s*(?::\s*|\s+)([A-Z0-9][A-Z0-9 ./_-]{0,69})$/i);
  if(m&&/\d/.test(m[1]))numbers.push(m[1].trim());
  m=line.match(/^\s*(?:data\s+(?:(?:da|de)\s+)?(?:emiss[aã]o|fatura)|data)\s*[:=]\s*(\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4})\s*$/i);if(m)dates.push(date(m[1]));
  m=line.match(/^\s*(?:fornecedor|emitente)\s*[:=]\s*(.{2,120})$/i);if(m)suppliers.push(m[1].trim());
  m=line.match(/^\s*(?:total\s+(?:a\s+pagar|da\s+fatura|do\s+documento|com\s+iva)|valor\s+a\s+pagar)\s*[:=]?\s*([\d .,]+(?:€|EUR)?)\s*$/i);if(m)totals.push(total(m[1]));
 }
 return {number:unamb(numbers),date:unamb(dates),supplier:unamb(suppliers),total:unamb(totals)};
}
const col={
 medicine:/^(?:designacao|descricao|medicamento|produto|artigo|descricao do artigo|designacao do produto)$/,
 qty:/^(?:qtd|qt|quant|quantidade)$/,
 lot:/^(?:lote|n do lote|numero do lote|n lote|numero lote)$/,
 expiry:/^(?:val|val validade|validade|data de validade|valido ate)$/
};
function parse(text,catalog=[]){
 if(typeof text!=='string')throw new Error('Introduz o texto da fatura.');
 if(text.length>500000)throw new Error('O texto é demasiado longo. Divide a fatura em partes menores.');
 const lines=text.split(/\r\n?|\n|\f/);const warnings=[],rows=[];
 const names=new Map();
 for(const x of Array.isArray(catalog)?catalog:[]){
  const k=normalize(x?.name);
  if(!k)continue;
  if(!names.has(k))names.set(k,[]);
  names.get(k).push(x);
 }
 let cols=null;
 for(let i=0;i<lines.length;i++){
  const raw=lines[i].trim();if(!raw){cols=null;continue;}
  const parts=raw.split(PARTS).map(clean), labels=parts.map(normalize);
  const found=Object.fromEntries(Object.entries(col).map(([k,re])=>[k,labels.findIndex(l=>re.test(l))]));
  if(found.medicine>=0&&found.qty>=0&&parts.length>=2){cols={...found,count:parts.length};continue;}
  const source=clean(raw).slice(0,320), key=normalize(source);
  if(!key||/^(?:subtotal|total|iva|desconto|p[áa]gina|nif|iban|data|fatura|fornecedor|emitente|valor a pagar)\b/i.test(key)){cols=null;continue;}
  const proper=cols&&parts.length===cols.count;
  const desc=proper?parts[cols.medicine]:source;
  const dkey=normalize(desc);
  const hits=[...names.keys()].filter(k=>dkey===k||(!proper&&(' '+dkey+' ').includes(' '+k+' '))).sort((a,b)=>b.length-a.length);
  const unique=hits.length>0&&(!hits[1]||(' '+hits[0]+' ').includes(' '+hits[1]+' '));
  const candidates=unique?names.get(hits[0]):[];
  const qLab=raw.match(LABEL_Q),lLab=raw.match(LABEL_L),eLab=raw.match(LABEL_E);
  if(!proper&&!hits.length&&!qLab)continue;
  const qty=quantity(qLab?.[1]??(proper?parts[cols.qty]:''));
  const lotCandidate=lLab?.[1]??(proper&&cols.lot>=0?parts[cols.lot]:'');
  const lot=/^[A-Z0-9][A-Z0-9._/-]{0,59}$/i.test(lotCandidate)?lotCandidate:'';
  const expiry=date(eLab?.[1]??(proper&&cols.expiry>=0?parts[cols.expiry]:''),true);
  const issues=[];
  if(!qty)issues.push('Quantidade por confirmar');
  if(!lot)issues.push('Lote não identificado');
  if(!expiry)issues.push('Validade não identificada');
  if(!candidates.length)issues.push('Medicamento por associar');
  const exact=lot?candidates.filter(x=>String(x?.lot??'').trim().toUpperCase()===lot.toUpperCase()):[];
  let matchId=exact.length===1?String(exact[0].id??''):'';
  if(lot&&candidates.length&&!matchId)issues.push('Lote não associado ao catálogo');
  const dt=exact.length===1?date(exact[0].expiry,true):'';
  if(dt&&expiry&&dt!==expiry){issues.push('A validade diverge do catálogo');matchId='';}
  const medicine=candidates[0]?.name??(proper?desc:'');
  rows.push({source,line:i+1,medicine,lot,expiry,qty,idea:medicine,matchId,needsReview:true,issues});
  if(rows.length>=250){warnings.push('Limite de 250 linhas: divide a fatura e revê as partes separadamente.');break;}
 }
 if(!rows.length)warnings.push('Não consegui sugerir linhas. Copia o texto da fatura ou preenche os dados manualmente.');
 return {header:headerFrom(lines),rows,warnings};
}
function linesOf(items){
 const rows=[];
 for(const item of items){
  if(typeof item?.str!=='string'||!item.str.trim())continue;
  const t=item.transform;if(!Array.isArray(t)||!Number.isFinite(t[5]))continue;
  const y=t[5], x=t[4], h=Math.max(2,Math.abs(item.height)||8);
  let row=rows.slice(-10).find(r=>Math.abs(r.y-y)<=Math.min(3,Math.max(1,h*.22)));
  if(!row){row={y,parts:[]};rows.push(row);}
  row.parts.push({x,w:Math.abs(item.width)||0,h,s:item.str.trim()});
 }
 return rows.sort((a,b)=>b.y-a.y).map(r=>{
  let out='', last=null;
  for(const p of r.parts.sort((a,b)=>a.x-b.x)){
   if(last){const gap=p.x-(last.x+last.w),h=Math.min(last.h,p.h);if(gap>Math.max(7,h*.85))out+='  ';else if(gap>Math.max(.7,h*.11))out+=' ';}
   out+=p.s;last=p;
  }
  return out;
 }).join('\n');
}
let readerPromise=null;
function loadReader(){
 if(readerPromise)return readerPromise;
 readerPromise=(async()=>{
  if(typeof DecompressionStream!=='function')throw new Error('O leitor PDF não é compatível com este navegador. Podes colar o texto da fatura.');
  const unpack=async path=>{
   const resp=await fetch(new URL(path,ownScript),{credentials:'same-origin',signal:AbortSignal.timeout(20000)});
   if(!resp.ok||!resp.body)throw Error('Falha ao carregar o leitor.');
   return new Response(resp.body.pipeThrough(new DecompressionStream('gzip'))).blob();
  };
  const assets=await Promise.all([unpack('vendor/pdfjs/pdf.min.mjs.gz'),unpack('vendor/pdfjs/pdf.worker.min.mjs.gz')]);
  const urls=assets.map(asset=>URL.createObjectURL(new Blob([asset],{type:'text/javascript'})));
  try{const pdfjs=await import(urls[0]);pdfjs.GlobalWorkerOptions.workerSrc=urls[1];return pdfjs;}
  catch(err){urls.forEach(url=>URL.revokeObjectURL(url));throw err;}
 })().catch(err=>{readerPromise=null;throw err;});
 return readerPromise;
}
async function extract(file,{onProgress}={}){
 if(!file||typeof file.arrayBuffer!=='function')throw new Error('Escolhe um ficheiro PDF.');
 if(file.size>15*1024*1024)throw new Error('O PDF excede 15 MB. Divide a fatura em partes menores.');
 if(!ownScript)throw new Error('O leitor PDF não está disponível.');
 let lib;
 try{lib=await loadReader();}catch{throw new Error('Não foi possível iniciar o leitor PDF neste navegador. Podes colar o texto da fatura.');}
 const buf=new Uint8Array(await file.arrayBuffer());if(!buf.length||!new TextDecoder().decode(buf.subarray(0,1024)).includes('%PDF-'))throw new Error('O ficheiro escolhido não parece ser PDF.');
 const task=lib.getDocument({data:buf,isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:false,useWorkerFetch:false,stopAtErrors:true});
 let timer;
 try{
  return await Promise.race([(async()=>{
   const pdf=await task.promise;
   if(pdf.numPages>30)throw new Error('O PDF tem mais de 30 páginas. Divide a fatura em partes menores.');
   const pages=[];let size=0;
   for(let p=1;p<=pdf.numPages;p++){
    const page=await pdf.getPage(p),text=linesOf((await page.getTextContent()).items);
    page.cleanup?.();size+=text.length;
    if(size>480000)throw new Error('O PDF tem demasiado texto. Divide a fatura em partes menores.');
    pages.push(text);onProgress?.(p,pdf.numPages);
   }
   const text=pages.join('\f');
   if(text.replace(/\s/g,'').length<8)throw new Error('O PDF parece digitalizado e não tem texto legível. Cola o texto obtido por OCR ou preenche a fatura manualmente.');
   return text;
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('A leitura do PDF demorou demasiado. Podes colar o texto da fatura.')),30000);})]);
 }catch(err){
  if(err?.name==='PasswordException')throw new Error('O PDF está protegido. Usa uma cópia sem palavra-passe ou cola o texto.');
  if(err?.name==='InvalidPDFException'||err?.name==='FormatError')throw new Error('Não foi possível ler este PDF. Podes colar o texto da fatura.');
  if(/^(?:[OA] (?:PDF|leitura))/.test(err?.message??''))throw err;
  throw new Error('Não foi possível extrair texto deste PDF. Podes colar o texto da fatura.');
 }finally{clearTimeout(timer);try{await task.destroy();}catch{}}
}
globalThis.VetInvoice=Object.freeze({parse,extract});
})();
