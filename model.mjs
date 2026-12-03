export const clean = v => String(v ?? '').trim();
export const norm = v => clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const key = (...v) => JSON.stringify(v.map(norm));
export const day = (delta=0) => {const d=new Date(); d.setDate(d.getDate()+delta); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false; const d=new Date(v+'T00:00:00Z'); return !isNaN(+d)&&d.toISOString().slice(0,10)===v}
export const diff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
export function stock(mov){
  const lots=new Map();
  for(const m of mov){
    const k=key(m.item,m.lot,m.site), l=lots.get(k)||{item:m.item,lot:m.lot,site:m.site,expiry:m.expiry,qty:0};
    l.qty+=m.type==='entrada'?m.qty:-m.qty;
    if(m.expiry)l.expiry=m.expiry;
    lots.set(k,l);
  }
  return [...lots.values()].sort((a,b)=>a.expiry.localeCompare(b.expiry)||a.item.localeCompare(b.item));
}
export function csv(text){
  text=text.replace(/^\uFEFF/,''); const first=text.split(/\r?\n/,1)[0]; const delim=first.includes(';')?';':',';
  const lines=[]; let row=[], cell='', quoted=false, closed=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++}else if(c==='"'){quoted=false;closed=true}else cell+=c;continue}
    if(c===delim||c==='\n'||c==='\r'){row.push(cell);cell='';closed=false;if(c!==delim){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(x=>x.trim()))lines.push(row);row=[]}continue}
    if(c==='"'&&!cell&&!closed){quoted=true;continue}
    if(closed||c==='"') throw Error('CSV inválido: aspas mal posicionadas.');
    cell+=c;
  }
  if(quoted)throw Error('CSV inválido: aspas não fechadas.');
  row.push(cell);if(row.some(x=>x.trim()))lines.push(row);
  return lines;
}
const headers={id:['id','id original','id_original'],type:['tipo','tipo de registo'],item:['nome','medicamento'],lot:['lote'],site:['local','exploracao'],qty:['quantidade'],date:['data'],expiry:['validade','data de validade'],invoice:['fatura','factura']};
function readDate(x){const m=x.match(/^(\d\d)[/-](\d\d)[/-](\d{4})$/);return m?m[3]+'-'+m[2]+'-'+m[1]:x}
export function preview(rows, existing=[]){
  if(rows.length<2)throw Error('O CSV tem de incluir cabeçalhos e pelo menos uma linha.');
  const indices=Object.fromEntries(Object.entries(headers).map(([k,arr])=>[k,rows[0].findIndex(x=>arr.includes(norm(x)))]));
  const ids=new Map(existing.filter(m=>m.original).map(m=>[norm(m.original),m]));
  const result={accepted:[],issues:[],duplicates:0,missing:Object.keys(indices).filter(k=>indices[k]<0&&k!=='invoice')};
  const fingerprint=m=>JSON.stringify([m.type,norm(m.item),norm(m.lot),norm(m.site),m.qty,m.date,m.expiry,norm(m.invoice)]);
  rows.slice(1).forEach((row,i)=>{
    const get=k=>clean(row[indices[k]]);
    const m={original:get('id'),type:norm(get('type')),item:get('item'),lot:get('lot'),site:get('site'),qty:Number(get('qty')),date:readDate(get('date')),expiry:readDate(get('expiry')),invoice:get('invoice')};
    const problems=[];
    if(row.length!==rows[0].length)problems.push('número de colunas incorreto');
    if(!m.original)problems.push('ID em falta');
    if(!['entrada','saida'].includes(m.type))problems.push('tipo não reconhecido');
    if(!m.item||!m.lot||!m.site)problems.push('medicamento, lote ou local em falta');
    if(!Number.isSafeInteger(m.qty)||m.qty<=0)problems.push('quantidade inválida');
    if(!validDate(m.date)||!validDate(m.expiry))problems.push('data ou validade inválida');
    if(problems.length){result.issues.push({line:i+2,error:problems.join('; ')});return}
    const match=ids.get(norm(m.original));
    if(match){if(fingerprint(match)===fingerprint(m))result.duplicates++;else result.issues.push({line:i+2,error:'mesmo ID, dados diferentes'});return}
    ids.set(norm(m.original),m);result.accepted.push(m);
  });
  const consolidated=[...existing,...result.accepted];
  if(stock(consolidated).some(l=>l.qty<0))result.issues.push({line:'—',error:'O stock final de pelo menos um lote ficaria negativo.'});
  const expiries=new Map();
  for(const m of consolidated){const k=key(m.item,m.lot,m.site);if(expiries.has(k)&&expiries.get(k)!==m.expiry){result.issues.push({line:'—',error:'O mesmo lote e local têm datas de validade diferentes.'});break}expiries.set(k,m.expiry)}
  return result;
}
export function compare(rows,mov){
  if(rows.length<2)throw Error('O CSV de stock não tem linhas.');
  const h=rows[0].map(norm), ix=[['medicamento','nome'],['lote'],['local','exploracao'],['stock','saldo','quantidade']].map(a=>h.findIndex(x=>a.includes(x)));
  if(ix.some(i=>i<0))throw Error('O CSV de stock precisa de Medicamento, Lote, Local e Stock.');
  const expected=new Map();
  rows.slice(1).forEach((r,i)=>{const [item,lot,site,raw]=ix.map(j=>clean(r[j])); const q=Number(raw),k=key(item,lot,site);if(!item||!lot||!site||!raw||!Number.isSafeInteger(q)||q<0||expected.has(k))throw Error('Stock inválido ou duplicado na linha '+(i+2)+'.');expected.set(k,{item,lot,site,q})});
  const actual=new Map(stock(mov).map(l=>[key(l.item,l.lot,l.site),l]));
  return [...new Set([...expected.keys(),...actual.keys()])].flatMap(k=>{const a=actual.get(k),e=expected.get(k),qty=a?.qty??0,want=e?.q??0;return qty===want?[]:[{...(e||a),qty,want}]});
}
export const repoStock=(total,lotQty)=>total+lotQty;
export function quickError(type,lot,qty,today,reason){
 if(!lot||!['entrada','saida'].includes(type))return 'Lote indisponível para este registo.';
 if(!Number.isSafeInteger(qty)||qty<1||qty>1000000)return 'Indique uma quantidade inteira superior a zero.';
 if(type==='saida'&&qty>lot.qty)return 'A quantidade é superior ao stock do lote.';
 if(type==='saida'&&lot.expiry<today&&!['ajuste','devolucao','eliminacao'].includes(reason))return 'Lote caducado: indique um motivo administrativo.';
 return '';
}
