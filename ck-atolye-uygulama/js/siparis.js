/* Teklif ve siparişler */
{const A=App,{$,$$,esc,num,f,money,byName,S}=A;
const ST={teklif:'Teklif',red:'Reddedildi',onay:'Onaylandı',uretim:'Üretimde',hazir:'Hazır',sevk:'Sevk edildi',kapali:'Kapandı',iptal:'İptal'};
const FLOW=['onay','uretim','hazir','sevk','kapali'];const OPEN=['onay','uretim','hazir'];
A.orderStatus=ST;A.orderFlow=FLOW;A.openStatuses=OPEN;A.orderSections=[];
const stc=s=>`<span class="st ${s}">${esc(ST[s]||s)}</span>`;A.stc=stc;
function orderTotals(o){const lines=Array.isArray(o.lines)?o.lines:[];let sub=0;
  const rows=lines.map(l=>{const q=num(l.qty)||0,p=num(l.price)||0,d=num(l.disc)||0,net=q*p*(1-d/100);sub+=net;return {...l,q,p,d,net}});
  const vat=isFinite(num(o.vat))?num(o.vat):A.settings().vat,v=sub*vat/100,cur=o.currency||A.baseCur(),fx=A.fxOf(o);return {rows,sub,vat,v,total:sub+v,cur,fx,subB:sub*fx,totalB:(sub+v)*fx}}
A.orderTotals=orderTotals;
const isLate=o=>o.kind==='order'&&OPEN.includes(o.status)&&o.due&&A.daysTo(o.due)<0;A.isLate=isLate;
function dueTxt(o){if(!o.due)return 'termin yok';const d=A.daysTo(o.due);if(o.kind!=='order'||!OPEN.includes(o.status))return A.dstr(o.due);
  return d<0?`<span class="late">${-d} gün gecikti</span>`:d===0?'<span class="late">bugün</span>':`${d} gün kaldı`}
A.dueTxt=dueTxt;
const sumLine=o=>{const ls=(o.lines||[]).filter(l=>l.name);return ls.length?ls.slice(0,2).map(l=>`${f(num(l.qty),2)}× ${l.name}`).join(', ')+(ls.length>2?` +${ls.length-2}`:''):'kalem yok'};
A.orderRow=o=>`<button class="row" data-act="orderDetail" data-id="${esc(o.id)}"><span class="rn"><b>${esc(o.no||'')} · ${esc(A.partyName(o.partyId))}</b><small>${esc(sumLine(o))}</small><small>${dueTxt(o)}</small></span><span class="rq"><b>${(t=>t.cur===A.baseCur()?money(t.total).replace(' '+A.sym(),''):money(t.total,t.cur))(orderTotals(o))}</b><small>${stc(o.status)}</small></span></button>`;

let kind='order',sf='open';
A.view('siparis',{mount(el){el.innerHTML=`<div class="vh"><h1>Siparişler</h1><div class="acts w" style="margin:0;flex:none"><button class="btn pri" data-act="orderNew">+ Sipariş</button></div></div>
  <div class="seg mb" id="ok"><button data-k="order" class="on">Siparişler</button><button data-k="quote" data-mod="teklif">Teklifler</button></div>
  <div class="chips" id="ochips"></div><input id="oq" class="mb" type="search" placeholder="Ara: no, cari, ürün" aria-label="Sipariş ara"><div id="olist" class="list"></div>
  <button class="btn ghost wide w" data-act="quoteNew" data-mod="teklif">+ Yeni teklif</button>`;
  $('#ok').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;kind=b.dataset.k;sf=kind==='order'?'open':'teklif';$$('#ok button').forEach(x=>x.classList.toggle('on',x===b));A.render()});
  $('#ochips').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;sf=b.dataset.s;A.render()});
  $('#oq').addEventListener('input',()=>A.render())},
 render(){if(!A.mod('teklif')&&kind==='quote'){kind='order';sf='open';$$('#ok button').forEach(x=>x.classList.toggle('on',x.dataset.k==='order'))}const q=$('#oq').value.trim().toLocaleLowerCase('tr');const all=S.orders.filter(o=>o.kind===kind);
  const chips=kind==='order'?[['open','Açık'],['late','Geciken'],...FLOW.map(s=>[s,ST[s]]),['iptal','İptal'],['all','Tümü']]:[['teklif','Bekleyen'],['red','Reddedilen'],['all','Tümü']];
  const cnt=s=>s==='all'?all.length:s==='open'?all.filter(o=>OPEN.includes(o.status)).length:s==='late'?all.filter(isLate).length:all.filter(o=>o.status===s).length;
  $('#ochips').innerHTML=chips.map(([v,l])=>`<button data-s="${v}" class="${sf===v?'on':''}">${l} ${cnt(v)||''}</button>`).join('');
  let os=sf==='all'?all:sf==='open'?all.filter(o=>OPEN.includes(o.status)):sf==='late'?all.filter(isLate):all.filter(o=>o.status===sf);
  if(q)os=os.filter(o=>[o.no,A.partyName(o.partyId),...(o.lines||[]).map(l=>l.name),o.note].join(' ').toLocaleLowerCase('tr').includes(q));
  const openish=['open','late','onay','uretim','hazir','teklif'].includes(sf);
  os.sort((a,b)=>openish?((a.due||9e15)-(b.due||9e15)):((b.date||0)-(a.date||0)));
  const L=$('#olist');
  if(!all.length){L.innerHTML=`<div class="empty"><b>Henüz ${kind==='order'?'sipariş':'teklif'} yok.</b><p>${kind==='order'?'Gelen siparişi kaydet; termin, üretim ve sevkiyat buradan takip edilir.':'Teklif hazırla, onaylanınca tek tuşla siparişe çevir.'}</p></div>`;return}
  L.innerHTML=os.length?os.map(A.orderRow).join(''):'<p class="empty">Bu filtrede kayıt yok.</p>'}});

/* ---------- form ---------- */
function orderForm(id,k,partyId){const o=id?A.get('orders',id):null,isQ=(o?o.kind:k)==='quote',set=A.settings();
  const custs=S.parties.filter(p=>p.type!=='supplier').sort(byName),prods=[...S.products].sort(byName);
  const lines=o?JSON.parse(JSON.stringify(o.lines||[])):[{productId:'',name:'',qty:'1',unit:'adet',price:'',disc:''}];
  const cols=[{k:'productId',l:'Ürün',t:'sel',full:true,opts:A.opt(()=>prods.map(p=>[p.id,p.name+(p.code?' ('+p.code+')':'')]),'— Serbest kalem —'),
      pick:r=>{const p=A.get('products',r.productId);if(p){r.name=p.name;r.unit=p.unit||'adet';if(num(p.price)>0){const F=$('#fOrd'),fx=F&&F.currency.value!==A.baseCur()?num(F.fx.value):1;r.price=String(fx>0?Math.round(num(p.price)/fx*100)/100:p.price)}}return true}},
    {k:'name',l:'Açıklama',full:true,ph:'Ürün / iş tanımı'},{k:'qty',l:'Miktar',t:'num'},{k:'unit',l:'Birim',list:'unitl'},{k:'price',l:'Birim fiyat',t:'num'},{k:'disc',l:'İsk. %',t:'num'}];
  A.openSheet(`<h2>${o?(isQ?'Teklifi':'Siparişi')+' düzenle':(isQ?'Yeni teklif':'Yeni sipariş')}</h2><form id="fOrd" class="form" novalidate>
  ${A.fs('partyId','Müşteri',[['','— Seç —'],...custs.map(p=>[p.id,p.name]),['__new','+ Yeni müşteri…']],o?.partyId||partyId||'')}
  <div id="newp" hidden>${A.fi('newParty','Yeni müşteri adı','',{max:100})}</div>
  <div class="g2">${A.fi('due',isQ?'Geçerlilik':'Termin',A.dIn(isQ?o?.validUntil:o?.due),{type:'date'})}${A.fs('currency','Para birimi',Object.entries(A.CURS).map(([k,v])=>[k,v+' '+k]),o?.currency||A.baseCur())}</div>
  <div id="fxrow" hidden><div class="g2">${A.fi('fx','Kur','',{im:'decimal'})}<label>&nbsp;<button type="button" class="btn" id="fxget">TCMB kurunu al</button></label></div><p class="hint" id="fxinfo"></p></div>
  <div><div class="sub">Kalemler</div>${A.leHtml('olines',cols,lines,'Kalem ekle')}<datalist id="unitl">${A.UNITS.map(u=>`<option value="${u}">`).join('')}</datalist></div>
  <p class="hint">Toplam (KDV dahil): <b id="otot"></b></p>
  ${A.fa('note','Not',o?.note,isQ?'Ödeme, teslim, geçerlilik koşulları…':'Teslim yeri, özel istekler…')}
  <details class="more"><summary>Ayrıntılar: tarih, KDV, referans${isQ?'':', öncelik'}</summary><div class="form">
  <div class="g2">${A.fi('date','Tarih',A.dIn(o?.date||Date.now()),{type:'date'})}${A.fi('vat','KDV',o?.vat??set.vat,{im:'decimal',unit:'%'})}</div>
  ${isQ?A.fi('due2','İstenen termin (ops.)',A.dIn(o?.due),{type:'date'}):A.fs('priority','Öncelik',[['normal','Normal'],['acil','Acil']],o?.priority||'normal')}
  ${A.fi('ref','Müşteri sipariş / referans no',o?.ref,{max:40})}</div></details>
  <p class="warn" id="owarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri">Kaydet</button></div></form>`);
  const F=$('#fOrd');
  const tot=()=>{const t=orderTotals({lines,vat:num(F.vat.value),currency:F.currency.value,fx:num(F.fx.value)});$('#otot').textContent=money(t.total,t.cur)+(t.cur!==A.baseCur()?' ≈ '+money(t.totalB):'')};
  const fxUi=async(auto)=>{const c=F.currency.value,b=A.baseCur(),fo=c!==b;$('#fxrow').hidden=!fo;if(!fo){tot();return}
    $('#fxrow label').firstChild.textContent=`Kur: 1 ${A.CURS[c]} = ? ${A.CURS[b]}`;if(auto&&num(F.fx.value)>0){tot();return}
    $('#fxinfo').textContent='Kur alınıyor…';try{const r=await A.fetchRate(c,b);F.fx.value=String(Math.round(r.rate*10000)/10000);$('#fxinfo').textContent=`${r.src==='TCMB'?'TCMB gösterge kuru':'Referans kur'} · ${r.date}. İstersen elle değiştir.`}catch(e){$('#fxinfo').textContent='Kur alınamadı (internet?). Elle yaz.'}tot()};
  if(o&&o.currency&&o.currency!==A.baseCur())F.fx.value=String(o.fx||'');F.currency.onchange=()=>{F.fx.value='';fxUi(false)};F.fx.oninput=tot;$('#fxget').onclick=()=>fxUi(false);fxUi(true);
  A.leBind(F,'olines',cols,lines,()=>({productId:'',name:'',qty:'1',unit:'adet',price:'',disc:''}),tot);tot();F.vat.oninput=tot;
  F.partyId.onchange=()=>{$('#newp').hidden=F.partyId.value!=='__new';if(F.partyId.value==='__new')F.newParty.focus()};
  F.onsubmit=async e=>{e.preventDefault();const w=$('#owarn'),warn=m=>{w.hidden=false;w.textContent=m};
    let pid=F.partyId.value;if(!pid)return warn('Müşteri seç.');
    if(pid==='__new'){const nm=F.newParty.value.trim();if(!nm)return warn('Yeni müşteri adını yaz.');pid=await A.add('parties',{name:nm,type:'customer'});if(!pid)return}
    const ls=lines.filter(l=>String(l.name||'').trim()||l.productId).map(l=>({productId:l.productId||'',name:String(l.name||A.get('products',l.productId)?.name||'').trim(),qty:num(l.qty)||0,unit:String(l.unit||'adet').trim(),price:num(l.price)||0,disc:num(l.disc)||0}));
    if(!ls.length)return warn('En az bir kalem ekle.');if(ls.some(l=>!(l.qty>0)))return warn('Kalem miktarları 0’dan büyük olmalı.');
    const cur=F.currency.value,fxv=cur===A.baseCur()?1:num(F.fx.value);if(!(fxv>0))return warn('Kuru gir ya da “TCMB kurunu al”a bas.');
    const base={partyId:pid,currency:cur,fx:fxv,date:A.dOut(F.date.value)||Date.now(),lines:ls,vat:isFinite(num(F.vat.value))?num(F.vat.value):set.vat,note:F.note.value.trim(),ref:F.ref.value.trim()};
    if(isQ){base.validUntil=A.dOut(F.due.value);base.due=A.dOut(F.due2.value)}else{base.due=A.dOut(F.due.value);base.priority=F.priority.value}
    if(o){if(!await A.upd('orders',o.id,base))return;A.toast('Güncellendi');orderDetail(o.id)}
    else{const nid=await A.add('orders',{...base,kind:isQ?'quote':'order',status:isQ?'teklif':'onay',no:A.nextNo(isQ?'T':'S','orders')});if(!nid)return;A.toast(isQ?'Teklif kaydedildi':'Sipariş kaydedildi');orderDetail(nid)}}}

/* ---------- detay ---------- */
function linesTable(o){const t=orderTotals(o),m=x=>money(x,t.cur);
  return `<div class="tw"><table><thead><tr><th>Kalem</th><th class="n">Miktar</th><th class="n">Fiyat</th><th class="n">Tutar</th></tr></thead><tbody>${t.rows.map(r=>`<tr><td>${esc(r.name)}${r.d?` <span class="hint">−%${f(r.d,1)}</span>`:''}</td><td class="n">${f(r.q,2)} ${esc(r.unit||'')}</td><td class="n">${m(r.p)}</td><td class="n">${m(r.net)}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="3">Ara toplam</td><td class="n">${m(t.sub)}</td></tr><tr><td colspan="3">KDV %${f(t.vat,1)}</td><td class="n">${m(t.v)}</td></tr><tr><td colspan="3">Genel toplam</td><td class="n">${m(t.total)}</td></tr>${t.cur!==A.baseCur()?`<tr><td colspan="3" class="hint">Karşılığı (1 ${A.CURS[t.cur]} = ${f(t.fx,4)} ${A.sym()})</td><td class="n hint">${money(t.totalB)}</td></tr>`:''}</tfoot></table></div>`}
function orderDetail(id){A.openSheet(()=>{const o=A.get('orders',id);if(!o)return '<p class="empty">Kayıt bulunamadı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';
  const isQ=o.kind==='quote',i=FLOW.indexOf(o.status),next=!isQ&&i>=0&&i<FLOW.length-1?FLOW[i+1]:null;
  let acts='';
  if(isQ)acts=o.status==='teklif'?`<button class="btn pri" data-act="quoteConvert" data-id="${esc(id)}">Siparişe dönüştür</button><button class="btn" data-act="docOrder" data-id="${esc(id)}">PDF / Yazdır</button><button class="btn" data-act="quoteText" data-id="${esc(id)}">Teklif metnini kopyala</button><button class="btn" data-act="orderEdit" data-id="${esc(id)}">Düzenle</button><button class="btn" data-act="quoteReject" data-id="${esc(id)}">Reddedildi</button>`
    :`<button class="btn" data-act="docOrder" data-id="${esc(id)}">PDF / Yazdır</button><button class="btn" data-act="quoteText" data-id="${esc(id)}">Teklif metnini kopyala</button><button class="btn" data-act="quoteReopen" data-id="${esc(id)}">Teklife geri al</button>`;
  else{const shipMod=A.mod('sevk');if(next&&(next!=='sevk'||!shipMod))acts+=`<button class="btn pri" data-act="orderStep" data-id="${esc(id)}" data-s="${next}">→ ${esc(ST[next])}</button>`;
    if(next==='sevk'&&shipMod)acts+=`<button class="btn pri" data-act="shipNew" data-id="${esc(id)}">Sevk et</button>`;
    acts+=`<button class="btn" data-act="docOrder" data-id="${esc(id)}">Sipariş onayı PDF</button><button class="btn" data-act="orderEdit" data-id="${esc(id)}">Düzenle</button><button class="btn" data-act="orderStatus" data-id="${esc(id)}">Durumu değiştir</button>`}
  const secs=isQ?'':A.orderSections.map(fn=>fn(o)).join('');
  return `<p class="eyebrow">${isQ?'Teklif':'Sipariş'} ${esc(o.no||'')} ${stc(o.status)}${o.priority==='acil'?' <span class="st iptal">Acil</span>':''}</p>
  <h2><a href="#" data-act="partyDetail" data-id="${esc(o.partyId)}" style="color:inherit">${esc(A.partyName(o.partyId))}</a></h2>
  ${!isQ?`<div class="steps">${FLOW.map((s,j)=>`<span class="${j<i?'done':j===i?'cur':''}">${ST[s]}</span>`).join('')}</div>`:''}
  <dl class="kv"><dt>Tarih</dt><dd>${A.dstr(o.date)}</dd>${isQ?`<dt>Geçerlilik</dt><dd>${A.dstr(o.validUntil)}</dd>`:''}<dt>Termin</dt><dd>${o.due?A.dstr(o.due)+' · '+dueTxt(o):'—'}</dd>${o.ref?`<dt>Referans</dt><dd>${esc(o.ref)}</dd>`:''}${o.quoteNo?`<dt>Teklif</dt><dd>${esc(o.quoteNo)}</dd>`:''}${o.note?`<dt>Not</dt><dd>${esc(o.note)}</dd>`:''}</dl>
  <div class="acts w">${acts}</div>
  <h3>Kalemler</h3>${linesTable(o)}
  ${A.filesSection?A.filesSection('orders',o):''}
  ${secs}
  <button class="link danger w" data-act="orderDel" data-id="${esc(id)}">${isQ?'Teklifi':'Siparişi'} sil</button>`})}
A.orderDetail=orderDetail;

function quoteText(o){const t=orderTotals(o),money_=x=>money(x,t.cur),set=A.settings(),p=A.get('parties',o.partyId);
  return [`${o.kind==='quote'?'TEKLİF':'SİPARİŞ ONAYI'} ${o.no}${set.company?' — '+set.company:''}`,`Tarih: ${A.dstr(o.date)}${o.validUntil?` · Geçerlilik: ${A.dstr(o.validUntil)}`:''}${o.due?` · Termin: ${A.dstr(o.due)}`:''}`,'',`Sayın ${p?.contact||p?.name||''},`,'',
    ...t.rows.map((r,i)=>`${i+1}) ${r.name} — ${f(r.q,2)} ${r.unit||''} × ${money_(r.p)}${r.d?` (−%${f(r.d,1)})`:''} = ${money_(r.net)}`),'',
    `Ara toplam: ${money_(t.sub)}`,`KDV %${f(t.vat,1)}: ${money_(t.v)}`,`Genel toplam: ${money_(t.total)}`,...(o.note?['',o.note]:[])].join('\n')}

A.act('orderNew',id=>orderForm(null,'order',id));A.act('quoteNew',id=>orderForm(null,'quote',id));A.act('orderEdit',id=>orderForm(id));A.act('orderDetail',id=>orderDetail(id));
A.act('quoteText',id=>A.copyText(quoteText(A.get('orders',id)),'Metin kopyalandı; e-posta veya mesaja yapıştır'));
A.act('quoteConvert',id=>{const o=A.get('orders',id);A.confirmSheet('Siparişe dönüştürülsün mü?',esc(`${o.no} onaylanmış sipariş olarak kaydedilecek; yeni sipariş numarası verilir.`),'Dönüştür',async()=>{
  const ok=await A.upd('orders',id,{kind:'order',status:'onay',quoteNo:o.no,no:A.nextNo('S','orders'),convertedAt:Date.now()});if(ok){A.toast('Sipariş oluşturuldu');orderDetail(id)}return ok},false)});
A.act('quoteReject',async id=>{if(await A.upd('orders',id,{status:'red'}))A.toast('Reddedildi olarak işaretlendi')});
A.act('quoteReopen',async id=>{if(await A.upd('orders',id,{status:'teklif'}))A.toast('Teklif yeniden açıldı')});
A.act('orderStep',async(id,b)=>{const s=b.dataset.s;if(s==='uretim'&&A.ensureWOs&&A.mod('uretim'))await A.ensureWOs(id);if(await A.upd('orders',id,{status:s,['at_'+s]:Date.now()}))A.toast(ST[s])});
A.act('orderStatus',id=>{const o=A.get('orders',id);A.openSheet(`<h2>Durumu değiştir</h2><p class="hint">${esc(o.no)} için durumu elle düzelt.</p><div class="list">${[...FLOW,'iptal'].map(s=>`<button class="row" data-act="orderSet" data-id="${esc(id)}" data-s="${s}"><span class="rn"><b>${ST[s]}</b></span><span class="rq">${o.status===s?'✓':''}</span></button>`).join('')}</div><div class="acts"><button class="btn" data-act="orderDetail" data-id="${esc(id)}">Geri</button></div>`)});
A.act('orderSet',async(id,b)=>{if(await A.upd('orders',id,{status:b.dataset.s,['at_'+b.dataset.s]:Date.now()})){A.toast(ST[b.dataset.s]);orderDetail(id)}});
A.act('orderDel',id=>{const o=A.get('orders',id),wos=S.workorders.filter(w=>w.orderId===id);
  A.confirmSheet('Silinsin mi?',esc(`${o.no} kalıcı olarak silinecek.`)+(wos.length?`<p class="hint">Bağlı ${wos.length} iş emri de silinir.</p>`:'')+'<p class="hint">İptal edip saklamak istersen “Durumu değiştir → İptal” kullan.</p>','Sil',async()=>{
    for(const w of wos)await A.rm('workorders',w.id);const ok=await A.rm('orders',id);if(ok)A.toast('Silindi');return ok})});
}
