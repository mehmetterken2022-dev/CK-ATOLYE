/* Hazır malzeme kütüphanesi: standart profil, boru, lama, köşebent, mil, NPU/NPI/HEA ve sac */
{const A=App,{$,$$,esc,num,f,S}=A;
const BOX_T=[1,1.2,1.5,2,2.5,3,4,5,6],box=(d,t)=>2*t*(d[0]+d[1])-4*t*t;
const CAT={
  kutu:{n:'Kare kutu',sizes:[[15,15],[20,20],[25,25],[30,30],[40,40],[50,50],[60,60],[70,70],[80,80],[100,100],[120,120],[150,150]],t:BOX_T,L:6000,area:box,key:(d,t)=>`${d[0]}x${d[1]}x${f(t,1)} kutu`},
  dikd:{n:'Dikdörtgen kutu',sizes:[[20,30],[20,40],[30,40],[30,50],[30,60],[40,60],[40,80],[50,100],[60,120],[80,120],[100,150],[100,200]],t:BOX_T,L:6000,area:box,key:(d,t)=>`${d[0]}x${d[1]}x${f(t,1)} kutu`},
  boru:{n:'Boru',sizes:[[21.3],[26.9],[33.7],[42.4],[48.3],[60.3],[76.1],[88.9],[114.3]],t:[1.5,2,2.5,2.9,3.2,3.6,4,5],L:6000,area:(d,t)=>Math.PI*(d[0]-t)*t,key:(d,t)=>`Ø${f(d[0],1)}x${f(t,1)} boru`},
  lama:{n:'Lama',sizes:[[15],[20],[25],[30],[40],[50],[60],[80],[100],[120]],t:[3,4,5,6,8,10,12],L:6000,area:(d,t)=>d[0]*t,key:(d,t)=>`${d[0]}x${f(t,1)} lama`},
  kose:{n:'Köşebent',sizes:[[20],[25],[30],[35],[40],[45],[50],[60],[70],[80],[100]],t:[3,4,5,6,7,8,10],L:6000,area:(d,t)=>t*(2*d[0]-t),key:(d,t)=>`${d[0]}x${d[0]}x${f(t,1)} köşebent`},
  silme:{n:'Kare dolu',sizes:[[10],[12],[14],[16],[20],[25],[30],[40],[50]],L:6000,area:d=>d[0]*d[0],key:d=>`${d[0]}x${d[0]} kare dolu`},
  mil:{n:'Yuvarlak mil',sizes:[[8],[10],[12],[14],[16],[20],[25],[30],[40],[50],[60]],L:6000,area:d=>Math.PI*d[0]*d[0]/4,key:d=>`Ø${d[0]} mil`},
  npu:{n:'NPU',table:[['NPU 80',8.64],['NPU 100',10.6],['NPU 120',13.4],['NPU 140',16],['NPU 160',18.8],['NPU 180',22],['NPU 200',25.3],['NPU 220',29.4],['NPU 240',33.2]],L:12000,steel:true},
  npi:{n:'NPI',table:[['NPI 80',5.94],['NPI 100',8.34],['NPI 120',11.1],['NPI 140',14.3],['NPI 160',17.9],['NPI 180',21.9],['NPI 200',26.2],['NPI 220',31.1],['NPI 240',36.2]],L:12000,steel:true},
  hea:{n:'HEA',table:[['HEA 100',16.7],['HEA 120',19.9],['HEA 140',24.7],['HEA 160',30.4],['HEA 180',35.5],['HEA 200',42.3],['HEA 220',50.5],['HEA 240',60.3]],L:12000,steel:true},
  sac:{n:'Sac levha',sizes:[[1000,2000],[1250,2500],[1500,3000]],t:[0.5,0.8,1,1.2,1.5,2,2.5,3,4,5,6,8,10],sheet:true}};
const MATS=[['siyah','Siyah çelik',7.85,''],['galvaniz','Galvaniz',7.85,' galvaniz'],['paslanmaz','Paslanmaz',7.93,' paslanmaz'],['alu','Alüminyum',2.7,' alüminyum']];
const tOk=(c,d,t)=>!c.t||(c.sheet?true:t<=Math.min(...d)/(c===CAT.lama||c===CAT.kose?2.5:7));
const st={type:'kutu',mat:'siyah',si:4,t:2,L:'',pkg:'',qty:'',min:''};

function spec(){const c=CAT[st.type],m=MATS.find(x=>x[0]===st.mat)||MATS[0];
  if(c.table){const [nm,kgm]=c.table[Math.min(st.si,c.table.length-1)];return {key:nm,kgm,unit:'boy',cat:'Profil',L:num(st.L)||c.L,name:`${nm} ${f((num(st.L)||c.L)/1000,1)} m`}}
  const d=c.sizes[Math.min(st.si,c.sizes.length-1)],t=c.t?num(st.t):0;
  if(c.sheet){const kg=d[0]*d[1]*t*m[2]/1e6;return {key:`${f(t,1)} mm sac${m[3]}`,kgpc:kg,unit:'adet',cat:'Sac',name:`${f(t,1)} mm sac${m[3]} ${d[0]}x${d[1]}`,sheet:true}}
  const kgm=c.area(d,t)*m[2]/1000,key=c.key(d,t)+m[3],L=num(st.L)||c.L;return {key,kgm,unit:'boy',cat:'Profil',L,name:`${key} ${f(L/1000,1)} m`}}

function open(){A.openSheet(html,null,bind)}
function html(){const c=CAT[st.type],mats=c.steel?MATS.slice(0,2):MATS;if(!mats.find(m=>m[0]===st.mat))st.mat='siyah';
  const sizes=c.table?c.table.map((r,i)=>[i,r[0]]):c.sizes.map((d,i)=>[i,c===CAT.boru||c===CAT.mil?'Ø'+f(d[0],1):d.join('x')]);
  if(st.si>=sizes.length)st.si=0;const d=c.sizes?c.sizes[st.si]:null,ts=c.t?c.t.filter(t=>tOk(c,d,t)):[];if(c.t&&!ts.includes(num(st.t)))st.t=ts[Math.min(2,ts.length-1)];
  const sp=spec(),dup=S.items.find(i=>sp.sheet?i.name===sp.name:(i.profile===sp.key&&num(i.lengthMm)===sp.L));
  const boyKg=sp.sheet?sp.kgpc:sp.kgm*sp.L/1000,pr=num(st.pkg)>0?num(st.pkg)*boyKg:NaN;
  return `<h2>Kütüphaneden ekle</h2>
  <div class="chips" id="kt">${Object.entries(CAT).map(([k,v])=>`<button type="button" data-k="${k}" class="${st.type===k?'on':''}">${v.n}</button>`).join('')}</div>
  <form id="fKat" class="form" novalidate>
  <div class="g2">${A.fs('size',c.table?'Profil':'Ölçü (mm)',sizes,st.si)}${c.t?A.fs('t','Kalınlık (mm)',ts.map(t=>[t,f(t,1)]),st.t):A.fs('mat','Malzeme',mats.map(m=>[m[0],m[1]]),st.mat)}</div>
  <div class="g2">${c.t?A.fs('mat','Malzeme',mats.map(m=>[m[0],m[1]]),st.mat):''}${sp.sheet?'':A.fi('L','Boy',st.L||c.L,{im:'numeric',unit:'mm'})}</div>
  <div class="res"><div class="main" style="grid-column:1/-1"><b style="white-space:normal;font-size:24px">${esc(sp.name)}</b><span>kaydedilecek ad</span></div><div><b>${sp.sheet?f(sp.kgpc,1)+' kg':f(sp.kgm,2)+' kg/m'}</b><span>${sp.sheet?'levha ağırlığı':'metre ağırlığı · boy '+f(boyKg,1)+' kg'}</span></div></div>
  <div class="g3">${A.fi('pkg','Kg fiyatı (ops.)',st.pkg,{im:'decimal',unit:A.sym()})}${A.fi('qty','Başlangıç stoğu',st.qty,{im:'decimal',unit:sp.unit})}${A.fi('min','Kritik seviye',st.min,{im:'decimal',unit:sp.unit})}</div>
  ${isFinite(pr)?`<p class="hint">${sp.sheet?'Levha':'Boy'} fiyatı: <b>${A.money(pr)}</b></p>`:''}
  ${dup?`<p class="warn">Bu kalem stokta zaten var: ${esc(dup.name)}. <a href="#" data-act="itemDetail" data-id="${esc(dup.id)}">Aç</a></p>`:''}
  <p class="note">${c.table?'Ağırlıklar standart tablo değerleridir.':'Ağırlık köşe radüsü olmadan hesaplanır; katalogdan %2–4 farklı olabilir.'}</p>
  <div class="acts"><button type="button" class="btn" data-act="close">Kapat</button><button type="button" class="btn" id="kadd2">Ekle, devam et</button><button class="btn pri">Ekle</button></div></form>`}
function bind(){const F=$('#fKat');if(!F)return;const re=()=>{$('#sh').innerHTML=html();bind()};
  $('#kt').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;st.type=b.dataset.k;st.si=0;st.L='';re()};
  F.size.onchange=()=>{st.si=+F.size.value;re()};if(F.t)F.t.onchange=()=>{st.t=num(F.t.value);re()};F.mat.onchange=()=>{st.mat=F.mat.value;re()};
  let tm;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>{const a=document.activeElement?.name;re();const el=a&&$('#fKat [name='+a+']');if(el){el.focus();const v=el.value;el.value='';el.value=v}},600)};
  if(F.L)F.L.oninput=()=>{st.L=F.L.value;later()};F.pkg.oninput=()=>{st.pkg=F.pkg.value;later()};F.qty.oninput=()=>{st.qty=F.qty.value};F.min.oninput=()=>{st.min=F.min.value};
  const save=async(again)=>{if(F.L)st.L=F.L.value;st.pkg=F.pkg.value;st.qty=F.qty.value;st.min=F.min.value;const sp=spec();
    const boyKg=sp.sheet?sp.kgpc:sp.kgm*sp.L/1000,pkg=num(st.pkg),mn=num(st.min),q=num(st.qty);
    const doc={name:sp.name,unit:sp.unit,category:sp.cat,price:pkg>0?Math.round(pkg*boyKg*100)/100:null,pricePerKg:pkg>0?pkg:null,minQty:isFinite(mn)?mn:null,
      profile:sp.sheet?'':sp.key,lengthMm:sp.sheet?null:sp.L,kgPerM:sp.sheet?null:Math.round(sp.kgm*1000)/1000,kgPerPc:Math.round(boyKg*100)/100,code:'',location:'',supplierId:null};
    const id=await A.add('items',doc);if(!id)return;
    if(q>0)await A.put('moves',A.newId(),{itemId:id,itemName:doc.name,unit:doc.unit,type:'in',qty:q,note:'Başlangıç stoğu',at:Date.now(),by:S.uid||null});
    A.toast(doc.name+' eklendi');st.qty='';st.min='';if(again)re();else A.closeSheet()};
  F.onsubmit=e=>{e.preventDefault();save(false)};$('#kadd2').onclick=()=>save(true)}
A.act('katalog',open);A.catalog=CAT;
}
