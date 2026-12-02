/* Yazdırılabilir belgeler: teklif / sipariş onayı, sevk listesi, satın alma siparişi. iPhone'da Yazdır → Paylaş → PDF olarak kaydet. */
{const A=App,{$,$$,esc,num,f,S}=A;
const co=()=>{const s=A.get('settings','main')||{};return {name:s.company||'',addr:s.coAddress||'',phone:s.coPhone||'',email:s.coEmail||'',web:s.coWeb||'',taxOffice:s.coTaxOffice||'',taxNo:s.coTaxNo||'',iban:s.coIban||'',logo:s.coLogo||'',terms:s.quoteTerms||''}};
const nl=t=>esc(t||'').replace(/\n/g,'<br>');
function head(title,meta){const c=co();
  return `<header class="dh"><div class="dco">${c.logo?`<img src="${esc(c.logo)}" alt="">`:''}<div><b>${esc(c.name||'Firma adı (Ayarlar → Firma bilgileri)')}</b><small>${nl(c.addr)}</small><small>${esc([c.phone,c.email,c.web].filter(Boolean).join(' · '))}</small>${c.taxNo?`<small>${esc([c.taxOffice,c.taxNo].filter(Boolean).join(' V.D. · '))}</small>`:''}</div></div>
  <div class="dmeta"><h1>${esc(title)}</h1><dl>${meta.filter(m=>m[1]).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></header>`}
function toBlock(label,p,extra){return `<section class="dto"><small>${esc(label)}</small><b>${esc(p?.name||'—')}</b>${p?.contact?`<div>${esc(p.contact)}</div>`:''}${p?.address?`<div>${nl(p.address)}</div>`:''}<div>${esc([p?.phone,p?.email].filter(Boolean).join(' · '))}</div>${p?.taxNo?`<div>${esc([p.taxOffice,p.taxNo].filter(Boolean).join(' V.D. · '))}</div>`:''}${extra||''}</section>`}
function show(title,html){let el=$('#pv');if(!el){el=document.createElement('div');el.id='pv';document.body.appendChild(el)}
  el.innerHTML=`<div class="pvbar"><button class="btn" id="pvclose">Kapat</button><span class="hint">${esc(title)}</span><button class="btn pri" id="pvprint">Yazdır / PDF</button></div><div class="doc">${html}</div><p class="pvnote">iPhone'da: Yazdır → sağ üstteki paylaş simgesi → “Dosyalara Kaydet” ile PDF olur. Bilgisayarda: hedef olarak “PDF olarak kaydet” seç.</p>`;
  el.hidden=false;document.body.classList.add('locked');document.title=title;
  $('#pvclose').onclick=()=>{el.hidden=true;document.body.classList.remove('locked');document.title='CK Atölye'};
  $('#pvprint').onclick=()=>{try{window.print()}catch(e){A.toast('Bu cihazda yazdırma açılamadı')}}}

function orderDoc(id){const o=A.get('orders',id);if(!o)return;const t=A.orderTotals(o),m=x=>A.money(x,t.cur),p=A.get('parties',o.partyId),isQ=o.kind==='quote',c=co();
  const anyDisc=t.rows.some(r=>r.d);
  const html=head(isQ?'TEKLİF':'SİPARİŞ ONAYI',[['No',o.no],['Tarih',A.dstr(o.date)],[isQ?'Geçerlilik':'Termin',isQ?(o.validUntil?A.dstr(o.validUntil):''):(o.due?A.dstr(o.due):'')],...(isQ&&o.due?[['İstenen termin',A.dstr(o.due)]]:[]),['Referans',o.ref||''],['Para birimi',t.cur!==A.baseCur()?t.cur:'']])
   +toBlock('Sayın',p)
   +`<table class="dt"><thead><tr><th>#</th><th>Açıklama</th><th class="n">Miktar</th><th class="n">Birim fiyat</th>${anyDisc?'<th class="n">İsk.</th>':''}<th class="n">Tutar</th></tr></thead><tbody>${t.rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r.name)}</td><td class="n">${f(r.q,2)} ${esc(r.unit||'')}</td><td class="n">${m(r.p)}</td>${anyDisc?`<td class="n">${r.d?'%'+f(r.d,1):''}</td>`:''}<td class="n">${m(r.net)}</td></tr>`).join('')}</tbody></table>
   <div class="dtot"><dl><dt>Ara toplam</dt><dd>${m(t.sub)}</dd><dt>KDV %${f(t.vat,1)}</dt><dd>${m(t.v)}</dd><dt class="g">Genel toplam</dt><dd class="g">${m(t.total)}</dd></dl></div>
   ${t.cur!==A.baseCur()?`<p class="dsmall">Kur: 1 ${esc(t.cur)} = ${f(t.fx,4)} ${esc(A.baseCur())}</p>`:''}
   ${o.note||(isQ&&c.terms)?`<section class="dnote">${o.note?`<p>${nl(o.note)}</p>`:''}${isQ&&c.terms?`<p><b>Teklif şartları</b><br>${nl(c.terms)}</p>`:''}</section>`:''}
   <footer class="dfoot">${c.iban?`<div><small>IBAN</small><b>${esc(c.iban)}</b></div>`:'<div></div>'}<div class="sig"><small>${esc(c.name||'Firma')}</small><span>Kaşe / İmza</span></div>${isQ?'':`<div class="sig"><small>${esc(p?.name||'Müşteri')}</small><span>Onay / İmza</span></div>`}</footer>`;
  show(`${isQ?'Teklif':'Sipariş onayı'} ${o.no}`,html)}
function shipDoc(id){const s=A.get('shipments',id);if(!s)return;const o=A.get('orders',s.orderId),p=A.get('parties',s.partyId);
  const html=head('SEVK LİSTESİ',[['No',s.no],['Sevk tarihi',A.dstr(s.date)],['Sipariş',o?.no||''],['Referans',o?.ref||'']])+toBlock('Alıcı',p,s.note?`<div><b>Not:</b> ${esc(s.note)}</div>`:'')
   +`<table class="dt"><thead><tr><th>#</th><th>Açıklama</th><th class="n">Miktar</th></tr></thead><tbody>${(s.lines||[]).map((l,i)=>`<tr><td>${i+1}</td><td>${esc(l.name)}</td><td class="n">${f(num(l.qty),2)} ${esc(l.unit||'')}</td></tr>`).join('')}</tbody></table>
   <footer class="dfoot"><div class="sig"><small>Teslim eden</small><span>Ad soyad / İmza</span></div><div class="sig"><small>Teslim alan</small><span>Ad soyad / İmza</span></div></footer>
   <p class="dsmall">Bu belge bilgi amaçlı sevk listesidir; yasal irsaliye (e-irsaliye ya da matbu irsaliye) yerine geçmez.</p>`;
  show('Sevk listesi '+s.no,html)}
function poDoc(id){const o=A.get('purchases',id);if(!o)return;const p=A.get('parties',o.partyId),it=x=>A.get('items',x);let tot=0;
  const rows=(o.lines||[]).map((l,i)=>{const t=(num(l.qty)||0)*(num(l.price)||0);tot+=t;const m=it(l.itemId);return `<tr><td>${i+1}</td><td>${esc(m?.name||'')}${m?.code?` <small>(${esc(m.code)})</small>`:''}</td><td class="n">${f(num(l.qty),2)} ${esc(m?.unit||'')}</td><td class="n">${num(l.price)?A.money(num(l.price)):''}</td><td class="n">${t?A.money(t):''}</td></tr>`}).join('');
  const html=head('SATIN ALMA SİPARİŞİ',[['No',o.no],['Tarih',A.dstr(o.date)],['İstenen teslim',o.due?A.dstr(o.due):'']])+toBlock('Tedarikçi',p)
   +`<table class="dt"><thead><tr><th>#</th><th>Malzeme</th><th class="n">Miktar</th><th class="n">Birim fiyat</th><th class="n">Tutar</th></tr></thead><tbody>${rows}</tbody></table>
   ${tot?`<div class="dtot"><dl><dt class="g">Toplam (KDV hariç)</dt><dd class="g">${A.money(tot)}</dd></dl></div>`:''}${o.note?`<section class="dnote"><p>${nl(o.note)}</p></section>`:''}
   <footer class="dfoot"><div></div><div class="sig"><small>${esc(co().name||'Firma')}</small><span>Kaşe / İmza</span></div></footer>`;
  show('Satın alma '+o.no,html)}
A.act('docOrder',orderDoc);A.act('docShip',shipDoc);A.act('docPo',poDoc);

/* ayarlar: firma bilgileri kartı */
A.docSettingsHtml=()=>{const c=co();return `<form id="fCo" class="card form" novalidate><h3 style="margin-top:0">Firma bilgileri</h3><p class="hint">Teklif, sipariş onayı, sevk listesi ve satın alma belgelerinin üstünde görünür.</p>
  <div class="logo-row">${c.logo?`<img src="${esc(c.logo)}" alt="Logo" id="logoimg">`:'<span class="hint">Logo yok</span>'}<label class="btn sm">Logo seç<input type="file" accept="image/*" id="logoin" hidden></label>${c.logo?'<button type="button" class="btn sm" id="logodel">Kaldır</button>':''}</div>
  ${A.fa('coAddress','Adres',c.addr)}
  <div class="g2">${A.fi('coPhone','Telefon',c.phone,{type:'tel',max:30})}${A.fi('coEmail','E-posta',c.email,{type:'email',max:80})}</div>
  <div class="g2">${A.fi('coTaxOffice','Vergi dairesi',c.taxOffice,{max:60})}${A.fi('coTaxNo','Vergi no',c.taxNo,{max:20,im:'numeric'})}</div>
  <div class="g2">${A.fi('coWeb','Web',c.web,{max:80})}${A.fi('coIban','IBAN',c.iban,{max:40})}</div>
  ${A.fa('quoteTerms','Teklif şartları (her teklifin altına)',c.terms,'Örn. Fiyatlara KDV dahil değildir. Teslim: siparişten 15 iş günü sonra. Ödeme: %50 peşin.')}
  <button class="btn pri w">Firma bilgilerini kaydet</button></form>`};
A.docSettingsBind=()=>{const F=$('#fCo');if(!F)return;let logo=co().logo;
  const save=async patch=>{if(await A.upd('settings','main',patch))A.toast('Kaydedildi')};
  F.onsubmit=e=>{e.preventDefault();save({coAddress:F.coAddress.value.trim(),coPhone:F.coPhone.value.trim(),coEmail:F.coEmail.value.trim(),coTaxOffice:F.coTaxOffice.value.trim(),coTaxNo:F.coTaxNo.value.trim(),coWeb:F.coWeb.value.trim(),coIban:F.coIban.value.trim(),quoteTerms:F.quoteTerms.value.trim()})};
  const d=$('#logodel');if(d)d.onclick=()=>save({coLogo:''});
  $('#logoin').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{logo=await A.shrinkImage(file,600,240,'logo');save({coLogo:logo})}catch(x){A.toast('Logo okunamadı')}}};

/* görsel küçültme (logo ve ek fotoğraflar) */
A.shrinkImage=(file,maxW,maxH,kind)=>new Promise((res,rej)=>{const u=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const k=Math.min(1,maxW/img.width,maxH/img.height),w=Math.round(img.width*k),h=Math.round(img.height*k),cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');
    const png=kind==='logo'&&/png|svg/.test(file.type);if(!png){g.fillStyle='#fff';g.fillRect(0,0,w,h)}g.drawImage(img,0,0,w,h);URL.revokeObjectURL(u);
    if(kind==='logo')res(cv.toDataURL(png?'image/png':'image/jpeg',.85));else cv.toBlob(b=>b?res(b):rej(new Error('blob')),'image/jpeg',.82)};
  img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('img'))};img.src=u});
}
