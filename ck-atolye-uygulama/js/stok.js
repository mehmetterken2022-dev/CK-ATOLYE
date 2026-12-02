/* Stok ve hareketler */
{const A=App,{$,$$,esc,num,f,money,byName,S}=A;
let cat='',mf='all';
const itemOf=id=>A.get('items',id);
const isLow=(i,sm)=>{const mn=num(i.minQty);return isFinite(mn)&&(sm[i.id]||0)<=mn};
A.isLow=isLow;

A.view('stok',{mount(el){el.innerHTML=`<div class="vh"><h1>Stok</h1><button class="btn pri w" data-act="moveNew">Giriş / Çıkış</button></div>
  <div class="sum" id="ssum"></div>
  <div class="bar"><input id="sq" type="search" placeholder="Ara: ad, kod, raf, profil" aria-label="Malzeme ara"></div>
  <div class="chips" id="scats"></div><div id="slist" class="list"></div>
  <div class="acts w"><button class="btn pri" data-act="katalog">+ Hazır profil / sac</button><button class="btn" data-act="itemNew">+ Diğer malzeme</button></div>
  <div class="acts"><a class="btn" href="#hareketler">Tüm hareketler</a><button class="btn" data-act="stockCsv">Stok listesini kopyala</button></div>
  <p class="note" id="slnote" hidden>Veriler şu an yalnızca bu tarayıcıda tutuluyor.</p>`;
  $('#sq').addEventListener('input',()=>A.render());
  $('#scats').addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(!b)return;cat=b.dataset.cat;A.render()})},
 render(){const sm=A.stocks(),q=$('#sq').value.trim().toLocaleLowerCase('tr'),items=[...S.items].sort(byName);
  const crit=items.filter(i=>isLow(i,sm)),t0=A.day0(),today=S.moves.filter(m=>(m.at||0)>=t0).length;
  const val=items.reduce((s,i)=>s+Math.max(0,sm[i.id]||0)*(num(i.price)||0),0);
  $('#ssum').innerHTML=`<div><b>${items.length}</b><span>malzeme</span></div><div class="${crit.length?'bad':''}"><b>${crit.length}</b><span>kritik stok</span></div><div><b>${val?f(val/1000,1)+'k '+A.sym():today}</b><span>${val?'stok değeri':'bugün hareket'}</span></div>`;
  const cats=[...new Set(items.map(i=>i.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
  if(cat&&cat!=='__crit'&&!cats.includes(cat))cat='';
  $('#scats').innerHTML=[['','Tümü'],['__crit','Kritik'],...cats.map(c=>[c,c])].map(([v,l])=>`<button data-cat="${esc(v)}" class="${cat===v?'on':''}">${esc(l)}</button>`).join('');
  let list=cat==='__crit'?crit:cat?items.filter(i=>i.category===cat):items;
  if(q)list=list.filter(i=>[i.name,i.code,i.location,i.category,i.profile].join(' ').toLocaleLowerCase('tr').includes(q));
  const L=$('#slist');$('#slnote').hidden=S.mode!=='local';
  if(S.mode==='loading'&&!items.length){L.innerHTML='<p class="empty">Kayıtlar yükleniyor…</p>';return}
  if(!items.length){L.innerHTML='<div class="empty"><b>Henüz malzeme yok.</b><p>Depodaki ilk kalemi ekle; giriş ve çıkışlar stoğu otomatik günceller.</p></div>';return}
  if(!list.length){L.innerHTML='<p class="empty">Eşleşen malzeme yok.</p>';return}
  L.innerHTML=list.map(i=>{const s=sm[i.id]||0,low=isLow(i,sm);return `<button class="row" data-act="itemDetail" data-id="${esc(i.id)}"><span class="rn"><b>${esc(i.name)}</b><small>${esc([i.code,i.location,i.category].filter(Boolean).join(' · ')||'—')}</small></span><span class="rq ${low?'low':''}"><b>${f(s,3)}</b><small>${esc(i.unit||'adet')}${low?' · kritik':''}</small></span></button>`}).join('')}});

A.view('hareketler',{tab:'stok',mount(el){el.innerHTML=`<div class="vh"><h1>Hareketler</h1><a class="btn sm" href="#stok">← Stok</a></div>
  <div class="bar"><div class="seg" id="mf" style="flex:1"><button data-f="all" class="on">Tümü</button><button data-f="in">Giriş</button><button data-f="out">Çıkış</button></div><button class="btn" data-act="movesCsv">CSV</button></div>
  <input id="mq" class="mb" type="search" placeholder="Malzeme veya açıklama ara" aria-label="Hareket ara"><div id="mlist" class="list"></div>`;
  $('#mf').addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(!b)return;mf=b.dataset.f;$$('#mf button').forEach(x=>x.classList.toggle('on',x===b));A.render()});
  $('#mq').addEventListener('input',()=>A.render())},
 render(){const q=$('#mq').value.trim().toLocaleLowerCase('tr');let ms=[...S.moves].sort((a,b)=>(b.at||0)-(a.at||0));
  if(mf!=='all')ms=ms.filter(m=>m.type===mf);
  if(q)ms=ms.filter(m=>[itemOf(m.itemId)?.name||m.itemName,m.note].join(' ').toLocaleLowerCase('tr').includes(q));
  const L=$('#mlist');if(!ms.length){L.innerHTML='<p class="empty">Hareket yok.</p>';return}
  let out='',day='';
  for(const m of ms.slice(0,300)){const d=new Date(m.at||0),k=d.toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    if(k!==day){day=k;out+=`<h3 class="day">${esc(k)}</h3>`}
    const it=itemOf(m.itemId),who=(m.by&&S.names[m.by])||'';
    out+=`<button class="row" data-act="moveDetail" data-id="${esc(m.id)}"><span class="rn"><b>${esc(it?it.name:(m.itemName||'Silinmiş malzeme'))}</b><small>${esc([d.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'}),m.note,who].filter(Boolean).join(' · '))}</small></span><span class="rq ${m.type==='out'?'out':'in'}"><b>${m.type==='out'?'−':'+'}${f(num(m.qty),3)}</b><small>${esc(it?.unit||m.unit||'')}</small></span></button>`}
  if(ms.length>300)out+='<p class="empty">Son 300 hareket gösteriliyor; aramayla daralt.</p>';L.innerHTML=out}});

function itemForm(id){const it=id?itemOf(id):null,cats=[...new Set(S.items.map(i=>i.category).filter(Boolean))],profs=[...new Set(S.items.map(i=>i.profile).filter(Boolean))];
  const sups=S.parties.filter(p=>p.type!=='customer').sort(byName);
  A.openSheet(`<h2>${it?'Malzemeyi düzenle':'Yeni malzeme'}</h2>${it?'':'<p class="hint">Profil, boru, lama, köşebent ya da sac ise <a href="#" data-act="katalog">kütüphaneden seç</a>; ölçü ve ağırlık hazır gelir.</p>'}<form id="fItem" class="form" novalidate>
  ${A.fi('name','Ad',it?.name,{ph:'Örn. M8 civata, elektrostatik boya',max:80})}
  <div class="g2">${A.fs('unit','Birim',A.UNITS.map(u=>[u,u]),it?.unit||'adet')}${A.fi('price','Birim fiyat',it?.price,{im:'decimal',unit:A.sym()})}</div>
  <div class="g2">${it?'':A.fi('init','Başlangıç stoğu','',{im:'decimal',ph:'0'})}${A.fi('minQty','Kritik seviye',it?.minQty,{im:'decimal',ph:'boş = yok'})}</div>
  <details class="more"${it&&(it.profile||it.code||it.location||it.supplierId)?' open':''}><summary>Diğer bilgiler</summary><div class="form">
  <div class="g2">${A.fi('code','Kod',it?.code,{max:30})}${A.fi('category','Kategori',it?.category,{list:'catl',max:40})}</div>
  <div class="g2">${A.fi('location','Raf / konum',it?.location,{max:40})}${A.fs('supplierId','Tedarikçi',[['','—'],...sups.map(p=>[p.id,p.name])],it?.supplierId)}</div>
  <div class="g2">${A.fi('profile','Profil / kesit',it?.profile,{list:'profl',ph:'Örn. 40x40x2 kutu',max:40})}${A.fi('lengthMm','Profil boyu',it?.lengthMm,{im:'numeric',unit:'mm'})}</div>
  <p class="hint">Profil ve boy dolu kalemler kesim planında stok boyu olarak kullanılır.</p></div></details>
  <datalist id="catl">${cats.map(c=>`<option value="${esc(c)}">`).join('')}</datalist><datalist id="profl">${profs.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
  <p class="warn" id="iwarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri">Kaydet</button></div></form>`);
  $('#fItem').onsubmit=async e=>{e.preventDefault();const F=e.target,name=F.name.value.trim();
    if(!name){const w=$('#iwarn');w.hidden=false;w.textContent='Malzeme adını yaz.';F.name.focus();return}
    const mn=num(F.minQty.value),lm=num(F.lengthMm.value),pr=num(F.price.value);
    const doc={...(it||{}),name,code:F.code.value.trim(),unit:F.unit.value,category:F.category.value.trim(),location:F.location.value.trim(),minQty:isFinite(mn)?mn:null,price:isFinite(pr)?pr:null,supplierId:F.supplierId.value||null,profile:F.profile.value.trim(),lengthMm:lm>0?Math.round(lm):null,createdAt:it?.createdAt||Date.now(),updatedAt:Date.now()};
    delete doc.id;const nid=it?it.id:A.newId();if(!await A.put('items',nid,doc))return;
    const ini=F.init?num(F.init.value):NaN;
    if(!it&&ini>0)await A.put('moves',A.newId(),{itemId:nid,itemName:name,unit:doc.unit,type:'in',qty:ini,note:'Başlangıç stoğu',at:Date.now(),by:S.uid||null});
    A.closeSheet();A.toast(it?'Güncellendi':'Malzeme eklendi')}}

function moveForm(itemId,type){
  if(!S.items.length){A.openSheet(`<h2>Önce malzeme ekle</h2><p>Giriş/çıkış için en az bir malzeme tanımlı olmalı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button><button class="btn pri" data-act="itemNew">Malzeme ekle</button></div>`);return}
  const sm=A.stocks(),items=[...S.items].sort(byName);let t=type||'in',force=false;
  A.openSheet(`<h2>Stok hareketi</h2><form id="fMove" class="form" novalidate>
  <div class="seg big" id="mt"><button type="button" data-t="in" class="${t==='in'?'on':''}">+ Giriş</button><button type="button" data-t="out" class="${t==='out'?'on':''}">− Çıkış</button></div>
  <label>Malzeme<select name="itemId">${items.map(i=>`<option value="${esc(i.id)}" ${i.id===itemId?'selected':''}>${esc(i.name)}${i.code?' ('+esc(i.code)+')':''}</option>`).join('')}</select></label>
  <p class="hint" id="mstock"></p>
  <div class="g2"><label>Miktar<input name="qty" inputmode="decimal" autocomplete="off"></label><label>Tarih<input name="at" type="datetime-local" value="${A.dtl(new Date())}"></label></div>
  <label>Açıklama<input name="note" maxlength="120" placeholder="Tedarikçi, iş emri, makine…" autocomplete="off"></label>
  <p class="warn" id="mwarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri" id="msave">Kaydet</button></div></form>`);
  const F=$('#fMove'),reset=()=>{force=false;$('#mwarn').hidden=true;$('#msave').textContent='Kaydet'};
  const upd=()=>{const it=itemOf(F.itemId.value);$('#mstock').textContent=`Mevcut stok: ${f(sm[F.itemId.value]||0,3)} ${it?.unit||''}`;reset()};
  upd();F.itemId.onchange=upd;F.qty.oninput=reset;
  $('#mt').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;t=b.dataset.t;$$('#mt button').forEach(x=>x.classList.toggle('on',x===b));reset()};
  F.onsubmit=async e=>{e.preventDefault();const q=num(F.qty.value),w=$('#mwarn');
    if(!(q>0)){w.hidden=false;w.textContent='Miktarı gir (0’dan büyük).';F.qty.focus();return}
    const id=F.itemId.value,it=itemOf(id),c=sm[id]||0;if(!it)return;
    if(t==='out'&&q>c&&!force){force=true;w.hidden=false;w.textContent=`Stokta ${f(c,3)} ${it.unit||''} var; bu çıkış stoğu eksiye düşürür. Yine de kaydetmek için tekrar bas.`;$('#msave').textContent='Yine de kaydet';return}
    let at=F.at.value?new Date(F.at.value).getTime():Date.now();if(!isFinite(at))at=Date.now();
    if(await A.put('moves',A.newId(),{itemId:id,itemName:it.name,unit:it.unit||'',type:t,qty:q,note:F.note.value.trim(),at,by:S.uid||null})){A.closeSheet();A.toast(t==='in'?'Giriş kaydedildi':'Çıkış kaydedildi')}};
  setTimeout(()=>F.qty.focus(),260)}

function itemDetail(id){A.openSheet(()=>{const it=itemOf(id);if(!it)return '<p class="empty">Malzeme bulunamadı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';
  const s=A.stocks()[id]||0,mn=num(it.minQty),low=isFinite(mn)&&s<=mn,u=esc(it.unit||'adet');
  const ms=S.moves.filter(m=>m.itemId===id).sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,30);
  const sup=it.supplierId?A.partyName(it.supplierId):'';
  return `<p class="eyebrow">${esc([it.code,it.category].filter(Boolean).join(' · ')||'Malzeme')}</p><h2>${esc(it.name)}</h2>
  <div class="big ${low?'low':''}"><b>${f(s,3)}</b> <span>${u}</span></div>
  <dl class="kv"><dt>Kritik seviye</dt><dd>${isFinite(mn)?f(mn,3)+' '+u:'—'}</dd>${it.location?`<dt>Konum</dt><dd>${esc(it.location)}</dd>`:''}${num(it.price)>0?`<dt>Birim fiyat</dt><dd>${money(num(it.price))}</dd>`:''}${sup?`<dt>Tedarikçi</dt><dd>${esc(sup)}</dd>`:''}${it.profile?`<dt>Profil</dt><dd>${esc(it.profile)} · ${f(num(it.lengthMm),0)} mm</dd>`:''}${num(it.kgPerPc)>0?`<dt>Ağırlık</dt><dd>${f(num(it.kgPerPc),2)} kg / ${u}${num(it.kgPerM)>0?' · '+f(num(it.kgPerM),2)+' kg/m':''} · stokta ${f(Math.max(0,s)*num(it.kgPerPc),1)} kg</dd>`:''}${num(it.pricePerKg)>0?`<dt>Kg fiyatı</dt><dd>${A.money(num(it.pricePerKg))}</dd>`:''}</dl>
  <div class="acts w"><button class="btn in" data-act="moveNew" data-id="${esc(id)}" data-t="in">+ Giriş</button><button class="btn out" data-act="moveNew" data-id="${esc(id)}" data-t="out">− Çıkış</button><button class="btn" data-act="itemEdit" data-id="${esc(id)}">Düzenle</button></div>
  <h3>Son hareketler</h3>${ms.length?'<div class="hist">'+ms.map(m=>`<div class="hr"><span>${esc(new Date(m.at||0).toLocaleString('tr-TR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}))}${m.note?' · '+esc(m.note):''}</span><b class="${m.type==='out'?'out':'in'}">${m.type==='out'?'−':'+'}${f(num(m.qty),3)}</b></div>`).join('')+'</div>':'<p class="hint">Henüz hareket yok.</p>'}
  <button class="link danger w" data-act="itemDel" data-id="${esc(id)}">Malzemeyi sil</button>`})}

function moveDetail(id){A.openSheet(()=>{const m=S.moves.find(x=>x.id===id);if(!m)return '<p class="empty">Hareket silinmiş.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';const it=itemOf(m.itemId);
  return `<p class="eyebrow">${m.type==='out'?'Çıkış':'Giriş'} · ${esc(new Date(m.at||0).toLocaleString('tr-TR'))}</p><h2>${esc(it?it.name:(m.itemName||'Silinmiş malzeme'))}</h2>
  <div class="big"><b class="${m.type==='out'?'out':'in'}">${m.type==='out'?'−':'+'}${f(num(m.qty),3)}</b> <span>${esc(it?.unit||m.unit||'')}</span></div>
  <p class="hint">${esc(m.note||'Açıklama yok')}${m.by&&S.names[m.by]?' · '+esc(S.names[m.by]):''}</p>
  <div class="acts"><button class="btn" data-act="close">Kapat</button>${it?`<button class="btn" data-act="itemDetail" data-id="${esc(it.id)}">Malzemeye git</button>`:''}</div>
  <button class="link danger w" data-act="moveDel" data-id="${esc(id)}">Bu hareketi sil</button>`})}

const csvOf=rows=>rows.map(r=>r.map(c=>{c=String(c??'');return /[;"\n]/.test(c)?'"'+c.replace(/"/g,'""')+'"':c}).join(';')).join('\n');
A.csvOf=csvOf;
A.act('itemNew',()=>itemForm());A.act('itemEdit',id=>itemForm(id));A.act('itemDetail',id=>itemDetail(id));A.act('moveDetail',id=>moveDetail(id));
A.act('moveNew',(id,b)=>moveForm(id,b.dataset.t));
A.act('itemDel',id=>{const it=itemOf(id);A.confirmSheet('Malzeme silinsin mi?',esc(`“${it?.name||''}” listeden kaldırılacak. Geçmiş hareketler kayıtta kalır.`),'Sil',async()=>{const ok=await A.rm('items',id);if(ok)A.toast('Silindi');return ok})});
A.act('moveDel',id=>A.confirmSheet('Hareket silinsin mi?',esc('Silinen kayıt geri gelmez; stok miktarı yeniden hesaplanır.'),'Sil',async()=>{const ok=await A.rm('moves',id);if(ok)A.toast('Hareket silindi');return ok}));
A.act('movesCsv',()=>{const rows=[['Tarih','Tür','Malzeme','Kod','Miktar','Birim','Açıklama']];
  [...S.moves].sort((a,b)=>(a.at||0)-(b.at||0)).forEach(m=>{const it=itemOf(m.itemId);rows.push([new Date(m.at||0).toLocaleString('tr-TR'),m.type==='out'?'Çıkış':'Giriş',it?.name||m.itemName||'',it?.code||'',String(m.qty).replace('.',','),it?.unit||m.unit||'',m.note||''])});
  A.copyText(csvOf(rows),`${rows.length-1} hareket kopyalandı; Excel’e yapıştırabilirsin`)});
A.act('stockCsv',()=>{const sm=A.stocks(),rows=[['Malzeme','Kod','Kategori','Konum','Stok','Birim','Kritik seviye','Birim fiyat']];
  [...S.items].sort(byName).forEach(i=>rows.push([i.name,i.code||'',i.category||'',i.location||'',String(Math.round((sm[i.id]||0)*1000)/1000).replace('.',','),i.unit||'',i.minQty??'',i.price!=null?String(i.price).replace('.',','):'']));
  A.copyText(csvOf(rows),`${rows.length-1} malzeme kopyalandı; Excel’e yapıştırabilirsin`)});
}
