'use strict';

let purchaseOnly=false;
const fmtCount=n=>new Intl.NumberFormat('pt-PT',{maximumFractionDigits:1}).format(n);
const fmtMaybe=n=>n===null||n===undefined||!Number.isFinite(n)?'—':fmtCount(n);
function todayVet(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function vetAnalyticsRows(){return Array.isArray(data.analyticsMove)?data.analyticsMove:Array.isArray(data.move)?data.move:[];}
function vetCoverageStart(rows){
 const base=/^\d{4}-\d{2}-\d{2}$/.test(data.coverageStart??'')?data.coverageStart:'2026-12-04';
 const capped=Array.isArray(data.analyticsMove)?(data.analyticsMoveCapped??rows.length>=3000):rows.length>=100;
 if(!capped)return base;
 const dates=rows.map(r=>{
  const stamp=String(r?.[0]??'');
  const iso=stamp.match(/^(\d{4}-\d{2}-\d{2})(?=$|\s|T|,)/);
  if(iso)return iso[1];
  const pt=stamp.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?=$|\s|T|,)/);
  return pt?pt[3]+'-'+pt[2].padStart(2,'0')+'-'+pt[1].padStart(2,'0'):'';
 }).filter(Boolean).sort();
 if(dates.length!==rows.length)return undefined;
 const first=new Date(dates[0]+'T00:00:00Z');
 if(!Number.isFinite(first.valueOf()))return undefined;
 first.setUTCDate(first.getUTCDate()+1);
 const firstFull=first.toISOString().slice(0,10);
 return firstFull>base?firstFull:base;
}
function insightSummary(title,value,description){return '<div class="insight-stat"><small>'+e(title)+'</small><strong>'+e(value)+'</strong><span>'+e(description)+'</span></div>';}
function purchaseView(){
 const hasMin=!!data.minimums&&typeof data.minimums==='object';
 const movements=vetAnalyticsRows();
 const all=VetInsights.purchases(data.items,movements,{minimums:data.minimums||{},coverageStart:vetCoverageStart(movements),today:todayVet()});
 const a=all.filter(x=>!purchaseOnly||x.needsPurchase);
 const configured=all.filter(x=>x.min!=null).length;
 const ready=all.filter(x=>x.forecastReady).length;
 const toBuy=all.filter(x=>x.needsPurchase).length;
 const heads=['Medicamento','Stock físico','Em validade','Caducado','Por confirmar','Stock mínimo','Dias de stock','Sugestão de compra'];
 $('#view').innerHTML='<div class="insight-stats">'+insightSummary('A encomendar',toBuy,'Sugestões, não encomendas')+insightSummary('Com stock mínimo',configured,'Definido por medicamento')+insightSummary('Com previsão',ready,'Com saídas suficientes')+'</div>'+
 '<div class="insight-note">O stock físico inclui o caducado. Para sugerir compras, contam apenas lotes com validade confirmada e não caducados. A previsão só aparece quando há histórico suficiente; até lá, a sugestão usa o stock mínimo. '+(!hasMin?'Nesta versão, a configuração partilhada do stock mínimo ainda não está disponível.':'')+'</div>'+
 '<div class="bar"><button type="button" class="secondary" data-action="buy-filter" aria-pressed="'+purchaseOnly+'">'+(purchaseOnly?'Mostrar todos':'Mostrar só a encomendar')+'</button></div><div id="panel" class="card"></div>'+
 table(heads,a.map(x=>[x.name,fmtMaybe(x.physical),fmtMaybe(x.available),fmtMaybe(x.expired),fmtMaybe(x.unknown),x.min??'Por definir',x.forecastReady?fmtMaybe(x.daysLeft):'Sem histórico suficiente',x.reviewCount?'Conferir stock':x.needsPurchase?(fmtMaybe(x.suggested)+' un.'):'—']),data.admin&&hasMin?i=>btn('Definir mínimo','minimum-edit',a[i].key,'secondary'):null);
 if(action?.cmd==='minimum-edit'&&data.admin&&hasMin){
  const row=all.find(x=>x.key===action.key);
  if(row)$('#panel').innerHTML='<h3>Stock mínimo: '+e(row.name)+'</h3><form id="minimumForm" class="bar" data-key="'+e(row.key)+'">'+field('Stock mínimo (vazio para remover)','min',row.min??'','type="number" min="0" max="1000000" step="1"')+btn('Cancelar','cancel','','secondary')+'<button>Guardar mínimo</button></form>';
 }
}
function expiryView(){
 const a=VetInsights.expiry(data.items,{today:todayVet()}).filter(x=>fold(x.item.name+' '+x.item.lot).includes(fold(query)));
 $('#resultsCount').textContent=a.length===1?'1 alerta':a.length+' alertas';
 const cad=a.filter(x=>x.category==='expired').length;
 const soon=a.filter(x=>x.category==='critical'||x.category==='soon').length;
 const unknown=a.filter(x=>x.category==='unknown').length;
 $('#results').innerHTML='<div class="insight-stats">'+insightSummary('Caducados',cad,'Lotes com stock')+insightSummary('Até 30 dias',soon,'Lotes a rever primeiro')+insightSummary('Por confirmar',unknown,'Validade não confirmada')+'</div><p class="insight-note">Os alertas priorizam a proximidade da validade e a quantidade em stock. Os lotes caducados continuam no total físico.</p>'+
 table(['Prioridade','Medicamento','Lote','Validade','Stock','Dias até à validade'],a.map(({item,days,category})=>[({expired:'Caducado',critical:'Até 14 dias',soon:'15 a 30 dias',unknown:'Por confirmar',watch:'31 a 90 dias'})[category],item.name,item.lot,expiryDisplay(item.expiry),item.stock,days===null?(category==='expired'?'Caducado':'Por confirmar'):days<0?'Caducou há '+fmtCount(-days)+' d':days===0?'Hoje':fmtCount(days)+' d']));
}
function anomalyView(){
 const all=VetInsights.anomalies(data.items,vetAnalyticsRows(),{today:todayVet()});
 $('#view').innerHTML='<div class="insight-stats">'+insightSummary('A rever',all.length,'Sinais, não erros confirmados')+'</div><p class="insight-note">Possíveis duplicados, saídas acima do padrão e diferenças de stock. Nada é corrigido automaticamente.</p>'+
 table(['Sinal','Medicamento','Lote','Data','Quantidade','Motivo'],all.map(x=>[
 ({'possible-duplicate':'Possível duplicado','unusual-exit':'Saída fora do habitual','stock-review':'Stock a confirmar'})[x.type]||x.type,x.name,x.lot,x.date||'—',x.qty??'—',x.detail]));
}

let invoiceDraft=null, invoiceAssist=false, invoicePending=null, invoiceReadVersion=0, invoiceText='';
function resetInvoiceAssist(){invoiceDraft=null;invoiceAssist=false;invoicePending=null;invoiceReadVersion++;invoiceText='';purchaseOnly=false;}
function invoiceImportPanel(){
 const d=invoiceDraft;
 let summary='';
 if(d){
  const h=d.header;
  const number=String(h.number??'').trim();
  const exists=number&&data.invoices.some(x=>fold(x[1])===fold(number));
  summary='<div class="invoice-review"><h3>Conferir a fatura</h3>'+
   (d.warnings.length?'<ul class="warning-list">'+d.warnings.map(x=>'<li>'+e(x)+'</li>').join('')+'</ul>':'')+
   (exists?'<p class="insight-note">Já consta uma fatura com o número '+e(number)+'. Confirma os movimentos existentes antes de continuar.</p>':invoiceForm('',[h.date,h.number,h.supplier,h.total]))+
   '<h3>Preparar entradas</h3><p>Confirma o medicamento, o lote, a validade e a quantidade na fatura. Só o botão <strong>Registar</strong>, no ecrã de Entradas, altera o stock.</p>'+
   (d.rows.length?d.rows.map((r,i)=>{
    const label='Linha '+(i+1), picked=String(r.selected??r.matchId??'');
    const choices=data.items.filter(x=>x.id!=null&&!x.review&&x.stock!==null);
    const opts=choices.map(x=>'<option value="'+e(x.id)+'"'+(String(x.id)===picked?' selected':'')+'>'+e(x.name+' · '+x.lot+' · '+expiryDisplay(x.expiry,'Validade por confirmar'))+'</option>').join('');
    return '<form class="invoice-line" data-key="'+i+'"><div class="invoice-line-copy"><small>'+e(label)+'</small><strong>'+e(r.medicine||'Medicamento por confirmar')+'</strong><span>'+e(r.source||'')+'</span><small>'+e(['Lote: '+(r.lot||'não indicado'),'Validade: '+expiryDisplay(r.expiry,'não indicada')].join(' · '))+'</small>'+
      ((r.issues||[]).length?'<small class="bad">'+e(r.issues.join(' · '))+'</small>':'')+'</div>'+
      (r.added?'<p class="invoice-done">Entrada registada</p>':'<label>Lote no VetStock<select name="lotId" required><option value="">Escolher medicamento e lote</option>'+opts+'</select></label>'+
      field('Qtd.','qty',r.confirmedQty??r.qty??'','type="number" min="1" max="1000000" step="1" required')+'<button>Preparar entrada</button>')+'</form>';
   }).join(''):'<p>Não foram identificadas linhas de medicamentos. Confere o texto ou regista as entradas manualmente.</p>')+
   '<p><small>Se o lote ainda não existe, cria-o em Stock e volta à fatura. O rascunho fica nesta sessão até saíres da app.</small></p></div>';
 }
 return '<section id="invoiceAssist" class="invoice-import card" aria-labelledby="invoiceAssistTitle"><h3 id="invoiceAssistTitle">Ler fatura em PDF</h3><p>A leitura é feita no teu dispositivo. O PDF não é enviado nem anexado automaticamente.</p>'+
 '<form id="invoicePdfForm" class="bar"><label>Fatura em PDF<input name="pdf" type="file" accept=".pdf,application/pdf" required></label><button>Ler PDF</button></form>'+
 '<div class="paste-invoice"><button type="button" class="secondary" data-action="invoice-text" aria-controls="invoiceTextBox" aria-expanded="false">Colar ou corrigir texto</button><div id="invoiceTextBox" hidden><form id="invoiceTextForm"><label>Texto da fatura<textarea name="text" rows="5" maxlength="160000" placeholder="Cola o texto, incluindo as linhas dos medicamentos." required>'+e(invoiceText)+'</textarea></label><button>Analisar texto</button></form></div></div>'+
 summary+'</section>';
}
function readInvoiceText(text){
 invoiceText=String(text??'').slice(0,160000);
 const d=VetInvoice.parse(invoiceText,data.items);
 const previous=invoiceDraft;const sameNumber=previous?.header?.number&&fold(previous.header.number)===fold(d.header?.number);
 if(sameNumber){const used=new Set();for(const row of d.rows||[]){const i=previous.rows.findIndex((x,n)=>x.added&&!used.has(n)&&x.source===row.source);if(i>=0){row.added=true;used.add(i);}}}
 invoiceDraft={header:d.header||{},rows:Array.isArray(d.rows)?d.rows:[],warnings:Array.isArray(d.warnings)?d.warnings:[]};
 if(invoiceDraft.rows.length>80){invoiceDraft.rows=invoiceDraft.rows.slice(0,80);invoiceDraft.warnings.push('Mostram-se as primeiras 80 linhas. Divide o texto se precisares de conferir as restantes.');}
 invoiceAssist=true;render();status('');
}
async function invoiceWorkSubmit(f,p){
 if(f.id==='invoiceTextForm'){
  try{readInvoiceText(p.text);}catch(err){status(err.message,true);}
  return;
 }
 if(f.id==='invoicePdfForm'){
  const file=f.elements.pdf.files[0];if(!file)return;
  invoiceAssist=true;const marker=++invoiceReadVersion;
  const button=f.querySelector('button');button.disabled=true;status('A ler a fatura…');
  try{
   const text=await VetInvoice.extract(file);
   if(!data||tab!=='inv'||marker!==invoiceReadVersion)return;
   if(!text.trim())throw Error('O PDF não tem texto selecionável. Se for digitalizado, copia o texto com OCR no teu dispositivo e usa «Colar ou corrigir texto da fatura».');
   readInvoiceText(text);
  }catch(err){
   if(data&&tab==='inv'&&marker===invoiceReadVersion){button.disabled=false;status(err.message||'Não foi possível ler o PDF.',true);}
  }
  return;
 }
 if(f.classList.contains('invoice-line')){
  const index=Number(f.dataset.key), row=invoiceDraft?.rows[index];
  if(!row||row.added)return;
  const item=data.items.find(x=>String(x.id)===p.lotId), qty=Number(p.qty);
  if(!item||item.review||item.stock===null||!Number.isSafeInteger(qty)||qty<1||qty>1000000){
   status('Escolhe um lote válido e indica a quantidade confirmada.',true);return;
  }
  if(row.lot&&String(row.lot).trim().toUpperCase()!==String(item.lot??'').trim().toUpperCase()){
   status('O lote escolhido não coincide com o lote lido. Confirma o PDF ou corrige o texto antes de continuar.',true);return;
  }
  if(row.expiry&&item.expiry&&/^\d{4}-\d{2}/.test(String(item.expiry))&&String(row.expiry).slice(0,Math.min(String(row.expiry).length,String(item.expiry).length))!==String(item.expiry).slice(0,Math.min(String(row.expiry).length,String(item.expiry).length))){
   status('A validade escolhida não coincide com a validade lida. Confirma o PDF ou corrige o texto antes de continuar.',true);return;
  }
  row.selected=String(item.id);row.confirmedQty=qty;
  invoice=String(invoiceDraft.header.number??'').trim().slice(0,80);
  const already=!!invoice&&vetAnalyticsRows().some(x=>fold(x[1])==='entrada'&&fold(x[5])===fold(invoice)&&fold(x[2])===fold(item.name)&&String(x[3]).trim().toUpperCase()===String(item.lot).trim().toUpperCase()&&Number(x[4])===qty);
  invoicePending={index,id:String(item.id),qty,already};
  query='';tab='in';action=null;render();
  status('Confirma a quantidade e clica em Registar para concluir a entrada.');
  $('#sectionName').focus();
 }
}
function invoiceEntryBanner(){
 if(!invoicePending)return '';
 return '<div class="insight-note invoice-entry-note"><strong>Entrada preparada a partir da fatura</strong><span>'+e(invoicePending.already?'Possível duplicado: já existe uma entrada com esta fatura, lote e quantidade. Confirma os movimentos antes de registar.':'Confere os dados abaixo antes de registar.')+'</span>'+btn('Voltar à fatura','back-invoice','','secondary')+'</div>';
}
