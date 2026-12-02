/* Sevkiyat ve irsaliye */
{const A=App,{$,$$,esc,num,f,money,S}=A;
const shipsOf=id=>S.shipments.filter(s=>s.orderId===id).sort((a,b)=>(a.date||0)-(b.date||0));
function shippedQty(o){const m={};for(const s of shipsOf(o.id))for(const l of s.lines||[])m[l.idx]=(m[l.idx]||0)+(num(l.qty)||0);return m}
A.shippedQty=shippedQty;A.shipsOf=shipsOf;
A.orderSections.push(o=>{if(o.kind!=='order'||!A.mod('sevk'))return '';const sh=shippedQty(o),ss=shipsOf(o.id),ls=o.lines||[];
  const rem=ls.reduce((s,l,i)=>s+Math.max(0,(num(l.qty)||0)-(sh[i]||0)),0);
  if(!ss.length&&!['onay','uretim','hazir'].includes(o.status))return '';
  return `<h3>Sevkiyat</h3>${ss.length?`<div class="tw"><table><thead><tr><th>Kalem</th><th class="n">Sipariş</th><th class="n">Sevk</th><th class="n">Kalan</th></tr></thead><tbody>${ls.map((l,i)=>`<tr><td>${esc(l.name)}</td><td class="n">${f(num(l.qty),2)}</td><td class="n">${f(sh[i]||0,2)}</td><td class="n">${f(Math.max(0,(num(l.qty)||0)-(sh[i]||0)),2)}</td></tr>`).join('')}</tbody></table></div>
  <div class="list" style="margin-top:8px">${ss.map(s=>`<button class="row" data-act="shipDetail" data-id="${esc(s.id)}"><span class="rn"><b>${esc(s.no)}</b><small>${A.dstr(s.date)}${s.note?' · '+esc(s.note):''}</small></span><span class="rq"><small>${(s.lines||[]).length} kalem</small></span></button>`).join('')}</div>`:'<p class="hint">Henüz sevk yok.</p>'}
  ${rem>1e-9&&['onay','uretim','hazir'].includes(o.status)?`<div class="acts w"><button class="btn" data-act="shipNew" data-id="${esc(o.id)}">${ss.length?'Kalanı sevk et':'Sevk et'}</button></div>`:''}`});

function shipNew(orderId){const o=A.get('orders',orderId),sh=shippedQty(o),ls=o.lines||[];
  A.openSheet(`<h2>Sevk · ${esc(o.no)}</h2><p class="hint">${esc(A.partyName(o.partyId))} — gönderilen miktarları gir; kısmi sevk yapılabilir.</p><form id="fShip" class="form" novalidate>
  ${ls.map((l,i)=>{const r=Math.max(0,(num(l.qty)||0)-(sh[i]||0));return r>1e-9?`<label>${esc(l.name)} <span class="hint">(kalan ${f(r,2)} ${esc(l.unit||'')})</span><span class="in-u"><input name="q${i}" inputmode="decimal" value="${Math.round(r*1000)/1000}" autocomplete="off"><i>${esc(l.unit||'')}</i></span></label>`:''}).join('')}
  <div class="g2">${A.fi('date','Sevk tarihi',A.dIn(Date.now()),{type:'date'})}${A.fi('note','Plaka / şoför / not','',{max:120})}</div>
  <div class="acts"><button type="button" class="btn" data-act="orderDetail" data-id="${esc(orderId)}">Vazgeç</button><button class="btn pri">Sevki kaydet</button></div></form>`);
  $('#fShip').onsubmit=async e=>{e.preventDefault();const F=e.target,out=[];
    ls.forEach((l,i)=>{const el=F['q'+i];if(!el)return;const r=Math.max(0,(num(l.qty)||0)-(sh[i]||0));const q=Math.min(num(el.value)||0,r);if(q>0)out.push({idx:i,name:l.name,qty:Math.round(q*1000)/1000,unit:l.unit||''})});
    if(!out.length)return A.toast('Miktar girilmedi');
    const sid=await A.add('shipments',{no:A.nextNo('IR','shipments'),orderId,partyId:o.partyId,date:A.dOut(F.date.value)||Date.now(),lines:out,note:F.note.value.trim()});if(!sid)return;
    const sh2={...sh};out.forEach(x=>sh2[x.idx]=(sh2[x.idx]||0)+x.qty);
    const all=ls.every((l,i)=>(sh2[i]||0)>=(num(l.qty)||0)-1e-9);
    if(all)await A.upd('orders',orderId,{status:'sevk',at_sevk:Date.now()});
    A.toast(all?'Sipariş tamamen sevk edildi':'Kısmi sevk kaydedildi');shipDetail(sid)}}
function shipText(s){const o=A.get('orders',s.orderId),p=A.get('parties',s.partyId),set=A.settings();
  return [`SEVK İRSALİYESİ ${s.no}${set.company?' — '+set.company:''}`,`Tarih: ${A.dstr(s.date)} · Sipariş: ${o?.no||''}${o?.ref?' (ref. '+o.ref+')':''}`,`Alıcı: ${p?.name||''}`,...(p?.address?[p.address]:[]),'',
    ...(s.lines||[]).map((l,i)=>`${i+1}) ${l.name} — ${f(num(l.qty),2)} ${l.unit||''}`),...(s.note?['',s.note]:[]),'','Teslim eden: ____________    Teslim alan: ____________'].join('\n')}
function shipDetail(id){A.openSheet(()=>{const s=A.get('shipments',id);if(!s)return '<p class="empty">Sevk kaydı bulunamadı.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';const o=A.get('orders',s.orderId);
  return `<p class="eyebrow">İrsaliye ${esc(s.no)} · ${A.dstr(s.date)}</p><h2>${esc(A.partyName(s.partyId))}</h2>
  <div class="tw"><table><thead><tr><th>Kalem</th><th class="n">Miktar</th></tr></thead><tbody>${(s.lines||[]).map(l=>`<tr><td>${esc(l.name)}</td><td class="n">${f(num(l.qty),2)} ${esc(l.unit||'')}</td></tr>`).join('')}</tbody></table></div>
  ${s.note?`<p class="hint">${esc(s.note)}</p>`:''}
  <div class="acts"><button class="btn pri" data-act="docShip" data-id="${esc(id)}">PDF / Yazdır</button><button class="btn" data-act="shipText" data-id="${esc(id)}">İrsaliye metnini kopyala</button>${o?`<button class="btn" data-act="orderDetail" data-id="${esc(o.id)}">Siparişe git</button>`:''}</div>
  <p class="note">Resmî e-irsaliye için bu bilgileri muhasebe programına aktar.</p>
  <button class="link danger w" data-act="shipDel" data-id="${esc(id)}">Sevk kaydını sil</button>`})}
A.act('shipNew',id=>shipNew(id));A.act('shipDetail',id=>shipDetail(id));A.act('shipText',id=>A.copyText(shipText(A.get('shipments',id)),'İrsaliye metni kopyalandı'));
A.act('shipDel',id=>{const s=A.get('shipments',id);A.confirmSheet('Sevk kaydı silinsin mi?',esc('Silinirse kalan miktarlar yeniden hesaplanır. Sipariş durumu kendiliğinden geri alınmaz.'),'Sil',async()=>{const ok=await A.rm('shipments',id);if(ok){A.toast('Silindi');if(s)A.orderDetail(s.orderId)}return ok})});

A.view('sevk',{tab:'menu',mount(el){el.innerHTML=`<h1>Sevkiyatlar</h1><input id="shq" class="mb" type="search" placeholder="Ara: irsaliye, müşteri" aria-label="Sevk ara"><div id="shlist" class="list"></div>`;$('#shq').addEventListener('input',()=>A.render())},
 render(){const q=$('#shq').value.trim().toLocaleLowerCase('tr');let ss=[...S.shipments].sort((a,b)=>(b.date||0)-(a.date||0));
  if(q)ss=ss.filter(s=>[s.no,A.partyName(s.partyId),A.get('orders',s.orderId)?.no,...(s.lines||[]).map(l=>l.name)].join(' ').toLocaleLowerCase('tr').includes(q));
  $('#shlist').innerHTML=!S.shipments.length?'<div class="empty"><b>Henüz sevk yok.</b><p>Sipariş detayından “Sevk et” ile kaydedilir.</p></div>':ss.length?ss.map(s=>`<button class="row" data-act="shipDetail" data-id="${esc(s.id)}"><span class="rn"><b>${esc(s.no)} · ${esc(A.partyName(s.partyId))}</b><small>${esc((s.lines||[]).map(l=>`${f(num(l.qty),2)}× ${l.name}`).join(', '))}</small></span><span class="rq"><small>${A.dstr(s.date)}</small><small>${esc(A.get('orders',s.orderId)?.no||'')}</small></span></button>`).join(''):'<p class="empty">Eşleşen kayıt yok.</p>'}});
}
