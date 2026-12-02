/* Ürünler, reçete (BOM) ve malzeme ihtiyacı */
{const A=App,{$,$$,esc,num,f,money,byName,S}=A;
const itemOf=id=>A.get('items',id);

/* ---------- maliyet ---------- */
function profPricePerMm(prof){const its=S.items.filter(i=>i.profile===prof&&num(i.lengthMm)>0&&num(i.price)>0);if(!its.length)return NaN;
  return its.reduce((s,i)=>s+num(i.price)/num(i.lengthMm),0)/its.length}
A.profPricePerMm=profPricePerMm;
function productCost(p){let mat=0,prof=0,hours=0,miss=0;
  for(const b of p.bom||[]){const it=itemOf(b.itemId),pr=num(it?.price);if(pr>0)mat+=pr*(num(b.qty)||0);else miss++}
  for(const c of p.cuts||[]){const ppm=profPricePerMm(c.profile);if(isFinite(ppm))prof+=ppm*(num(c.l)||0)*(num(c.n)||0);else miss++}
  for(const o of p.ops||[])hours+=num(o.hours)||0;
  const labor=hours*A.settings().rate;return {mat,prof,labor,hours,total:mat+prof+labor,miss}}
A.productCost=productCost;

/* ---------- ihtiyaç hesabı ---------- */
function orderNeeds(o){const mats={},cuts={},hours={};let free=0;
  for(const l of o.lines||[]){const p=A.get('products',l.productId),q=num(l.qty)||0;if(!p){free++;continue}
    if(!o.consumed)for(const b of p.bom||[]){if(!b.itemId)continue;mats[b.itemId]=(mats[b.itemId]||0)+q*(num(b.qty)||0)}
    for(const c of p.cuts||[]){if(!c.profile||(o.cutDone||[]).includes(c.profile))continue;const L=Math.round(num(c.l)),n=Math.round(q*(num(c.n)||0));if(!(L>0&&n>0))continue;
      (cuts[c.profile]=cuts[c.profile]||[]).push({l:L,n,t:[o.no,c.tag||p.name].filter(Boolean).join(' ')})}
    for(const op of p.ops||[]){if(!op.op)continue;hours[op.op]=(hours[op.op]||0)+q*(num(op.hours)||0)}}
  return {mats,cuts,hours,free}}
A.orderNeeds=orderNeeds;
const needOrders=()=>S.orders.filter(o=>o.kind==='order'&&['onay','uretim'].includes(o.status)).sort((a,b)=>(a.due||9e15)-(b.due||9e15)||(a.date||0)-(b.date||0));
function profStockMm(prof){const sm=A.stocks();return S.items.filter(i=>i.profile===prof&&num(i.lengthMm)>0).reduce((s,i)=>s+Math.max(0,Math.floor(sm[i.id]||0))*num(i.lengthMm),0)}
/* stok, termini önce gelen siparişe ayrılır */
function allocation(){const sm=A.stocks(),avail={},pavail={},res={};
  for(const o of needOrders()){const n=orderNeeds(o),r={mats:{},profs:{}};
    for(const [id,q] of Object.entries(n.mats)){if(!(id in avail))avail[id]=Math.max(0,sm[id]||0);const a=Math.min(q,avail[id]);avail[id]-=a;r.mats[id]={need:q,alloc:a,short:q-a}}
    for(const [pr,parts] of Object.entries(n.cuts)){const mm=parts.reduce((s,p)=>s+p.l*p.n,0);if(!(pr in pavail))pavail[pr]=profStockMm(pr);const a=Math.min(mm,pavail[pr]);pavail[pr]-=a;r.profs[pr]={need:mm,alloc:a,short:mm-a,parts}}
    res[o.id]=r}
  return res}
A.allocation=allocation;
function incoming(){const m={};for(const po of S.purchases){if(!['siparis','kismi'].includes(po.status))continue;for(const l of po.lines||[]){const r=(num(l.qty)||0)-(num(l.received)||0);if(r>0)m[l.itemId]=(m[l.itemId]||0)+r}}return m}
A.incoming=incoming;
function profShortToItem(prof,shortMm){const its=S.items.filter(i=>i.profile===prof&&num(i.lengthMm)>0).sort((a,b)=>num(b.lengthMm)-num(a.lengthMm));if(!its.length)return null;
  const it=its[0];return {itemId:it.id,qty:Math.ceil(shortMm*1.05/num(it.lengthMm))}}

/* sipariş detayına bölüm: malzeme ihtiyacı */
A.orderSections.push(o=>{if(o.kind!=='order'||!A.mod('urun'))return '';const n=orderNeeds(o),hasProd=(o.lines||[]).some(l=>A.get('products',l.productId));
  if(!hasProd)return `<h3>Malzeme ihtiyacı</h3><p class="hint">Kalemlerde reçeteli ürün seçilmediği için ihtiyaç hesaplanmadı. Ürünler bölümünde reçete tanımlayıp kalemde ürünü seç.</p>`;
  const al=['onay','uretim'].includes(o.status)?(allocation()[o.id]||{mats:{},profs:{}}):null;
  const rows=Object.entries(n.mats).map(([id,q])=>{const it=itemOf(id),a=al?.mats[id];return `<tr class="${a&&a.short>1e-9?'short':''}"><td>${esc(it?.name||'Silinmiş malzeme')}</td><td class="n">${f(q,2)} ${esc(it?.unit||'')}</td><td class="n">${a?f(a.alloc,2):'—'}</td><td class="n">${a&&a.short>1e-9?f(a.short,2):'—'}</td></tr>`});
  const prow=Object.entries(n.cuts).map(([pr,parts])=>{const mm=parts.reduce((s,p)=>s+p.l*p.n,0),a=al?.profs[pr];return `<tr class="${a&&a.short>0?'short':''}"><td>${esc(pr)} <span class="hint">(${parts.reduce((s,p)=>s+p.n,0)} parça)</span></td><td class="n">${f(mm/1000,2)} m</td><td class="n">${a?f(a.alloc/1000,2)+' m':'—'}</td><td class="n">${a&&a.short>0?f(a.short/1000,2)+' m':'—'}</td></tr>`});
  const shortN=al?Object.values(al.mats).filter(x=>x.short>1e-9).length+Object.values(al.profs).filter(x=>x.short>0).length:0;
  const done=(o.cutDone||[]);
  return `<h3>Malzeme ihtiyacı</h3>${rows.length||prow.length?`<div class="tw"><table><thead><tr><th>Malzeme</th><th class="n">Gerekli</th><th class="n">Ayrılan</th><th class="n">Eksik</th></tr></thead><tbody>${rows.join('')}${prow.join('')}</tbody></table></div>`:''}
  ${o.consumed?'<p class="hint">Reçete malzemeleri stoktan düşüldü.</p>':''}${done.length?`<p class="hint">Kesildi: ${esc(done.join(', '))}</p>`:''}
  ${al?'<p class="note">“Ayrılan”, stoğun termini daha yakın siparişlere öncelik verilerek bu siparişe düşen kısmıdır.</p>':''}
  <div class="acts w">${shortN&&A.mod('satinalma')?`<button class="btn" data-act="orderShortPO" data-id="${esc(o.id)}">Eksikler için satın alma talebi</button>`:''}${!o.consumed&&rows.length?`<button class="btn" data-act="orderConsume" data-id="${esc(o.id)}">Malzemeleri stoktan düş</button>`:''}${(A.mod('metal')?Object.keys(n.cuts):[]).map(pr=>`<button class="btn" data-act="orderCut" data-id="${esc(o.id)}" data-p="${esc(pr)}">Kesime gönder: ${esc(pr)}</button>`).join('')}</div>`});

A.act('orderConsume',id=>{const o=A.get('orders',id),n=orderNeeds(o),sm=A.stocks();
  const li=Object.entries(n.mats).map(([iid,q])=>{const it=itemOf(iid);return `<li><b>−${f(q,2)} ${esc(it?.unit||'')}</b> ${esc(it?.name||'')} <span class="hint">(stok ${f(sm[iid]||0,2)} → ${f((sm[iid]||0)-q,2)})</span></li>`});
  A.confirmSheet('Malzemeler stoktan düşülsün mü?',`<ul class="leg">${li.join('')}</ul><p class="hint">Profil parçaları kesim planından düşülür; burada sadece reçetedeki diğer malzemeler var.</p>`,'Stoktan düş',async()=>{
    let ok=true;const now=Date.now();for(const [iid,q] of Object.entries(n.mats)){const it=itemOf(iid);ok=await A.put('moves',A.newId(),{itemId:iid,itemName:it?.name||'',unit:it?.unit||'',type:'out',qty:Math.round(q*1000)/1000,note:'Sipariş '+o.no,orderId:o.id,at:now,by:S.uid||null})&&ok}
    ok=await A.upd('orders',id,{consumed:true})&&ok;A.toast(ok?'Malzemeler stoktan düşüldü':'Bazı kayıtlar yapılamadı');return ok},false)});
A.act('orderCut',(id,b)=>{const o=A.get('orders',id),pr=b.dataset.p,parts=orderNeeds(o).cuts[pr]||[];A.sendToCut(pr,parts,o.no,[o.id])});
A.act('orderShortPO',id=>{const al=allocation()[id];if(!al)return;const rows=[];
  for(const [iid,x] of Object.entries(al.mats))if(x.short>1e-9)rows.push({itemId:iid,qty:Math.ceil(x.short*1000)/1000});
  const missing=[];for(const [pr,x] of Object.entries(al.profs))if(x.short>0){const r=profShortToItem(pr,x.short);r?rows.push(r):missing.push(pr)}
  A.purchaseDraft(rows,A.get('orders',id).no,missing)});

/* ---------- ürün görünümü ---------- */
A.view('urun',{tab:'menu',mount(el){el.innerHTML=`<div class="vh"><h1>Ürünler ve reçeteler</h1><button class="btn pri w" data-act="prodNew">+ Ürün</button></div>
  <input id="uq" class="mb" type="search" placeholder="Ara: ad, kod" aria-label="Ürün ara"><div id="ulist" class="list"></div>
  <p class="note">Reçete: bir adet ürün için gereken malzemeler, profil parçaları ve operasyon süreleri. Siparişte ürünü seçince ihtiyaç ve iş emirleri buradan hesaplanır.</p>`;
  $('#uq').addEventListener('input',()=>A.render())},
 render(){const q=$('#uq').value.trim().toLocaleLowerCase('tr');let ps=[...S.products].sort(byName);
  if(q)ps=ps.filter(p=>[p.name,p.code,p.category].join(' ').toLocaleLowerCase('tr').includes(q));
  const L=$('#ulist');if(!S.products.length){L.innerHTML='<div class="empty"><b>Henüz ürün yok.</b><p>Sık ürettiğin ürünleri reçetesiyle tanımla.</p></div>';return}
  L.innerHTML=ps.length?ps.map(p=>{const c=productCost(p);return `<button class="row" data-act="prodDetail" data-id="${esc(p.id)}"><span class="rn"><b>${esc(p.name)}</b><small>${esc([p.code,`${(p.bom||[]).length} malzeme`,`${(p.cuts||[]).length} profil parçası`,`${(p.ops||[]).length} operasyon`].filter(Boolean).join(' · '))}</small></span><span class="rq"><b>${num(p.price)>0?money(num(p.price)).replace(' '+A.sym(),''):'—'}</b><small>${c.total>0?'maliyet '+money(c.total):'satış fiyatı'}</small></span></button>`}).join(''):'<p class="empty">Eşleşen ürün yok.</p>'}});

function prodForm(id,copyOf){const src=id?A.get('products',id):copyOf?A.get('products',copyOf):null,p=id?src:null;
  const items=[...S.items].sort(byName),set=A.settings();
  const bom=JSON.parse(JSON.stringify(src?.bom||[])),cuts=JSON.parse(JSON.stringify(src?.cuts||[])),ops=JSON.parse(JSON.stringify(src?.ops||[]));
  const bCols=[{k:'itemId',l:'Malzeme',t:'sel',full:true,opts:A.opt(()=>items.map(i=>[i.id,i.name+' ('+(i.unit||'adet')+')']),'— Seç —')},{k:'qty',l:'Miktar / ürün',t:'num'}];
  const cCols=[{k:'profile',l:'Profil',full:true,list:'profl2',ph:'Örn. 40x40x2 kutu'},{k:'l',l:'Uzunluk mm',t:'num'},{k:'n',l:'Adet / ürün',t:'num'},{k:'tag',l:'Etiket',ph:'Dikme'}];
  const oCols=[{k:'op',l:'Operasyon',t:'sel',opts:A.opt(()=>[...new Set([...set.ops,...ops.map(o=>o.op).filter(Boolean)])].map(o=>[o,o]),'— Seç —')},{k:'hours',l:'Saat / ürün',t:'num'}];
  A.openSheet(`<h2>${p?'Ürünü düzenle':copyOf?'Ürünü kopyala':'Yeni ürün'}</h2><form id="fProd" class="form" novalidate>
  ${A.fi('name','Ürün adı',copyOf?(src.name+' (kopya)'):src?.name,{max:100})}
  <div class="g3">${A.fi('code','Kod',copyOf?'':src?.code,{max:30})}${A.fi('unit','Birim',src?.unit||'adet',{list:'unitl2',max:12})}${A.fi('price','Satış fiyatı',src?.price,{im:'decimal',unit:A.sym()})}</div>
  <div><div class="sub">Malzemeler</div>${A.leHtml('pbom',bCols,bom,'Malzeme ekle')}</div>
  <div><div class="sub">Profil parçaları</div>${A.leHtml('pcut',cCols,cuts,'Profil parçası ekle')}</div>
  <div><div class="sub">Operasyonlar</div>${A.leHtml('pops',oCols,ops,'Operasyon ekle')}</div>
  ${A.fa('note','Not / teknik bilgi',src?.note)}
  <datalist id="unitl2">${A.UNITS.map(u=>`<option value="${u}">`).join('')}</datalist><datalist id="profl2">${[...new Set(S.items.map(i=>i.profile).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
  <p class="warn" id="uwarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri">Kaydet</button></div></form>`);
  const F=$('#fProd');
  A.leBind(F,'pbom',bCols,bom,()=>({itemId:'',qty:'1'}));A.leBind(F,'pcut',cCols,cuts,()=>({profile:cuts.at(-1)?.profile||'',l:'',n:'1',tag:''}));A.leBind(F,'pops',oCols,ops,()=>({op:'',hours:''}));
  F.onsubmit=async e=>{e.preventDefault();const name=F.name.value.trim(),w=$('#uwarn');if(!name){w.hidden=false;w.textContent='Ürün adını yaz.';return}
    const pr=num(F.price.value);
    const doc={name,code:F.code.value.trim(),unit:F.unit.value.trim()||'adet',price:isFinite(pr)?pr:null,note:F.note.value.trim(),
      bom:bom.filter(b=>b.itemId&&num(b.qty)>0).map(b=>({itemId:b.itemId,qty:num(b.qty)})),
      cuts:cuts.filter(c=>String(c.profile||'').trim()&&num(c.l)>0&&num(c.n)>0).map(c=>({profile:String(c.profile).trim(),l:Math.round(num(c.l)),n:num(c.n),tag:String(c.tag||'').trim()})),
      ops:ops.filter(o=>o.op).map(o=>({op:o.op,hours:num(o.hours)||0}))};
    if(p){if(!await A.upd('products',p.id,doc))return;A.toast('Güncellendi');prodDetail(p.id)}else{const nid=await A.add('products',doc);if(!nid)return;A.toast('Ürün eklendi');prodDetail(nid)}}}

function prodDetail(id){A.openSheet(()=>{const p=A.get('products',id);if(!p)return '<p class="empty">Ürün bulunamadı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';
  const c=productCost(p),price=num(p.price),sm=A.stocks();
  return `<p class="eyebrow">Ürün${p.code?' · '+esc(p.code):''}</p><h2>${esc(p.name)}</h2>
  <div class="res"><div class="main"><b>${price>0?money(price):'—'}</b><span>satış fiyatı / ${esc(p.unit||'adet')}</span></div><div><b>${c.total>0?money(c.total):'—'}</b><span>tahmini maliyet</span></div>${price>0&&c.total>0?`<div class="${price>c.total?'good':'bad'}"><b>%${f((price-c.total)/price*100,1)}</b><span>brüt marj</span></div>`:''}</div>
  ${c.miss?`<p class="hint">${c.miss} kalemde fiyat yok; maliyet eksik hesaplandı. Malzeme kartlarına birim fiyat gir.</p>`:''}
  <h3>Malzemeler</h3>${(p.bom||[]).length?`<div class="tw"><table><thead><tr><th>Malzeme</th><th class="n">Miktar</th><th class="n">Stok</th></tr></thead><tbody>${p.bom.map(b=>{const it=itemOf(b.itemId);return `<tr><td>${esc(it?.name||'Silinmiş malzeme')}</td><td class="n">${f(num(b.qty),3)} ${esc(it?.unit||'')}</td><td class="n">${f(sm[b.itemId]||0,2)}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="hint">Malzeme yok.</p>'}
  <h3>Profil parçaları</h3>${(p.cuts||[]).length?`<div class="tw"><table><thead><tr><th>Profil</th><th class="n">Uzunluk</th><th class="n">Adet</th><th>Etiket</th></tr></thead><tbody>${p.cuts.map(x=>`<tr><td>${esc(x.profile)}</td><td class="n">${f(num(x.l),0)} mm</td><td class="n">${f(num(x.n),2)}</td><td>${esc(x.tag||'')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="hint">Profil parçası yok.</p>'}
  <h3>Operasyonlar</h3>${(p.ops||[]).length?`<div class="tw"><table><thead><tr><th>Operasyon</th><th class="n">Saat / ürün</th></tr></thead><tbody>${p.ops.map(o=>`<tr><td>${esc(o.op)}</td><td class="n">${f(num(o.hours),2)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Toplam</td><td class="n">${f(c.hours,2)} sa</td></tr></tfoot></table></div>`:'<p class="hint">Operasyon yok; iş emri oluştururken ayarlardaki varsayılan adımlar kullanılır.</p>'}
  ${c.total>0?`<h3>Maliyet kırılımı</h3><dl class="kv"><dt>Malzeme</dt><dd>${money(c.mat)}</dd><dt>Profil</dt><dd>${money(c.prof)}</dd><dt>İşçilik</dt><dd>${money(c.labor)} (${f(c.hours,2)} sa × ${money(A.settings().rate)})</dd></dl>`:''}
  ${p.note?`<p class="hint">${esc(p.note)}</p>`:''}
  ${A.filesSection?A.filesSection('products',p):''}
  <div class="acts w"><button class="btn pri" data-act="prodEdit" data-id="${esc(id)}">Düzenle</button><button class="btn" data-act="prodCopy" data-id="${esc(id)}">Kopyala</button></div>
  <button class="link danger w" data-act="prodDel" data-id="${esc(id)}">Ürünü sil</button>`})}
A.prodDetail=prodDetail;A.act('prodNew',()=>prodForm());A.act('prodEdit',id=>prodForm(id));A.act('prodCopy',id=>prodForm(null,id));A.act('prodDetail',id=>prodDetail(id));
A.act('prodDel',id=>{const p=A.get('products',id);A.confirmSheet('Ürün silinsin mi?',esc(`“${p?.name||''}” ve reçetesi silinecek. Mevcut siparişlerdeki kalemler kalır ama ihtiyaç hesaplanmaz.`),'Sil',async()=>{const ok=await A.rm('products',id);if(ok)A.toast('Silindi');return ok})});

/* ---------- genel malzeme ihtiyacı ---------- */
A.view('ihtiyac',{tab:'menu',mount(el){el.innerHTML=`<h1>Malzeme ihtiyacı</h1><p class="hint mb">Onaylanmış ve üretimdeki siparişlerin reçetelerinden hesaplanır; açık satın almalar “gelecek” olarak sayılır.</p><div id="nbody"></div>`},
 render(){const os=needOrders(),sm=A.stocks(),inc=incoming(),need={},pneed={};
  for(const o of os){const n=orderNeeds(o);for(const [id,q] of Object.entries(n.mats))need[id]=(need[id]||0)+q;
    for(const [pr,parts] of Object.entries(n.cuts)){const x=pneed[pr]=pneed[pr]||{parts:[],orders:new Set()};parts.forEach(p=>x.parts.push(p));x.orders.add(o.id)}}
  const rows=[];
  for(const [id,q] of Object.entries(need)){const it=itemOf(id);if(!it)continue;const net=q-Math.max(0,sm[id]||0)-(inc[id]||0);rows.push({it,q,s:sm[id]||0,i:inc[id]||0,net,crit:false})}
  for(const it of S.items){if(need[it.id]||it.profile)continue;const mn=num(it.minQty);if(!isFinite(mn))continue;const s=sm[it.id]||0,net=mn-s-(inc[it.id]||0);if(s<=mn&&net>0)rows.push({it,q:0,s,i:inc[it.id]||0,net,crit:true})}
  rows.sort((a,b)=>(b.net>0)-(a.net>0)||byName(a.it,b.it));
  const shorts=rows.filter(r=>r.net>1e-9);
  const pro=Object.entries(pneed).map(([pr,x])=>{const mm=x.parts.reduce((s,p)=>s+p.l*p.n,0),st=profStockMm(pr);
    const ls=A.linkedStocks(pr).map(s=>({L:s.L,lim:Infinity,ref:s.item.id}));let est='';
    if(ls.length&&A.cutPlan){const pl=A.cutPlan(ls,3,10,300,x.parts,[]);if(pl&&!pl.err){const per={};pl.bars.forEach(b=>per[b.L]=(per[b.L]||0)+1);est=Object.entries(per).map(([L,n])=>`${n}× ${f(+L,0)}`).join(', ')}}
    return {pr,x,mm,st,est,short:Math.max(0,mm-st)}});
  $('#nbody').innerHTML=`<div class="res"><div class="${os.length?'main':''}"><b>${os.length}</b><span>siparişin ihtiyacı</span></div><div class="${shorts.length?'bad':''}"><b>${shorts.length}</b><span>eksik malzeme</span></div><div><b>${pro.filter(p=>p.short>0).length}</b><span>eksik profil</span></div></div>
  <h3>Malzemeler</h3>${rows.length?`<div class="list">${rows.map(r=>{const sh=r.net>1e-9,u=esc(r.it.unit||'');return `<label class="nrow">${sh?`<input type="checkbox" class="nsel" data-id="${esc(r.it.id)}" data-q="${Math.ceil(r.net*1000)/1000}" checked>`:'<span style="width:22px;flex:none"></span>'}<span class="rn" style="flex:1"><b>${esc(r.it.name)}${r.crit?' <span class="st iptal">kritik</span>':''}</b><small>${r.q?'gerekli '+f(r.q,2)+' · ':''}stok ${f(r.s,2)}${r.i?' · gelecek '+f(r.i,2):''} · ${esc(r.it.supplierId?A.partyName(r.it.supplierId):'tedarikçi yok')}</small></span><span class="rq ${sh?'low':''}"><b>${sh?f(r.net,2):'✓'}</b><small>${sh?u+' eksik':'yeterli'}</small></span></label>`}).join('')}</div>
    ${shorts.length?`<div class="acts w"><button class="btn pri" id="npo">Seçilenler için satın alma talebi</button></div>`:''}`:'<p class="hint">Reçeteden gelen ihtiyaç ya da kritik seviyenin altında malzeme yok.</p>'}
  <h3>Profiller</h3>${pro.length?`<div class="list">${pro.map(p=>`<div class="row" style="cursor:default;flex-wrap:wrap"><span class="rn"><b>${esc(p.pr)}</b><small>${f(p.mm/1000,2)} m gerekli · stokta ${f(p.st/1000,2)} m${p.est?' · tahmini '+esc(p.est)+' mm boy':''}</small><small>${esc([...p.x.orders].map(id=>A.get('orders',id)?.no).join(', '))}</small></span><span class="acts w" style="margin:0"><button class="btn sm" data-act="needCut" data-p="${esc(p.pr)}">Kesime gönder</button>${p.short>0?`<button class="btn sm" data-act="needProfPO" data-p="${esc(p.pr)}" data-mm="${p.short}">Eksik ${f(p.short/1000,1)} m: talep</button>`:''}</span></div>`).join('')}</div>`:'<p class="hint">Kesilecek profil parçası yok.</p>'}`;
  const b=$('#npo');if(b)b.onclick=()=>{const sel=$$('.nsel:checked').map(c=>({itemId:c.dataset.id,qty:num(c.dataset.q)}));if(!sel.length)return A.toast('Malzeme seç');A.purchaseDraft(sel,'')}}});
A.act('needCut',(_,b)=>{const pr=b.dataset.p,parts=[],ids=[];for(const o of needOrders()){const c=orderNeeds(o).cuts[pr];if(c&&c.length){parts.push(...c);ids.push(o.id)}}
  A.sendToCut(pr,parts,ids.map(id=>A.get('orders',id).no).join(', '),ids)});
A.act('needProfPO',(_,b)=>{const r=profShortToItem(b.dataset.p,num(b.dataset.mm));if(!r)return A.toast('Bu profil için stok kartı yok');A.purchaseDraft([r],'')});
}
