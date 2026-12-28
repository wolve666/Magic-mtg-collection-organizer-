/* Libreria Carte - scan.js (v3.35) */
/* Scansione a raffica: fotocamera a tutto schermo, lettura del testo sul telefono (Tesseract.js), controllo incrociato
   nome/numero, IA con la foto della carta quando il testo non basta (Worker /vedi), stampa esatta da Scryfall, coda di conferma.
   Calibrazione: le correzioni fatte in coda vengono imparate (libscanlr) e, se attiva, ogni lettura finisce in un registro esportabile. */
const SC={st:null,on:false,busy:false,foil:false,burst:true,mode:'a',q:[],prev:null,moved:true,stable:0,tm:null,ocr:null,ocrP:null,torch:false,cap:null,armed:true,sc:'',pend:null,cal:false,lr:{set:{},nm:{}},aiSig:null};
try{SC.q=JSON.parse(localStorage.getItem('libscanq')||'[]');SC.burst=localStorage.getItem('libscanbu')!=='0';SC.mode=localStorage.getItem('libscanmd')||'a';SC.sc=localStorage.getItem('libscansc')||'';
  SC.cal=localStorage.getItem('libscancal')==='1';SC.lr=Object.assign({set:{},nm:{}},JSON.parse(localStorage.getItem('libscanlr')||'{}'))}catch(e){}
const scSave=()=>{try{localStorage.setItem('libscanq',JSON.stringify(SC.q,(k,v)=>k=='ed'?undefined:v))}catch(e){const m=$('#scmsg');if(m){m.style.color='var(--bad)';m.textContent='Memoria del telefono piena: conferma le carte in coda prima di chiudere l’app.'}}};
const scLrSave=()=>{try{localStorage.setItem('libscanlr',JSON.stringify(SC.lr))}catch(e){}};
/* Somiglianza tra due nomi (0-1), senza accenti, maiuscole e punteggiatura */
const scNorm=t=>String(t||'').split(' // ')[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
function scLevD(a,b){const m=a.length,n=b.length;if(!m||!n)return m||n;let p=[...Array(n+1).keys()];for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]==b[j-1]?0:1));p=c}return p[n]}
const scSimT=(a,b)=>{a=scNorm(a);b=scNorm(b);if(!a||!b)return 0;return 1-scLevD(a,b)/Math.max(a.length,b.length)};
const scSim=(nm,it)=>Math.max(scSimT(nm,it.name),it.pn?scSimT(nm,it.pn):0);
/* Zone della carta (frazioni di larghezza/altezza): riga in basso con sigla, numero e lingua; barra del nome in alto */
const SCZ={inf:[.03,.895,.94,.095],nam:[.05,.03,.74,.075]};
/* Solo italiano e inglese: ogni altra lingua è quasi sempre una lettura sbagliata e vale come inglese */
const SCL={EN:'en',IT:'it'};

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
/* rip = si riparte dopo una pausa: la carta rimasta sotto la fotocamera non va contata due volte */
async function scStart(rip){
  if(SC.st||SC.pausa||SC.avv&&SC.avv==SC.gen)return;
  const g=SC.avv=SC.gen=(SC.gen||0)+1;
  $('#scoff').style.display='none';scMsg('Avvio la fotocamera…');
  try{
    const st=await navigator.mediaDevices.getUserMedia({video:FX.on?fxVincoli():{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1440},frameRate:{ideal:30,max:30}},audio:false});
    if(g!=SC.gen){st.getTracks().forEach(t=>t.stop());return}   /* nel frattempo fermata */
    SC.st=st;
    const v=$('#scv');v.srcObject=SC.st;await v.play();if(g!=SC.gen)return;
    const tr=SC.st.getVideoTracks()[0],cp=tr.getCapabilities?tr.getCapabilities():{};
    $('#sctor').style.display=cp.torch?'':'none';SC.torch=!!(rip&&SC.torch&&cp.torch);$('#sctor').classList.toggle('on',SC.torch);
    if(SC.torch)tr.applyConstraints({advanced:[{torch:true}]}).catch(()=>{});
    if(cp.focusMode&&cp.focusMode.includes('continuous'))tr.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
    SC.on=true;if(FX.on)fxAvvia(tr);SC.prev=null;SC.stable=0;if(!rip||!SC.cap){SC.armed=true;SC.cap=null}else SC.armed=false;
    if(SC.mode=='v'){scVis(rip);scLoop();return}
    scMsg('Preparo il lettore di testo…');scOcr().then(()=>{if(SC.on)scMsg(SC.burst?'Inquadra una carta e tienila ferma':'Inquadra una carta e premi il tasto')}).catch(e=>scMsg(esc(e.message),'bad'));
    scLoop();
  }catch(e){
    if(g!=SC.gen)return;
    SC.avv=0;SC.st=null;$('#scoff').style.display='flex';
    scMsg(e&&e.name=='NotAllowedError'?'Permesso della fotocamera negato: abilitalo nelle impostazioni del browser':'Fotocamera non disponibile','bad');
  }
}
/* Modo "Immagine": prepara rete e archivio; se non riesce (per esempio senza rete la prima volta) si passa alla lettura del testo */
async function scVis(rip){
  const gia=rip?SV.done:'';svReset();SV.done=gia;SV.tieni=gia?performance.now()+1500:0;if(!SV.A)scMsg('Preparo il riconoscimento…');
  try{await svPronto();if(SC.on&&SC.mode=='v')scMsg(SC.burst?'Passa le carte una dopo l’altra dentro la sagoma':'Inquadra una carta e premi il tasto');scOcr().catch(()=>{})}
  catch(e){if(!SC.on||SC.mode!='v')return;SC.mode='a';$('#scmode').value='a';$('#scam').dataset.m='a';scMsg('Archivio delle carte non disponibile: uso la lettura del testo','warn');scOcr().catch(()=>{})}
}
function scFs(on){
  try{const d=document;
    if(on&&!d.fullscreenElement&&d.documentElement.requestFullscreen&&matchMedia('(max-width:899px)').matches)d.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
    if(!on&&d.fullscreenElement&&d.exitFullscreen)d.exitFullscreen().catch(()=>{});
  }catch(e){}
}
/* Mentre si lavora sulla coda (telefono) fotocamera, torcia e riconoscimento sono spenti; ripartono quando si chiude */
function scPausa(){SC.era=!!SC.st||!!SC.avv&&SC.avv==SC.gen;SC.pausa=true;svParti();scStop()}
function scRiprendi(){if(!SC.pausa)return;SC.pausa=false;scGrandeVia();SC.q.forEach(x=>{if(x.ed){x.ed=false;SC.vecchia=true}});if(SC.era&&curTab=='scn'&&document.visibilityState=='visible')scStart(true)}
function scStop(leave){
  if(leave)scFs(false);
  clearTimeout(SC.tm);SC.on=false;SC.gen=(SC.gen||0)+1;
  if(SC.st){SC.st.getTracks().forEach(t=>t.stop());SC.st=null}
  const v=$('#scv');if(v)v.srcObject=null;
  const o=$('#scoff');if(o)o.style.display='flex';
}
/* Rettangolo della sagoma in pixel del video (il video riempie il riquadro come object-fit:cover) */
function scRect(){
  const v=scV(),f=$('#scf'),vw=v.videoWidth,vh=v.videoHeight;if(!vw)return null;
  const b=v.getBoundingClientRect(),r=f.getBoundingClientRect(),s=Math.max(b.width/vw,b.height/vh),ox=(b.width-vw*s)/2,oy=(b.height-vh*s)/2;
  return{x:(r.left-b.left-ox)/s,y:(r.top-b.top-oy)/s,w:r.width/s,h:r.height/s};
}
/* Soglia di Otsu: separa testo e sfondo in bianco e nero puro */
function scOtsu(d){
  const h=new Array(256).fill(0),n=d.length/4;for(let i=0;i<d.length;i+=4)h[d[i]|0]++;
  let sum=0;for(let i=0;i<256;i++)sum+=i*h[i];let sb=0,wb=0,best=0,t=128;
  for(let i=0;i<256;i++){wb+=h[i];if(!wb)continue;const wf=n-wb;if(!wf)break;sb+=i*h[i];const mb=sb/wb,mf=(sum-sb)/wf,v=wb*wf*(mb-mf)*(mb-mf);if(v>best){best=v;t=i}}
  return t;
}
function scCrop(R,z,scale,prep){
  const v=scV(),[zx,zy,zw,zh]=z,sx=R.x+zx*R.w,sy=R.y+zy*R.h,sw=zw*R.w,sh=zh*R.h;
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));
  const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(v,sx,sy,sw,sh,0,0,c.width,c.height);
  if(prep){
    const im=g.getImageData(0,0,c.width,c.height),d=im.data;let sum=0,mn=255,mx=0;
    for(let i=0;i<d.length;i+=4){const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];d[i]=y;sum+=y;if(y<mn)mn=y;if(y>mx)mx=y}
    const inv=sum/(d.length/4)<128,k=255/Math.max(1,mx-mn);   /* testo chiaro su bordo nero: lo inverto */
    for(let i=0;i<d.length;i+=4){let y=(d[i]-mn)*k;if(inv)y=255-y;d[i]=d[i+1]=d[i+2]=y}
    if(prep==2){const t=scOtsu(d);for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=d[i]>t?255:0}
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
    if(SC.mode=='v'){if(document.visibilityState=='visible'&&!SC.pausa)try{svGiro()}catch(e){scMsg('Errore: '+esc(e.message||e),'bad')}scLoop();return}
    if(SC.burst&&!SC.busy&&SC.ocr&&document.visibilityState=='visible'){
      const R=scRect();
      if(R){const s=scSig(R),d=scDiff(s,SC.prev);SC.prev=s;
        if(d>10)SC.stable=0;else SC.stable++;
        if(!SC.armed&&scDiff(s,SC.cap)>28)SC.armed=true;     /* carta tolta, coperta o cambiata: la prossima è una copia nuova */
        if(SC.armed&&SC.stable>=2){SC.armed=false;SC.cap=s;await scShot(true)}}
    }
    scLoop();
  },SC.mode=='v'?Math.max(SV.calma?130:40,SV.ms/3):350);   /* più calma quando non c'è niente di nuovo: scalda meno */
}
/* Lettura delle zone */
function scParse(t){
  t=t.toUpperCase().replace(/[|]/g,'I').replace(/\b[1L]T\b/g,'IT').replace(/\bE[NM]\b/g,'EN')
    .replace(/\b([0-9OIL]{1,4})\s*\/\s*([0-9OIL]{2,4})\b/g,(m,a,b)=>a.replace(/O/g,'0').replace(/[IL]/g,'1')+'/'+b.replace(/O/g,'0').replace(/[IL]/g,'1'));
  const r={};
  const s=t.match(/\b([A-Z0-9]{3,5})\s*[•·.*+\-~°★]?\s*(EN|IT|DE|FR|ES|SP|PT|JA|JP|KO|RU|CS|CT|ZHS|ZHT)\b/);
  if(s){r.set=s[1];r.lang=SCL[s[2]]}
  const n=t.match(/\b0*(\d{1,4})\s*\/\s*\d{2,4}\b/)||t.match(/\b0*(\d{1,4})\s+[CURMLSTP]\b/)||t.match(/\b[CURMLSTP]\s+0*(\d{1,4})\b/);
  if(n)r.num=n[1];
  return r;
}
async function scRead(R,z,wl,psm,prep){
  const w=await scOcr();
  await w.setParameters({tessedit_char_whitelist:wl,tessedit_pageseg_mode:psm});
  const sw=z[2]*R.w,sc=Math.min(4,Math.max(1,(z==SCZ.inf?1800:1100)/Math.max(1,sw)));   /* testo abbastanza grande per il lettore, senza esagerare */
  const{data}=await w.recognize(scCrop(R,z,sc,prep||1));
  return(data&&data.text||'').trim();
}
const SCWL='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/•·.*+-★ ';
const scNm=t=>String(t||'').split('\n')[0].replace(/[^\p{L}\s,'\-]/gu,' ').replace(/\s+/g,' ').trim();
/* Foto per l'IA e per il registro di calibrazione */
const scJpg=(R,z,w,q)=>{try{return scCrop(R,z,w/Math.max(1,z[2]*R.w),false).toDataURL('image/jpeg',q)}catch(e){return''}};
async function scAi(R){
  const ct=new AbortController(),tm=setTimeout(()=>ct.abort(),25000);
  try{
    const r=await fetch(rqAiW()+'/vedi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({img:scJpg(R,[0,0,1,1],720,.85)}),signal:ct.signal});
    const j=await r.json().catch(()=>({}));if(!r.ok||j.errore)throw new Error(j.errore||'http '+r.status);return j;
  }finally{clearTimeout(tm)}
}
/* Dalla risposta dell'IA alla stampa su Scryfall: sigla+numero se coerenti col nome, altrimenti il nome */
async function scFromAi(a){
  const r={set:String(a.sigla||'').toUpperCase().replace(/[^A-Z0-9]/g,''),num:String(a.numero||'').replace(/[^0-9A-Za-z★]/g,'').replace(/^0+(?=\d)/,''),lang:SCL[String(a.lingua||'').toUpperCase()]};
  if(r.set.length<3||r.set.length>5)r.set='';if(!/^\d/.test(r.num))r.num='';
  const ns=[a.inglese,a.nome].map(scNm).filter(n=>n.length>2);
  let it=r.set&&r.num?await scResolve({...r},''):null;
  if(it&&ns.length&&!ns.some(n=>scSim(n,it)>=.6))it=null;
  for(const n of ns){if(it)break;it=await scResolve({set:r.set,lang:r.lang},n)}
  return it;
}
async function scShot(auto){
  if(SC.busy||!SC.on)return;const R=scRect();if(!R)return;
  SC.busy=true;$('#scsh').classList.add('wk');
  const t0=Date.now(),L={id:t0+'-'+Math.random().toString(36).slice(2,6),t:new Date(t0).toISOString(),md:SC.mode,auto:!!auto};
  let keep=false;
  try{
    const fl=$('#scfl');fl.style.opacity=.5;setTimeout(()=>fl.style.opacity=0,110);
    if(SC.cal)L.img={card:scJpg(R,[0,0,1,1],360,.6),inf:scJpg(R,SCZ.inf,900,.7),nam:scJpg(R,SCZ.nam,600,.7)};
    let r={},nm='',it=null,via='',weak=false;
    if(SC.mode=='a'||SC.mode=='n'){
      L.inf=await scRead(R,SCZ.inf,SCWL,'6');r=scParse(L.inf);
      if(!(r.set&&r.num)){L.inf2=await scRead(R,SCZ.inf,SCWL,'6',2);const r2=scParse(L.inf2);if(r2.set&&r2.num)r=r2;else r={...r2,...r}}   /* seconda prova in bianco e nero */
    }
    if(SC.mode=='a'||SC.mode=='o'){
      nm=scNm(await scRead(R,SCZ.nam,'','7'));
      if(nm.length<3&&SC.mode=='o')nm=scNm(await scRead(R,SCZ.nam,'','7',2));
      L.nm=nm;
    }
    const rd={set:r.set||'',nm};
    if(r.set&&SC.lr.set[r.set])r.set=SC.lr.set[r.set];                       /* sigla che avevi già corretto */
    const ln=SC.lr.nm[scNorm(nm)];if(ln&&SC.mode!='i')nm=ln;                   /* nome che avevi già corretto */
    L.r={...r};
    if(SC.mode!='i'&&(r.set&&r.num||nm.length>=3))
      scMsg('Letto: '+[r.set&&`<span class="chip ok">${esc(r.set)}</span>`,r.num&&`<span class="chip ok">#${esc(r.num)}</span>`,r.lang&&`<span class="chip ok">${esc(r.lang.toUpperCase())}</span>`,nm&&`<span class="chip">${esc(nm)}</span>`].filter(Boolean).join(' ')+' · cerco…');
    if(r.set&&r.num){
      it=await scResolve({...r},'');via='numero';
      /* controllo incrociato: se il nome letto è tutt'altro, il numero era probabilmente sbagliato */
      if(it&&nm.length>=4&&scSim(nm,it)<.5){const b=await scResolve({set:r.set,lang:r.lang},nm);if(b&&scSim(nm,b)>=.7){it=b;via='nome'}}
    }
    if(!it&&nm.length>=3&&SC.mode!='n'&&SC.mode!='i'){it=await scResolve({...r},nm);via='nome';if(it&&scSim(nm,it)<.45)weak=true}
    const tryAi=(SC.mode=='i'||SC.mode=='a'&&(!it||weak)&&(!auto||r.set||nm.length>=3))&&(!auto||scDiff(SC.cap,SC.aiSig)>28);
    if(tryAi){
      SC.aiSig=SC.cap;scMsg('Chiedo all’IA di guardare la carta…');
      try{const a=await scAi(R);L.ai=a;const b=await scFromAi(a);if(b){it=b;via='IA';weak=false}}
      catch(e){L.aierr=String(e.message||e);if(SC.mode=='i'){scMsg('IA non disponibile: '+esc(L.aierr),'bad');SC.armed=true;keep=true;return}}
    }
    if(!it){L.s='none';SC.armed=true;
      if(!(r.set&&r.num)&&nm.length<3&&!tryAi){keep=!auto;scMsg(auto?'Tieni ferma la carta…':'Non riesco a leggere: avvicina la carta e prova con più luce',auto?'':'warn')}
      else{keep=true;scMsg('Carta non trovata: riprova o cambia modo di lettura','warn')}
      return}
    if(weak&&!it.alts){it.s='dub';it.alts=[{...it}]}
    L.res={set:it.set,num:it.num,name:it.name,lang:it.lang,s:it.s,via};keep=true;
    if(it.out){SC.pend={...it,lid:L.id,rd};try{navigator.vibrate&&navigator.vibrate([40,60,40])}catch(e){}
      scMsg(`<b>${esc(it.pn||it.name)}</b> (${esc(it.set)}) non è in: ${esc(scScName())} <button class="sctg" id="scforce">Aggiungi comunque</button>`,'warn');return}
    scAdded(scPush({...it,lid:L.id,rd}),via);
  }catch(e){scMsg('Errore di lettura: '+esc(e.message||e),'bad')}
  finally{L.ms=Date.now()-t0;if(SC.cal&&keep)scLog(L);SC.busy=false;$('#scsh').classList.remove('wk')}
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
const scIt=x=>({sid:x.id,name:x.name,pn:x.lang=='it'?mzPn(x):'',set:x.set.toUpperCase(),num:x.collector_number,lang:x.lang=='it'?'it':'en',sn:x.set_name,img:rqImg(x),tl:x.type_line||(x.card_faces&&x.card_faces[0].type_line)||''});
async function scResolve(r,nm){
  const sc=scScope();
  if(sc&&r.set&&!sc.has(r.set)){const f=[...sc].filter(c=>scLev(c,r.set)<=1);if(f.length==1)r.set=f[0]}   /* sigla letta male: la più vicina del blocco */
  if(r.set&&r.num){
    const vs=[r.set,r.set.replace(/0/g,'O'),r.set.replace(/O/g,'0'),r.set.replace(/5/g,'S'),r.set.replace(/1/g,'I')].filter((v,i,a)=>a.indexOf(v)==i);
    for(const s of vs){
      let x=r.lang=='it'?await sf(`/cards/${s.toLowerCase()}/${encodeURIComponent(r.num)}/it`):null;
      if(!x)x=await sf(`/cards/${s.toLowerCase()}/${encodeURIComponent(r.num)}`);
      if(x)return{...scIt(x),s:'ok',out:!!(sc&&!sc.has(x.set.toUpperCase()))};
    }
  }
  if(!nm)return null;
  let x=await sf('/cards/named?fuzzy='+encodeURIComponent(nm));
  if(!x){const s=await sf('/cards/search?unique=prints&q='+encodeURIComponent(nm+' (lang:it or lang:en)'));x=s&&s.data&&s.data[0]}
  if(!x){   /* nome letto con qualche errore: provo con le parole più lunghe, scegliendo il nome più simile */
    const w=scNorm(nm).split(' ').filter(v=>v.length>=4).sort((a,b)=>b.length-a.length).slice(0,2);
    for(const q of w.length>1?[w.join(' '),w[0]]:w){
      const s=await sf('/cards/search?unique=prints&q='+encodeURIComponent(q+' (lang:it or lang:en)'));const d=(s&&s.data||[]).slice(0,60);
      const b=d.map(c=>({c,v:Math.max(scSimT(nm,c.name),c.printed_name?scSimT(nm,c.printed_name):0)})).sort((a,b)=>b.v-a.v)[0];
      if(b&&b.v>=.6){x=b.c;break}
    }
  }
  if(!x)return null;
  const p=await sf('/cards/search?unique=prints&order=released&q='+encodeURIComponent('oracleid:'+x.oracle_id));
  let pr=(p&&p.data)||[x];
  if(sc){const f=pr.filter(c=>sc.has(c.set.toUpperCase()));if(!f.length)return{...scIt(x),s:'ok',out:true};pr=f}
  if(r.set){const f=pr.filter(c=>c.set.toUpperCase()==r.set);if(f.length)pr=f}
  if(r.num){const f=pr.filter(c=>String(c.collector_number).replace(/^0+/,'')==r.num);if(f.length)pr=f}
  if(pr.length==1)return{...scIt(pr[0]),s:'ok'};
  const mine=c=>db.cards.some(o=>o.sid==c.id||((o.set||'').toUpperCase()==c.set.toUpperCase()&&String(o.num||'')==c.collector_number));
  pr.sort((a,b)=>mine(b)-mine(a));
  return{...scIt(pr[0]),s:'dub',alts:pr.slice(0,16).map(c=>scIt(c))};
}
/* Coda */
const scOwn=it=>db.cards.filter(c=>c.sid==it.sid||((c.set||'').toUpperCase()==it.set&&String(c.num||'')==String(it.num)&&key(c.name)==key(it.name)));
/* Ogni copia letta si somma alla riga con stessa stampa, foil e scatola (le carte da controllare si uniscono per nome) */
function scPush(it,f=SC.foil,b=$('#scbox').value.trim()){
  const same=x=>!!x.f==!!f&&(x.b||'')==b&&(it.alts?x.alts&&x.name==it.name:!x.alts&&x.sid==it.sid&&x.lang==it.lang);
  let x=SC.q.find(same);
  if(x){x.q++;if(it.lid)(x.lids=x.lids||[]).push(it.lid)}
  else{x={...it,k:Date.now()+Math.random(),q:1,f:!!f,b,lids:it.lid?[it.lid]:[]};delete x.out;delete x.lid;SC.q.push(x)}
  scSave();scUna(x,true);return x;
}
/* v3.34.0: la lista si disegna solo quando si vede (sul telefono a coda aperta) e poi si aggiorna una riga alla volta:
   con molte carte ridisegnarla a ogni lettura bloccava il telefono. */
const scVisto=()=>openSh=='shScq'||matchMedia('(min-width:900px)').matches;
function scConta(){
  const n=SC.q.reduce((a,x)=>a+x.q,0);
  $('#scqc').textContent=n?'· '+n+(n==1?' carta':' carte'):'';$('#scqb').textContent='Coda · '+n;$('#scqb').classList.toggle('p',n>0);
}
/* Carte già possedute, per codice e per stampa: una sola passata sulla collezione per tutta la lista */
function scIndice(){
  const M=new Map(),put=(k,c)=>{const l=M.get(k);if(l)l.push(c);else M.set(k,[c])};
  db.cards.forEach(c=>{if(c.sid)put(c.sid,c);put((c.set||'').toUpperCase()+'|'+(c.num||'')+'|'+key(c.name),c)});
  return it=>[...new Set([...(M.get(it.sid)||[]),...(M.get(it.set+'|'+it.num+'|'+key(it.name))||[])])];
}
const scFoto=u=>u?`<img src="${esc(u)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:'';
function scRiga(x,own){
  const o=(own||scOwn)(x),oq=o.reduce((a,c)=>a+c.qty,0),st=x.alts?'dub':o.length?'own':'ok',ob=[...new Set(o.map(c=>c.loc||'–'))].sort(nat).join(', ');
  return `<div class="scit${x.alts?' dub':''}" data-k="${x.k}"><button class="scth" data-a="v" aria-label="Guarda la carta in grande">${scFoto(x.img)}</button>
    <div class="scin"><div class="scn">${esc(x.pn||x.name)}<span class="scst ${st}">${{ok:'sicura',dub:'da controllare',own:'già posseduta'}[st]}</span></div>
    <small>${ssi(x.set)} ${esc(x.set)}${x.num?' #'+esc(x.num):''} · ${x.lang=='it'?'IT':'EN'}${x.pn?' · '+esc(x.name):''}${oq?` · già ${oq} in ${esc(ob)}`:''}</small></div>
    <button class="scx" data-a="x" aria-label="Scarta">✕</button>
    <div class="scac"><button data-a="e" aria-label="Carta sbagliata: correggi" title="Carta sbagliata? Correggi">✎</button><button class="f${x.f?' on':''}" data-a="f" aria-label="Foil">✦</button><button data-a="m" aria-label="Una in meno">−</button><b>${x.q}</b><button data-a="p" aria-label="Una in più">+</button><input data-a="b" value="${esc(x.b||'')}" placeholder="Box" aria-label="Scatola"></div>
    ${x.ed?`<div class="scfix"><input data-a="en" placeholder="Nome giusto (italiano o inglese)" value="${esc(x.rd&&x.rd.nm||'')}" enterkeyhint="search"><button class="p" data-a="eg">Cerca</button><button data-a="ec" aria-label="Chiudi la correzione">Annulla</button></div>`:''}
    ${x.alts||x.ed&&x.altre?`<div class="scal"><small>${x.alts?'Quale stampa? Tocca quella uguale alla tua':'Oppure scegli un’altra stampa'}</small><div class="scals">${(x.alts||x.altre).map((a,j)=>`<button data-a="s" data-j="${j}" title="${esc(a.sn)}"><span class="scaf">${scFoto(a.img)}</span><span>${ssi(a.set)} ${esc(a.set)} #${esc(a.num)}</span><small>${esc(a.sn||'')}</small></button>`).join('')}</div></div>`:''}</div>`;
}
const scEl=x=>$('#scql').querySelector(`.scit[data-k="${x.k}"]`);
/* Aggiorna una riga sola; se la carta non è più in coda la toglie */
function scUna(x,scroll){
  scConta();if(!scVisto()){SC.vecchia=true;if(scroll)SC.fondo=true;return}
  if(SC.vecchia||!SC.q.length)return scDraw(scroll);
  const l=$('#scql'),e=scEl(x);
  if(!SC.q.includes(x)){if(e)e.remove();return}
  if(!e&&!l.querySelector('.scit'))return scDraw(scroll);
  const t=document.createElement('template');t.innerHTML=scRiga(x);const n=t.content.firstElementChild;
  if(e){const a=e.querySelector('.scth img'),b=n.querySelector('.scth img');if(a&&b&&a.getAttribute('src')==b.getAttribute('src'))b.replaceWith(a);e.replaceWith(n)}else l.appendChild(n);
  if(scroll)l.scrollTop=l.scrollHeight;
}
function scDraw(scroll){
  scConta();if(!scVisto()){SC.vecchia=true;if(scroll)SC.fondo=true;return}
  const l=$('#scql'),own=scIndice();SC.vecchia=false;
  l.innerHTML=SC.q.length?SC.q.map(x=>scRiga(x,own)).join(''):'<p class="scem">Nessuna carta in coda: inquadra una carta per iniziare.</p>';
  if(scroll||SC.fondo){SC.fondo=false;l.scrollTop=l.scrollHeight}
}
/* Carta in grande; il tasto indietro la chiude e lascia aperta la coda */
function scGrande(x){
  if(!x.img)return;
  $('#scgr').innerHTML=`<img src="${esc(x.img.replace('/small/','/normal/'))}" alt="${esc(x.name)}"><b>${esc(x.pn||x.name)}</b><small>${esc(x.sn||x.set)} · ${esc(x.set)} #${esc(x.num)}</small>`;
  $('#scgr').hidden=false;if(H)H.pushState({t:curTab,sh:'scgr'},'');
}
function scGrandeVia(){const g=$('#scgr');if(!g||g.hidden)return false;g.hidden=true;g.innerHTML='';return true}
$('#scgr').onclick=()=>{if(H&&H.state&&H.state.sh=='scgr')H.back();else scGrandeVia()};
/* Righe salvate da versioni precedenti con una lingua che non è italiano né inglese: tornano alla stampa inglese */
function scPulisci(){
  let n=0;const f=x=>{if(x.lang!='it'&&x.lang!='en'){x.lang='en';x.pn='';x.rip=1;n++}};
  SC.q.forEach((x,i)=>{if(!x.k)x.k=Date.now()+i+Math.random();f(x);delete x.ed;(x.alts||[]).forEach(f)});if(n)scSave();
}
scPulisci();
async function scRipara(){
  if(SC.rip)return SC.rip;
  return SC.rip=(async()=>{
    for(const x of[...SC.q])for(const y of[x,...(x.alts||[])])if(y.rip){
      const sid=y.sid,c=await sf(`/cards/${y.set.toLowerCase()}/${encodeURIComponent(y.num)}`);
      if(!c||y.sid!=sid)continue;
      Object.assign(y,scIt(c));delete y.rip;scSave();scUna(x);
    }
  })().catch(()=>{}).then(()=>{SC.rip=null});
}
/* Correzioni: la stampa scelta e il nome giusto vengono imparati e, con la calibrazione, scritti nel registro */
function scLearn(x,how){
  const rd=x.rd||{},S=typeof ES!='undefined'&&ES.sets?new Set(ES.sets.map(s=>s.c)):null;
  if(rd.set&&rd.set.length>=3&&rd.set!=x.set&&!(S&&S.has(rd.set)))SC.lr.set[rd.set]=x.set;        /* sigla letta male */
  if(how=='nome'&&rd.nm&&rd.nm.length>=3&&scSim(rd.nm,x)<.95)SC.lr.nm[scNorm(rd.nm)]=x.name;          /* nome letto male */
  scLrSave();scLogUpd(x.lids,{fix:{set:x.set,num:x.num,name:x.name,how}});
}
async function scFix(x,v){
  v=scNm(v);if(!x||v.length<2)return;
  const m=$('#scmsg');m.style.color='';m.textContent='Cerco '+v+'…';
  const it=await scResolve({set:'',lang:x.lang},v);
  if(!it){m.style.color='var(--warn)';m.textContent='Non trovo «'+v+'» su Scryfall.';return}
  const {lids,rd,q,f,b,k}=x;Object.keys(x).forEach(c=>delete x[c]);delete it.rip;Object.assign(x,it,{lids,rd,q,f,b,k});delete x.out;
  if(!x.alts)scLearn(x,'nome');else x.lnm=1;
  m.textContent='';scSave();scUna(x);
}
const scChiudiEd=t=>SC.q.forEach(x=>{if(x.ed&&x!==t){x.ed=false;scUna(x)}});
const scDi=e=>{const r=e.closest('.scit');return r&&SC.q.find(x=>String(x.k)==r.dataset.k)};
$('#scql').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const x=scDi(b),i=SC.q.indexOf(x);if(!x)return;
  if(b.dataset.a=='v')return scGrande(x);
  if(b.dataset.a=='eg')return scFix(x,b.previousElementSibling.value);
  if(b.dataset.a!='ec')scChiudiEd(x);   /* una sola casella di correzione aperta alla volta */
  ({ec:()=>x.ed=false,f:()=>x.f=!x.f,p:()=>x.q++,m:()=>{if(--x.q<1){SC.q.splice(i,1);scLogUpd(x.lids,{del:1})}},x:()=>{SC.q.splice(i,1);scLogUpd(x.lids,{del:1})},
    e:()=>{x.ed=!x.ed;if(x.ed)setTimeout(()=>{const r=scEl(x),n=r&&r.querySelector('input[data-a=en]');if(n){n.focus();n.select()}},50)},
    s:()=>{const a=(x.alts||x.altre)[+b.dataset.j],it=x.lg=='it'||x.lang=='it';if(x.alts)x.altre=x.alts.slice(0,12);Object.assign(x,a);x.s='ok';x.ed=false;delete x.alts;delete x.lg;if(it)svItaliana(x);scLearn(x,x.lnm?'nome':'stampa');delete x.lnm;
      const d=SC.q.find(y=>y!==x&&!y.alts&&y.sid==x.sid&&!!y.f==!!x.f&&(y.b||'')==(x.b||''));if(d){d.q+=x.q;d.lids=(d.lids||[]).concat(x.lids||[]);SC.q.splice(i,1);scUna(d)}}})[b.dataset.a]();
  scSave();scUna(x);
};
$('#scql').onkeydown=e=>{if(e.key=='Enter'&&e.target.dataset.a=='en'){e.preventDefault();const x=scDi(e.target);if(x)scFix(x,e.target.value)}};
$('#scql').onchange=e=>{const t=e.target;const x=scDi(t);if(t.dataset.a=='b'&&x){x.b=t.value=posNorm(t.value);scSave()}};
$('#scall').onclick=()=>{const v=posNorm($('#scbox').value);$('#scbox').value=v;SC.q.forEach(x=>x.b=v);scSave();scDraw()};
$('#scclr').onclick=()=>{if(!SC.q.length)return;if($('#scclr').dataset.c!='1'){$('#scclr').dataset.c='1';$('#scclr').textContent='Tocca ancora per svuotare';setTimeout(()=>{$('#scclr').dataset.c='';$('#scclr').textContent='Svuota coda'},2500);return}
  SC.q=[];scSave();scDraw();$('#scclr').dataset.c='';$('#scclr').textContent='Svuota coda'};
/* v3.33.0: destinazione delle carte in coda: collezione, wishlist generale, un mazzo nuovo o uno che c'è già.
   Si riparte sempre dalla collezione, così una scelta vecchia non manda le carte nel posto sbagliato. */
function scDest(){
  const s=$('#scdst'),v=s.value||'C',D=Object.values(mzD()).filter(d=>d.k=='b'||d.k=='m').sort((a,b)=>(b.up||0)-(a.up||0));
  s.innerHTML='<option value="C">Collezione</option><option value="W|w">Wishlist generale</option><option value="+">＋ Nuovo mazzo</option>'+
    (D.length?`<optgroup label="Mazzi e bozze">${D.flatMap(d=>mzZones(d).map(z=>`<option value="${esc(d.id)}|${z}">${esc(d.n)} · ${ZN[z]}</option>`)).join('')}</optgroup>`:'');
  s.value=v;if(s.selectedIndex<0)s.value='C';scDestUi();
}
function scDestUi(){
  const v=$('#scdst').value,maz=v!='C'&&v!='W|w';
  $('#scdcw').hidden=!maz;if(!maz)$('#scdc').checked=false;
  $('#scok').textContent=v=='C'?'Aggiungi alla collezione':v=='W|w'?'Manda nella wishlist':v=='+'?'Crea il mazzo':'Aggiungi al mazzo';
}
$('#scdst').onchange=scDestUi;
function scInCol(L){
  db.info=db.info||{};db.sn=db.sn||{};
  L.forEach(x=>{
    const l=x.b||'';
    let r=db.cards.find(c=>(c.sid==x.sid||((c.set||'').toUpperCase()==x.set&&String(c.num||'')==String(x.num)&&key(c.name)==key(x.name)))&&(c.loc||'')==l);
    if(!r){r={sid:x.sid,name:x.name,set:x.set,num:x.num,qty:0,foil:0,loc:l};db.cards.push(r)}
    r.qty+=x.q;if(x.f)r.foil=(r.foil||0)+x.q;
    db.info[ik(r)]={t:cat(x.tl),i:x.img};db.sn[x.set]=x.sn;
  });
}
/* Costo, tipo e stampa inglese di tutte le carte con poche richieste (75 carte alla volta). null se Scryfall non risponde. */
async function scPerMazzo(L){
  const o=[],k=(s,n)=>String(s).toUpperCase()+'|'+n,M=new Map();
  for(let i=0;i<L.length;i+=75){
    const ids=L.slice(i,i+75).map(x=>({set:x.set.toLowerCase(),collector_number:String(x.num)}));
    let r=await sfPost('/cards/collection',{identifiers:ids});
    if(!r||!r.data){await new Promise(z=>setTimeout(z,1500));r=await sfPost('/cards/collection',{identifiers:ids})}
    if(!r||!r.data)return null;
    r.data.forEach(j=>M.set(k(j.set,j.collector_number),j));
  }
  for(const x of L){
    const j=M.get(k(x.set,x.num)),f=j&&j.card_faces&&j.card_faces[0],it=x.lang=='it';
    o.push({q:x.q,card:{n:j?j.name:x.name,s:x.set,u:String(x.num),i:j?j.id:x.sid,t:cat(j?j.type_line||x.tl:x.tl),c:j&&j.cmc||0,m:j?j.mana_cost||(f&&f.mana_cost)||'':'',it:it&&x.pn&&x.pn!=x.name?x.pn:'',si:it?x.sid:''}});
  }
  return o;
}
/* Nome e immagine italiani delle carte inglesi, in sottofondo: il mazzo è già pronto anche se questo non finisce */
async function scItaliano(id,L){
  const T=[];
  for(const r of L.filter(r=>!r.card.si)){const c=r.card,x=await sf(`/cards/${c.s.toLowerCase()}/${encodeURIComponent(c.u)}/it`);if(x)T.push([c.i,mzPn(x),x.id])}
  const d=mzD()[id];if(!d||!T.length)return;let n=0;
  T.forEach(([i,it,si])=>d.cards.forEach(c=>{if(c.i==i&&!c.si){c.si=si;if(it&&it!=c.n)c.it=it;n++}}));
  if(n)mzSave(d);
}
$('#scok').onclick=async()=>{
  const m=$('#scmsg'),bt=$('#scok'),dire=(t,c)=>{m.style.color=c?`var(--${c})`:'';m.textContent=t};
  if(bt.disabled)return;
  const v=$('#scdst').value||'C',anche=$('#scdc').checked;bt.disabled=true;
  try{
    if(typeof SV!='undefined'&&SV.jobs){dire('Finisco di leggere le ultime edizioni…');await SV.cda}
    if(!SC.q.length)return;
    if(SC.q.some(x=>x.rip))await Promise.race([scRipara(),new Promise(z=>setTimeout(z,4000))]);
    if(SC.q.some(x=>x.alts)){dire('Scegli prima la stampa delle carte gialle.','warn');return}
    const L=SC.q.map(x=>({...x})),n=L.reduce((a,x)=>a+x.q,0),nc=`${n} ${n==1?'carta':'carte'}`,agg=n==1?'aggiunta':'aggiunte';let fatto;
    if(v=='C'){scInCol(L);save();fatto=`${nc} ${agg} alla collezione.`}
    else{
      let nome='';
      if(v=='+'){nome=(prompt('Nome del nuovo mazzo','Nuovo mazzo')||'').trim();if(!nome){dire('');return}}
      dire('Preparo le carte…');
      const R=await scPerMazzo(L);
      if(!R){dire('Scryfall non risponde: le carte restano in coda, riprova tra poco.','bad');return}
      let[id,z]=v.split('|'),d;
      if(v=='+'){id=mzId();z='l';d=mzD()[id]={id,k:'m',n:nome,lg:'it',cards:[],up:0}}
      else d=id=='W'?mzWish():mzD()[id];
      if(!d){dire('Questo mazzo non c’è più: scegline un altro.','warn');scDest();return}
      R.forEach(r=>mzAddOne(d,z,r));db.sn=db.sn||{};L.forEach(x=>{if(x.sn)db.sn[x.set]=x.sn});
      if(anche){scInCol(L);save()}
      mzSave(d);scItaliano(id,R).catch(()=>{});
      fatto=(v=='+'?`Mazzo "${nome}" creato con ${nc}`:id=='W'?`${nc} ${agg} alla wishlist`:`${nc} ${agg} a "${d.n}" · ${ZN[z]}`)+(anche?', anche in collezione.':'.');
    }
    L.forEach(x=>scLogUpd(x.lids,{ok:1}));
    /* tolgo solo quello che ho aggiunto: nel frattempo può essere entrata un'altra copia */
    L.forEach(x=>{const y=SC.q.find(o=>o.k===x.k);if(y&&(y.q-=x.q)<1)SC.q.splice(SC.q.indexOf(y),1)});
    scSave();scDraw();$('#scdst').value='C';scDest();dire(fatto,'good');
  }catch(e){dire('Non riuscito: '+(e.message||e)+'. Le carte restano in coda.','bad')}
  finally{bt.disabled=false}
};
/* Comandi */
function scAdded(x,via){SC.pend=null;try{navigator.vibrate&&navigator.vibrate(60)}catch(e){}scMsg(`<b class="scbig">${esc(x.pn||x.name)} ×${x.q}</b>${x.f?' ✦':''}${x.alts?' <small>· da controllare</small>':''}${via=='IA'?' <small>· letta dall’IA</small>':''}`,x.alts?'warn':'good')}
$('#scrd').onclick=e=>{if(e.target.id=='scforce'&&SC.pend){const it=SC.pend;delete it.out;scAdded(scPush(it))}};
/* Registro di calibrazione (IndexedDB: le foto non stanno nel localStorage) */
function scDb(){
  return SC.dbp||(SC.dbp=new Promise((ok,ko)=>{try{const q=indexedDB.open('libscan',1);q.onupgradeneeded=()=>q.result.createObjectStore('log',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)}catch(e){ko(e)}}));
}
const scTx=async(mode,fn)=>{const d=await scDb();return new Promise((ok,ko)=>{const t=d.transaction('log',mode),r=fn(t.objectStore('log'));t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>ko(t.error)})};
async function scLog(L){try{await scTx('readwrite',o=>o.put(L));scCalN()}catch(e){}}
async function scLogUpd(ids,p){
  if(!ids||!ids.length)return;
  try{for(const id of ids){const L=await scTx('readonly',o=>o.get(id));if(L)await scTx('readwrite',o=>o.put(Object.assign(L,p)))}}catch(e){}
}
async function scCalN(){
  const el=$('#sccaln');if(!el)return;
  try{const n=await scTx('readonly',o=>o.count());el.textContent=n?n+(n==1?' lettura nel registro':' letture nel registro'):'Registro vuoto'}catch(e){el.textContent=''}
}
function scCalSet(on){
  SC.cal=on;try{localStorage.setItem('libscancal',on?'1':'0')}catch(e){}
  $('#sccal').checked=on;$('#scam').classList.toggle('cal',on);scCalN();
}
$('#sccal').onchange=e=>{scCalSet(e.target.checked);if(SC.on)scMsg(SC.cal?'Calibrazione attiva: ogni lettura viene salvata nel registro':'Calibrazione spenta')};
$('#scexp').onclick=async()=>{
  const m=$('#scmsg');
  try{
    const all=await scTx('readonly',o=>o.getAll());
    if(!all||!all.length){m.style.color='var(--warn)';m.textContent='Il registro è vuoto: attiva la calibrazione e scansiona qualche carta.';return}
    const v=(document.querySelector('meta[name=app-version]')||{}).content||'',d=new Date().toISOString().slice(0,10);
    const blob=new Blob([JSON.stringify({app:'Libreria Carte',versione:v,data:d,dispositivo:navigator.userAgent,imparato:SC.lr,letture:all})],{type:'application/json'});
    const name=`scansioni-calibrazione-${d}.json`,file=typeof File=='function'?new File([blob],name,{type:'application/json'}):null;
    if(file&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:name});return}catch(e){if(e&&e.name=='AbortError')return}}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
    m.style.color='var(--good)';m.textContent=`Registro esportato: ${all.length} letture.`;
  }catch(e){m.style.color='var(--bad)';m.textContent='Esportazione non riuscita: '+(e.message||e)}
};
$('#sclz').onclick=async()=>{
  const b=$('#sclz');if(b.dataset.c!='1'){b.dataset.c='1';b.textContent='Tocca ancora: cancella registro e correzioni imparate';setTimeout(()=>{b.dataset.c='';b.textContent='Azzera'},3000);return}
  b.dataset.c='';b.textContent='Azzera';SC.lr={set:{},nm:{}};scLrSave();try{await scTx('readwrite',o=>o.clear())}catch(e){}scCalN();
};
$('#scx').onclick=()=>{if(H&&H.state&&H.state.t=='scn'&&history.length>1)history.back();else go('home')};
$('#scsh').onclick=()=>{if(!SC.on)return scStart();if(SC.mode=='v')return svScatta();SC.armed=false;scShot(false)};
$('#scfo').onclick=()=>{SC.foil=!SC.foil;$('#scfo').classList.toggle('on',SC.foil)};
$('#scbu').onclick=()=>{SC.burst=!SC.burst;$('#scbu').classList.toggle('on',SC.burst);$('#scsh').classList.toggle('burst',SC.burst);try{localStorage.setItem('libscanbu',SC.burst?'1':'0')}catch(e){}
  if(SC.on)scMsg(SC.burst?'Raffica: scatta da sola quando la carta è ferma':'Manuale: premi il tasto per leggere')};
$('#scmode').onchange=e=>{SC.mode=e.target.value;$('#scam').dataset.m=SC.mode;try{localStorage.setItem('libscanmd',SC.mode)}catch(_){}
  if(!SC.on)return;if(SC.mode=='v')scVis();else{svBordo(null);scOcr().catch(()=>{});scMsg('Inquadra una carta e tienila ferma')}};
/* La scansione dall'immagine c'è sul telefono e, con la camera fissa, su PC: lì diventa quella di partenza la prima volta */
(()=>{const o=$('#scmode option[value=v]');
  if(!svTel()&&!FX.on){if(o)o.remove();if(SC.mode=='v')SC.mode='a';return}
  try{if(!localStorage.getItem('libscanv')){SC.mode='v';localStorage.setItem('libscanv','1');localStorage.setItem('libscanmd','v')}}catch(e){}})();
$('#scgo').onclick=()=>scStart();
$('#scsc').onchange=e=>{SC.sc=e.target.value;try{localStorage.setItem('libscansc',SC.sc)}catch(_){}scMsg(SC.sc?'Scansiono solo: '+esc(scScName()):'Scansiono tutte le espansioni')};
$('#sctor').onclick=()=>{const t=SC.st&&SC.st.getVideoTracks()[0];if(!t)return;SC.torch=!SC.torch;t.applyConstraints({advanced:[{torch:SC.torch}]}).catch(()=>{});$('#sctor').classList.toggle('on',SC.torch)};
$('#scbox').onchange=e=>{const l=e.target.value=posNorm(e.target.value);if(typeof ES!='undefined'){ES.loc=l;try{localStorage.setItem('libesloc',l)}catch(_){}}};
$('#scqb').onclick=()=>{scPausa();scDest();openSheet('shScq');if(SC.vecchia)scDraw()};
['#scgoH','#scanbtn'].forEach(s=>{const b=$(s);if(b)b.onclick=()=>go('scn')});
function scnShow(){
  $('#scbox').value=(typeof ES!='undefined'&&ES.loc)||$('#scbox').value;
  $('#scmode').value=SC.mode;$('#scam').dataset.m=SC.mode;
  $('#scbu').classList.toggle('on',SC.burst);$('#scsh').classList.toggle('burst',SC.burst);
  scCalSet(SC.cal);scFs(true);
  scDest();scDraw();scStart();scFill();scRipara();
}
if(typeof addEventListener=='function')addEventListener('visibilitychange',()=>{
  if(document.visibilityState=='hidden')scStop();else if(curTab=='scn')scStart(true);
});
