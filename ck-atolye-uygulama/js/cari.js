/* Cariler: müşteri ve tedarikçiler */
{const A=App,{$,$$,esc,num,f,money,byName,S}=A;
const TYPES={customer:'Müşteri',supplier:'Tedarikçi',both:'Müşteri + tedarikçi'};
A.partyTypes=TYPES;
let flt='all';
A.view('cari',{tab:'menu',mount(el){el.innerHTML=`<div class="vh"><h1>Cariler</h1><button class="btn pri w" data-act="partyNew">+ Yeni cari</button></div>
  <div class="seg mb" id="pf"><button data-f="all" class="on">Tümü</button><button data-f="customer">Müşteriler</button><button data-f="supplier">Tedarikçiler</button></div>
  <input id="pq" class="mb" type="search" placeholder="Ara: ad, yetkili, telefon" aria-label="Cari ara"><div id="plist" class="list"></div>`;
  $('#pf').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;flt=b.dataset.f;$$('#pf button').forEach(x=>x.classList.toggle('on',x===b));A.render()});
  $('#pq').addEventListener('input',()=>A.render())},
 render(){const q=$('#pq').value.trim().toLocaleLowerCase('tr');
  let ps=[...S.parties].sort(byName);if(flt!=='all')ps=ps.filter(p=>p.type===flt||p.type==='both');
  if(q)ps=ps.filter(p=>[p.name,p.contact,p.phone,p.email].join(' ').toLocaleLowerCase('tr').includes(q));
  const L=$('#plist');if(!S.parties.length){L.innerHTML='<div class="empty"><b>Henüz cari yok.</b><p>Müşteri ve tedarikçilerini ekle; sipariş ve satın almalarda seçilir.</p></div>';return}
  if(!ps.length){L.innerHTML='<p class="empty">Eşleşen cari yok.</p>';return}
  const open=new Set(['onay','uretim','hazir']);
  L.innerHTML=ps.map(p=>{const no=S.orders.filter(o=>o.partyId===p.id&&o.kind==='order'&&open.has(o.status)).length;
    return `<button class="row" data-act="partyDetail" data-id="${esc(p.id)}"><span class="rn"><b>${esc(p.name)}</b><small>${esc([TYPES[p.type]||'',p.contact,p.phone].filter(Boolean).join(' · '))}</small></span><span class="rq"><b>${no||''}</b><small>${no?'açık sipariş':''}</small></span></button>`}).join('')}});

function partyForm(id,presetType,after){const p=id?A.get('parties',id):null;
  A.openSheet(`<h2>${p?'Cariyi düzenle':'Yeni cari'}</h2><form id="fParty" class="form" novalidate>
  ${A.fi('name','Firma / kişi adı',p?.name,{max:100})}
  ${A.fs('type','Tür',Object.entries(TYPES),p?.type||presetType||'customer')}
  <div class="g2">${A.fi('contact','Yetkili',p?.contact,{max:60})}${A.fi('phone','Telefon',p?.phone,{type:'tel',max:30})}</div>
  ${A.fi('email','E-posta',p?.email,{type:'email',max:80})}
  ${A.fa('address','Adres',p?.address)}
  <div class="g2">${A.fi('taxOffice','Vergi dairesi',p?.taxOffice,{max:60})}${A.fi('taxNo','Vergi no / TCKN',p?.taxNo,{max:20,im:'numeric'})}</div>
  ${A.fa('note','Not',p?.note)}
  <p class="warn" id="pwarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri">Kaydet</button></div></form>`);
  $('#fParty').onsubmit=async e=>{e.preventDefault();const F=e.target,name=F.name.value.trim();
    if(!name){const w=$('#pwarn');w.hidden=false;w.textContent='Adı yaz.';F.name.focus();return}
    const doc={name,type:F.type.value,contact:F.contact.value.trim(),phone:F.phone.value.trim(),email:F.email.value.trim(),address:F.address.value.trim(),taxOffice:F.taxOffice.value.trim(),taxNo:F.taxNo.value.trim(),note:F.note.value.trim()};
    if(p){if(!await A.upd('parties',p.id,doc))return;A.toast('Güncellendi');partyDetail(p.id)}
    else{const nid=await A.add('parties',doc);if(!nid)return;A.toast('Cari eklendi');after?after(nid):partyDetail(nid)}}}
A.partyForm=partyForm;

function partyDetail(id){A.openSheet(()=>{const p=A.get('parties',id);if(!p)return '<p class="empty">Cari bulunamadı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';
  const ords=S.orders.filter(o=>o.partyId===id).sort((a,b)=>(b.date||0)-(a.date||0));
  const pos=S.purchases.filter(o=>o.partyId===id).sort((a,b)=>(b.date||0)-(a.date||0));
  const tot=ords.filter(o=>o.kind==='order'&&o.status!=='iptal').reduce((s,o)=>s+A.orderTotals(o).totalB,0);
  return `<p class="eyebrow">${esc(TYPES[p.type]||'')}</p><h2>${esc(p.name)}</h2>
  <dl class="kv">${p.contact?`<dt>Yetkili</dt><dd>${esc(p.contact)}</dd>`:''}${p.phone?`<dt>Telefon</dt><dd><a href="tel:${esc(p.phone.replace(/[^\d+]/g,''))}">${esc(p.phone)}</a></dd>`:''}${p.email?`<dt>E-posta</dt><dd>${esc(p.email)}</dd>`:''}${p.address?`<dt>Adres</dt><dd>${esc(p.address)}</dd>`:''}${p.taxNo?`<dt>Vergi</dt><dd>${esc([p.taxOffice,p.taxNo].filter(Boolean).join(' / '))}</dd>`:''}${p.note?`<dt>Not</dt><dd>${esc(p.note)}</dd>`:''}${tot?`<dt>Toplam sipariş</dt><dd>${money(tot)}</dd>`:''}</dl>
  <div class="acts w">${p.type!=='supplier'?`<button class="btn pri" data-act="orderNew" data-id="${esc(id)}">+ Sipariş</button><button class="btn" data-act="quoteNew" data-id="${esc(id)}">+ Teklif</button>`:''}${p.type!=='customer'?`<button class="btn" data-act="poNew" data-id="${esc(id)}">+ Satın alma</button>`:''}<button class="btn" data-act="partyEdit" data-id="${esc(id)}">Düzenle</button></div>
  ${ords.length?`<h3>Sipariş ve teklifler</h3><div class="list">${ords.slice(0,30).map(o=>A.orderRow(o)).join('')}</div>`:''}
  ${pos.length?`<h3>Satın almalar</h3><div class="list">${pos.slice(0,30).map(o=>A.poRow?A.poRow(o):'').join('')}</div>`:''}
  <button class="link danger w" data-act="partyDel" data-id="${esc(id)}">Cariyi sil</button>`})}
A.act('partyNew',()=>partyForm(null,flt==='supplier'?'supplier':'customer'));A.act('partyEdit',id=>partyForm(id));A.act('partyDetail',id=>partyDetail(id));
A.act('partyDel',id=>{const p=A.get('parties',id),n=S.orders.filter(o=>o.partyId===id).length+S.purchases.filter(o=>o.partyId===id).length;
  A.confirmSheet('Cari silinsin mi?',esc(`“${p?.name||''}” silinecek.`)+(n?`<p class="warn">Bu cariye bağlı ${n} kayıt var; kayıtlar kalır ama cari adı “—” görünür.</p>`:''),'Sil',async()=>{const ok=await A.rm('parties',id);if(ok)A.toast('Silindi');return ok})});
}
