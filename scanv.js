/* Libreria Carte - scanv.js */
/* Scansione dall'immagine (modo "v" di scan.js), solo sul telefono: riconosce la carta mentre la inquadri, senza scattare foto.
   La carta entra subito in coda; numero, sigla e lingua si leggono dopo, in sottofondo, per scegliere la stampa giusta.
   L'archivio delle impronte lo prepara GitHub ogni settimana (strumenti/, ramo "archivio") e resta salvato sul telefono. */
const SV={A:null,R:null,P:null,pr:null,key:'',done:'',via:0,no:0,pat:[],jobs:0,cda:Promise.resolve(),ult:null,ms:0};
const SV_URL='https://raw.githubusercontent.com/wolve666/Magic-mtg-collection-organizer-/archivio/';
/* Somiglianza minima e distacco minimo dalla prima carta con un altro nome; provate sull'archivio vero togliendo la carta giusta: mai accettata una sbagliata */
const svBuono=c=>c.s>=.45&&c.d>=.1||c.s>=.38&&c.d>=.14;
const svTel=()=>matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<600;

/* Archivio sul telefono (IndexedDB "libvis") */
let svDbp;
const svDb=()=>svDbp||(svDbp=new Promise((ok,ko)=>{const q=indexedDB.open('libvis',1);q.onupgradeneeded=()=>q.result.createObjectStore('f');q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)}));
const svTx=async(m,f)=>{const d=await svDb();return new Promise((ok,ko)=>{const t=d.transaction('f',m),r=f(t.objectStore('f'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>ko(t.error)})};
async function svGet(u,js){const r=await fetch(u);if(!r.ok)throw new Error('http '+r.status);return js?r.json():r.arrayBuffer()}
async function svScarica(info,di){
  const v=info.v,o={info};let i=0;
  for(const[k,f]of[['imp',`imp-${v}.bin`],['base',`base-${v}.bin`],['sid',`sid-${v}.bin`],['carte',`carte-${v}.json`]]){di&&di(++i);o[k]=await svGet(SV_URL+f,k=='carte')}
  if(o.imp.byteLength!=info.n*info.k||o.sid.byteLength!=info.stampe*16)throw new Error('archivio incompleto');
  await svTx('readwrite',s=>s.put(o,'arch'));return o;
}
function svApri(o){
  const T=o.carte,per=new Map();for(let i=0;i<T.r.length;i++){const l=per.get(T.r[i]);if(l)l.push(i);else per.set(T.r[i],[i])}
  SV.A={...VS.apri(o.info,o.base,o.imp),scala:o.info.scala,v:o.info.v,T,sid:new Uint8Array(o.sid),per,nome:Int32Array.from({length:o.info.n},(_,r)=>T.n[per.get(r)[0]])};
}
/* Prepara rete e archivio; il primo avvio li scarica, poi l'archivio si aggiorna da solo in sottofondo */
function svPronto(){
  if(SV.pr)return SV.pr;
  SV.pr=(async()=>{
    SV.R=SV.R||VS.rete(await svGet('rete.bin'));
    let o=null;try{o=await svTx('readonly',s=>s.get('arch'))}catch(e){}
    if(o&&o.info.alg==VS.VER){svApri(o);
      svGet(SV_URL+'info.json',true).then(async n=>{if(n.v!=o.info.v&&n.alg==VS.VER)svApri(await svScarica(n))}).catch(()=>{})}
    else{
      const n=await svGet(SV_URL+'info.json',true);if(n.alg!=VS.VER)throw new Error('archivio in aggiornamento');
      svApri(await svScarica(n,i=>scMsg(`Scarico l’archivio delle carte (circa ${Math.round((n.n*n.k+n.stampe*40)/1e6)} MB, solo la prima volta) · ${i} di 4`)));
    }
  })();
  SV.pr.catch(()=>{SV.pr=null});return SV.pr;
}
function svReset(){SV.key=SV.done='';SV.via=SV.no=0;SV.pat=[];SV.P=null;SV.ult=null;svBordo(null)}

/* Ritaglio del video attorno alla sagoma, tre volte la misura che serve alla rete */
const svK=document.createElement('canvas');
function svRitaglio(){
  const R=scRect();if(!R)return null;const m=VS.MRG*R.w,w=R.w+2*m,h=w*VS.RH/VS.RW,x=R.x-m,y=R.y+R.h/2-h/2;
  svK.width=VS.RW*3;svK.height=VS.RH*3;const g=svK.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,svK.width,svK.height);g.imageSmoothingQuality='high';
  g.drawImage($('#scv'),x,y,w,h,0,0,svK.width,svK.height);
  const k=svK.width/w;return{g:VS.grigi(g.getImageData(0,0,svK.width,svK.height)),R,sag:[[R.x,R.y],[R.x+R.w,R.y],[R.x+R.w,R.y+R.h],[R.x,R.y+R.h]].map(p=>[(p[0]-x)*k,(p[1]-y)*k]),vid:p=>[p[0]/k+x,p[1]/k+y]};
}
/* Contorno verde sulla carta trovata */
function svBordo(q){
  const p=$('#scvp');if(!p)return;if(!q){p.setAttribute('points','');return}
  const v=$('#scv'),b=v.getBoundingClientRect(),s=Math.max(b.width/v.videoWidth,b.height/v.videoHeight),ox=(b.width-v.videoWidth*s)/2,oy=(b.height-v.videoHeight*s)/2;
  p.setAttribute('points',q.map(a=>(a[0]*s+ox).toFixed(1)+','+(a[1]*s+oy).toFixed(1)).join(' '));
}
/* Miglior riga dell'archivio per una carta raddrizzata e distacco dalla prima con un altro nome */
function svConfronta(t){
  const A=SV.A,p=VS.cerca(A,VS.riduci(A,VS.impronta(t)),A.scala);let b=0,d=-1;
  for(let i=1;i<p.length;i++)if(p[i]>p[b])b=i;
  for(let i=0;i<p.length;i++)if(p[i]>d&&A.nome[i]!=A.nome[b])d=p[i];
  return{r:b,s:p[b],d:p[b]-d,p};
}
/* Un fotogramma: trova la carta, la raddrizza e la cerca. Se il confronto è incerto prova bordi un po' diversi e la media degli ultimi
   fotogrammi raddrizzati, che toglie la grana quando c'è poca luce. */
function svVedi(){
  const F=svRitaglio();if(!F)return null;
  const n=VS.trova(SV.R,F.g);if(n.p<.5||!VS.valido(n.q)){SV.pat=[];return{F}}
  const g=VS.schiarisci(F.g),t=VS.raddrizza(g,n.q);let c=svConfronta(t),q=n.q;
  if(SV.P&&Math.max(...n.q.map((a,i)=>Math.hypot(a[0]-SV.P[i][0],a[1]-SV.P[i][1])))>F.g.w*.12)SV.pat=[];
  SV.P=n.q;SV.pat.push(t);if(SV.pat.length>10)SV.pat.shift();
  if(!svBuono(c)&&SV.pat.length>1){
    const m=new Float32Array(t.length);for(const u of SV.pat)for(let i=0;i<m.length;i++)m[i]+=u[i]/SV.pat.length;
    const e=svConfronta(m);if(e.s>c.s)c=e;
  }
  if(!svBuono(c)){const V=[[.965,.965],[1.035,1.035]],k=V[SV.giro=(SV.giro||0)+1&1],q2=VS.scala(n.q,...k),e=svConfronta(VS.raddrizza(g,q2));if(e.s>c.s){c=e;q=q2}}
  return{F,c,q};
}

/* Stampe possibili per una riga: stessa illustrazione, prima quelle con la cornice più simile e quelle già in collezione */
const svSid=i=>{const h=Array.from(SV.A.sid.subarray(i*16,i*16+16),b=>b.toString(16).padStart(2,'0')).join('');return`${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`};
function svIt(i){const T=SV.A.T,sid=svSid(i),s=T.s[i];return{sid,name:T.nomi[T.n[i]],pn:'',set:T.set[s],num:T.c[i],lang:'en',sn:T.setn[s],img:`https://cards.scryfall.io/small/front/${sid[0]}/${sid[1]}/${sid}.jpg`,tl:T.tipi[T.t[i]]}}
function svStampe(c){
  const{T,per,nome}=SV.A,rr=[];for(let r=0;r<c.p.length;r++)if(nome[r]==nome[c.r]&&c.p[r]>=c.s-.07)rr.push(r);
  rr.sort((a,b)=>c.p[b]-c.p[a]);return rr.flatMap(r=>per.get(r));
}
function svCarta(l){
  const sc=scScope(),f=sc?l.filter(i=>sc.has(SV.A.T.set[SV.A.T.s[i]])):l;
  if(!f.length)return{...svIt(l[0]),s:'ok',out:true};
  const a=f.map(svIt);if(a.length==1)return{...a[0],s:'ok'};
  const mia=x=>db.cards.some(o=>o.sid==x.sid||((o.set||'').toUpperCase()==x.set&&String(o.num||'')==x.num));a.sort((x,y)=>mia(y)-mia(x));
  return{...a[0],s:'dub',alts:a.slice(0,16)};
}
/* Riga in basso della carta (o altra zona) presa dal video a piena risoluzione */
function svStriscia(F,q,z){
  const v=$('#scv'),p=q.map(F.vid),xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),y0=Math.max(0,Math.floor(Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*.8)),x0=Math.max(0,Math.floor(Math.min(...xs)-4));
  const w=Math.min(v.videoWidth,Math.ceil(Math.max(...xs)+4))-x0,h=Math.min(v.videoHeight,Math.ceil(Math.max(...ys)+4))-y0;if(w<20||h<10)return null;
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(v,x0,y0,w,h,0,0,w,h);
  const s=VS.zona(VS.grigi(g.getImageData(0,0,w,h)),p.map(a=>[a[0]-x0,a[1]-y0]),z,1400),o=document.createElement('canvas');o.width=s.w;o.height=s.h;
  let mn=255,mx=0,m=0;for(const e of s.d){m+=e;if(e<mn)mn=e;if(e>mx)mx=e}const inv=m/s.d.length<128,k=255/Math.max(1,mx-mn),G=o.getContext('2d'),im=G.createImageData(s.w,s.h);
  for(let i=0;i<s.d.length;i++){let e=(s.d[i]-mn)*k;if(inv)e=255-e;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=e;im.data[i*4+3]=255}
  G.putImageData(im,0,0);return o;
}
const svNum=t=>String(t||'').replace(/^0+(?=\d)/,'').replace(/[^0-9]/g,'');
/* Tra le stampe possibili, quelle che vanno d'accordo con numero e sigla letti */
function svScegli(l,r){
  const T=SV.A.T,S=i=>T.set[T.s[i]],N=i=>svNum(T.c[i]);let f;
  if(r.set&&r.num&&(f=l.filter(i=>S(i)==r.set&&N(i)==r.num)).length)return f;
  if(r.set&&(f=l.filter(i=>S(i)==r.set)).length)return f;
  if(r.num&&(f=l.filter(i=>N(i)==r.num)).length){const g=r.set?f.filter(i=>scLev(S(i),r.set)<=1):[];return g.length?g:f}
  return l;
}
/* In sottofondo: legge la riga in basso, sceglie la stampa e, se la carta è italiana, prende nome e immagine italiani */
function svRifinisci(x,l,img,L){
  SV.jobs++;const t0=Date.now(),riga=x.k;
  SV.cda=SV.cda.then(async()=>{
    let r={},tm;
    if(img)try{
      const w=await scOcr();await w.setParameters({tessedit_char_whitelist:SCWL,tessedit_pageseg_mode:'6'});
      const{data}=await Promise.race([w.recognize(img),new Promise((_,no)=>tm=setTimeout(()=>{try{w.terminate()}catch(e){}SC.ocr=SC.ocrP=null;no(new Error('lettore fermo'))},20000))]);L.inf=(data&&data.text||'').trim();r=scParse(L.inf);if(r.set&&SC.lr.set[r.set])r.set=SC.lr.set[r.set];
    }catch(e){L.ocrerr=String(e.message||e)}
    clearTimeout(tm);
    L.r={...r};
    const f=svScegli(l,r),it=svCarta(f);if(it.out)return;
    if(r.lang=='it'&&!it.alts){const c=await sf(`/cards/${it.set.toLowerCase()}/${encodeURIComponent(it.num)}/it`);if(c)Object.assign(it,scIt(c));else it.lang='it'}
    const y=SC.q.find(o=>o.k===riga);if(!y||y.ed||y.sid!=x.sid&&!y.alts)return;      /* nel frattempo tolta o corretta a mano */
    L.res={set:it.set,num:it.num,name:it.name,lang:it.lang,s:it.s,via:'immagine'};
    if(it.sid==y.sid&&!!it.alts==!!y.alts){return}
    if(it.alts&&y.alts&&it.alts.length==y.alts.length)return;
    const rd={set:r.set||'',nm:''},pari=SC.q.some(o=>o!==y&&!!o.f==!!y.f&&(o.b||'')==(y.b||'')&&(it.alts?o.alts&&o.name==it.name:!o.alts&&o.sid==it.sid));let n=y;
    if(y.q<2&&!pari){delete y.alts;Object.assign(y,it,{rd});scSave();scUna(y)}      /* resta al suo posto nella lista */
    else{if(--y.q<1)SC.q.splice(SC.q.indexOf(y),1);y.lids=(y.lids||[]).filter(i=>i!=L.id);scUna(y);n=scPush({...it,lid:L.id,rd},y.f,y.b||'')}
    if(SV.ult===L.id)scAdded(n,'');
  }).catch(()=>{}).then(()=>{L.ms2=Date.now()-t0;if(SC.cal){const{img:_,...v}=L;scLogUpd([L.id],v)}SV.jobs--});
}
function svAggiungi(V,dubbio){
  const{F,c,q}=V,t=Date.now(),L={id:t+'-'+Math.random().toString(36).slice(2,6),t:new Date(t).toISOString(),md:'v',auto:!dubbio,sim:+c.s.toFixed(3),dist:+c.d.toFixed(3),ms:SV.ms};
  const l=svStampe(c),it=svCarta(l);if(SC.cal)L.img={card:scJpg(F.R,[0,0,1,1],360,.6)};
  if(dubbio&&!it.alts){it.s='dub';it.alts=[{...it}]}
  const rd={set:'',nm:''};L.res={set:it.set,num:it.num,name:it.name,lang:it.lang,s:it.s,via:'immagine'};if(SC.cal)scLog({...L});   /* subito nel registro: la lettura della riga in basso si aggiunge dopo */
  try{const fl=$('#scfl');fl.style.opacity=.35;setTimeout(()=>fl.style.opacity=0,90)}catch(e){}
  if(it.out){SC.pend={...it,lid:L.id,rd};try{navigator.vibrate&&navigator.vibrate([40,60,40])}catch(e){}
    scMsg(`<b>${esc(it.name)}</b> (${esc(it.set)}) non è in: ${esc(scScName())} <button class="sctg" id="scforce">Aggiungi comunque</button>`,'warn');return}
  const img=svStriscia(F,q,SCZ.inf),x=scPush({...it,lid:L.id,rd});SV.ult=L.id;scAdded(x,'');
  svRifinisci({...x},l,img,L);
}
/* Giro della scansione: la carta vale quando due fotogrammi di fila dicono lo stesso nome; per una copia uguale va tolta e rimessa */
function svGiro(){
  if(!SV.A||!SV.R)return;
  const t=performance.now(),V=svVedi();SV.ms=Math.round(performance.now()-t);if(!V)return;
  const ok=V.c&&svBuono(V.c);svBordo(ok?V.q.map(V.F.vid):null);SV.calma=false;
  if(!V.c||V.c.s<.33){if(++SV.via>=3){SV.calma=true;if(performance.now()>(SV.tieni||0))SV.done=''}SV.key='';return}   /* sagoma vuota */
  SV.via=0;if(!ok){if(++SV.no>=6)SV.done='';SV.key='';return}   /* coperta a lungo dalla mano: la prossima uguale è un'altra copia */
  SV.no=0;  const k=String(SV.A.nome[V.c.r]);if(k===SV.done){SV.calma=true;return}
  if(k!==SV.key){SV.key=k;return}
  if(!SC.burst)return;
  SV.done=k;svAggiungi(V,false);
}
/* Tasto di scatto: prende la carta che c'è, anche se il riconoscimento non è sicuro */
function svScatta(){
  if(!SV.A)return scMsg('Sto ancora preparando l’archivio…','warn');
  const V=svVedi();if(!V||!V.c||V.c.s<.3)return scMsg('Non vedo bene la carta: mettila dentro la sagoma, con più luce se serve','warn');
  SV.done=String(SV.A.nome[V.c.r]);svAggiungi(V,!svBuono(V.c));
}
