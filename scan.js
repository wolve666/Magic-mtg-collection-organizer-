/* Libreria Carte - scan.js (v3.9) */
/* Scansione a raffica: fotocamera, lettura del testo sul telefono (Tesseract.js), stampa esatta da Scryfall, coda di conferma */
const SC={st:null,on:false,busy:false,foil:false,burst:true,mode:'a',q:[],prev:null,moved:true,stable:0,tm:null,ocr:null,ocrP:null,torch:false,cap:null,armed:true,sc:'',pend:null};
try{SC.q=JSON.parse(localStorage.getItem('libscanq')||'[]');SC.burst=localStorage.getItem('libscanbu')!=='0';SC.mode=localStorage.getItem('libscanmd')||'a';SC.sc=localStorage.getItem('libscansc')||''}catch(e){}
const scSave=()=>{try{localStorage.setItem('libscanq',JSON.stringify(SC.q))}catch(e){}};
/* Zone della carta (frazioni di larghezza/altezza): riga in basso con sigla, numero e lingua; barra del nome in alto */
const SCZ={inf:[.03,.895,.94,.095],nam:[.05,.03,.74,.075]};
const SCL={EN:'en',IT:'it',DE:'de',FR:'fr',ES:'es',SP:'es',PT:'pt',JA:'ja',JP:'ja',KO:'ko',RU:'ru',CS:'zhs',ZHS:'zhs',CT:'zht',ZHT:'zht'};

function scMsg(t,c){const m=$('#scrd');if(m)m.innerHTML=t?`<span${c?` style="color:var(--${c})"`:''}>${t}</span>`:''}
/* Tesseract si scarica al primo uso; i dati della lingua restano salvati sul dispositivo */
function scOcr(){
  if(SC.ocrP)return SC.ocrP;
  SC.ocrP=new Promise((ok,ko)=>{
    const go2=async()=>{try{SC.ocr=await Tesseract.createWorker('eng',1);ok(SC.ocr)}catch(e){SC.ocrP=null;ko(e)}};
    if(window.Tesseract)return go2();
    const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    s.onload=go2;s.onerror=()=>{SC.ocrP=null;ko(new Error('Non riesco a scaricare il lettore di testo'))};document.head.appendChild(s);
  });
  return SC.ocrP;
}
/* Fotocamera */
async function scStart(){
  if(SC.st)return;
  $('#scoff').style.display='none';scMsg('Avvio la fotocamera…');
  try{
    SC.st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
    const v=$('#scv');v.srcObject=SC.st;await v.play();
    const tr=SC.st.getVideoTracks()[0],cp=tr.getCapabilities?tr.getCapabilities():{};
    $('#sctor').style.display=cp.torch?'':'none';SC.torch=false;
    if(cp.focusMode&&cp.focusMode.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
    SC.on=true;SC.prev=null;SC.armed=true;SC.cap=null;SC.stable=0;scMsg('Preparo il lettore di testo…');
    scOcr().then(()=>{if(SC.on)scMsg(SC.burst?'Inquadra una carta e tienila ferma':'Inquadra una carta e premi il tasto')}).catch(e=>scMsg(esc(e.message),'bad'));
    scLoop();
  }catch(e){
    SC.st=null;$('#scoff').style.display='flex';
    scMsg(e&&e.name=='NotAllowedError'?'Permesso della fotocamera negato: abilitalo nelle impostazioni del browser':'Fotocamera non disponibile','bad');
  }
}
function scStop(){
  clearTimeout(SC.tm);SC.on=false;
  if(SC.st){SC.st.getTracks().forEach(t=>t.stop());SC.st=null}
  const v=$('#scv');if(v)v.srcObject=null;
  const o=$('#scoff');if(o)o.style.display='flex';
}
/* Rettangolo della sagoma in pixel del video (il video riempie il riquadro come object-fit:cover) */
function scRect(){
  const v=$('#scv'),f=$('#scf'),vw=v.videoWidth,vh=v.videoHeight;if(!vw)return null;
  const b=v.getBoundingClientRect(),r=f.getBoundingClientRect(),s=Math.max(b.width/vw,b.height/vh),ox=(b.width-vw*s)/2,oy=(b.height-vh*s)/2;
  return{x:(r.left-b.left-ox)/s,y:(r.top-b.top-oy)/s,w:r.width/s,h:r.height/s};
}
function scCrop(R,z,scale,prep){
  const v=$('#scv'),[zx,zy,zw,zh]=z,sx=R.x+zx*R.w,sy=R.y+zy*R.h,sw=zw*R.w,sh=zh*R.h;
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));
  const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);
  if(prep){
    const im=g.getImageData(0,0,c.width,c.height),d=im.data;let sum=0,mn=255,mx=0;
    for(let i=0;i<d.length;i+=4){const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];d[i]=y;sum+=y;if(y<mn)mn=y;if(y>mx)mx=y}
    const inv=sum/(d.length/4)<128,k=255/Math.max(1,mx-mn);   /* testo chiaro su bordo nero: lo inverto */
    for(let i=0;i<d.length;i+=4){let y=(d[i]-mn)*k;if(inv)y=255-y;d[i]=d[i+1]=d[i+2]=y}
    g.putImageData(im,0,0);
  }
  return c;
}
/* Impronta piccola della sagoma: serve a capire se la carta è ferma o se è cambiata */
function scSig(R){
  const c=scCrop(R,[0,0,1,1],24/Math.max(1,R.w),false),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,o=[];
  for(let i=0;i<d.length;i+=4)o.push((d[i]+d[i+1]+d[i+2])/3);return o;
}
const scDiff=(a,b)=>{if(!a||!b||a.length!=b.length)return 255;let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s/a.length};
function scLoop(){
  clearTimeout(SC.tm);if(!SC.on)return;
  SC.tm=setTimeout(async()=>{
    if(SC.burst&&!SC.busy&&SC.ocr&&document.visibilityState=='visible'){
      const R=scRect();
      if(R){const s=scSig(R),d=scDiff(s,SC.prev);SC.prev=s;
        if(d>10)SC.stable=0;else SC.stable++;
        if(!SC.armed&&scDiff(s,SC.cap)>28)SC.armed=true;     /* carta tolta, coperta o cambiata: la prossima è una copia nuova */
        if(SC.armed&&SC.stable>=2){SC.armed=false;SC.cap=s;await scShot(true)}}
    }
    scLoop();
  },350);
}
/* Lettura delle zone */
function scParse(t){
  t=t.toUpperCase().replace(/[|]/g,'I');
  const r={};
  const s=t.match(/\b([A-Z0-9]{3,5})\s*[•·.*+\-~°]?\s*(EN|IT|DE|FR|ES|SP|PT|JA|JP|KO|RU|CS|CT|ZHS|ZHT)\b/);
  if(s){r.set=s[1];r.lang=SCL[s[2]]}
  const n=t.match(/\b0*(\d{1,4})\s*\/\s*\d{2,4}\b/)||t.match(/\b0*(\d{1,4})\s+[CURMLSTP]\b/)||t.match(/\b[CURMLSTP]\s+0*(\d{1,4})\b/);
  if(n)r.num=n[1];
  return r;
}
async function scRead(R,z,wl,psm){
  const w=await scOcr();
  await w.setParameters({tessedit_char_whitelist:wl,tessedit_pageseg_mode:psm});
  const{data}=await w.recognize(scCrop(R,z,z==SCZ.inf?3:2,true));
  return(data&&data.text||'').trim();
}
async function scShot(auto){
  if(SC.busy||!SC.on)return;const R=scRect();if(!R)return;
  SC.busy=true;$('#scsh').classList.add('wk');
  try{
    const fl=$('#scfl');fl.style.opacity=.5;setTimeout(()=>fl.style.opacity=0,110);
    let r={},nm='';
    if(SC.mode!='o'){r=scParse(await scRead(R,SCZ.inf,'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/•·.*+- ','6'))}
    if(!(r.set&&r.num)&&SC.mode!='n'){nm=(await scRead(R,SCZ.nam,'','7')).split('\n')[0].replace(/[^\p{L}\s,'\-]/gu,' ').replace(/\s+/g,' ').trim()}
    if(!(r.set&&r.num)&&nm.length<3){if(!auto)scMsg('Non riesco a leggere: avvicina la carta e prova con più luce','warn');else scMsg('Tieni ferma la carta…');SC.armed=true;return}
    scMsg('Letto: '+[r.set&&`<span class="chip ok">${esc(r.set)}</span>`,r.num&&`<span class="chip ok">#${esc(r.num)}</span>`,r.lang&&`<span class="chip ok">${esc(r.lang.toUpperCase())}</span>`,nm&&!(r.set&&r.num)&&`<span class="chip">${esc(nm)}</span>`].filter(Boolean).join(' ')+' · cerco…');
    const it=await scResolve(r,nm);
    if(!it){scMsg('Carta non trovata su Scryfall: riprova','warn');SC.armed=true;return}
    if(it.out){SC.pend=it;try{navigator.vibrate&&navigator.vibrate([40,60,40])}catch(e){}
      scMsg(`<b>${esc(it.pn||it.name)}</b> (${esc(it.set)}) non è in: ${esc(scScName())} <button class="sctg" id="scforce">Aggiungi comunque</button>`,'warn');return}
    scAdded(scPush(it));
  }catch(e){scMsg('Errore di lettura: '+esc(e.message||e),'bad')}
  finally{SC.busy=false;$('#scsh').classList.remove('wk')}
}
/* Ambito: tutte, un blocco o una sola espansione (con le sue sottoespansioni) */
function scScope(){
  if(!SC.sc||!ES.sets)return null;const[k,c]=SC.sc.split(':'),o=new Set();
  ES.sets.forEach(x=>{if(k=='B'?x.bc==c:x.c==c)o.add(x.c)});
  ES.sets.forEach(x=>{if(x.p&&o.has(x.p))o.add(x.c)});
  return o.size?o:null;
}
function scScName(){const o=$('#scsc');return o&&o.selectedIndex>=0?o.options[o.selectedIndex].textContent:''}
const scLev=(a,b)=>{if(a.length!=b.length)return 9;let d=0;for(let i=0;i<a.length;i++)if(a[i]!=b[i])d++;return d};
async function scFill(){
  try{await esSets()}catch(e){return}
  const S=ES.sets,bl={};S.forEach(x=>{if(x.bc&&x.bl){const b=bl[x.bc]=bl[x.bc]||{n:x.bl,d:x.d};if(x.d<b.d)b.d=x.d}});
  const ms=S.filter(x=>!x.p&&x.t!='token'&&x.t!='memorabilia').sort((a,b)=>b.d.localeCompare(a.d));
  $('#scsc').innerHTML='<option value="">Tutte le espansioni</option><optgroup label="Blocchi">'+Object.entries(bl).sort((a,b)=>b[1].d.localeCompare(a[1].d)).map(([c,b])=>`<option value="B:${esc(c)}">Blocco ${esc(b.n)}</option>`).join('')+
    '</optgroup><optgroup label="Espansioni">'+ms.map(x=>`<option value="S:${esc(x.c)}">${esc(x.n)} (${esc(x.c)})</option>`).join('')+'</optgroup>';
  $('#scsc').value=SC.sc;if($('#scsc').value!==SC.sc)SC.sc='';
}
/* Scryfall: stampa esatta da sigla + numero + lingua, oppure dal nome con le stampe possibili */
const scIt=(x,lang)=>({sid:x.id,name:x.name,pn:x.lang&&x.lang!='en'?mzPn(x):'',set:x.set.toUpperCase(),num:x.collector_number,lang:x.lang||lang||'en',sn:x.set_name,img:rqImg(x),tl:x.type_line||(x.card_faces&&x.card_faces[0].type_line)||''});
async function scResolve(r,nm){
  const sc=scScope();
  if(sc&&r.set&&!sc.has(r.set)){const f=[...sc].filter(c=>scLev(c,r.set)<=1);if(f.length==1)r.set=f[0]}   /* sigla letta male: la più vicina del blocco */
  if(r.set&&r.num){
    const vs=[r.set,r.set.replace(/0/g,'O'),r.set.replace(/O/g,'0'),r.set.replace(/5/g,'S'),r.set.replace(/1/g,'I')].filter((v,i,a)=>a.indexOf(v)==i);
    for(const s of vs){
      let x=r.lang&&r.lang!='en'?await sf(`/cards/${s.toLowerCase()}/${encodeURIComponent(r.num)}/${r.lang}`):null;
      if(!x)x=await sf(`/cards/${s.toLowerCase()}/${encodeURIComponent(r.num)}`);
      if(x)return{...scIt(x,r.lang),s:'ok',out:!!(sc&&!sc.has(x.set.toUpperCase()))};
    }
  }
  if(!nm)return null;
  let x=await sf('/cards/named?fuzzy='+encodeURIComponent(nm));
  if(!x){const s=await sf('/cards/search?unique=prints&q='+encodeURIComponent(nm+' lang:any'));x=s&&s.data&&s.data[0]}
  if(!x)return null;
  const p=await sf('/cards/search?unique=prints&order=released&q='+encodeURIComponent('oracleid:'+x.oracle_id));
  let pr=(p&&p.data)||[x];
  if(sc){const f=pr.filter(c=>sc.has(c.set.toUpperCase()));if(!f.length)return{...scIt(x),s:'ok',out:true};pr=f}
  if(r.set){const f=pr.filter(c=>c.set.toUpperCase()==r.set);if(f.length)pr=f}
  if(r.num){const f=pr.filter(c=>String(c.collector_number).replace(/^0+/,'')==r.num);if(f.length)pr=f}
  if(pr.length==1)return{...scIt(pr[0],r.lang),s:'ok'};
  const mine=c=>db.cards.some(o=>o.sid==c.id||((o.set||'').toUpperCase()==c.set.toUpperCase()&&String(o.num||'')==c.collector_number));
  pr.sort((a,b)=>mine(b)-mine(a));
  return{...scIt(pr[0]),s:'dub',alts:pr.slice(0,16).map(c=>scIt(c))};
}
/* Coda */
const scOwn=it=>db.cards.filter(c=>c.sid==it.sid||((c.set||'').toUpperCase()==it.set&&String(c.num||'')==String(it.num)&&key(c.name)==key(it.name)));
/* Ogni copia letta si somma alla riga con stessa stampa, foil e scatola (le carte da controllare si uniscono per nome) */
function scPush(it){
  const b=$('#scbox').value.trim(),same=x=>!!x.f==SC.foil&&(x.b||'')==b&&(it.alts?x.alts&&x.name==it.name:!x.alts&&x.sid==it.sid);
  let x=SC.q.find(same);
  if(x)x.q++;else{x={...it,k:Date.now()+Math.random(),q:1,f:SC.foil,b};delete x.out;SC.q.push(x)}
  scSave();scDraw(true);return x;
}
function scDraw(scroll){
  const n=SC.q.reduce((a,x)=>a+x.q,0);
  $('#scqc').textContent=n?'· '+n+(n==1?' carta':' carte'):'';$('#scqb').textContent='Coda · '+n;$('#scqb').classList.toggle('p',n>0);
  $('#scql').innerHTML=SC.q.length?SC.q.map((x,i)=>{
    const o=scOwn(x),oq=o.reduce((a,c)=>a+c.qty,0),st=x.alts?'dub':o.length?'own':'ok',ob=[...new Set(o.map(c=>c.loc||'–'))].sort(nat).join(', ');
    return `<div class="scit${x.alts?' dub':''}"><div class="scth">${x.img?`<img src="${esc(x.img)}" alt="" loading="lazy">`:''}</div>
    <div><div class="scn">${esc(x.pn||x.name)}<span class="scst ${st}">${{ok:'sicura',dub:'da controllare',own:'già posseduta'}[st]}</span></div>
    <small>${ssi(x.set)} ${esc(x.set)}${x.num?' #'+esc(x.num):''} · ${esc(String(x.lang).toUpperCase())}${x.pn?' · '+esc(x.name):''}${oq?` · già ${oq} in ${esc(ob)}`:''}</small></div>
    <div class="scac"><button class="f${x.f?' on':''}" data-a="f" data-i="${i}" aria-label="Foil">✦</button><button data-a="m" data-i="${i}" aria-label="Una in meno">−</button><b>${x.q}</b><button data-a="p" data-i="${i}" aria-label="Una in più">+</button><input data-a="b" data-i="${i}" value="${esc(x.b||'')}" placeholder="Box" aria-label="Scatola"><button data-a="x" data-i="${i}" aria-label="Scarta">✕</button></div>
    ${x.alts?`<div class="scal"><small>Quale stampa?</small>${x.alts.map((a,j)=>`<button data-a="s" data-i="${i}" data-j="${j}" title="${esc(a.sn)}">${ssi(a.set)} ${esc(a.set)} #${esc(a.num)}</button>`).join('')}</div>`:''}</div>`}).join('')
    :'<p class="scem">Nessuna carta in coda: inquadra una carta per iniziare.</p>';
  if(scroll){const l=$('#scql');l.scrollTop=l.scrollHeight}
}
$('#scql').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i,x=SC.q[i];if(!x)return;
  ({f:()=>x.f=!x.f,p:()=>x.q++,m:()=>{if(--x.q<1)SC.q.splice(i,1)},x:()=>SC.q.splice(i,1),
    s:()=>{const a=x.alts[+b.dataset.j];Object.assign(x,a);x.s='ok';delete x.alts;
      const d=SC.q.find(y=>y!==x&&!y.alts&&y.sid==x.sid&&!!y.f==!!x.f&&(y.b||'')==(x.b||''));if(d){d.q+=x.q;SC.q.splice(i,1)}}})[b.dataset.a]();
  scSave();scDraw();
};
$('#scql').onchange=e=>{const t=e.target;if(t.dataset.a=='b'&&SC.q[+t.dataset.i]){SC.q[+t.dataset.i].b=t.value=posNorm(t.value);scSave()}};
$('#scall').onclick=()=>{const v=posNorm($('#scbox').value);$('#scbox').value=v;SC.q.forEach(x=>x.b=v);scSave();scDraw()};
$('#scclr').onclick=()=>{if(!SC.q.length)return;if($('#scclr').dataset.c!='1'){$('#scclr').dataset.c='1';$('#scclr').textContent='Tocca ancora per svuotare';setTimeout(()=>{$('#scclr').dataset.c='';$('#scclr').textContent='Svuota coda'},2500);return}
  SC.q=[];scSave();scDraw();$('#scclr').dataset.c='';$('#scclr').textContent='Svuota coda'};
$('#scok').onclick=()=>{
  const m=$('#scmsg');
  if(SC.q.some(x=>x.alts)){m.style.color='var(--warn)';m.textContent='Scegli prima la stampa delle carte gialle.';return}
  let n=0;db.info=db.info||{};db.sn=db.sn||{};
  SC.q.forEach(x=>{
    const l=x.b||'';
    let r=db.cards.find(c=>(c.sid==x.sid||((c.set||'').toUpperCase()==x.set&&String(c.num||'')==String(x.num)&&key(c.name)==key(x.name)))&&(c.loc||'')==l);
    if(!r){r={sid:x.sid,name:x.name,set:x.set,num:x.num,qty:0,foil:0,loc:l};db.cards.push(r)}
    r.qty+=x.q;if(x.f)r.foil=(r.foil||0)+x.q;n+=x.q;
    db.info[ik(r)]={t:cat(x.tl),i:x.img};db.sn[x.set]=x.sn;
  });
  if(!n)return;
  SC.q=[];scSave();save();scDraw();
  m.style.color='var(--good)';m.textContent=`${n} ${n==1?'carta aggiunta':'carte aggiunte'} alla collezione.`;
};
/* Comandi */
function scAdded(x){SC.pend=null;try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}scMsg(`<b class="scbig">${esc(x.pn||x.name)} ×${x.q}</b>${x.f?' ✦':''}`,'good')}
$('#scrd').onclick=e=>{if(e.target.id=='scforce'&&SC.pend){const it=SC.pend;delete it.out;scAdded(scPush(it))}};
$('#scsh').onclick=()=>{if(!SC.on)return scStart();SC.armed=false;scShot(false)};
$('#scfo').onclick=()=>{SC.foil=!SC.foil;$('#scfo').classList.toggle('on',SC.foil)};
$('#scbu').onclick=()=>{SC.burst=!SC.burst;$('#scbu').classList.toggle('on',SC.burst);$('#scsh').classList.toggle('burst',SC.burst);try{localStorage.setItem('libscanbu',SC.burst?'1':'0')}catch(e){}
  if(SC.on)scMsg(SC.burst?'Raffica: scatta da sola quando la carta è ferma':'Manuale: premi il tasto per leggere')};
$('#scmode').onchange=e=>{SC.mode=e.target.value;$('#scam').dataset.m=SC.mode;try{localStorage.setItem('libscanmd',SC.mode)}catch(_){}};
$('#scgo').onclick=scStart;
$('#scsc').onchange=e=>{SC.sc=e.target.value;try{localStorage.setItem('libscansc',SC.sc)}catch(_){}scMsg(SC.sc?'Scansiono solo: '+esc(scScName()):'Scansiono tutte le espansioni')};
$('#sctor').onclick=()=>{const t=SC.st&&SC.st.getVideoTracks()[0];if(!t)return;SC.torch=!SC.torch;t.applyConstraints({advanced:[{torch:SC.torch}]}).catch(()=>{});$('#sctor').classList.toggle('on',SC.torch)};
$('#scbox').onchange=e=>{const l=e.target.value=posNorm(e.target.value);if(typeof ES!='undefined'){ES.loc=l;try{localStorage.setItem('libesloc',l)}catch(_){}}};
$('#scqb').onclick=()=>openSheet('shScq');
['#scgoH','#scanbtn'].forEach(s=>{const b=$(s);if(b)b.onclick=()=>go('scn')});
function scnShow(){
  $('#scbox').value=(typeof ES!='undefined'&&ES.loc)||$('#scbox').value;
  $('#scmode').value=SC.mode;$('#scam').dataset.m=SC.mode;
  $('#scbu').classList.toggle('on',SC.burst);$('#scsh').classList.toggle('burst',SC.burst);
  scDraw();scStart();scFill();
}
if(typeof addEventListener=='function')addEventListener('visibilitychange',()=>{
  if(document.visibilityState=='hidden')scStop();else if(curTab=='scn')scStart();
});
