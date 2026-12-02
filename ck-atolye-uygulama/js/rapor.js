/* Maliyet, panel, raporlar, menü, ayarlar */
{const A=App,{$,$$,esc,num,f,money,byName,S}=A;
const itemOf=id=>A.get('items',id);

/* ---------- sipariş maliyeti ---------- */
function orderCost(o){const t=A.orderTotals(o),rate=A.settings().rate;t.sub=t.subB;let mat=0,prof=0,hours=0,actual=false,miss=0;
  const mv=S.moves.filter(m=>m.type==='out'&&(m.orderId===o.id||(Array.isArray(m.orders)&&m.orders.includes(o.id))));
  const consumedMat=mv.filter(m=>m.orderId===o.id);
  if(o.consumed&&consumedMat.length){actual=true;for(const m of consumedMat){const pr=num(itemOf(m.itemId)?.price);if(pr>0)mat+=pr*(num(m.qty)||0);else miss++}}
  for(const l of o.lines||[]){const p=A.get('products',l.productId),q=num(l.qty)||0;if(!p)continue;
    if(!actual)for(const b of p.bom||[]){const pr=num(itemOf(b.itemId)?.price);if(pr>0)mat+=pr*q*(num(b.qty)||0);else miss++}
    for(const c of p.cuts||[]){const ppm=A.profPricePerMm(c.profile);if(isFinite(ppm))prof+=ppm*(num(c.l)||0)*(num(c.n)||0)*q;else miss++}
    for(const op of p.ops||[])hours+=q*(num(op.hours)||0)}
  const wos=S.workorders.filter(w=>w.orderId===o.id);if(wos.length)hours=wos.reduce((s,w)=>s+(num(w.hours)||0),0);
  const labor=hours*rate,total=mat+prof+labor,profit=t.sub-total;return {sales:t.sub,mat,prof,labor,hours,total,profit,margin:t.sub>0?profit/t.sub:NaN,actual,miss}}
A.orderCost=orderCost;
A.orderSections.push(o=>{if(o.kind!=='order'||!A.mod('urun'))return '';const c=orderCost(o);if(!(c.total>0)&&!(c.sales>0))return '';
  return `<h3>Maliyet ve kârlılık</h3><div class="res"><div><b>${money(c.sales)}</b><span>satış (KDV hariç)</span></div><div><b>${c.total>0?money(c.total):'—'}</b><span>${c.actual?'maliyet (gerçekleşen malzeme)':'tahmini maliyet'}</span></div>${c.total>0?`<div class="${c.profit>=0?'good':'bad'}"><b>${money(c.profit)}</b><span>kâr · marj %${f(c.margin*100,1)}</span></div>`:''}</div>
  ${c.total>0?`<dl class="kv"><dt>Malzeme</dt><dd>${money(c.mat)}</dd><dt>Profil</dt><dd>${money(c.prof)}</dd><dt>İşçilik</dt><dd>${money(c.labor)} (${f(c.hours,1)} sa)</dd></dl>`:'<p class="hint">Maliyet için ürün reçetesi ve malzeme fiyatları gerekli.</p>'}
  ${c.miss?`<p class="hint">${c.miss} kalemde fiyat eksik; maliyet olduğundan düşük görünebilir.</p>`:''}${!A.settings().rate&&c.hours?'<p class="hint">Saat ücreti girilmemiş (Menü → Ayarlar); işçilik 0 sayıldı.</p>':''}`});

/* ---------- panel ---------- */
A.view('panel',{mount(el){el.innerHTML=`<p class="eyebrow" id="pdate"></p><h1 id="ptitle">Bugün</h1><div id="pbody"></div>`},
 render(){const set=A.settings();$('#ptitle').textContent=set.company||'CK Atölye';$('#pdate').textContent=new Date().toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const open=S.orders.filter(o=>o.kind==='order'&&A.openStatuses.includes(o.status)),late=open.filter(A.isLate),week=open.filter(o=>o.due&&A.daysTo(o.due)>=0&&A.daysTo(o.due)<=7);
  const sm=A.stocks(),crit=S.items.filter(i=>A.isLow(i,sm)),dev=S.workorders.filter(w=>w.status==='devam'),pos=S.purchases.filter(p=>['talep','siparis','kismi'].includes(p.status)),qs=S.orders.filter(o=>o.kind==='quote'&&o.status==='teklif');
  const openSum=open.reduce((s,o)=>s+A.orderTotals(o).subB,0);
  const empty=!S.items.length&&!S.orders.length&&!S.products.length;
  const tile=(v,l,href,cls='')=>`<a href="${href}" class="${cls}" style="text-decoration:none;color:inherit;background:var(--pn);padding:12px 14px;display:block"><b>${v}</b><span>${l}</span></a>`;
  $('#pbody').innerHTML=`${empty?`<div class="card"><h2>Başlarken</h2><ol class="leg" style="list-style:decimal;padding-left:20px"><li><a href="#ayarlar">Ayarlar</a>: firma adı, saat ücreti, operasyon adımları</li><li><a href="#stok">Stok</a>: malzemeler ve profiller (fiyatlarıyla)</li><li><a href="#cari">Cariler</a>: müşteri ve tedarikçiler</li><li><a href="#urun">Ürünler</a>: sık üretilen ürünlerin reçeteleri</li><li><a href="#siparis">Siparişler</a>: ilk teklif ya da sipariş</li></ol></div>`:''}
  <div class="res">${tile(open.length,'açık sipariş · '+money(openSum),'#siparis','main')}${tile(late.length,'geciken sipariş','#siparis',late.length?'bad':'')}${tile(week.length,'7 gün içinde termin','#siparis')}${A.mod('uretim')?tile(dev.length,'devam eden iş','#uretim'):''}${tile(crit.length,'kritik stok','#stok',crit.length?'bad':'')}${A.mod('satinalma')?tile(pos.length,'açık satın alma','#satinalma'):''}</div>
  <div class="acts w" style="margin-bottom:12px"><button class="btn pri" data-act="orderNew">+ Sipariş</button>${A.mod('teklif')?'<button class="btn" data-act="quoteNew">+ Teklif</button>':''}<button class="btn" data-act="moveNew">Giriş / Çıkış</button>${A.mod('metal')?'<a class="btn" href="#metal">Kesim planı</a>':''}</div>
  <h3>Termin sırasına göre açık siparişler</h3>${open.length?`<div class="list">${[...open].sort((a,b)=>(a.due||9e15)-(b.due||9e15)).slice(0,8).map(A.orderRow).join('')}</div>`:'<p class="hint">Açık sipariş yok.</p>'}
  ${dev.length?`<h3>Devam eden işler</h3><div class="list">${dev.slice(0,8).map(w=>{const o=A.get('orders',w.orderId);return `<button class="row" data-act="woDetail" data-id="${esc(w.id)}"><span class="rn"><b>${esc(w.op)} · ${esc(w.orderNo||'')}</b><small>${esc(o?A.partyName(o.partyId):'')}</small></span><span class="rq"><small>${o?A.dueTxt(o):''}</small></span></button>`}).join('')}</div>`:''}
  ${qs.length?`<h3>Cevap bekleyen teklifler (${qs.length})</h3><div class="list">${qs.slice(0,5).map(A.orderRow).join('')}</div>`:''}
  ${crit.length?`<h3>Kritik stok</h3><div class="list">${crit.slice(0,6).map(i=>`<button class="row" data-act="itemDetail" data-id="${esc(i.id)}"><span class="rn"><b>${esc(i.name)}</b><small>kritik seviye ${f(num(i.minQty),2)}</small></span><span class="rq low"><b>${f(sm[i.id]||0,2)}</b><small>${esc(i.unit||'')}</small></span></button>`).join('')}</div><a class="btn wide" href="#ihtiyac">Malzeme ihtiyacı ve satın alma</a>`:''}`},
 always(){const l=S.orders.filter(A.isLate).length,d=S.workorders.filter(w=>w.status==='devam').length;
  const b=(v,n)=>{const a=$(`.tabs a[data-v="${v}"]`);if(!a)return;let i=$('i',a);if(n){if(!i){i=document.createElement('i');a.appendChild(i)}i.textContent=n}else if(i)i.remove()};b('siparis',l);b('uretim',d);
  const ut=$('.tabs a[data-v="uretim"]');if(ut)ut.hidden=!A.mod('uretim');$$('[data-mod]').forEach(e=>e.hidden=!A.mod(e.dataset.mod))}});

/* ---------- raporlar ---------- */
let per=3;
A.view('rapor',{tab:'menu',mount(el){el.innerHTML=`<h1>Raporlar</h1><div class="seg mb" id="rp"><button data-p="1">Bu ay</button><button data-p="3" class="on">Son 3 ay</button><button data-p="12">Son 12 ay</button></div><div id="rbody"></div>`;
  $('#rp').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;per=+b.dataset.p;$$('#rp button').forEach(x=>x.classList.toggle('on',x===b));A.render()})},
 render(){const now=new Date(),from=new Date(now.getFullYear(),now.getMonth()-(per-1),1).getTime();
  const ords=S.orders.filter(o=>o.kind==='order'&&o.status!=='iptal'&&(o.date||0)>=from);
  const sales=ords.reduce((s,o)=>s+A.orderTotals(o).subB,0);
  const shipped=S.orders.filter(o=>o.kind==='order'&&o.due&&['sevk','kapali'].includes(o.status)).map(o=>{const ss=A.shipsOf(o.id);const d=o.at_sevk||(ss.length?ss[ss.length-1].date:null);return {o,d}}).filter(x=>x.d&&x.d>=from);
  const onTime=shipped.filter(x=>A.day0(x.d)<=A.day0(x.o.due)).length;
  const costed=ords.map(o=>({o,c:orderCost(o)})).filter(x=>x.c.total>0&&x.c.sales>0);
  const mSales=costed.reduce((s,x)=>s+x.c.sales,0),mProfit=costed.reduce((s,x)=>s+x.c.profit,0);
  const months=[];for(let i=Math.max(per,6)-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1),e=new Date(now.getFullYear(),now.getMonth()-i+1,1);
    months.push({l:d.toLocaleDateString('tr-TR',{month:'short'}),v:S.orders.filter(o=>o.kind==='order'&&o.status!=='iptal'&&(o.date||0)>=d.getTime()&&(o.date||0)<e.getTime()).reduce((s,o)=>s+A.orderTotals(o).subB,0)})}
  const mx=Math.max(1,...months.map(m=>m.v));
  const cons={};for(const m of S.moves){if(m.type!=='out'||(m.at||0)<from)continue;const it=itemOf(m.itemId);const v=(num(m.qty)||0)*(num(it?.price)||0);const k=m.itemId;const c=cons[k]=cons[k]||{name:it?.name||m.itemName||'—',unit:it?.unit||m.unit||'',q:0,v:0};c.q+=num(m.qty)||0;c.v+=v}
  const top=Object.values(cons).sort((a,b)=>(b.v-a.v)||(b.q-a.q)).slice(0,10),tmx=Math.max(1e-9,...top.map(t=>t.v||t.q));
  const cust={};for(const o of ords){cust[o.partyId]=(cust[o.partyId]||0)+A.orderTotals(o).subB}
  const tc=Object.entries(cust).sort((a,b)=>b[1]-a[1]).slice(0,6),cmx=Math.max(1,...tc.map(x=>x[1]));
  $('#rbody').innerHTML=`<div class="res"><div class="main"><b>${money(sales)}</b><span>sipariş tutarı (KDV hariç) · ${ords.length} sipariş</span></div><div class="${shipped.length&&onTime/shipped.length<.8?'bad':'good'}"><b>${shipped.length?'%'+f(onTime/shipped.length*100,0):'—'}</b><span>termine uyum (${onTime}/${shipped.length} sevk)</span></div><div class="${mProfit<0?'bad':''}"><b>${mSales?'%'+f(mProfit/mSales*100,1):'—'}</b><span>ortalama brüt marj</span></div></div>
  <h3>Aylık sipariş tutarı</h3><div class="card"><div class="cols">${months.map(m=>`<div><em>${m.v?f(m.v/1000,0)+'k':''}</em><i style="height:${(m.v/mx*100).toFixed(1)}%"></i>${esc(m.l)}</div>`).join('')}</div></div>
  <h3>En çok tüketilen malzemeler</h3>${top.length?`<div class="card">${top.map(t=>`<div class="hb"><span class="l">${esc(t.name)}</span><span class="t"><i style="width:${((t.v||t.q)/tmx*100).toFixed(1)}%"></i></span><span class="v">${t.v?money(t.v):f(t.q,2)+' '+esc(t.unit)}</span></div>`).join('')}</div>`:'<p class="hint">Bu dönemde çıkış yok.</p>'}
  <h3>Müşteriler</h3>${tc.length?`<div class="card">${tc.map(([id,v])=>`<div class="hb"><span class="l">${esc(A.partyName(id))}</span><span class="t"><i style="width:${(v/cmx*100).toFixed(1)}%"></i></span><span class="v">${money(v)}</span></div>`).join('')}</div>`:'<p class="hint">Bu dönemde sipariş yok.</p>'}
  <h3>Sipariş kârlılığı</h3>${costed.length?`<div class="tw"><table><thead><tr><th>Sipariş</th><th class="n">Satış</th><th class="n">Maliyet</th><th class="n">Marj</th></tr></thead><tbody>${costed.sort((a,b)=>a.c.margin-b.c.margin).map(x=>`<tr class="${x.c.profit<0?'short':''}"><td><a href="#" data-act="orderDetail" data-id="${esc(x.o.id)}">${esc(x.o.no)}</a> · ${esc(A.partyName(x.o.partyId))}</td><td class="n">${money(x.c.sales)}</td><td class="n">${money(x.c.total)}</td><td class="n">%${f(x.c.margin*100,1)}</td></tr>`).join('')}</tbody></table></div><p class="note">En düşük marjlı siparişler üstte. Maliyet: reçete + malzeme fiyatları + iş emri saatleri × saat ücreti.</p>`:'<p class="hint">Maliyeti hesaplanabilen sipariş yok; ürün reçeteleri ve malzeme fiyatlarını gir.</p>'}`}});

/* ---------- menü ---------- */
A.view('menu',{render(el){const items=[['cari','Cariler','Müşteri ve tedarikçiler'],['urun','Ürünler','Reçete, maliyet, operasyonlar'],['ihtiyac','Malzeme ihtiyacı','Siparişlerin eksikleri'],['satinalma','Satın alma','Talep, sipariş, mal kabul'],['sevk','Sevkiyatlar','İrsaliyeler'],['metal','Metal işleri','Kesim planı, açı, ağırlık'],['hareketler','Stok hareketleri','Giriş / çıkış geçmişi'],['rapor','Raporlar','Satış, marj, tüketim'],['ayarlar','Ayarlar','Firma, saat ücreti, yedek']];
  const need={urun:'urun',ihtiyac:'urun',satinalma:'satinalma',sevk:'sevk',metal:'metal',rapor:'rapor'};
  el.innerHTML=`<h1>Menü</h1><div class="menu">${items.filter(([h])=>!need[h]||A.mod(need[h])).map(([h,b,s])=>`<a class="mi" href="#${h}"><b>${b}</b><span>${s}</span></a>`).join('')}</div>`}});

/* ---------- ayarlar ---------- */
A.view('ayarlar',{tab:'menu',mount(el){el.innerHTML=`<h1>Ayarlar</h1><div id="abody"></div>`},
 render(){if($('#abody').contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;const s=A.settings();
  $('#abody').innerHTML=`<form id="fSet" class="card form" novalidate>${A.fi('company','Firma adı',s.company,{max:80})}
  <div class="g2">${A.fi('rate','İşçilik saat ücreti',s.rate||'',{im:'decimal',unit:A.sym()+'/sa'})}${A.fi('vat','Varsayılan KDV',s.vat,{im:'decimal',unit:'%'})}</div>
  ${A.fs('currency','Para birimi',Object.entries(A.CURS).map(([k,v])=>[k,v+' '+({TRY:'Türk lirası',USD:'ABD doları',EUR:'Euro',GBP:'İngiliz sterlini'}[k])]),s.currency)}
  ${A.fa('ops','Operasyon adımları (her satıra bir tane, sırayla)',s.ops.join('\n'))}
  <div><div class="sub">Kullanılan bölümler</div><p class="hint">Kullanmadığın bölümleri kapat; menüden, panelden ve sipariş ekranından kalkar. Kayıtlar silinmez.</p>
  ${Object.entries(A.MODS).map(([k,l])=>`<label class="chk"><input type="checkbox" name="mod_${k}"${s.modules[k]!==false?' checked':''}> ${l}</label>`).join('')}</div>
  <button class="btn pri w">Kaydet</button></form>
  ${A.docSettingsHtml?A.docSettingsHtml():''}
  <div class="card form"><h3 style="margin-top:0">Görünüm</h3><p class="hint">Bu cihaz için geçerlidir.</p><div class="seg" id="thm">${[['','Otomatik'],['light','Beyaz'],['dark','Siyah']].map(([v,l])=>`<button type="button" data-t="${v}" class="${A.theme()===v?'on':''}">${l}</button>`).join('')}</div></div>
  ${A.sb?`<div class="card form"><h3 style="margin-top:0">Hesabım</h3><p class="hint">${esc(S.email||'')}</p>
  <form id="fMe" class="form" novalidate>${A.fi('name','Görünen adın',(A.get('users',S.uid)||{}).name||'',{max:40,ph:'Örn. Mehmet'})}<button class="btn">Adı kaydet</button></form>
  <form id="fPw" class="form" novalidate><label>Yeni şifre<input name="pw" type="password" autocomplete="new-password" minlength="6"></label><button class="btn">Şifreyi değiştir</button></form>
  <div class="acts"><button class="btn" data-act="signOut">Çıkış yap</button></div></div>
  <div class="card"><h3 style="margin-top:0">Kullanıcılar</h3>${S.users.length?`<div class="list">${S.users.map(u=>`<div class="row" style="cursor:default"><span class="rn"><b>${esc(u.name||u.email)}</b><small>${esc(u.email||'')}${u.lastSeen?' · son giriş '+A.dstr(u.lastSeen):''}</small></span></div>`).join('')}</div>`:''}
  <p class="hint" style="margin-top:8px">Yeni kullanıcıyı Supabase panelinden ekle: Authentication → Users → Add user (e-posta + şifre, “Auto Confirm”). İlk girişte burada görünür.</p></div>`:''}
  <div class="card"><h3 style="margin-top:0">Yedek</h3><p class="hint">Tüm kayıtları JSON metni olarak kopyalar; bir dosyaya yapıştırıp saklayabilirsin. İleride kendi sunucuna taşırken de bu kullanılır.</p><div class="acts"><button class="btn" data-act="backupFile">Yedeği indir (.json)</button><button class="btn" data-act="backup">Kopyala</button><button class="btn w" data-act="restore">Yedekten içe aktar</button></div>
  <p class="note">${S.mode==='cloud'?'Kayıtlar firmanın Supabase veritabanında.':S.mode==='local'?'Kayıtlar şu an yalnızca bu tarayıcıda.':''} ${Object.keys(S).filter(k=>Array.isArray(S[k])).reduce((n,k)=>n+S[k].length,0)} kayıt.</p></div>`;
  $('#fSet').onsubmit=async e=>{e.preventDefault();const F=e.target,r=num(F.rate.value),v=num(F.vat.value);
    const ops=F.ops.value.split('\n').map(x=>x.trim()).filter(Boolean);
    const modules={};for(const k of Object.keys(A.MODS))modules[k]=F['mod_'+k].checked;
    if(await A.upd('settings','main',{company:F.company.value.trim(),rate:isFinite(r)?r:0,vat:isFinite(v)?v:20,currency:F.currency.value,modules,ops:ops.length?ops:A.DEFAULT_OPS,updatedAt:Date.now()})){A.toast('Ayarlar kaydedildi');document.activeElement.blur();A.render()}}
  $('#thm').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;A.theme(b.dataset.t);$$('#thm button').forEach(x=>x.classList.toggle('on',x===b))};
  if(A.docSettingsBind)A.docSettingsBind();
  const fm=$('#fMe');if(fm)fm.onsubmit=async e=>{e.preventDefault();const me=A.get('users',S.uid)||{};if(await A.put('users',S.uid,{...me,id:undefined,email:S.email,name:e.target.name.value.trim()}))A.toast('Kaydedildi')};
  const fp=$('#fPw');if(fp)fp.onsubmit=async e=>{e.preventDefault();const pw=e.target.pw.value;if(pw.length<6)return A.toast('Şifre en az 6 karakter olmalı');const {error}=await A.sb.auth.updateUser({password:pw});A.toast(error?error.message:'Şifre değiştirildi');if(!error)e.target.reset()}}});
const backupObj=()=>{const out={exportedAt:new Date().toISOString()};for(const k of A.COLS)out[k]=S[k];return out};
A.act('backupFile',()=>{const b=new Blob([JSON.stringify(backupObj())],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='ck-atolye-yedek-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)});
A.act('signOut',()=>A.confirmSheet('Çıkış yapılsın mı?','','Çıkış yap',()=>A.signOut(),false));
A.act('restore',()=>{A.openSheet(`<h2>Yedekten içe aktar</h2><p class="hint">Eski uygulamada Menü → Ayarlar → “Tüm verileri kopyala” ile aldığın metni yapıştır ya da .json dosyasını seç. Aynı kimlikli kayıtların üzerine yazılır.</p>
  <form id="fRes" class="form" novalidate><label>Yedek dosyası<input type="file" name="file" accept=".json,application/json"></label><label>ya da metni yapıştır<textarea name="txt" class="ta" placeholder='{"items":[...]...}'></textarea></label><p class="warn" id="rwarn" hidden></p>
  <div class="acts"><button type="button" class="btn" data-act="close">Vazgeç</button><button class="btn pri">İçe aktar</button></div></form>`);
  $('#fRes').onsubmit=async e=>{e.preventDefault();const F=e.target,w=$('#rwarn'),warn=m=>{w.hidden=false;w.textContent=m};let txt=F.txt.value.trim();
    if(F.file.files[0])txt=await F.file.files[0].text();if(!txt)return warn('Dosya seç ya da metni yapıştır.');
    let obj;try{obj=JSON.parse(txt)}catch(x){return warn('Metin okunamadı; yedeğin tamamını yapıştırdığından emin ol.')}
    const b=$('button.pri',F);b.disabled=true;b.textContent='Aktarılıyor…';
    try{const n=await A.importBackup(obj);A.toast(n+' kayıt içe aktarıldı');A.closeSheet()}catch(x){warn('Aktarılamadı: '+(x.message||'bağlantı hatası'));b.disabled=false;b.textContent='İçe aktar'}}});
A.act('backup',()=>{A.copyText(JSON.stringify(backupObj()),'Yedek kopyalandı')});
}
