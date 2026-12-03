import {clean,norm,key,day,diff,stock,csv,preview,compare,validDate} from './model.mjs';
const seed={mov:[
{id:'d1',type:'entrada',item:'Produto de demonstração A',lot:'DEMO-01',site:'Exploração de exemplo A',qty:48,date:day(-24),expiry:day(22),invoice:'DEMO-001'},
{id:'d2',type:'saida',item:'Produto de demonstração A',lot:'DEMO-01',site:'Exploração de exemplo A',qty:14,date:day(-8),expiry:day(22),invoice:''},
{id:'d3',type:'entrada',item:'Produto de demonstração B',lot:'DEMO-02',site:'Exploração de exemplo B',qty:10,date:day(-36),expiry:day(110),invoice:''},
{id:'d4',type:'saida',item:'Produto de demonstração B',lot:'DEMO-02',site:'Exploração de exemplo B',qty:8,date:day(-2),expiry:day(110),invoice:''},
{id:'d5',type:'entrada',item:'Produto de demonstração C',lot:'DEMO-03',site:'Exploração de exemplo A',qty:12,date:day(-95),expiry:day(-3),invoice:''}
], invoices:[{no:'DEMO-001',supplier:'Fornecedor de exemplo',date:day(-24),amount:125.5}],min:10};
const storage='vetstock-mdp-demo-v1';let db;try{db=JSON.parse(localStorage.getItem(storage))||structuredClone(seed)}catch{db=structuredClone(seed)}
const $=s=>document.querySelector(s), view=$('#view'),status=$('#status');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}).format(n);
const notify=(s,bad=false)=>{status.textContent=s;status.className=bad?'error':''};
const save=next=>{localStorage.setItem(storage,JSON.stringify(next));db=next};
const hero=(h,p)=>'<header class="hero"><h1>'+h+'</h1><p>'+p+'</p></header>';
const pill=(s,c='')=>'<span class="pill '+c+'">'+esc(s)+'</span>';
const table=(cols,rows,empty='Sem registos para mostrar.')=>'<div class="tablebox"><table><thead><tr>'+cols.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+cols.length+'">'+esc(empty)+'</td></tr>')+'</tbody></table></div>';
const statusLot=l=>l.qty===0?pill('Sem saldo'):l.expiry<day()?pill('Caducado','bad'):diff(l.expiry,day())<=30?pill('A vencer'):pill('Em validade','good');
const lotsTable=(lots)=>table(['Medicamento','Lote','Local','Saldo','Validade','Estado'],lots.map(l=>[esc(l.item),esc(l.lot),esc(l.site),l.qty,esc(l.expiry),statusLot(l)]));
const field=(label,id,attrs='')=>'<label>'+label+'<input name="'+id+'" '+attrs+'></label>';
const list=mv=>table(['Data','Tipo','Medicamento','Lote','Local','Quantidade','Fatura'],[...mv].sort((a,b)=>b.date.localeCompare(a.date)).map(m=>[esc(m.date),pill(m.type==='entrada'?'Entrada':'Saída',m.type==='entrada'?'good':''),esc(m.item),esc(m.lot),esc(m.site),m.qty,esc(m.invoice||'—')]));
let current='painel', staged=null, matched=null;
function panel(){
 const lots=stock(db.mov), open=lots.filter(l=>l.qty>0), near=open.filter(l=>diff(l.expiry,day())>=0&&diff(l.expiry,day())<=30), late=open.filter(l=>l.expiry<day());
 const totals=new Map();
 for(const l of lots){const k=key(l.item,l.site),r=totals.get(k)||{item:l.item,site:l.site,q:0,used:0};if(l.expiry>=day())r.q+=l.qty;totals.set(k,r)}
 for(const m of db.mov){const r=totals.get(key(m.item,m.site));if(r&&m.type==='saida'&&diff(day(),m.date)>=0&&diff(day(),m.date)<30)r.used+=m.qty}
 const low=[...totals.values()].filter(r=>r.q<=db.min||(r.used>0&&r.q/r.used*30<=14)).sort((a,b)=>a.q-b.q);
 const metric=(n,l,s)=>'<div class="card metric"><span>'+l+'</span><strong>'+n+'</strong><small>'+s+'</small></div>';
 return hero('Controlo de medicamentos','Acompanhe o stock, os lotes e os movimentos das explorações.')+'<section class="grid" aria-label="Indicadores">'+metric(open.length,'Lotes com saldo','Todos os locais')+metric(near.length,'A vencer em 30 dias','Com saldo disponível')+metric(late.length,'Lotes caducados','Com saldo em inventário')+metric(low.length,'A rever para reposição','Por medicamento e local')+'</section><section class="card"><h2>Validades a acompanhar</h2>'+lotsTable([...late,...near])+'</section><section class="card"><h2>Reposição de stock</h2><p class="muted">O stock caducado não conta como disponível. A cobertura estima o ritmo das saídas dos últimos 30 dias.</p><form id="minform" class="actions"><label>Limiar de stock <input name="min" type="number" min="0" max="1000000" required value="'+db.min+'"></label><button>Guardar limiar</button></form><br>'+table(['Medicamento','Local','Stock válido','Saídas (30 dias)','Cobertura estimada'],low.map(r=>[esc(r.item),esc(r.site),r.q,r.used,r.used?Math.floor(r.q/r.used*30)+' dias':'—']))+'</section>';
}
function stockView(){return hero('Stock por lote','Consulte os saldos e filtre por medicamento, lote ou exploração.')+'<section class="card"><div class="fields">'+field('Pesquisar no stock','search','type="search" placeholder="Nome, lote ou local"')+'</div><div id="stock-results">'+lotsTable(stock(db.mov))+'</div></section>'}
function movView(){
 return hero('Entradas e saídas','Registe os movimentos sem perder o histórico por lote.')+'<section class="card"><h2>Novo movimento</h2><form id="move"><div class="fields"><label>Tipo<select name="type"><option value="entrada">Entrada</option><option value="saida">Saída</option></select></label>'+field('Medicamento','item','required maxlength="100"')+field('Exploração / local','site','required maxlength="80"')+field('Lote','lot','required maxlength="60"')+field('Validade','expiry','type="date" required')+field('Quantidade','qty','type="number" min="1" max="1000000" step="1" required')+field('Data do movimento','date','type="date" required value="'+day()+'" max="'+day()+'"')+field('Referência da fatura','invoice','maxlength="80"')+'</div><div class="actions"><button>Registar movimento</button><button type="button" class="secondary" id="suggest">Sugerir lote para saída</button></div><p class="muted">A sugestão escolhe o lote válido que expira primeiro e tem saldo para a quantidade indicada.</p></form></section><section class="card"><h2>Histórico de movimentos</h2><div class="fields">'+field('Pesquisar movimentos','find-moves','type="search" placeholder="Medicamento, lote, local ou fatura"')+'</div><div id="mov-results">'+list(db.mov)+'</div></section>';
}
function invoices(){
 return hero('Faturas','Referências de compra e ligação aos movimentos de entrada. Não emite documentos fiscais.')+'<section class="card"><h2>Registar referência</h2><form id="invoice"><div class="fields">'+field('Número da fatura','no','required maxlength="80"')+field('Fornecedor','supplier','required maxlength="100"')+field('Data','date','type="date" required value="'+day()+'"')+field('Total (€)','amount','type="number" min="0" step="0.01" required')+'</div><button>Registar fatura</button></form></section><section class="card"><h2>Arquivo de referências</h2>'+table(['Número','Fornecedor','Data','Total','Entradas associadas'],db.invoices.map(f=>[esc(f.no),esc(f.supplier),esc(f.date),money(f.amount),db.mov.filter(m=>m.type==='entrada'&&norm(m.invoice)===norm(f.no)).length]))+'</section>';
}
function importer(){return hero('Importar histórico','Pré-validação de movimentos e conferência com o saldo oficial.')+'<section class="card"><h2>1. Validar movimentos de teste</h2><p class="note">O log antigo mostra nome, tipo, quantidade, data e fatura. Isso não basta para comprovar o saldo por lote: a migração também precisa de IDs de origem, lotes, validades e locais. Não preencha lacunas por estimativa.</p><div class="fields">'+field('Movimentos de teste (CSV)','import','type="file" accept=".csv,text/csv"')+field('Saldo oficial de teste (CSV)','compare','type="file" accept=".csv,text/csv"')+'</div><div class="actions"><button type="button" class="secondary" id="template">Descarregar modelos CSV</button></div></section><section id="staging" class="card"><h2>2. Conferir antes de gravar</h2><div id="staged"></div><button id="commit-import" type="button" disabled>Importar no ambiente de teste</button></section>'}
function render(){document.querySelectorAll('nav button').forEach(b=>b.dataset.page===current?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));view.innerHTML=({painel:panel,stock:stockView,mov:movView,faturas:invoices,importar:importer}[current])();if(current==='importar')showStage()}
function showStage(){
 const box=$('#staged');if(!box)return;
 if(!staged){box.innerHTML='<p class="muted">Carregue um CSV de movimentos para começar.</p>';return;}
 box.innerHTML='<p><strong>'+staged.accepted.length+'</strong> novas linhas · <strong>'+staged.duplicates+'</strong> duplicados ignorados · <strong>'+staged.issues.length+'</strong> erros</p>'+
 (staged.issues.length?table(['Linha','Problema'],staged.issues.map(x=>[esc(x.line),esc(x.error)])):'')+
 '<p>'+(matched===null?'Aguardando CSV de saldos para conferir.':matched.length===0?'Saldos conferidos: sem diferenças.':'Diferenças face ao saldo oficial:')+'</p>'+
 (matched?.length?table(['Medicamento','Lote','Local','Importado','Oficial'],matched.map(l=>[esc(l.item),esc(l.lot),esc(l.site),l.qty,l.want])):'');
 $('#commit-import').disabled=!(staged.accepted.length&&!staged.issues.length&&matched!==null&&!matched.length);
}
document.querySelector('nav').addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(!b)return;current=b.dataset.page;notify('');render()});
view.addEventListener('input',e=>{const n=e.target.name,s=norm(e.target.value);if(n==='search')$('#stock-results').innerHTML=lotsTable(stock(db.mov).filter(l=>norm([l.item,l.lot,l.site].join(' ')).includes(s)));if(n==='find-moves')$('#mov-results').innerHTML=list(db.mov.filter(m=>norm([m.item,m.lot,m.site,m.invoice].join(' ')).includes(s)))});
view.addEventListener('submit',e=>{e.preventDefault();const f=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,clean(v)]));
 try{
 if(e.target.id==='minform'){save({...db,min:Number(f.min)});render();notify('Limiar atualizado.');return}
 if(e.target.id==='invoice'){if(!f.no||!f.supplier||!validDate(f.date)||!f.amount||!Number.isFinite(+f.amount)||+f.amount<0)throw Error('Preencha os campos da fatura.');if(db.invoices.some(x=>norm(x.no)===norm(f.no)))throw Error('Já existe uma fatura com este número.');save({...db,invoices:[...db.invoices,{...f,amount:+f.amount}]});render();notify('Referência registada.');return}
 if(e.target.id!=='move')return;
 const qty=Number(f.qty),l=stock(db.mov).find(x=>key(x.item,x.lot,x.site)===key(f.item,f.lot,f.site));
 if(!f.item||!f.lot||!f.site||!validDate(f.expiry)||!validDate(f.date)||f.date>day()||!Number.isSafeInteger(qty)||qty<1)throw Error('Preencha corretamente os campos do movimento.');
 if(l&&l.expiry!==f.expiry)throw Error('A validade não corresponde à do lote existente.');
 if(f.type==='saida'&&(!l||l.qty<qty||l.expiry<day()))throw Error('Lote sem saldo suficiente ou fora da validade.');
 save({...db,mov:[...db.mov,{...f,id:crypto.randomUUID?.()||String(Date.now()),qty}]});staged=null;matched=null;render();notify('Movimento registado.');
 }catch(err){notify(err.message,true)}});
function dl(name,content){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
view.addEventListener('click',e=>{const id=e.target.id;
 if(id==='suggest'){const f=$('#move').elements;const qty=Number(f.qty.value||1),l=stock(db.mov).find(x=>key(x.item,x.site)===key(f.item.value,f.site.value)&&x.qty>=qty&&x.expiry>=day());if(!l){notify('Indique medicamento e local com lote válido e saldo suficiente.',true);return}f.type.value='saida';f.lot.value=l.lot;f.expiry.value=l.expiry;notify('Lote sugerido: '+l.lot+'. Confirme antes de registar.')}
 if(id==='template'){dl('modelos-vetstock-movimentos.csv','ID;Tipo;Medicamento;Lote;Local;Quantidade;Data;Validade;Fatura\nTEST-1;Entrada;Produto de teste;TEST-01;Local teste;12;2026-01-05;2027-01-05;\n');dl('modelos-vetstock-saldos.csv','Medicamento;Lote;Local;Saldo\nProduto de teste;TEST-01;Local teste;12\n')}
 if(id==='commit-import'&&staged&&!staged.issues.length&&matched?.length===0){try{save({...db,mov:[...db.mov,...staged.accepted.map(x=>({...x,id:'import-'+x.original}))]});staged=null;matched=null;render();notify('Movimentos adicionados à demonstração. Nenhum dado foi enviado a um servidor.')}catch(err){notify(err.message,true)}}
});
view.addEventListener('change',async e=>{if(!['import','compare'].includes(e.target.name))return;const file=e.target.files[0];if(!file)return;const importing=e.target.name==='import';try{if(file.size>5*1024*1024)throw Error('Use um CSV de teste até 5 MB.');const rows=csv(await file.text());
 if(importing){staged=preview(rows,db.mov);matched=null}else {if(!staged)throw Error('Carregue primeiro os movimentos.');matched=compare(rows,[...db.mov.filter(m=>m.original),...staged.accepted])}
 showStage();notify(importing?'Pré-validação terminada.':'Conferência terminada. Nenhum dado gravado.');
 }catch(err){if(importing)staged=null;matched=null;showStage();notify(err.message,true)}});
render();
