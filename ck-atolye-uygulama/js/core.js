/* CK Atölye — çekirdek: veri katmanı, durum, föyler, formlar, yönlendirme */
window.App=(()=>{
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{if(typeof v==='number')return isFinite(v)?v:NaN;const n=parseFloat(String(v??'').trim().replace(/\s/g,'').replace(',','.'));return isFinite(n)?n:NaN};
const f=(n,d=2)=>isFinite(n)?n.toLocaleString('tr-TR',{maximumFractionDigits:d}):'—';
const CURS={TRY:'₺',USD:'$',EUR:'€',GBP:'£'};
const sym=()=>CURS[(get('settings','main')||{}).currency]||'₺';
const money=(n,c)=>isFinite(n)?n.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(CURS[c]||sym()):'—';
const baseCur=()=>CURS[(get('settings','main')||{}).currency]?(get('settings','main')||{}).currency:'TRY';
/* sipariş para biriminden ana para birimine çarpan */
const fxOf=o=>{const c=o&&o.currency;if(!c||c===baseCur())return 1;const r=num(o.fx);return r>0?r:1};
async function fetchRate(from,to){if(from===to)return {rate:1,date:''};
  for(const q of ['?providers=TCMB','']){try{const r=await fetch(`https://api.frankfurter.dev/v2/rate/${from}/${to}${q}`);if(!r.ok)continue;const j=await r.json();if(num(j.rate)>0)return {rate:num(j.rate),date:j.date||'',src:q?'TCMB':'Frankfurter'}}catch(e){}}
  throw new Error('Kur alınamadı')}
const byName=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),'tr');
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const dtl=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);
const dIn=ms=>{if(!ms)return '';const d=new Date(ms);return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const dOut=s=>{if(!s)return null;const [y,m,d]=String(s).split('-').map(Number);if(!y)return null;return new Date(y,m-1,d,12).getTime()};
const dstr=ms=>ms?new Date(ms).toLocaleDateString('tr-TR',{day:'2-digit',month:'2-digit',year:'numeric'}):'—';
const day0=(ms=Date.now())=>{const d=new Date(ms);d.setHours(0,0,0,0);return d.getTime()};
const daysTo=ms=>Math.round((day0(ms)-day0())/864e5);
const UNITS=['adet','boy','kg','m','mm','m²','lt','paket','rulo','kutu','takım','set'];
const DEFAULT_OPS=['Kesim','Kaynak','Delik / işleme','Boya','Montaj','Paketleme'];
const COLS=['items','moves','offcuts','parties','products','orders','workorders','purchases','shipments','settings','users'];
const S={mode:'loading',canWrite:true,uid:null,names:{},loaded:false,stale:false};COLS.forEach(c=>S[c]=[]);
let sb=null,st=null;const CFG=window.CK_CONFIG||{};

const LS={get(k){try{return JSON.parse(localStorage.getItem('ck_'+k)||'{}')||{}}catch(e){return {}}},put(k,v){try{localStorage.setItem('ck_'+k,JSON.stringify(v))}catch(e){}}};
const local={subs:{},list(c){return Object.entries(LS.get(c)).map(([id,d])=>({id,...d}))},
  sub(c,cb){(this.subs[c]=this.subs[c]||[]).push(cb);cb(this.list(c));return()=>{}},
  emit(c){(this.subs[c]||[]).forEach(fn=>fn(this.list(c)))},
  async set(c,id,d){const m=LS.get(c);m[id]=JSON.parse(JSON.stringify(d));LS.put(c,m);this.emit(c)},
  async del(c,id){const m=LS.get(c);delete m[id];LS.put(c,m);this.emit(c)}};
/* Supabase deposu: tüm kayıtlar docs(coll,id,data) tablosunda; açılışta hepsi okunur, sonra canlı değişiklikler dinlenir */
const mapErr=e=>{const m=(e&&e.message)||'';S.lastErr=[e&&e.code,m,e&&e.hint].filter(Boolean).join(' · ');return {code:/jwt|token|auth/i.test(m)?'revoked':(e&&e.code==='42501')||/row-level security/i.test(m)?'denied':'unavailable',message:m}};
const supa={cache:{},subs:{},ready:false,dirty:new Set(),loadedAt:0,
  list(c){return Object.values(this.cache[c]||{})},
  emit(c){(this.subs[c]||[]).forEach(fn=>fn(this.list(c),{fromCache:!this.ready}))},
  sub(c,cb){(this.subs[c]=this.subs[c]||[]).push(cb);cb(this.list(c),{fromCache:!this.ready});return()=>{}},
  apply(row,del){const c=row&&row.coll;if(!c||!row.id)return;const m=this.cache[c]=this.cache[c]||{};if(del)delete m[row.id];else m[row.id]={...(row.data||{}),id:row.id};this.dirty.add(c)},
  flush(){const d=[...this.dirty];this.dirty.clear();d.forEach(c=>this.emit(c));this.snap()},
  snap(){clearTimeout(this.st);this.st=setTimeout(()=>{try{localStorage.setItem('ck_snap',JSON.stringify(this.cache))}catch(e){}},1500)},
  restore(){try{const x=JSON.parse(localStorage.getItem('ck_snap')||'null');if(x&&typeof x==='object')this.cache=x}catch(e){}
    for(const q of Q.get()){const m=this.cache[q.c]=this.cache[q.c]||{};if(q.op==='del')delete m[q.id];else m[q.id]={...q.data,id:q.id}}},
  async loadAll(){const all={},N=1000;let from=0;
    for(;;){const {data,error}=await sb.from('docs').select('coll,id,data').order('coll').order('id').range(from,from+N-1);if(error)throw mapErr(error);
      for(const r of data)(all[r.coll]=all[r.coll]||{})[r.id]={...(r.data||{}),id:r.id};if(data.length<N)break;from+=N}
    for(const q of Q.get()){const m=all[q.c]=all[q.c]||{};if(q.op==='del')delete m[q.id];else m[q.id]={...q.data,id:q.id}}
    this.cache=all;this.ready=true;this.loadedAt=Date.now();COLS.forEach(c=>this.emit(c));this.snap()},
  async set(c,id,d){const data=JSON.parse(JSON.stringify(d));delete data.id;const prev=(this.cache[c]||{})[id];this.apply({coll:c,id,data});this.flush();
    if(!navigator.onLine||Q.get().length)return enqueue({op:'set',c,id,data});
    const {error}=await sb.from('docs').upsert({coll:c,id,data});if(error){if(isNet(error))return enqueue({op:'set',c,id,data},true);this.restoreOne(c,id,prev);throw mapErr(error)}},
  async del(c,id){const prev=(this.cache[c]||{})[id];this.apply({coll:c,id},true);this.flush();
    if(!navigator.onLine||Q.get().length)return enqueue({op:'del',c,id});
    const {error}=await sb.from('docs').delete().eq('coll',c).eq('id',id);if(error){if(isNet(error))return enqueue({op:'del',c,id},true);this.restoreOne(c,id,prev);throw mapErr(error)}},
  restoreOne(c,id,prev){if(prev){const {id:_,...data}=prev;this.apply({coll:c,id,data})}else this.apply({coll:c,id},true);this.flush()},
  async bulk(rows){for(let i=0;i<rows.length;i+=500){const {error}=await sb.from('docs').upsert(rows.slice(i,i+500));if(error)throw mapErr(error)}await this.loadAll()}};
const isNet=e=>!navigator.onLine||/fetch|network|load failed|timed? ?out|offline/i.test(((e&&e.message)||'')+' '+((e&&e.details)||''));
const Q={get(){try{return JSON.parse(localStorage.getItem('ck_queue')||'[]')}catch(e){return []}},put(q){try{localStorage.setItem('ck_queue',JSON.stringify(q))}catch(e){}}};
function enqueue(it,net){const q=Q.get().filter(x=>!(x.c===it.c&&x.id===it.id));q.push({...it,ts:Date.now()});Q.put(q);
  if((net||!navigator.onLine)&&(!enqueue.told||Date.now()-enqueue.told>60000)){enqueue.told=Date.now();toast('İnternet yok: kayıt telefonda bekliyor, bağlantı gelince gönderilecek')}
  if(navigator.onLine&&!net)setTimeout(flushQueue,50);renderStatus()}
let flushing=false;
async function flushQueue(){if(flushing||!sb||!navigator.onLine)return;let q=Q.get();if(!q.length)return;flushing=true;renderStatus();let sent=0;
  try{while(q.length){const it=q[0];const r=it.op==='del'?await sb.from('docs').delete().eq('coll',it.c).eq('id',it.id):await sb.from('docs').upsert({coll:it.c,id:it.id,data:it.data});
      if(r.error){if(isNet(r.error))break;S.lastErr='Bekleyen kayıt gönderilemedi: '+r.error.message;toast('Bekleyen bir kayıt sunucu tarafından reddedildi')}else sent++;
      q=Q.get();q.shift();Q.put(q)}}
  catch(e){}finally{flushing=false}
  if(sent)toast(sent+' bekleyen kayıt gönderildi');renderStatus()}
setInterval(()=>{if(Q.get().length)flushQueue()},30000);
let rtT=0,rtDown=false;
function realtime(){sb.channel('docs-all').on('postgres_changes',{event:'*',schema:'public',table:'docs'},p=>{
    if(p.eventType==='DELETE')supa.apply(p.old,true);else supa.apply(p.new);clearTimeout(rtT);rtT=setTimeout(()=>supa.flush(),80)})
  .subscribe((st,err)=>{if(err)S.lastErr='Canlı bağlantı: '+(err.message||st);if(st==='SUBSCRIBED'){if(rtDown||!supa.ready)resync();else flushQueue();rtDown=false;S.live=true}
    else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'||st==='CLOSED'){rtDown=true;S.live=false}renderStatus()})}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;if(!supa.ready||Date.now()-supa.loadedAt>120000)resync();else flushQueue()});
function resync(){if(!sb||!S.uid)return Promise.resolve();return flushQueue().then(()=>supa.loadAll()).then(()=>{S.stale=false;S.loaded=true;render()}).catch(()=>{})}
window.addEventListener('online',()=>{renderStatus();resync()});window.addEventListener('offline',()=>renderStatus());

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),3000)}
function handleErr(e){const c=e&&e.code;
  if(c==='quota_exceeded')toast('Kayıt kapasitesi doldu; eski kayıtları temizlemek gerekiyor.');
  else if(c==='denied')toast('Bu işlem için yetkin yok.');
  else if(c==='revoked'){toast('Oturum sona erdi; yeniden giriş yap.');showLogin('login')}
  else toast('Kaydedilemedi. Bağlantıyı kontrol edip tekrar dene.')}
async function op(fn){if(!S.canWrite||!st){toast('Şu an kayıt yapılamıyor');return false}
  try{await fn();return true}catch(e){if(e&&e.code==='unavailable'){await new Promise(r=>setTimeout(r,500+Math.random()*700));try{await fn();return true}catch(e2){handleErr(e2);return false}}handleErr(e);return false}}
const put=(c,id,d)=>op(()=>st.set(c,id,d));
const rm=(c,id)=>op(()=>st.del(c,id));
const get=(c,id)=>S[c].find(x=>x.id===id);
function upd(c,id,patch){const cur=get(c,id)||{};const {id:_i,...rest}=cur;return put(c,id,{...rest,...patch,updatedAt:Date.now()})}
const add=(c,d)=>{const id=newId();return put(c,id,{...d,createdAt:Date.now(),by:S.uid||null}).then(ok=>ok?id:null)};

function settings(){const s=get('settings','main')||{};
  return {company:s.company||'',rate:num(s.rate)||0,vat:isFinite(num(s.vat))?num(s.vat):20,ops:Array.isArray(s.ops)&&s.ops.length?s.ops:DEFAULT_OPS,currency:CURS[s.currency]?s.currency:'TRY',modules:s.modules||{}}}
const mod=m=>settings().modules[m]!==false;
const MODS={teklif:'Teklifler',urun:'Ürün reçeteleri ve malzeme ihtiyacı',uretim:'Üretim (iş emirleri)',satinalma:'Satın alma',sevk:'Sevkiyat ve irsaliye',rapor:'Raporlar',metal:'Metal araçları (kesim planı vb.)'};
function theme(t){if(t!==undefined){try{t?localStorage.setItem('ck_theme',t):localStorage.removeItem('ck_theme')}catch(e){}}
  let v='';try{v=localStorage.getItem('ck_theme')||''}catch(e){}const r=document.documentElement;if(v==='light'||v==='dark')r.dataset.theme=v;else delete r.dataset.theme;return v}
function nextNo(prefix,coll){let mx=0;const re=new RegExp('^'+prefix+'-(\\d+)$');for(const d of S[coll]){const m=String(d.no||'').match(re);if(m)mx=Math.max(mx,+m[1])}return prefix+'-'+String(mx+1).padStart(4,'0')}
function stocks(){const m={};for(const x of S.moves){const q=num(x.qty);if(!isFinite(q))continue;m[x.itemId]=(m[x.itemId]||0)+(x.type==='out'?-q:q)}return m}
const partyName=id=>get('parties',id)?.name||'—';

/* ---------- föyler ---------- */
let sheetRefresh=null,sheetAfter=null;
function openSheet(html,refresh,after){$('#sh').innerHTML=typeof html==='function'?html():html;sheetRefresh=refresh||(typeof html==='function'?html:null);sheetAfter=after||null;if(after)after();
  const s=$('#sheet');const was=!s.hidden;s.hidden=false;if(!was){$('.panel').scrollTop=0;requestAnimationFrame(()=>requestAnimationFrame(()=>s.classList.add('on')))}}
function closeSheet(){const s=$('#sheet');sheetRefresh=null;sheetAfter=null;s.classList.remove('on');setTimeout(()=>{if(!s.classList.contains('on')){s.hidden=true;$('#sh').innerHTML=''}},230)}
function confirmSheet(title,html,yes,fn,danger=true){openSheet(`<h2>${esc(title)}</h2><div>${html}</div><div class="acts"><button class="btn" data-act="close">Vazgeç</button><button class="btn ${danger?'danger':'pri'}" id="cyes">${esc(yes)}</button></div>`);
  $('#cyes').onclick=async e=>{e.target.disabled=true;const r=await fn();if(r!==false&&!$('#cyes'))return;if(r!==false)closeSheet();else if($('#cyes'))$('#cyes').disabled=false}}
async function copyText(txt,okMsg){try{await navigator.clipboard.writeText(txt);toast(okMsg||'Kopyalandı')}catch(e){openSheet(`<h2>Kopyala</h2><p class="hint">Otomatik kopyalanamadı; metni seçip kopyala.</p><textarea class="ta" readonly>${esc(txt)}</textarea><div class="acts"><button class="btn" data-act="close">Kapat</button></div>`)}}

/* ---------- form yardımcıları ---------- */
const fi=(k,l,v,o={})=>`<label>${l}${o.unit?`<span class="in-u">`:''}<input name="${k}" value="${esc(v??'')}"${o.type?` type="${o.type}"`:''}${o.im?` inputmode="${o.im}"`:''}${o.ph?` placeholder="${esc(o.ph)}"`:''}${o.list?` list="${o.list}"`:''} maxlength="${o.max||120}" autocomplete="off">${o.unit?`<i>${o.unit}</i></span>`:''}</label>`;
const fs=(k,l,opts,v)=>`<label>${l}<select name="${k}">${opts.map(([a,b])=>`<option value="${esc(a)}"${String(a)===String(v??'')?' selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
const fa=(k,l,v,ph)=>`<label>${l}<textarea name="${k}" maxlength="2000" placeholder="${esc(ph||'')}">${esc(v??'')}</textarea></label>`;
/* satır editörü: cols=[{k,l,t:'text'|'num'|'sel',opts:()=>[[v,l]],full}] */
function leHtml(id,cols,rows,addLabel){return `<div class="le" id="${id}">${rows.map((r,i)=>`<div class="lr${cols.filter(c=>!c.full).length===2?' c2':''}">${cols.map(c=>{const v=r[c.k]??'';
    const inner=c.t==='sel'?`<select data-i="${i}" data-c="${c.k}">${c.opts().map(([a,b])=>`<option value="${esc(a)}"${String(a)===String(v)?' selected':''}>${esc(b)}</option>`).join('')}</select>`
      :`<input data-i="${i}" data-c="${c.k}" value="${esc(v)}"${c.t==='num'?' inputmode="decimal"':''}${c.list?` list="${c.list}"`:''} placeholder="${esc(c.ph||'')}" autocomplete="off">`;
    return `<label class="${c.full?'full':''}">${c.l}${inner}</label>`}).join('')}<button type="button" class="x" data-del="${i}" aria-label="Satırı sil">×</button></div>`).join('')}</div>
  <button type="button" class="btn ghost sm" data-add="${id}" style="width:100%;margin-top:8px">+ ${addLabel||'Satır ekle'}</button>`}
function leBind(root,id,cols,rows,blank,onChange){const box=()=>$('#'+id,root);
  const redraw=()=>{const host=box().parentNode,tmp=document.createElement('div');tmp.innerHTML=leHtml(id,cols,rows,$(`[data-add="${id}"]`,root).textContent.replace(/^\+\s*/,''));box().replaceWith(tmp.children[0]);bindInner();onChange&&onChange()};
  const bindInner=()=>{const b=box();
    b.addEventListener('input',e=>{const el=e.target;if(el.dataset.c==null)return;rows[+el.dataset.i][el.dataset.c]=el.value;onChange&&onChange(rows[+el.dataset.i],el.dataset.c)});
    b.addEventListener('change',e=>{const el=e.target;if(el.tagName!=='SELECT')return;const r=rows[+el.dataset.i];r[el.dataset.c]=el.value;const c=cols.find(c=>c.k===el.dataset.c);if(c&&c.pick&&c.pick(r))redraw();else onChange&&onChange(r,el.dataset.c)});
    b.addEventListener('click',e=>{const d=e.target.closest('[data-del]');if(!d)return;rows.splice(+d.dataset.del,1);redraw()})};
  bindInner();$(`[data-add="${id}"]`,root).onclick=()=>{rows.push(blank());redraw();const ins=$$('#'+id+' .lr',root).pop();ins&&$('input,select',ins).focus()}}
const opt=(arr,emptyLabel)=>()=>[...(emptyLabel!=null?[['',emptyLabel]]:[]),...arr()];

/* ---------- görünümler ---------- */
const VIEWS={},ACTS={};let cur=null;
function view(name,def){VIEWS[name]=def}
function act(name,fn){ACTS[name]=fn}
function go(h){if(location.hash==='#'+h)route();else location.hash=h}
function route(){let v=location.hash.slice(1);if(!VIEWS[v])v='panel';if(!$('#sheet').hidden)closeSheet();
  $$('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));
  const tab=VIEWS[v].tab||v;$$('.tabs a').forEach(a=>a.classList.toggle('on',a.dataset.v===tab));
  const el=$('#v-'+v);if(!el.dataset.m){el.dataset.m=1;VIEWS[v].mount&&VIEWS[v].mount(el)}
  cur=v;VIEWS[v].render&&VIEWS[v].render(el);window.scrollTo(0,0);render()}
let rq=0;
function render(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;renderStatus();if(cur&&VIEWS[cur].render)VIEWS[cur].render($('#v-'+cur));
  Object.values(VIEWS).forEach(v=>v.always&&v.always());
  if(sheetRefresh&&!$('#sheet').hidden){const a=document.activeElement;if(!(a&&$('#sh').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))){const y=$('.panel').scrollTop;$('#sh').innerHTML=sheetRefresh();if(sheetAfter)sheetAfter();$('.panel').scrollTop=y}}})}
function renderStatus(){const c=$('#status');let t='Bağlanıyor…',cl='';
  const qn=S.mode==='cloud'?Q.get().length:0;
  if(S.mode==='local'){t='Bu cihazda';cl='loc'}else if(S.mode==='cloud'){if(!navigator.onLine){t='Çevrimdışı'+(qn?' · '+qn+' bekliyor':'');cl='warn'}else if(qn){t=(flushing?'Gönderiliyor · ':'Bekleyen · ')+qn;cl='warn'}else if(S.stale||!S.loaded){t='Bağlanıyor…';cl='warn'}else if(S.live===false){t='Yeniden bağlanıyor';cl='warn'}else{t='Çevrimiçi';cl='ok'}}
  c.textContent=t;c.className='chip '+cl;document.body.classList.toggle('ro',S.mode==='loading'||!S.canWrite)}

document.addEventListener('click',e=>{
  if(e.target.classList&&e.target.classList.contains('scrim'))return closeSheet();
  const b=e.target.closest('[data-act]');if(!b)return;const fn=ACTS[b.dataset.act]||(b.dataset.act==='close'?closeSheet:null);if(!fn)return;
  e.preventDefault();fn(b.dataset.id,b,e)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)closeSheet()});
ACTS.statusInfo=()=>openSheet(()=>`<h2>Bağlantı durumu</h2><dl class="kv"><dt>Adres</dt><dd>${esc(location.protocol==='file:'?'Dosyadan açılmış (file://) — GitHub adresinden aç':location.host)}</dd><dt>Mod</dt><dd>${S.mode==='cloud'?'Supabase':S.mode==='local'?'Bu cihaz':'Başlıyor'}</dd><dt>Sunucu</dt><dd>${esc(CFG.url||'tanımlı değil')}</dd><dt>Kütüphane</dt><dd>${window.supabase?'yüklendi':'YÜKLENEMEDİ'}</dd><dt>Oturum</dt><dd>${esc(S.email||'giriş yapılmadı')}</dd><dt>İnternet</dt><dd>${navigator.onLine?'var':'yok'}</dd><dt>Veri</dt><dd>${S.loaded?'yüklendi ('+COLS.reduce((n,c)=>n+S[c].length,0)+' kayıt)':'yüklenmedi'}</dd><dt>Canlı bağlantı</dt><dd>${S.live?'açık':S.live===false?'kopuk':'—'}</dd><dt>Bekleyen kayıt</dt><dd>${S.mode==='cloud'?Q.get().length:0}</dd><dt>Son hata</dt><dd>${esc(S.lastErr||'yok')}</dd></dl><div class="acts"><button class="btn pri" data-act="retryLoad">Tekrar dene</button><button class="btn" data-act="close">Kapat</button></div>`);
ACTS.retryLoad=async()=>{if(!sb)return location.reload();await flushQueue();const {data}=await sb.auth.getSession();if(!data.session){closeSheet();return showLogin('login')}S.lastErr='';try{await supa.loadAll();S.stale=false;S.loaded=true;toast('Bağlandı')}catch(e){toast('Olmadı: '+(S.lastErr||e.message))}render()};
window.addEventListener('hashchange',route);

function resolveNames(){S.names={};for(const u of S.users)S.names[u.id]=u.name||String(u.email||'').split('@')[0]}
let started=false;
function start(){if(started)return;started=true;let tm=setTimeout(()=>{if(!S.loaded&&S.mode==='cloud'){S.stale=true;renderStatus()}},10000);
  const done=m=>{if(!m||!m.fromCache){S.loaded=true;S.stale=false;clearTimeout(tm)}};
  const err=e=>{clearTimeout(tm);S.loaded=true;handleErr(e);render()};
  COLS.forEach(c=>st.sub(c,(a,m)=>{S[c]=a;if(c==='items'||c==='orders')done(m);if(c==='users')resolveNames();render()},err))}

/* ---------- giriş ---------- */
function showLogin(mode){let el=$('#login');if(!el){el=document.createElement('div');el.id='login';document.body.appendChild(el)}
  const reset=mode==='reset';
  el.innerHTML=`<form id="fLogin" class="form" novalidate><h1>CK Atölye</h1><p class="hint">${reset?'Yeni şifreni belirle.':'Devam etmek için giriş yap.'}</p>
  ${reset?'':`<label>E-posta<input name="email" type="email" autocomplete="username" inputmode="email" required></label>`}
  <label>${reset?'Yeni şifre':'Şifre'}<input name="pw" type="password" autocomplete="${reset?'new-password':'current-password'}" required minlength="6"></label>
  <p class="warn" id="lwarn" hidden></p>
  <button class="btn pri">${reset?'Şifreyi kaydet':'Giriş yap'}</button>
  ${reset?'':'<button type="button" class="link" id="lforgot">Şifremi unuttum</button>'}</form>`;
  el.hidden=false;document.body.classList.add('locked');
  const F=$('#fLogin'),w=$('#lwarn'),warn=m=>{w.hidden=false;w.textContent=m};
  F.onsubmit=async e=>{e.preventDefault();const b=$('button.pri',F);b.disabled=true;
    try{if(reset){if(F.pw.value.length<6)return warn('Şifre en az 6 karakter olmalı.');const {error}=await sb.auth.updateUser({password:F.pw.value});if(error)return warn(error.message);toast('Şifre güncellendi');const {data}=await sb.auth.getSession();if(data.session)afterLogin(data.session)}
      else{const {data,error}=await sb.auth.signInWithPassword({email:F.email.value.trim(),password:F.pw.value});if(error)return warn(/invalid/i.test(error.message)?'E-posta ya da şifre hatalı.':error.message);afterLogin(data.session)}}
    catch(x){warn('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.')}finally{b.disabled=false}};
  const fg=$('#lforgot');if(fg)fg.onclick=async()=>{const em=F.email.value.trim();if(!em)return warn('Önce e-postanı yaz.');
    const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});warn(error?error.message:'Şifre yenileme bağlantısı e-postana gönderildi.')};
  setTimeout(()=>$('input',F).focus(),100)}
function hideLogin(){const el=$('#login');if(el)el.hidden=true;document.body.classList.remove('locked')}
async function afterLogin(session){if(!session)return;hideLogin();S.uid=session.user.id;S.email=session.user.email;start();
  await flushQueue();
  if(!navigator.onLine){S.stale=true;render()}else try{await Promise.race([supa.loadAll(),new Promise((_,rj)=>setTimeout(()=>rj({message:'Sunucu 15 sn içinde yanıt vermedi'}),15000))]);S.stale=false;S.loaded=true}catch(e){S.stale=true;S.lastErr=S.lastErr||e.message;if(navigator.onLine)toast('Veriler alınamadı. Ayrıntı için üstteki durum etiketine dokun.')}
  if(!afterLogin.rt){afterLogin.rt=1;realtime()}
  const me=get('users',S.uid);if(supa.ready&&(!me||me.email!==S.email))supa.set('users',S.uid,{...(me||{}),email:S.email,name:me?.name||'',lastSeen:Date.now()}).catch(()=>{});
  render()}
async function signOut(){try{await sb.auth.signOut()}catch(e){}try{localStorage.removeItem('ck_snap')}catch(e){}location.reload()}

async function init(){const h0=location.hash+location.search;route();render();
  if(CFG.url&&CFG.key){
    if(!window.supabase){S.mode='cloud';S.stale=true;renderStatus();showLogin('login');const w=$('#lwarn');w.hidden=false;w.textContent='Bağlantı kütüphanesi yüklenemedi; internet bağlantını kontrol edip sayfayı yenile.';return}
    sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    S.mode='cloud';st=supa;supa.restore();
    sb.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY')setTimeout(()=>showLogin('reset'),0)});
    const {data}=await sb.auth.getSession();
    if(/type=(recovery|invite)/.test(h0)&&data.session){showLogin('reset');return}
    if(!data.session){showLogin('login');return}
    afterLogin(data.session)}
  else{st=local;S.mode='local';render();start()}}
async function importBackup(obj){const rows=[];for(const c of COLS){const arr=Array.isArray(obj[c])?obj[c]:[];for(const d of arr){if(!d||!d.id)continue;const {id,...data}=d;rows.push({coll:c,id:String(id),data})}}
  if(!rows.length)return 0;if(st===supa)await supa.bulk(rows);else for(const r of rows)await local.set(r.coll,r.id,r.data);return rows.length}

return {$,$$,esc,num,f,money,byName,newId,dtl,dIn,dOut,dstr,day0,daysTo,UNITS,DEFAULT_OPS,S,LS,toast,put,rm,upd,add,get,settings,nextNo,stocks,partyName,
  openSheet,closeSheet,confirmSheet,copyText,baseCur,fxOf,fetchRate,sym,CURS,mod,MODS,theme,fi,fs,fa,leHtml,leBind,opt,view,act,go,route,render,init,signOut,importBackup,COLS,get sb(){return sb}};
})();
