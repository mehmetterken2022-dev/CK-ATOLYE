/* Satın alma: talep → tedarikçi siparişi → mal kabul */
{const A=App,{$,$$,esc,num,f,money,byName,S}=A;
const PS={talep:'Talep',siparis:'Sipariş verildi',kismi:'Kısmi teslim',kapali:'Teslim alındı',iptal:'İptal'};
const OPEN=['talep','siparis','kismi'];
const itemOf=id=>A.get('items',id);
const poTotal=o=>(o.lines||[]).reduce((s,l)=>s+(num(l.qty)||0)*(num(l.price)||0),0);
A.poRow=o=>{const ls=o.lines||[],rec=ls.length&&ls.every(l=>(num(l.received)||0)>=(num(l.qty)||0));
  return `<button class="row" data-act="poDetail" data-id="${esc(o.id)}"><span class="rn"><b>${esc(o.no)} · ${esc(o.partyId?A.partyName(o.partyId):'Tedarikçi seçilmedi')}</b><small>${esc(ls.slice(0,2).map(l=>`${f(num(l.qty),2)} ${itemOf(l.itemId)?.name||''}`).join(', ')+(ls.length>2?` +${ls.length-2}`:''))}</small><small>${o.due?'Beklenen: '+A.dstr(o.due)+(OPEN.includes(o.status)&&A.daysTo(o.due)<0?' · <span class="late">gecikti</span>':''):''}</small></span><span class="rq"><b>${poTotal(o)?money(poTotal(o)).replace(' '+A.sym(),''):'—'}</b><small><span class="st ${o.status}">${PS[o.status]||o.status}</span></small></span></button>`};

/* ihtiyaçtan taslak talep: tedarikçiye göre gruplar */
A.purchaseDraft=(rows,orderNo,missing)=>{const m={};for(const r of rows){if(!(r.qty>0))continue;m[r.itemId]=(m[r.itemId]||0)+r.qty}
  const groups={};for(const [id,q] of Object.entries(m)){const it=itemOf(id);const k=it?.supplierId||'';(groups[k]=groups[k]||[]).push({itemId:id,qty:Math.round(q*1000)/1000,price:num(it?.price)||0,received:0})}
  const gs=Object.entries(groups);if(!gs.length){A.toast(missing&&missing.length?'Eksik profiller için stok kartı yok: '+missing.join(', '):'Talep edilecek malzeme yok');return}
  A.confirmSheet('Satın alma talebi oluşturulsun mu?',gs.map(([k,ls])=>`<p><b>${esc(k?A.partyName(k):'Tedarikçi seçilmemiş')}</b></p><ul class="leg">${ls.map(l=>{const it=itemOf(l.itemId);return `<li>${f(l.qty,2)} ${esc(it?.unit||'')} · ${esc(it?.name||'')}</li>`}).join('')}</ul>`).join('')+(missing&&missing.length?`<p class="warn">Stok kartı olmayan profiller atlandı: ${esc(missing.join(', '))}</p>`:'')+'<p class="hint">Talepler “Satın alma” bölümünde; tedarikçiye sipariş verdiğinde durumunu güncelle.</p>','Oluştur',async()=>{
    let n=0,start=+A.nextNo('SA','purchases').split('-')[1];for(const [k,ls] of gs){const id=await A.add('purchases',{no:'SA-'+String(start+n).padStart(4,'0'),partyId:k||'',status:'talep',date:Date.now(),due:null,lines:ls,note:orderNo?'Sipariş '+orderNo+' için':'',orderNo:orderNo||''});if(id)n++}
    A.toast(`${n} satın alma talebi oluşturuldu`);A.closeSheet();A.go('satinalma');return true},false)};

let sf='open';
A.view('satinalma',{tab:'menu',mount(el){el.innerHTML=`<div class="vh"><h1>Satın alma</h1><button class="btn pri w" data-act="poNew">+ Yeni</button></div>
  <a class="btn wide mb" href="#ihtiyac" style="margin-top:0">Malzeme ihtiyacını gör</a>
  <div class="chips" id="pochips"></div><input id="poq" class="mb" type="search" placeholder="Ara: no, tedarikçi, malzeme" aria-label="Satın alma ara"><div id="polist" class="list"></div>`;
  $('#pochips').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;sf=b.dataset.s;A.render()});$('#poq').addEventListener('input',()=>A.render())},
 render(){const q=$('#poq').value.trim().toLocaleLowerCase('tr'),all=S.purchases;
  const ch=[['open','Açık'],...Object.entries(PS),['all','Tümü']],cnt=s=>s==='all'?all.length:s==='open'?all.filter(o=>OPEN.includes(o.status)).length:all.filter(o=>o.status===s).length;
  $('#pochips').innerHTML=ch.map(([v,l])=>`<button data-s="${v}" class="${sf===v?'on':''}">${l} ${cnt(v)||''}</button>`).join('');
  let os=sf==='all'?all:sf==='open'?all.filter(o=>OPEN.includes(o.status)):all.filter(o=>o.status===sf);
  if(q)os=os.filter(o=>[o.no,A.partyName(o.partyId),...(o.lines||[]).map(l=>itemOf(l.itemId)?.name)].join(' ').toLocaleLowerCase('tr').includes(q));
  os=[...os].sort((a,b)=>(b.date||0)-(a.date||0));
  $('#polist').innerHTML=!all.length?'<div class="empty"><b>Henüz satın alma yok.</b><p>Malzeme ihtiyacından otomatik talep oluşturabilir ya da elle ekleyebilirsin.</p></div>':os.length?os.map(A.poRow).join(''):'<p class="empty">Bu filtrede kayıt yok.</p>'}});

function poForm(id,partyId){const o=id?A.get('purchases',id):null,sups=S.parties.filter(p=>p.type!=='customer').sort(byName),items=[...S.items].sort(byName);
  const lines=o?JSON.parse(JSON.stringify(o.lines||[])):[{itemId:'',qty:'',price:'',received:0}];
  const cols=[{k:'itemId',l:'Malzeme',t:'sel',full:true,opts:A.opt(()=>items.map(i=>[i.id,i.name+' ('+(i.unit||'adet')+')']),'— Seç —'),pick:r=>{const it=itemOf(r.itemId);if(it&&num(it.price)>0&&!num(r.price))r.price=String(it.price);return true}},{k:'qty',l:'Miktar',t:'num'},{k:'price',l:'Birim fiyat '+A.sym(),t:'num'}];
  A.openSheet(`<h2>${o?'Satın almayı düzenle':'Yeni satın alma'}</h2><form id="fPo" class="form" novalidate>
  ${A.fs('partyId','Tedarikçi',[['','— Seç —'],...sups.map(p=>[p.id,p.name]),['__new','+ Yeni tedarikçi…']],o?.partyId||partyId||'')}
  <div id="newsp" hidden>${A.fi('newParty','Yeni tedarikçi adı','',{max:100})}</div>
  <div class="g2">${A.fi('date','Tarih',A.dIn(o?.date||Date.now()),{type:'date'})}${A.fi('due','Beklenen teslim',A.dIn(o?.due),{type:'date'})}</div>
  <div><div class="sub">Kalemler</div>${A.leHtml('polines',cols,lines,'Kalem ekle')}</div>
  ${A.fa('note','Not',o?.note)}<p class="warn" id="powarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri">Kaydet</button></div></form>`);
  const F=$('#fPo');A.leBind(F,'polines',cols,lines,()=>({itemId:'',qty:'',price:'',received:0}));
  F.partyId.onchange=()=>{$('#newsp').hidden=F.partyId.value!=='__new'};
  F.onsubmit=async e=>{e.preventDefault();const w=$('#powarn'),warn=m=>{w.hidden=false;w.textContent=m};
    let pid=F.partyId.value;if(pid==='__new'){const nm=F.newParty.value.trim();if(!nm)return warn('Tedarikçi adını yaz.');pid=await A.add('parties',{name:nm,type:'supplier'});if(!pid)return}
    const ls=lines.filter(l=>l.itemId&&num(l.qty)>0).map(l=>({itemId:l.itemId,qty:num(l.qty),price:num(l.price)||0,received:num(l.received)||0}));if(!ls.length)return warn('En az bir kalem ekle (malzeme ve miktar).');
    const base={partyId:pid||'',date:A.dOut(F.date.value)||Date.now(),due:A.dOut(F.due.value),lines:ls,note:F.note.value.trim()};
    if(o){if(!await A.upd('purchases',o.id,base))return;A.toast('Güncellendi');poDetail(o.id)}else{const nid=await A.add('purchases',{...base,no:A.nextNo('SA','purchases'),status:'talep'});if(!nid)return;A.toast('Kaydedildi');poDetail(nid)}}}

function poDetail(id){A.openSheet(()=>{const o=A.get('purchases',id);if(!o)return '<p class="empty">Kayıt bulunamadı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';
  const tot=poTotal(o);let acts='';
  if(o.status==='talep')acts+=`<button class="btn pri" data-act="poOrdered" data-id="${esc(id)}">Sipariş verildi</button>`;
  if(['siparis','kismi','talep'].includes(o.status))acts+=`<button class="btn ${o.status==='talep'?'':'pri'}" data-act="poReceive" data-id="${esc(id)}">Mal kabul</button>`;
  acts+=`<button class="btn" data-act="docPo" data-id="${esc(id)}">PDF / Yazdır</button>`;
  acts+=`<button class="btn" data-act="poText" data-id="${esc(id)}">Sipariş metnini kopyala</button>`;
  if(OPEN.includes(o.status))acts+=`<button class="btn" data-act="poEdit" data-id="${esc(id)}">Düzenle</button>`;
  return `<p class="eyebrow">Satın alma ${esc(o.no)} <span class="st ${o.status}">${PS[o.status]}</span></p><h2>${o.partyId?`<a href="#" data-act="partyDetail" data-id="${esc(o.partyId)}" style="color:inherit">${esc(A.partyName(o.partyId))}</a>`:'Tedarikçi seçilmedi'}</h2>
  <dl class="kv"><dt>Tarih</dt><dd>${A.dstr(o.date)}</dd><dt>Beklenen</dt><dd>${o.due?A.dstr(o.due):'—'}</dd>${o.note?`<dt>Not</dt><dd>${esc(o.note)}</dd>`:''}</dl>
  <div class="acts w">${acts}</div>
  <h3>Kalemler</h3><div class="tw"><table><thead><tr><th>Malzeme</th><th class="n">Sipariş</th><th class="n">Gelen</th><th class="n">Tutar</th></tr></thead><tbody>${(o.lines||[]).map(l=>{const it=itemOf(l.itemId),q=num(l.qty)||0,r=num(l.received)||0;return `<tr class="${r<q&&o.status!=='talep'?'':''}"><td>${esc(it?.name||'Silinmiş malzeme')}</td><td class="n">${f(q,2)} ${esc(it?.unit||'')}</td><td class="n">${r?f(r,2):'—'}</td><td class="n">${num(l.price)?money(q*num(l.price)):'—'}</td></tr>`}).join('')}</tbody>${tot?`<tfoot><tr><td colspan="3">Toplam (KDV hariç)</td><td class="n">${money(tot)}</td></tr></tfoot>`:''}</table></div>
  ${OPEN.includes(o.status)?`<button class="link w" data-act="poCancel" data-id="${esc(id)}">İptal et</button>`:''}
  <button class="link danger w" data-act="poDel" data-id="${esc(id)}" style="display:block">Kaydı sil</button>`})}

function receiveForm(id){const o=A.get('purchases',id);const ls=o.lines||[];
  A.openSheet(`<h2>Mal kabul · ${esc(o.no)}</h2><p class="hint">Gelen miktarları gir; stoğa giriş olarak kaydedilir.</p><form id="fRec" class="form" novalidate>
  ${ls.map((l,i)=>{const it=itemOf(l.itemId),rem=Math.max(0,(num(l.qty)||0)-(num(l.received)||0));return `<label>${esc(it?.name||'Silinmiş malzeme')} <span class="hint">(kalan ${f(rem,2)} ${esc(it?.unit||'')})</span><span class="in-u"><input name="r${i}" inputmode="decimal" value="${rem?Math.round(rem*1000)/1000:''}" autocomplete="off"><i>${esc(it?.unit||'')}</i></span></label>`}).join('')}
  <label class="chk"><input type="checkbox" name="upPrice" checked> Birim fiyatları malzeme kartlarına işle</label>
  <div class="acts"><button type="button" class="btn" data-act="poDetail" data-id="${esc(id)}">Vazgeç</button><button class="btn pri">Stoğa al</button></div></form>`);
  $('#fRec').onsubmit=async e=>{e.preventDefault();const F=e.target,now=Date.now(),nl=JSON.parse(JSON.stringify(ls));let ok=true,n=0;
    for(let i=0;i<nl.length;i++){const q=num(F['r'+i].value);if(!(q>0))continue;const it=itemOf(nl[i].itemId);if(!it)continue;
      ok=await A.put('moves',A.newId(),{itemId:it.id,itemName:it.name,unit:it.unit||'',type:'in',qty:q,note:`Satın alma ${o.no}${o.partyId?' · '+A.partyName(o.partyId):''}`,purchaseId:id,at:now,by:S.uid||null})&&ok;
      nl[i].received=(num(nl[i].received)||0)+q;n++;
      if(F.upPrice.checked&&num(nl[i].price)>0&&num(nl[i].price)!==num(it.price))ok=await A.upd('items',it.id,{price:num(nl[i].price)})&&ok}
    if(!n){A.toast('Miktar girilmedi');return}
    const all=nl.every(l=>(num(l.received)||0)>=(num(l.qty)||0)-1e-9);
    ok=await A.upd('purchases',id,{lines:nl,status:all?'kapali':'kismi',receivedAt:now})&&ok;A.toast(ok?(all?'Tamamı teslim alındı':'Kısmi teslim kaydedildi'):'Bazı kayıtlar yapılamadı');poDetail(id)}}
function poText(o){const set=A.settings();return [`SATIN ALMA SİPARİŞİ ${o.no}${set.company?' — '+set.company:''}`,`Tarih: ${A.dstr(o.date)}${o.due?' · İstenen teslim: '+A.dstr(o.due):''}`,'',
  ...(o.lines||[]).map((l,i)=>{const it=itemOf(l.itemId);return `${i+1}) ${it?.name||''}${it?.code?' ('+it.code+')':''} — ${f(num(l.qty),2)} ${it?.unit||''}${num(l.price)?' × '+money(num(l.price)):''}`}),...(o.note?['',o.note]:[])].join('\n')}
A.act('poNew',id=>poForm(null,id));A.act('poEdit',id=>poForm(id));A.act('poDetail',id=>poDetail(id));A.act('poReceive',id=>receiveForm(id));
A.act('poOrdered',async id=>{if(await A.upd('purchases',id,{status:'siparis',orderedAt:Date.now()}))A.toast('Sipariş verildi')});
A.act('poText',id=>A.copyText(poText(A.get('purchases',id)),'Sipariş metni kopyalandı'));
A.act('poCancel',async id=>{if(await A.upd('purchases',id,{status:'iptal'}))A.toast('İptal edildi')});
A.act('poDel',id=>A.confirmSheet('Satın alma silinsin mi?',esc('Kayıt silinir; yapılmış stok girişleri hareketlerde kalır.'),'Sil',async()=>{const ok=await A.rm('purchases',id);if(ok)A.toast('Silindi');return ok}));
}
