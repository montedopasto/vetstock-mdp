'use strict';
const API="https://script.google.com/macros/s/AKfycbzHdyaq1zxZ3UPb0MfR1PJy5z7VDKR-uKEda1W0KtiI6cTc76rQ3HZZN3jbeXXAPkMW/exec";
const $=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const modules={stock:'Stock',in:'Entradas',out:'Saídas',alerts:'Validades',buy:'Compras',review:'Revisão',move:'Movimentos',hist:'Histórico',inv:'Faturas',users:'Utilizadores'};
const navigation=[
 ['Operações',['stock','in','out','alerts']],
 ['Planeamento',['buy','review']],
 ['Registos',['move','hist','inv']],
 ['Administração',['users']]
];
const moduleHelp={
 stock:'Consulta e gere os medicamentos por lote.',
 in:'Escolhe um lote e regista a quantidade recebida.',
 out:'Escolhe um lote e regista a quantidade retirada.',
 alerts:'Consulta os lotes com stock que precisam de atenção.',
 buy:'Consulta necessidades de reposição e previsões por medicamento.',
 review:'Confere possíveis duplicados, saídas fora do habitual e diferenças de stock.',
 move:'Consulta as entradas e saídas registadas.',
 hist:'Consulta o histórico do armazém.',
 inv:'Consulta e regista faturas.',
 users:'Gere os perfis e o acesso à aplicação.'
};
const navIcons={buy:'M2 4h3l3 11h11l3-8H6 M9 20h.01 M18 20h.01',review:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5 M12 16h.01',stock:'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',in:'M4 13v6h16v-6 M12 3v11 M8 10l4 4 4-4',out:'M4 13v6h16v-6 M12 14V3 M8 7l4-4 4 4',alerts:'M12 3l10 17H2z M12 9v4 M12 17h.01',move:'M3 7h17m-4-4 4 4-4 4 M21 17H4m4-4-4 4 4 4',hist:'M3 12a9 9 0 1 0 3-7 M3 4v5h5 M12 7v5l3 2',inv:'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',users:'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M17 14a4 4 0 0 1 4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 4a3 3 0 0 1 0 6'};
function drawNavigation(){
 const item=id=>'<button type="button" class="nav-link" data-tab="'+id+'"'+(id===tab?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+navIcons[id]+'"/></svg><span>'+modules[id]+'</span></button>';
 const group=([label,ids],primary=false)=>{
  const allowed=ids.filter(id=>id!=='users'||data.admin);
  return allowed.length?'<div class="nav-group'+(primary?' nav-primary':'')+'"><p class="nav-label">'+label+'</p><div class="nav-links">'+allowed.map(item).join('')+'</div></div>':'';
 };
 $('#nav').innerHTML=group(navigation[0],true)+'<button type="button" id="moreMenu" class="nav-more" aria-expanded="false" aria-controls="extraMenu"><span>Mais opções</span><span class="nav-chevron" aria-hidden="true">⌄</span></button><div id="extraMenu" class="nav-extra">'+navigation.slice(1).map(g=>group(g)).join('')+'</div>';
 $('#sectionName').textContent=modules[tab];
 $('#sectionHelp').textContent=moduleHelp[tab];
}
const reasons=['Ajuste de inventário','Devolução','Recolha para eliminação'];
const uncertain=['Caducado','Por confirmar','Confirmar dia'];
let data=null, token='', tab='stock', query='', invoice='', busy=false, action=null, oldRequest=null;
function status(text='',bad=false){$('#status').textContent=text;$('#status').className=bad?'bad':'';}
async function rpc(op,...args){
 let response;
 try{response=await fetch(API,{method:'POST',credentials:'omit',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({version:1,op,args})});}
 catch(err){throw Error(err.name==='TimeoutError'?'O VetStock demorou a responder. Tenta novamente.':'Não foi possível ligar ao VetStock.');}
 if(!response.ok)throw Error('O VetStock não respondeu. Tenta novamente.');
 let r;try{r=await response.json();}catch{throw Error('O VetStock não respondeu. Tenta novamente.');}
 if(!r.ok)throw Error(r.error||'Não foi possível concluir o pedido.');
 return r.value;
}
function field(label,name,value='',attr=''){return '<label>'+e(label)+'<input name="'+e(name)+'" value="'+e(value)+'" '+attr+'></label>';}
function btn(label,act,key='',klass=''){return '<button type="button" data-action="'+e(act)+'" data-key="'+e(key)+'" class="'+e(klass)+'">'+e(label)+'</button>';}
const pinAttr='type="password" inputmode="numeric" minlength="4" maxlength="4" pattern="[0-9]{4}" required ';
function login(){resetInvoiceAssist();data=null;token='';tab='stock';action=null;query='';invoice='';oldRequest=null;$('#logout').hidden=true;$('#who').textContent='';$('#nav').innerHTML='';$('#nav').hidden=true;$('#sectionIntro').hidden=true;$('#appLayout').classList.remove('signed-in');status('');
 $('#view').innerHTML='<h2>Iniciar sessão</h2><form id="loginForm" class="bar">'+field('Utilizador','username','','autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="32" required')+field('PIN','pin','',pinAttr+'autocomplete="current-password"')+'<button>Entrar</button></form><p><a id="ownerLogin" rel="noreferrer">Entrar como administrador principal</a></p>';
 $('#ownerLogin').href=API+'?administrador=1'+(location.pathname.endsWith('teste-vetstock.html')?'&teste=1':'');
}
function table(headers,rows,actions){if(!rows.length)return '<p>Sem registos para apresentar.</p>';return '<div class="scroll"><table><thead><tr>'+[...headers,...(actions?['Ações']:[])].map(h=>'<th scope="col">'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr>'+r.map(v=>'<td>'+e(v)+'</td>').join('')+(actions?'<td>'+actions(i)+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';}
function render(){if(!data)return;$('#who').textContent='Armazém único · '+data.name+' · '+(data.admin?'Administrador':'Veterinário');$('#logout').hidden=false;$('#nav').hidden=false;$('#sectionIntro').hidden=false;$('#appLayout').classList.add('signed-in');drawNavigation();
 if(tab==='users'){users();return;}
 if(tab==='buy'){purchaseView();return;}
 if(tab==='review'){anomalyView();return;}
 if(['move','hist','inv'].includes(tab)){listing();return;}
 $('#view').innerHTML=(tab==='stock'?'<details><summary>Novo medicamento / lote</summary>'+medicineForm()+'</details>':'')+'<div id="panel" class="card"></div><div class="bar">'+field('Pesquisar medicamento ou lote','q',query,'id="q" type="search"')+(tab==='in'?field('Fatura (opcional)','invoice',invoice,'id="invoice" maxlength="80"'):'')+'</div>'+(tab==='in'?invoiceEntryBanner():'')+'<div id="results"></div>';panel();results();}
function results(){const node=$('#results');if(!node)return;let a=data.items.filter(x=>fold(x.name+' '+x.lot).includes(fold(query)));
 if(tab==='alerts'){expiryView();return;}
 if(tab==='in'&&invoicePending)a=data.items.filter(x=>String(x.id)===invoicePending.id);
 if(tab==='stock'){node.innerHTML=table(['Medicamento','Lote','Validade','Stock','Estado'],a.map(x=>[x.name,x.lot,x.expiry||'Por confirmar',x.stock===null?'Por confirmar':x.stock,x.review?'Stock negativo por confirmar':x.status]),tab==='stock'?(i=>btn('Editar','med-edit',a[i].id)+(data.admin&&a[i].stock===0&&!a[i].review?btn('Arquivar','remove',a[i].id,'secondary'):'')):null);return;}
 const out=tab==='out';if(out)a=a.filter(x=>x.stock>0||x.review);
 node.innerHTML=a.length?a.map(x=>{const off=x.review||x.stock===null, why=out&&uncertain.includes(x.status);
 return '<form class="row moveForm" data-key="'+e(x.id)+'"><div class="info"><strong>'+e(x.name)+'</strong><small>Lote: '+e(x.lot)+'</small><small>Validade: '+e(x.expiry||'Por confirmar')+'</small><small class="'+(x.review||why?'bad':'')+'">'+e(x.review?'Stock negativo por confirmar':x.status)+'</small></div><div><strong>'+e(x.stock??'—')+'</strong><small>Stock</small></div><div class="steps"><button type="button" data-step="-1" aria-label="Diminuir quantidade" '+(off?'disabled':'')+'>−</button><input name="qty" aria-label="Quantidade" type="number" value="'+(tab==='in'&&invoicePending?.id===String(x.id)?invoicePending.qty:0)+'" min="1" max="'+(out?Math.max(1,x.stock):1000000)+'" step="1" required '+(off?'disabled':'')+'><button type="button" data-step="1" aria-label="Aumentar quantidade" '+(off?'disabled':'')+'>+</button></div><button '+(off?'disabled':'')+'>Registar</button>'+(why&&!off?'<label class="why">Motivo administrativo<select name="reason" required><option value="">Selecionar</option>'+reasons.map(r=>'<option>'+e(r)+'</option>').join('')+'</select></label>':'')+'</form>';}).join(''):'<p>Não há lotes para esta pesquisa.</p>';}
function medicineForm(x={}){return '<form class="bar medForm" data-key="'+e(x.id)+'">'+field('Medicamento','name',x.name,'required maxlength="180"')+field('Lote','lot',x.lot,'required maxlength="100"')+field('Validade (AAAA-MM-DD ou AAAA-MM)','expiry',x.expiry,'maxlength="10"')+'<button>Guardar medicamento</button></form>';}
function invoiceForm(k='',x=[]){return '<form class="bar invForm" data-key="'+e(k)+'">'+field('Número de fatura','number',x[1],'required maxlength="100"')+field('Data','date',x[0],'required type="date"')+field('Fornecedor','supplier',x[2],'required maxlength="180"')+field('Total (€)','total',x[3],'required inputmode="decimal"')+'<button>Guardar fatura</button></form>';}
function listing(){const kind=tab, a=kind==='move'?data.move:kind==='hist'?data.historic:data.invoices;const heads=kind==='inv'?['Data','Fatura','Fornecedor','Total (€)','Estado']:['Data','Tipo','Medicamento','Lote','Quantidade','Fatura','Nota'];$('#view').innerHTML=(kind==='inv'?'<details><summary>Nova fatura</summary>'+invoiceForm()+'</details>'+invoiceImportPanel():'')+'<div id="panel" class="card"></div>'+table(heads,a,(kind==='inv'||data.admin)?(i=>(kind==='inv'?btn('Editar','inv-edit',i):'')+(data.admin?btn(kind==='move'?'Anular':'Eliminar','remove',data.ids[kind][i],'secondary'):'')):null);panel();}
const isManaged=r=>/^[a-z][a-z0-9._-]{2,31}$/.test(r[0])&&(data.isOwner||r[2]!=='Administrador');
function users(){
 const list=data.users.filter(r=>r[3]!=='Eliminado');
 $('#view').innerHTML='<form id="usersForm" class="bar">'+field('Nome','name','','required maxlength="100"')+field('Utilizador','username','','required minlength="3" maxlength="32" autocapitalize="none" spellcheck="false"')+'<label>Perfil<select name="profile" required><option value="">Escolher perfil</option><option>Veterinário</option>'+(data.isOwner?'<option>Administrador</option>':'')+'</select></label>'+field('PIN (4 algarismos)','pin','',pinAttr+'autocomplete="new-password"')+'<button>Criar utilizador</button></form><div id="panel" class="card"></div>'+table(['Utilizador','Nome','Perfil','Estado'],list,i=>{const r=list[i];if(!isManaged(r))return '<small>Conta protegida</small>';return (r[3]==='Ativo'?btn('Repor PIN','user-reset',r[0],'secondary'):'')+btn('Eliminar utilizador','user-delete',r[0],'danger');});panel();}
function panel(){const p=$('#panel');if(!p||!action)return;const {cmd,key}=action;
 if(cmd==='med-edit'){const x=data.items.find(y=>y.id===key);if(x)p.innerHTML='<h3>Editar medicamento</h3>'+medicineForm(x)+btn('Cancelar','cancel','','secondary');}
 if(cmd==='inv-edit'){const i=Number(key);if(data.invoices[i])p.innerHTML='<h3>Editar fatura</h3>'+invoiceForm(data.ids.inv[i],data.invoices[i])+btn('Cancelar','cancel','','secondary');}
 if(cmd==='remove'&&data.admin)p.innerHTML='<h3>'+(tab==='move'?'Anular movimento':tab==='stock'?'Arquivar lote':'Eliminar registo')+'</h3><form id="removeForm" class="bar" data-key="'+e(key)+'">'+field('Motivo','reason','','required maxlength="250"')+btn('Cancelar','cancel','','secondary')+'<button class="danger">Confirmar</button></form>';
 if((cmd==='user-reset'||cmd==='user-delete')&&data.admin){const r=data.users.find(x=>x[0]===key&&x[3]!=='Eliminado'&&isManaged(x));if(!r)return;
 p.innerHTML=cmd==='user-reset'?'<h3>Repor PIN: '+e(r[1])+'</h3><p>O PIN anterior deixa de funcionar. As sessões anteriores terminam.</p><form id="resetForm" class="bar" data-key="'+e(key)+'">'+field('Novo PIN','pin','',pinAttr+'autocomplete="new-password"')+btn('Cancelar','cancel','','secondary')+'<button>Guardar novo PIN</button></form>':'<h3>Eliminar utilizador: '+e(r[1])+'</h3><p>O acesso será retirado de imediato. O histórico dos movimentos será mantido.</p><form id="deleteUserForm" class="bar" data-key="'+e(key)+'">'+btn('Cancelar','cancel','','secondary')+'<button class="danger">Confirmar eliminação</button></form>';}
}
async function change(op,p,msg,afterSave){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('button:not(:disabled)')];buttons.forEach(b=>b.disabled=true);status('A guardar…');try{const r=await rpc('vetChange',token,op,p);data=r.data;action=null;oldRequest=null;if(afterSave)afterSave();render();status(msg);}catch(err){buttons.forEach(b=>b.disabled=false);status(err.message,true);}finally{busy=false;}}
$('#logout').onclick=()=>{const old=token;login();if(old)rpc('vetPinLogout',old).catch(()=>{});};
$('#nav').onclick=ev=>{
 if(busy)return;
 const more=ev.target.closest('#moreMenu');
 if(more){const open=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(open));$('#extraMenu').classList.toggle('is-open',open);return;}
 const b=ev.target.closest('[data-tab]');
 if(!b)return;
 if(tab!==b.dataset.tab){if(tab==='inv'){invoiceAssist=!!$('#invoiceAssist')?.open;invoiceReadVersion++;}if(invoicePending&&tab==='in'){invoicePending=null;invoice='';}tab=b.dataset.tab;action=null;status('');render();}
 else if($('#moreMenu').getAttribute('aria-expanded')==='true'){$('#moreMenu').setAttribute('aria-expanded','false');$('#extraMenu').classList.remove('is-open');}
 $('#sectionName').focus();
};
$('#view').oninput=ev=>{if(ev.target.id==='q'){query=ev.target.value;results();}if(ev.target.id==='invoice')invoice=ev.target.value;};
$('#view').onclick=ev=>{const b=ev.target.closest('button');if(!b||busy)return;
 if(b.dataset.step){const f=b.form.elements.qty;f.value=Math.min(Number(f.max),Math.max(0,Number(f.value)+Number(b.dataset.step)));return;}
 if(!b.dataset.action)return;
 if(b.dataset.action==='buy-filter'){purchaseOnly=!purchaseOnly;action=null;render();$('#view [data-action="buy-filter"]')?.focus();return;}
 if(b.dataset.action==='back-invoice'){invoicePending=null;invoice='';tab='inv';action=null;render();status('');$('#sectionName').focus();return;}
 action=b.dataset.action==='cancel'?null:{cmd:b.dataset.action,key:b.dataset.key};render();if(action){const p=$('#panel');p?.scrollIntoView({block:'nearest'});p?.querySelector('input,button')?.focus();}};
$('#view').onsubmit=async ev=>{ev.preventDefault();if(busy)return;const f=ev.target,p=Object.fromEntries(new FormData(f)),key=f.dataset.key;
 if(f.id==='loginForm'){busy=true;const b=f.querySelector('button');b.disabled=true;f.elements.pin.value='';status('A validar…');try{token=await rpc('vetPinLogin',p.username,p.pin);data=await rpc('vetRead',token);render();status('');}catch(err){token='';b.disabled=false;status(err.message,true);}finally{busy=false;}return;}
 if(!data)return;
 if(f.id==='minimumForm'){
  const raw=String(p.min??'').trim(), min=raw===''?null:Number(raw);
  if(!data.admin||(min!==null&&(!Number.isSafeInteger(min)||min<0||min>1000000)))return;
  return change('minimum',{key,min},min===null?'Stock mínimo removido.':'Stock mínimo guardado.');
 }
 if(f.id==='invoiceTextForm'||f.id==='invoicePdfForm'||f.classList.contains('invoice-line'))return invoiceWorkSubmit(f,p);
 if(f.id==='usersForm'){f.elements.pin.value='';return change('invite',{...p,action:'create'},'Utilizador criado. Partilha o PIN em privado.');}
 if(f.id==='resetForm'){f.elements.pin.value='';return change('invite',{username:key,pin:p.pin,action:'reset'},'PIN reposto. As sessões anteriores terminaram.');}
 if(f.id==='deleteUserForm')return change('invite',{username:key,action:'delete'},'Utilizador eliminado. O histórico foi preservado.');
 if(f.id==='removeForm')return change('delete',{kind:tab,id:key,reason:p.reason},'Registo retirado. O original foi preservado para auditoria.');
 if(f.classList.contains('medForm'))return change('medicine',{...p,id:key},'Medicamento guardado.');
 if(f.classList.contains('invForm')){const draftForm=!!f.closest('.invoice-review');return change('invoice',{...p,id:key},'Fatura guardada.',draftForm?()=>{if(invoiceDraft)invoiceDraft.header={number:p.number,date:p.date,supplier:p.supplier,total:p.total};}:null);}
 if(f.classList.contains('moveForm')){const qty=Number(p.qty);if(!Number.isSafeInteger(qty)||qty<1)return;const record={type:tab==='in'?'Entrada':'Saída',id:key,qty,invoice:tab==='in'?invoice.trim():'',reason:p.reason||''};const sig=JSON.stringify(record);if(!oldRequest||oldRequest.sig!==sig)oldRequest={sig,token:'MOV-'+crypto.randomUUID()};const prepared=tab==='in'&&invoicePending?.id===String(key)?invoicePending:null;return change('move',{...record,token:oldRequest.token},record.type+' registada.',prepared?()=>{if(invoiceDraft?.rows[prepared.index])invoiceDraft.rows[prepared.index].added=true;invoicePending=null;invoice='';tab='inv';}:null);}
};
(async()=>{const fragment=new URLSearchParams(location.hash.slice(1));const supplied=fragment.get('sessao');if(!supplied||!/^[a-f0-9]{64}$/.test(supplied)){login();return;}history.replaceState(null,'',location.pathname+location.search);try{token=supplied;data=await rpc('vetRead',token);render();status('');}catch(err){login();status(err.message,true);}})();
