/* Dosya ekleri: Supabase Storage "ekler" kovası; sipariş, teklif ve ürünlere çizim, fotoğraf, PDF */
{const A=App,{$,$$,esc,num,f,S}=A;
const BUCKET='ekler',MAX=20*1024*1024;
const kb=n=>n>1048576?f(n/1048576,1)+' MB':f(n/1024,0)+' KB';
const icon=t=>/^image\//.test(t)?'Fotoğraf':/pdf/.test(t)?'PDF':/dwg|dxf|step|stp|igs/.test(t)?'Çizim':'Dosya';
A.filesSection=(coll,doc)=>{const fl=Array.isArray(doc.files)?doc.files:[];
  return `<h3>Dosyalar${fl.length?' ('+fl.length+')':''}</h3>${fl.length?`<div class="list">${fl.map((x,i)=>`<div class="row" style="cursor:default"><span class="rn"><b>${esc(x.name)}</b><small>${icon(x.type||'')} · ${kb(x.size||0)} · ${A.dstr(x.at)}</small></span><span class="acts" style="margin:0;flex:none"><button class="btn sm" data-act="fileOpen" data-id="${esc(coll+'|'+doc.id+'|'+i)}">Aç</button><button class="btn sm w" data-act="fileDel" data-id="${esc(coll+'|'+doc.id+'|'+i)}" aria-label="Dosyayı sil">×</button></span></div>`).join('')}</div>`:'<p class="hint">Çizim, fotoğraf ya da PDF ekleyebilirsin.</p>'}
  <label class="btn w" style="margin-top:8px;width:100%">+ Dosya ekle<input type="file" multiple hidden data-up="${esc(coll)}" data-doc="${esc(doc.id)}" accept="image/*,application/pdf,.dwg,.dxf,.step,.stp,.xlsx,.xls,.docx,.doc,.txt,.zip"></label>`};
const store=()=>A.sb&&A.sb.storage.from(BUCKET);
document.addEventListener('change',async e=>{const inp=e.target;if(!inp.matches||!inp.matches('input[data-up]'))return;const files=[...inp.files];inp.value='';if(!files.length)return;
  const coll=inp.dataset.up,id=inp.dataset.doc;
  if(!A.sb)return A.toast('Dosya eklemek için uygulamanın sunucuya bağlı olması gerekiyor');if(!navigator.onLine)return A.toast('Dosya yüklemek için internet gerekiyor');
  let n=0;for(const file of files){A.toast(`Yükleniyor: ${file.name}`);
    let body=file,type=file.type||'application/octet-stream',name=file.name;
    if(/^image\/(jpeg|png|webp|heic|heif)/.test(type)&&file.size>700*1024){try{body=await A.shrinkImage(file,2000,2000,'photo');type='image/jpeg';name=name.replace(/\.\w+$/,'')+'.jpg'}catch(x){}}
    if(body.size>MAX){A.toast(`${file.name} 20 MB’tan büyük; eklenemedi`);continue}
    const safe=name.normalize('NFKD').replace(/[^\w.\-]+/g,'_').slice(-80),path=`${coll}/${id}/${Date.now()}-${safe}`;
    const {error}=await store().upload(path,body,{contentType:type,upsert:false});
    if(error){A.toast('Yüklenemedi: '+error.message);continue}
    const cur=A.get(coll,id);const files2=[...((cur&&cur.files)||[]),{path,name,type,size:body.size,at:Date.now(),by:S.uid||null}];
    if(await A.upd(coll,id,{files:files2}))n++}
  if(n)A.toast(n+' dosya eklendi')});
const ref=id=>{const [c,d,i]=String(id).split('|');const doc=A.get(c,d);return {c,d,i:+i,doc,file:doc&&(doc.files||[])[+i]}};
A.act('fileOpen',async id=>{const r=ref(id);if(!r.file)return;if(!A.sb)return;
  const w=window.open('','_blank');const {data,error}=await store().createSignedUrl(r.file.path,3600);
  if(error||!data){if(w)w.close();return A.toast('Açılamadı: '+(error?.message||''))}
  if(w)w.location=data.signedUrl;else location.href=data.signedUrl});
A.act('fileDel',id=>{const r=ref(id);if(!r.file)return;A.confirmSheet('Dosya silinsin mi?',esc(r.file.name+' kalıcı olarak silinecek.'),'Sil',async()=>{
  if(A.sb){const {error}=await store().remove([r.file.path]);if(error&&!/not.?found/i.test(error.message)){A.toast('Silinemedi: '+error.message);return false}}
  const doc=A.get(r.c,r.d);const fl=[...(doc.files||[])];fl.splice(r.i,1);const ok=await A.upd(r.c,r.d,{files:fl});if(ok)A.toast('Silindi');
  if(r.c==='orders')A.orderDetail(r.d);else if(r.c==='products'&&A.prodDetail)A.prodDetail(r.d);return ok},true)});
}
