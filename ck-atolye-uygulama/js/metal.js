/* Metal işleri: kesim planı (çok boylu, stok ve sipariş bağlantılı) + hesap araçları */
{const A=App,{$,$$,esc,num,f,S}=A;
const MEM=A.LS.get('metal');const saveMem=()=>A.LS.put('metal',MEM);
const fld=(k,l,d,u)=>`<label>${l}<span class="in-u"><input data-k="${k}" inputmode="decimal" value="${esc(d)}" autocomplete="off"><i>${u}</i></span></label>`;
const V=k=>num($(`#tool [data-k="${k}"]`)?.value);
function bindTool(key,calc){const m=MEM[key]=MEM[key]||{};
  $$('#tool [data-k]').forEach(el=>{if(m[el.dataset.k]!=null)el.value=m[el.dataset.k];
    const h=()=>{m[el.dataset.k]=el.value;saveMem();calc()};el.addEventListener('input',h);el.addEventListener('change',h)});calc()}
const res=items=>items.map(([v,l,main])=>`<div class="${main?'main':''}"><b>${v}</b><span>${l}</span></div>`).join('');
const deg=r=>r*180/Math.PI,rad=d=>d*Math.PI/180;
const itemOf=id=>A.get('items',id);

/* ---------- kesim optimizasyonu ---------- */
function fillDP(T,rem,C,kerf){const cap=Math.floor(C+kerf);if(cap<=0)return null;
  const dp=new Uint8Array(cap+1),by=new Int16Array(cap+1).fill(-1),cnt=new Int32Array(cap+1);dp[0]=1;
  for(let i=0;i<T.length;i++){if(!rem[i])continue;const w=T[i].l+kerf;if(w>cap)continue;cnt.fill(0);
    for(let x=w;x<=cap;x++)if(!dp[x]&&dp[x-w]&&cnt[x-w]<rem[i]){dp[x]=1;cnt[x]=cnt[x-w]+1;by[x]=i}}
  let x=cap;while(x>0&&!dp[x])x--;if(!x)return null;const u=[];while(x>0){const i=by[x];u.push(i);x-=T[i].l+kerf}return u}
function cutPlan(ST,kerf,trim,minR,parts,offs){
  const T=[];for(const p of parts){const l=Math.round(num(p.l)),n=Math.round(num(p.n));if(!(l>0&&n>0))continue;let t=T.find(x=>x.l===l);if(!t){t={l,n:0,tags:[]};T.push(t)}t.n+=n;const g=String(p.t||'').trim();if(g&&!t.tags.includes(g))t.tags.push(g)}
  T.sort((a,b)=>b.l-a.l);const total=T.reduce((s,t)=>s+t.n,0);if(!total)return null;if(total>1500)return {err:'Parça sayısı 1500’ü geçiyor; listeyi bölerek hesapla.'};
  const mk=(c,u)=>{const pcs=u.map(i=>T[i].l).sort((a,b)=>b-a),sum=pcs.reduce((s,x)=>s+x,0);let rest=c.L-c.tr-sum-kerf*(pcs.length-1);rest=rest>kerf?rest-kerf:0;return {L:c.L,src:c.src,tr:c.tr,ref:c.ref||null,oid:c.oid||null,pcs,sum,rest}};
  const OFF=offs.map(o=>({L:o.L,src:'artık',tr:0,oid:o.id||null})).sort((a,b)=>b.L-a.L);
  const STD=ST.map(s=>({L:s.L,src:'stok',tr:trim,ref:s.ref||null,lim:s.lim}));
  const unOf=rem=>T.flatMap((t,i)=>Array(Math.max(0,rem[i])).fill(t.l));
  const greedy=cands=>{const rem=T.map(t=>t.n),bars=[],left=cands.map(c=>c.lim);
    for(const o of OFF){const u=fillDP(T,rem,o.L,kerf);if(!u)continue;u.forEach(i=>rem[i]--);bars.push(mk(o,u))}
    let g=0;while(rem.some(r=>r>0)&&g++<3000){let best=null;
      cands.forEach((c,ci)=>{if(left[ci]<=0)return;const u=fillDP(T,rem,c.L-c.tr,kerf);if(!u)return;const s=u.reduce((a,i)=>a+T[i].l,0),r=s/c.L;if(!best||r>best.r+1e-9||(Math.abs(r-best.r)<1e-9&&s>best.s))best={ci,u,r,s}});
      if(!best)break;left[best.ci]--;best.u.forEach(i=>rem[i]--);bars.push(mk(cands[best.ci],best.u))}
    return {bars,un:unOf(rem)}};
  const ffd=c=>{const bins=OFF.map(o=>({c:o,free:o.L+kerf,u:[]})),un=[];let n=0;
    T.forEach((t,i)=>{for(let j=0;j<t.n;j++){const w=t.l+kerf;let b=bins.find(b=>b.free>=w);if(!b){if(w>c.L-c.tr+kerf||n>=c.lim){un.push(t.l);continue}n++;b={c,free:c.L-c.tr+kerf,u:[]};bins.push(b)}b.u.push(i);b.free-=w}});
    return {bars:bins.filter(b=>b.u.length).map(b=>mk(b.c,b.u)),un}};
  const plans=[greedy(STD)];if(STD.length>1)STD.forEach(c=>plans.push(greedy([c])));STD.forEach(c=>plans.push(ffd(c)));
  const cost=p=>{let used=0,net=0,us=0;for(const b of p.bars){used+=b.L;net+=b.sum;if(b.rest>=minR)us+=b.rest}return [p.un.length,used-net-us+.25*us,p.bars.length]};
  let best=plans[0],bc=cost(best);for(const p of plans.slice(1)){const c=cost(p);if(c[0]<bc[0]||(c[0]===bc[0]&&(c[1]<bc[1]-1e-6||(Math.abs(c[1]-bc[1])<1e-6&&c[2]<bc[2])))){best=p;bc=c}}
  return {...best,T}}
A.cutPlan=cutPlan;

function profiles(){return [...new Set(S.items.filter(i=>i.profile&&num(i.lengthMm)>0).map(i=>i.profile))].sort((a,b)=>a.localeCompare(b,'tr'))}
A.profiles=profiles;
function linkedStocks(prof){if(!prof)return [];const sm=A.stocks();return S.items.filter(i=>i.profile===prof&&num(i.lengthMm)>0).sort((a,b)=>num(b.lengthMm)-num(a.lengthMm)).map(i=>({L:Math.round(num(i.lengthMm)),have:Math.floor((sm[i.id]||0)+1e-9),item:i}))}
A.linkedStocks=linkedStocks;
let kTm,kPlan=null;const kLater=()=>{clearTimeout(kTm);kTm=setTimeout(calcCut,300)};
function kSync(){const m=MEM.kesim,sel=$('#kprof');if(!m||!sel)return;const ps=profiles();
  sel.innerHTML=`<option value="">— Elle boy gir —</option>`+ps.map(p=>`<option ${p===m.prof?'selected':''}>${esc(p)}</option>`).join('')+(m.prof&&!ps.includes(m.prof)?`<option selected>${esc(m.prof)}</option>`:'');
  const ls=linkedStocks(m.prof);
  $('#klinked').innerHTML=!m.prof?(ps.length?'':'<p class="hint">Stoktaki profilleri burada seçmek için malzeme kartında “Profil” ve “Boy” alanlarını doldur.</p>')
    :ls.map(s=>`<div class="lrow"><b>${f(s.L,0)} mm</b><span>${esc(s.item.name)}</span><span class="${s.have>0?'':'warn'}">stok ${s.have} ${esc(s.item.unit||'')}</span></div>`).join('')||'<p class="hint">Bu profil için stok kartı yok.</p>';
  $('#klimw').hidden=!m.prof;
  const ords=(m.orders||[]).map(id=>A.get('orders',id)).filter(Boolean);
  $('#kord').innerHTML=ords.length?`<div class="lrow"><b>Siparişten</b><span>${esc(ords.map(o=>o.no).join(', '))}</span><button type="button" class="btn sm" id="kunlink">Bağlantıyı kaldır</button></div>`:'';
  const ul=$('#kunlink');if(ul)ul.onclick=()=>{m.orders=[];saveMem();kSync()};
  const os=m.prof?S.offcuts.filter(o=>o.profile===m.prof).sort((a,b)=>num(b.length)-num(a.length)):[];
  $('#koff').innerHTML=os.length?os.map(o=>`<span class="off ${m.offOff.includes(o.id)?'no':''}"><button type="button" data-oid="${esc(o.id)}" title="Kullan / kullanma">${f(num(o.length),0)} mm</button><button type="button" class="w" data-odel="${esc(o.id)}" aria-label="Artığı sil">×</button></span>`).join('')
    :`<p class="hint">${m.prof?'Bu profil için kayıtlı artık yok.':'Profil seçersen kayıtlı artıklar burada çıkar.'}</p>`;
  kLater()}
function calcCut(){const m=MEM.kesim,o=$('#kout');if(!m||!o)return;
  const kerf=Math.max(0,V('kerf')||0),trim=Math.max(0,V('trim')||0),minR=V('minR')||0,lim=m.lim!==false;
  const ST=[];linkedStocks(m.prof).forEach(s=>{const l=lim?s.have:Infinity;if(l>0)ST.push({L:s.L,lim:l,ref:s.item.id})});
  m.stocks.forEach(s=>{const L=Math.round(num(s.l)),n=num(s.n);if(L>0&&L<=30000)ST.push({L,lim:n>0?Math.floor(n):Infinity,ref:null})});
  const offs=(m.prof?S.offcuts.filter(x=>x.profile===m.prof&&!m.offOff.includes(x.id)).map(x=>({L:Math.round(num(x.length)),id:x.id})):[])
    .concat(String($('#tool [data-k=lefts]').value||'').split(/[;,\s]+/).map(num).filter(x=>x>0).map(x=>({L:Math.round(x)}))).filter(x=>x.L>0);
  kPlan=null;
  if(!ST.length&&!offs.length){o.innerHTML='<div class="card"><p class="warn">En az bir stok boyu gir'+(m.prof&&lim?' ya da stokta olmayan boyları elle ekle':'')+'.</p></div>';return}
  const p=cutPlan(ST,Math.round(kerf*10)/10,Math.round(trim),minR,m.parts,offs);
  if(!p){o.innerHTML='<div class="card"><p class="hint">Parça uzunluğu ve adedi gir; plan burada çıkar.</p></div>';return}
  if(p.err){o.innerHTML=`<div class="card"><p class="warn">${esc(p.err)}</p></div>`;return}
  kPlan={...p,minR,prof:m.prof||'',job:String(m.job||'').trim(),orders:[...(m.orders||[])]};
  const std=p.bars.filter(b=>b.src==='stok'),used=p.bars.reduce((s,b)=>s+b.L,0),net=p.bars.reduce((s,b)=>s+b.sum,0);
  const usable=p.bars.filter(b=>b.rest>=minR&&b.rest>0),uSum=usable.reduce((s,b)=>s+b.rest,0),scrap=used-net-uSum;
  const per={};std.forEach(b=>per[b.L]=(per[b.L]||0)+1);
  const groups=[];for(const b of p.bars){const k=b.src+'|'+b.L+'|'+(b.ref||'')+'|'+b.pcs.join(',');let g=groups.find(x=>x.k===k);if(!g){g={k,b,n:0};groups.push(g)}g.n++}
  const fx=x=>x+' 0 0';
  const bar=b=>`<div class="barv">${b.tr?`<span class="tr" style="flex:${fx(b.tr)}"></span>`:''}${b.pcs.map(l=>`<span class="pcs" style="flex:${fx(l)}" title="${l} mm">${l/b.L>.09?l:''}</span>`).join('')}${b.rest>0?`<span class="rest ${b.rest>=minR?'ok':''}" style="flex:${fx(b.rest)}">${b.rest/b.L>.1?b.rest:''}</span>`:''}</div>`;
  const tags=p.T.filter(t=>t.tags.length),nmOf=b=>b.ref?(itemOf(b.ref)?.name||''):'';
  const canApply=!!m.prof&&(std.some(b=>b.ref)||p.bars.some(b=>b.oid)||usable.length||kPlan.orders.length);
  let h=`<div class="res"><div class="main"><b>${std.length} boy</b><span>${Object.entries(per).sort((a,b)=>b[0]-a[0]).map(([L,n])=>`${f(+L,0)} mm × ${n}`).join(' · ')||'yeni boy gerekmiyor'}</span></div><div><b>%${f(used?scrap/used*100:0,1)}</b><span>hurda fire</span></div><div><b>${usable.length} parça</b><span>kullanılabilir artık (${f(uSum/1000,2)} m)</span></div>${p.bars.length>std.length?`<div><b>${p.bars.length-std.length}</b><span>eldeki artık kullanıldı</span></div>`:''}</div>`;
  if(p.un.length)h+=`<div class="card"><p class="warn">Yerleştirilemeyen parça: ${esc([...new Set(p.un)].join(', '))} mm — ${lim&&m.prof?'stok adedi yetmiyor ya da ':''}stok boyundan uzun. Eksik boyu elle ekleyebilirsin.</p></div>`;
  h+=`<div class="card">${groups.map(g=>`<div class="pat"><div class="ph"><b>×${g.n}</b><span>${g.b.src==='artık'?'artık ':''}${f(g.b.L,0)} mm${nmOf(g.b)?' · '+esc(nmOf(g.b)):''}</span><span class="r">${g.b.rest>=minR&&g.b.rest>0?'artık '+f(g.b.rest,0)+' mm':g.b.rest>0?'hurda '+f(g.b.rest,0)+' mm':'tam'}</span></div>${bar(g.b)}<p class="pl">${g.b.pcs.join(' + ')}</p></div>`).join('')}
  ${tags.length?`<ul class="leg">${tags.map(t=>`<li><b>${t.l} mm</b> · ${esc(t.tags.join(', '))} (${t.n} adet)</li>`).join('')}</ul>`:''}
  <div class="acts"><button class="btn" id="kcopy">Kesim listesini kopyala</button>${canApply?'<button class="btn pri w" id="kapply">Kesildi, stoktan düş</button>':''}</div>
  ${!m.prof?'<p class="note">Stoktan düşmek için yukarıdan stoktaki profili seç.</p>':''}</div>`;
  o.innerHTML=h;
  $('#kcopy').onclick=()=>A.copyText([`Kesim planı${kPlan.job?' — '+kPlan.job:''}${m.prof?' — '+m.prof:''} (testere ${kerf} mm, baş fire ${trim} mm)`,...groups.map(g=>`${g.n}× ${g.b.src==='artık'?'artık ':''}${g.b.L} mm: ${g.b.pcs.join(' + ')}${g.b.rest>0?` → kalan ${g.b.rest} mm`:''}`),`Toplam ${std.length} yeni boy, hurda %${f(used?scrap/used*100:0,1)}`].join('\n'),'Kesim listesi kopyalandı');
  const ap=$('#kapply');if(ap)ap.onclick=()=>applyCut(kPlan)}

function applyCut(p){if(!p)return;
  const byItem={};p.bars.filter(b=>b.src==='stok'&&b.ref).forEach(b=>byItem[b.ref]=(byItem[b.ref]||0)+1);
  const usedOff=p.bars.filter(b=>b.oid).map(b=>({id:b.oid,L:b.L}));
  const newOff=p.bars.filter(b=>b.rest>=p.minR&&b.rest>0).map(b=>b.rest);
  const manual=p.bars.filter(b=>b.src==='stok'&&!b.ref).length,sm=A.stocks();
  const ords=p.orders.map(id=>A.get('orders',id)).filter(Boolean);
  const lines=[...Object.entries(byItem).map(([id,n])=>{const it=itemOf(id);return `<li><b>−${n} ${esc(it?.unit||'')}</b> ${esc(it?.name||'')} <span class="hint">(stok ${f(sm[id]||0,0)} → ${f((sm[id]||0)-n,0)})</span></li>`}),
    ...(usedOff.length?[`<li>Artık havuzundan çıkar: ${esc(usedOff.map(o=>o.L+' mm').join(', '))}</li>`]:[]),
    ...(newOff.length?[`<li>Artık havuzuna ekle: ${esc(newOff.join(', '))} mm</li>`]:[]),
    ...(ords.length?[`<li>Siparişlerde “${esc(p.prof)} kesildi” olarak işaretle: ${esc(ords.map(o=>o.no).join(', '))}</li>`]:[])];
  A.confirmSheet('Kesim stoktan düşülsün mü?',`<ul class="leg">${lines.join('')}</ul>${manual?`<p class="hint">Elle girilen ${manual} boy stok kartına bağlı değil; düşülmez.</p>`:''}<p class="hint">Hareket notu: “Kesim${p.job?': '+esc(p.job):''}”</p>`,'Stoktan düş',async()=>{
    let ok=true;const note='Kesim'+(p.job?': '+p.job:''),now=Date.now();
    for(const [id,n] of Object.entries(byItem)){const it=itemOf(id);ok=await A.put('moves',A.newId(),{itemId:id,itemName:it?.name||'',unit:it?.unit||'',type:'out',qty:n,note,at:now,by:S.uid||null,orders:p.orders})&&ok}
    for(const o of usedOff)ok=await A.rm('offcuts',o.id)&&ok;
    for(const L of newOff)ok=await A.put('offcuts',A.newId(),{profile:p.prof,length:L,note:p.job||'',at:now,by:S.uid||null})&&ok;
    for(const o of ords){const cd=[...new Set([...(o.cutDone||[]),p.prof])];ok=await A.upd('orders',o.id,{cutDone:cd})&&ok}
    if(ords.length){MEM.kesim.orders=[];saveMem()}
    A.toast(ok?'Stok güncellendi':'Bazı kayıtlar yapılamadı; hareketleri kontrol et');return true},false)}

/* siparişlerden kesime gönder */
A.sendToCut=(prof,parts,job,orderIds)=>{const m=MEM.kesim=MEM.kesim||{};m.prof=prof;m.parts=parts.map(p=>({l:String(p.l),n:String(p.n),t:p.t||''}));m.sample=false;m.job=job;m.orders=orderIds;
  m.stocks=[];if(!Array.isArray(m.offOff))m.offOff=[];MEM._t='kesim';saveMem();
  const el=$('#v-metal');if(el&&el.dataset.m)showTool('kesim');A.closeSheet();A.go('metal')};

const TOOLS={
kesim:{n:'Kesim planı',html:()=>`<div class="card form">
  <div id="kord"></div>
  <div class="g2"><label>Profil (stoktan)<select id="kprof"></select></label><label>İş / sipariş adı<input data-k="job" placeholder="Örn. S-0012 raf" autocomplete="off"></label></div>
  <div><div class="sub">Stok boyları</div><div id="klinked"></div>
  <div class="phead s3"><span>Boy (mm)</span><span>Adet sınırı</span><span></span></div><div id="kstocks"></div>
  <button type="button" class="btn ghost" id="kaddS" style="width:100%">+ Elle boy ekle</button>
  <label class="chk" id="klimw"><input type="checkbox" id="klim"> Stoktaki adetle sınırla</label></div>
  <div class="g3">${fld('kerf','Testere payı','3','mm')}${fld('trim','Baş kesim firesi','10','mm')}${fld('minR','Kullanılabilir artık ≥','300','mm')}</div>
  <div><div class="sub">Eldeki artıklar</div><div id="koff" class="offs"></div><input data-k="lefts" placeholder="Elle ekle: 1850, 2400" autocomplete="off" aria-label="Elle artık boyları"></div>
  <div><div class="sub">Kesilecek parçalar</div><div class="phead"><span>Uzunluk (mm)</span><span>Adet</span><span>Etiket</span><span></span></div><div id="kparts"></div>
  <button type="button" class="btn ghost" id="kadd" style="width:100%">+ Parça ekle</button></div>
  <p class="note" id="ksample" hidden>Örnek parça listesi; kendi ölçülerinle değiştir.</p></div><div id="kout"></div>`,
 init(){const m=MEM.kesim=MEM.kesim||{};if(!Array.isArray(m.parts)){m.parts=[{l:'2100',n:'4',t:'Dikme'},{l:'950',n:'6',t:'Kayıt'},{l:'450',n:'8',t:'Ayak'}];m.sample=true}
  if(!Array.isArray(m.stocks))m.stocks=[{l:String(m.L||'6000'),n:''}];if(!Array.isArray(m.offOff))m.offOff=[];if(!Array.isArray(m.orders))m.orders=[];
  const rows=()=>{$('#kparts').innerHTML=m.parts.map((p,i)=>`<div class="prow"><input aria-label="Uzunluk" data-p="${i}" data-f="l" inputmode="decimal" value="${esc(p.l)}" placeholder="mm"><input aria-label="Adet" data-p="${i}" data-f="n" inputmode="numeric" value="${esc(p.n)}" placeholder="adet"><input aria-label="Etiket" data-p="${i}" data-f="t" value="${esc(p.t)}" placeholder="isteğe bağlı"><button type="button" class="x" data-del="${i}" aria-label="Satırı sil">×</button></div>`).join('');$('#ksample').hidden=!m.sample};
  const srows=()=>{$('#kstocks').innerHTML=m.stocks.map((s,i)=>`<div class="prow s3"><input aria-label="Stok boyu" data-s="${i}" data-f="l" inputmode="decimal" value="${esc(s.l)}" placeholder="mm"><input aria-label="Adet sınırı" data-s="${i}" data-f="n" inputmode="numeric" value="${esc(s.n)}" placeholder="sınırsız"><button type="button" class="x" data-sdel="${i}" aria-label="Boyu sil">×</button></div>`).join('');$('#kstocks').previousElementSibling.hidden=!m.stocks.length};
  rows();srows();$('#klim').checked=m.lim!==false;
  $('#kparts').addEventListener('input',e=>{const el=e.target;if(!el.dataset.f)return;m.parts[+el.dataset.p][el.dataset.f]=el.value;m.sample=false;$('#ksample').hidden=true;saveMem();kLater()});
  $('#kparts').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;m.parts.splice(+b.dataset.del,1);m.sample=false;saveMem();rows();kLater()});
  $('#kadd').onclick=()=>{m.parts.push({l:'',n:'1',t:''});saveMem();rows();$$('#kparts input[data-f=l]').pop().focus()};
  $('#kstocks').addEventListener('input',e=>{const el=e.target;if(!el.dataset.f)return;m.stocks[+el.dataset.s][el.dataset.f]=el.value;saveMem();kLater()});
  $('#kstocks').addEventListener('click',e=>{const b=e.target.closest('[data-sdel]');if(!b)return;m.stocks.splice(+b.dataset.sdel,1);saveMem();srows();kLater()});
  $('#kaddS').onclick=()=>{m.stocks.push({l:'',n:''});saveMem();srows();$$('#kstocks input[data-f=l]').pop().focus()};
  $('#klim').onchange=e=>{m.lim=e.target.checked;saveMem();kLater()};
  $('#kprof').onchange=e=>{m.prof=e.target.value;saveMem();kSync()};
  $('#koff').addEventListener('click',e=>{const t=e.target.closest('[data-oid]'),d=e.target.closest('[data-odel]');
    if(t){const id=t.dataset.oid,i=m.offOff.indexOf(id);i<0?m.offOff.push(id):m.offOff.splice(i,1);saveMem();kSync()}
    else if(d){const o=S.offcuts.find(x=>x.id===d.dataset.odel);A.confirmSheet('Artık silinsin mi?',esc(`${o?.length||''} mm artık parça havuzdan çıkarılacak (hurdaya ayrıldı veya kullanıldı).`),'Sil',()=>A.rm('offcuts',d.dataset.odel))}});
  bindTool('kesim',kLater);kSync()}},
gonye:{n:'Gönye / açı',html:()=>`<div class="card form">
  <div class="presets" id="gp"><button type="button" data-a="90">Kare 90°</button><button type="button" data-a="120">Altıgen 120°</button><button type="button" data-a="135">Sekizgen 135°</button><button type="button" data-a="108">Beşgen 108°</button></div>
  <div class="g3">${fld('a','İki profil arası açı','90','°')}${fld('w','Profil genişliği','40','mm')}${fld('L','İç ölçü (ops.)','','mm')}</div></div>
  <div class="res" id="gout"></div><div class="card"><svg class="fig" id="gsv" role="img" aria-label="Gönye birleşim çizimi"></svg><p class="note">Kırmızı çizgi kesim hattı. Testere ayarı, dik (0°) kesimden sapma olarak verilir.</p></div>`,
 init(){$('#gp').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const i=$('#tool [data-k=a]');i.value=b.dataset.a;i.dispatchEvent(new Event('input'))};
  bindTool('gonye',()=>{const a=Math.min(179,Math.max(10,V('a')||90)),w=V('w'),L=V('L'),h=a/2,ext=isFinite(w)?w/Math.tan(rad(h)):NaN;
   const out=[[f(90-h,2)+'°','testere ayarı (her iki parça)',1],[f(h,2)+'°','profil eksenine göre kesim açısı'],[isFinite(ext)?f(ext,1)+' mm':'—','uç başına uzama (iç→dış)']];
   if(isFinite(w))out.push([f(w/Math.sin(rad(h)),1)+' mm','kesim yüzü boyu']);
   if(isFinite(L)&&isFinite(ext))out.push([f(L+2*ext,1)+' mm','dış ölçü (iki ucu aynı gönye)']);
   $('#gout').innerHTML=res(out);
   const d1=[-1,0],t2=Math.PI-rad(a),d2=[Math.cos(t2),-Math.sin(t2)],len=120,sw=28,J=[0,0];
   const P1=[len*d1[0],len*d1[1]],P2=[len*d2[0],len*d2[1]];
   let b=[d1[0]+d2[0],d1[1]+d2[1]];const bl=Math.hypot(...b)||1;b=[b[0]/bl,b[1]/bl];const k=(sw/2)/Math.sin(rad(h));
   const I=[b[0]*k,b[1]*k],O=[-b[0]*k,-b[1]*k],T=[b[0]*(k+26),b[1]*(k+26)];
   const xs=[P1[0],P2[0],I[0],O[0],T[0]],ys=[P1[1],P2[1],I[1],O[1],T[1]],pad=24;
   const x0=Math.min(...xs)-pad,y0=Math.min(...ys)-pad,W=Math.max(...xs)-x0+pad,H=Math.max(...ys)-y0+pad;
   const sv=$('#gsv');sv.setAttribute('viewBox',`${x0} ${y0} ${W} ${H}`);
   sv.innerHTML=`<polyline points="${P1} ${J} ${P2}" fill="none" style="stroke:var(--pc)" stroke-width="${sw}" stroke-linejoin="miter" stroke-miterlimit="40"/><line x1="${I[0]}" y1="${I[1]}" x2="${O[0]}" y2="${O[1]}" style="stroke:var(--br)" stroke-width="3"/><text x="${T[0]}" y="${T[1]}" text-anchor="middle" dominant-baseline="middle" font-size="15" font-weight="700" style="fill:var(--ink)">${f(a,1)}°</text>`})}},
agirlik:{n:'Ağırlık',html:()=>`<div class="card form"><div class="g2">
  <label>Profil<select data-k="sh"><option value="kutu">Kutu profil</option><option value="boru">Boru</option><option value="mil">Dolu mil</option><option value="lama">Lama</option><option value="kose">Köşebent</option><option value="sac">Sac levha</option></select></label>
  <label>Malzeme<select data-k="rho"><option value="7.85">Çelik (St37)</option><option value="7.93">Paslanmaz</option><option value="2.7">Alüminyum</option><option value="8.5">Pirinç</option></select></label></div>
  <div class="g3"><span data-s="kutu kose">${fld('a','A kenarı','40','mm')}</span><span data-s="kutu kose">${fld('b','B kenarı','40','mm')}</span><span data-s="lama sac">${fld('g','Genişlik / en','50','mm')}</span>
  <span data-s="boru mil">${fld('D','Dış çap','48.3','mm')}</span><span data-s="kutu boru lama kose sac">${fld('t','Kalınlık','2','mm')}</span>
  <span data-s="kutu boru mil lama kose">${fld('Lm','Boy','6','m')}</span><span data-s="sac">${fld('sb','Boy','2000','mm')}</span>${fld('n','Adet','1','ad')}</div></div>
  <div class="res" id="aout"></div><p class="note">Köşe radüsleri hesaba katılmaz; katalog değerinden %2–4 farklı çıkabilir.</p>`,
 init(){bindTool('agirlik',()=>{const sh=$('#tool [data-k=sh]').value,rho=V('rho'),t=V('t'),n=V('n')||1;
  $$('#tool [data-s]').forEach(s=>s.style.display=s.dataset.s.split(' ').includes(sh)?'':'none');
  let Ar=NaN;const a=V('a'),b=V('b'),D=V('D'),g=V('g');
  if(sh==='kutu')Ar=2*t*(a+b)-4*t*t;else if(sh==='boru')Ar=Math.PI*(D-t)*t;else if(sh==='mil')Ar=Math.PI*D*D/4;else if(sh==='lama')Ar=g*t;else if(sh==='kose')Ar=t*(a+b-t);
  if(sh==='sac'){const kg=g*V('sb')*t*rho/1e6;$('#aout').innerHTML=res([[f(kg*n,2)+' kg','toplam ağırlık',1],[f(kg,2)+' kg','tek levha'],[f(t*rho,2)+' kg/m²','birim alan ağırlığı']]);return}
  const kgm=Ar*rho/1000;$('#aout').innerHTML=res([[f(kgm*V('Lm')*n,2)+' kg','toplam ağırlık',1],[f(kgm,3)+' kg/m','metre ağırlığı'],[f(Ar,1)+' mm²','kesit alanı']])})}},
sac:{n:'Sac açınım',html:()=>`<div class="card form"><div class="g2">${fld('t','Sac kalınlığı','2','mm')}${fld('r','İç büküm radüsü','2','mm')}${fld('th','Büküm açısı','90','°')}${fld('K','K faktörü','0.4','')}</div>
  <label>Dış ölçüler, sırayla (virgülle)<input data-k="fl" value="50, 100, 50" placeholder="Örn. 50, 100, 50" autocomplete="off"></label>
  <div class="presets" id="kp"><button type="button" data-k2="0.33">K 0,33 · r &lt; t</button><button type="button" data-k2="0.4">K 0,40 · r ≈ t</button><button type="button" data-k2="0.45">K 0,45 · r ≈ 2–3t</button></div></div>
  <div class="res" id="sout"></div><p class="note">Ölçüler dıştan dışa. Tüm bükümler aynı açıda varsayılır. K faktörü malzemeye ve kalıba göre değişir; ilk parçayı deneme bükümüyle doğrula.</p>`,
 init(){$('#kp').onclick=e=>{const b=e.target.closest('[data-k2]');if(!b)return;const i=$('#tool [data-k=K]');i.value=b.dataset.k2;i.dispatchEvent(new Event('input'))};
  bindTool('sac',()=>{const t=V('t'),r=V('r'),th=V('th'),K=V('K');const fl=String($('#tool [data-k=fl]').value).split(/[;,]\s*|\s+(?=\d)/).map(x=>num(x)).filter(x=>x>0);
   const BA=rad(th)*(r+K*t),OS=(r+t)*Math.tan(rad(th)/2),BD=2*OS-BA,nb=Math.max(0,fl.length-1),sum=fl.reduce((s,x)=>s+x,0);
   $('#sout').innerHTML=fl.length<2?res([['—','en az iki ölçü gir',1]]):res([[f(sum-nb*BD,2)+' mm','açınım boyu',1],[f(BD,2)+' mm','büküm başına düşüm'],[f(BA,2)+' mm','büküm payı (BA)'],[nb+' adet','büküm sayısı']])})}},
capraz:{n:'Çapraz / eğim',html:()=>`<div class="card form"><div class="g2">${fld('x','Yatay ölçü','1000','mm')}${fld('y','Dikey ölçü','750','mm')}</div></div><div class="res" id="cout"></div><p class="note">Ölçüleri çaprazın oturacağı iç yüzlerden alırsan çıkan boy iç köşegendir; testere ayarları dik kesimden sapmadır.</p>`,
 init(){bindTool('capraz',()=>{const x=V('x'),y=V('y'),c=Math.hypot(x,y),al=deg(Math.atan2(y,x));
  $('#cout').innerHTML=res([[f(c,1)+' mm','köşegen boyu',1],[f(al,2)+'°','yataya göre eğim açısı'],[f(90-al,2)+'°','alt uç testere ayarı'],[f(al,2)+'°','üst uç testere ayarı'],[f(y/x*100,1)+' %','eğim yüzdesi']])})}}};

function showTool(k){if(!TOOLS[k])k='kesim';MEM._t=k;saveMem();$$('#tools button').forEach(b=>b.classList.toggle('on',b.dataset.t===k));$('#tool').innerHTML=TOOLS[k].html();TOOLS[k].init()}
A.view('metal',{tab:'menu',mount(el){el.innerHTML=`<h1>Metal işleri</h1><div class="seg tools" id="tools">${Object.entries(TOOLS).map(([k,t])=>`<button data-t="${k}">${t.n}</button>`).join('')}</div><div id="tool"></div>`;
  $('#tools').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)showTool(b.dataset.t)});showTool(MEM._t||'kesim')},
 render(){if(MEM._t==='kesim')kSync()}});
}
