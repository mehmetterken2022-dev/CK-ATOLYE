/* Üretim planlama: iş emirleri, pano, takvim */
{const A=App,{$,$$,esc,num,f,money,S}=A;
const WS={bekliyor:'Bekliyor',devam:'Devam ediyor',bitti:'Bitti'};
const wosOf=id=>S.workorders.filter(w=>w.orderId===id).sort((a,b)=>(a.seq||0)-(b.seq||0));
async function ensureWOs(id){const o=A.get('orders',id);if(!o||wosOf(id).length)return true;
  const set=A.settings(),h=A.orderNeeds(o).hours;let ops=Object.keys(h);
  ops.sort((a,b)=>{const ia=set.ops.indexOf(a),ib=set.ops.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib)});
  if(!ops.length)ops=[...set.ops];let ok=true;
  for(let i=0;i<ops.length;i++)ok=!!(await A.add('workorders',{orderId:id,orderNo:o.no,op:ops[i],seq:i+1,hours:Math.round((h[ops[i]]||0)*100)/100,status:'bekliyor',planned:null,note:''}))&&ok;
  A.toast(ok?`${ops.length} iş emri oluşturuldu`:'Bazı iş emirleri oluşturulamadı');return ok}
A.ensureWOs=ensureWOs;
async function setWO(id,status){const w=A.get('workorders',id);if(!w)return;
  const patch={status};if(status==='devam')patch.startedAt=w.startedAt||Date.now();if(status==='bitti')patch.doneAt=Date.now();if(status==='bekliyor'){patch.doneAt=null}
  if(!await A.upd('workorders',id,patch))return;
  const o=A.get('orders',w.orderId);if(!o)return;
  const all=wosOf(o.id).map(x=>x.id===id?{...x,status}:x);
  if(status!=='bekliyor'&&o.status==='onay')await A.upd('orders',o.id,{status:'uretim',at_uretim:Date.now()});
  if(all.every(x=>x.status==='bitti')&&['onay','uretim'].includes(o.status)){await A.upd('orders',o.id,{status:'hazir',at_hazir:Date.now()});A.toast(`${o.no} tamamlandı → Hazır`)}
  else A.toast(WS[status])}
const card=w=>{const o=A.get('orders',w.orderId);const pl=w.planned?A.dstr(w.planned):'plansız';
  return `<button class="kc" data-act="woDetail" data-id="${esc(w.id)}"><b>${esc(w.op)}</b><small>${esc(w.orderNo||o?.no||'')} · ${esc(o?A.partyName(o.partyId):'')}</small><small>${o?A.dueTxt(o):''}${w.hours?' · '+f(num(w.hours),1)+' sa':''} · ${esc(pl)}</small></button>`};

A.orderSections.push(o=>{if(o.kind!=='order'||!A.mod('uretim'))return '';const ws=wosOf(o.id);
  if(!ws.length)return ['onay','uretim'].includes(o.status)?`<h3>Üretim</h3><p class="hint">Henüz iş emri yok.</p><div class="acts w"><button class="btn" data-act="woCreate" data-id="${esc(o.id)}">İş emirlerini oluştur</button></div>`:'';
  const done=ws.filter(w=>w.status==='bitti').length,hrs=ws.reduce((s,w)=>s+(num(w.hours)||0),0);
  return `<h3>Üretim · ${done}/${ws.length} tamam${hrs?` · ${f(hrs,1)} sa`:''}</h3><div class="list">${ws.map(w=>`<button class="row" data-act="woDetail" data-id="${esc(w.id)}"><span class="rn"><b>${w.seq}. ${esc(w.op)}</b><small>${w.planned?'Plan: '+A.dstr(w.planned):'Planlanmadı'}${w.hours?' · '+f(num(w.hours),1)+' sa':''}</small></span><span class="rq"><small><span class="st ${w.status}">${WS[w.status]}</span></small></span></button>`).join('')}</div>`});

let mode='pano',stn='';
A.view('uretim',{mount(el){el.innerHTML=`<h1>Üretim</h1><div class="seg mb" id="um"><button data-m="pano" class="on">Pano</button><button data-m="takvim">Takvim</button></div><div class="chips" id="ust"></div><div id="ubody"></div>`;
  $('#um').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;mode=b.dataset.m;$$('#um button').forEach(x=>x.classList.toggle('on',x===b));A.render()});
  $('#ust').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;stn=b.dataset.s;A.render()})},
 render(){const set=A.settings(),live=S.workorders.filter(w=>{const o=A.get('orders',w.orderId);return o&&!['iptal','kapali','sevk'].includes(o.status)||w.status!=='bitti'});
  const ops=[...new Set([...set.ops,...S.workorders.map(w=>w.op)])];
  $('#ust').innerHTML=[['','Tümü'],...ops.map(o=>[o,o])].map(([v,l])=>{const n=live.filter(w=>w.status!=='bitti'&&(!v||w.op===v)).length;return `<button data-s="${esc(v)}" class="${stn===v?'on':''}">${esc(l)} ${n||''}</button>`}).join('');
  let ws=live.filter(w=>!stn||w.op===stn);
  const due=w=>A.get('orders',w.orderId)?.due||9e15,sorter=(a,b)=>(a.planned||9e15)-(b.planned||9e15)||due(a)-due(b)||(a.seq||0)-(b.seq||0);
  const B=$('#ubody');
  if(!S.workorders.length){B.innerHTML='<div class="list"><div class="empty"><b>Henüz iş emri yok.</b><p>Siparişi “Üretimde” aşamasına geçirdiğinde ya da sipariş detayından “İş emirlerini oluştur” dediğinde iş emirleri burada çıkar.</p></div></div>';return}
  if(mode==='pano'){const wk=Date.now()-7*864e5;
    const col=(s,list,extra='')=>`<div class="kcol"><h3><span>${WS[s]}</span><span>${list.length}</span></h3>${list.map(card).join('')||'<p class="hint" style="padding:4px">—</p>'}${extra}</div>`;
    const bek=ws.filter(w=>w.status==='bekliyor').sort(sorter),dev=ws.filter(w=>w.status==='devam').sort(sorter),bit=ws.filter(w=>w.status==='bitti'&&(w.doneAt||0)>wk).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
    B.innerHTML=`<div class="kan">${col('bekliyor',bek)}${col('devam',dev)}${col('bitti',bit)}</div><p class="note">Bitti sütununda son 7 gün görünür.</p>`;return}
  const t0=A.day0(),open=ws.filter(w=>w.status!=='bitti');
  const late=open.filter(w=>w.planned&&A.day0(w.planned)<t0).sort(sorter),un=open.filter(w=>!w.planned).sort(sorter);
  let h='';if(late.length)h+=`<h3 class="late">Planı geçmiş (${late.length})</h3><div class="kcol">${late.map(card).join('')}</div>`;
  for(let i=0;i<14;i++){const d=t0+i*864e5,list=open.filter(w=>w.planned&&A.day0(w.planned)===d).sort(sorter),hrs=list.reduce((s,w)=>s+(num(w.hours)||0),0);
    if(!list.length&&i>0)continue;h+=`<h3>${i===0?'Bugün':i===1?'Yarın':new Date(d).toLocaleDateString('tr-TR',{weekday:'long',day:'numeric',month:'long'})}${hrs?` · ${f(hrs,1)} sa`:''}</h3><div class="kcol">${list.map(card).join('')||'<p class="hint" style="padding:4px">Planlı iş yok.</p>'}</div>`}
  h+=`<h3>Planlanmamış (${un.length})</h3><div class="kcol">${un.map(card).join('')||'<p class="hint" style="padding:4px">Hepsi planlı.</p>'}</div>`;
  B.innerHTML=h}});

function woDetail(id){A.openSheet(()=>{const w=A.get('workorders',id);if(!w)return '<p class="empty">İş emri silinmiş.</p><div class="acts"><button class="btn" data-act="close">Kapat</button></div>';const o=A.get('orders',w.orderId);
  const next=w.status==='bekliyor'?['devam','Başlat','pri']:w.status==='devam'?['bitti','Bitir','in']:null,back=w.status==='bitti'?'devam':w.status==='devam'?'bekliyor':null;
  return `<p class="eyebrow">İş emri · ${esc(w.orderNo||o?.no||'')} · ${w.seq}. adım <span class="st ${w.status}">${WS[w.status]}</span></p><h2>${esc(w.op)}</h2>
  <dl class="kv"><dt>Müşteri</dt><dd>${esc(o?A.partyName(o.partyId):'—')}</dd><dt>Termin</dt><dd>${o?.due?A.dstr(o.due)+' · '+A.dueTxt(o):'—'}</dd><dt>Süre</dt><dd>${w.hours?f(num(w.hours),2)+' sa':'—'}</dd>${w.startedAt?`<dt>Başladı</dt><dd>${esc(new Date(w.startedAt).toLocaleString('tr-TR'))}</dd>`:''}${w.doneAt?`<dt>Bitti</dt><dd>${esc(new Date(w.doneAt).toLocaleString('tr-TR'))}</dd>`:''}</dl>
  <div class="acts w">${next?`<button class="btn ${next[2]}" data-act="woSet" data-id="${esc(id)}" data-s="${next[0]}">${next[1]}</button>`:''}${back?`<button class="btn" data-act="woSet" data-id="${esc(id)}" data-s="${back}">Geri al</button>`:''}</div>
  <form id="fWo" class="form w" style="margin-top:14px" novalidate><div class="g2">${A.fi('planned','Planlanan gün',A.dIn(w.planned),{type:'date'})}${A.fi('hours','Süre',w.hours,{im:'decimal',unit:'sa'})}</div>${A.fi('note','Not',w.note,{max:200})}<button class="btn">Kaydet</button></form>
  <div class="acts">${o?`<button class="btn" data-act="orderDetail" data-id="${esc(o.id)}">Siparişe git</button>`:''}<button class="btn" data-act="close">Kapat</button></div>
  <button class="link danger w" data-act="woDel" data-id="${esc(id)}">İş emrini sil</button>`},null,()=>bindWo(id))}
function bindWo(id){const F=$('#fWo');if(!F)return;F.onsubmit=async e=>{e.preventDefault();const h=num(F.hours.value);if(await A.upd('workorders',id,{planned:A.dOut(F.planned.value),hours:isFinite(h)?h:0,note:F.note.value.trim()}))A.toast('Kaydedildi')}}
A.act('woDetail',id=>woDetail(id));
A.act('woSet',(id,b)=>setWO(id,b.dataset.s));
A.act('woCreate',async id=>{await ensureWOs(id)});
A.act('woDel',id=>A.confirmSheet('İş emri silinsin mi?','','Sil',async()=>{const ok=await A.rm('workorders',id);if(ok)A.toast('Silindi');return ok}));
A.badgeUretim=()=>S.workorders.filter(w=>w.status==='devam').length;
}
