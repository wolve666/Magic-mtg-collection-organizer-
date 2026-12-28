/* Libreria Carte - scanv.js */
/* Scansione dall'immagine (modo "v" di scan.js), sul telefono e su PC con la camera fissa (camfissa.js): riconosce la carta mentre la inquadri, senza scattare foto.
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
    let o=null;SV.M=SV.M||new Map();try{o=await svTx('readonly',s=>s.get('arch'))}catch(e){}
    if(o&&o.info.alg==VS.VER){svApri(o);
      svGet(SV_URL+'info.json',true).then(async n=>{if(n.v!=o.info.v&&n.alg==VS.VER){svApri(await svScarica(n));await svSimboli(n.v)}}).catch(()=>{})}
    else{
      const n=await svGet(SV_URL+'info.json',true);if(n.alg!=VS.VER)throw new Error('archivio in aggiornamento');
      svApri(await svScarica(n,i=>scMsg(`Scarico l’archivio delle carte (circa ${Math.round((n.n*n.k+n.stampe*40)/1e6)} MB, solo la prima volta) · ${i} di 4`)));
    }
    svSimboli(SV.A.v).catch(()=>{});
  })();
  SV.pr.catch(()=>{SV.pr=null});return SV.pr;
}
/* Sagome dei simboli delle espansioni: file piccolo, scaricato a parte e tenuto sul telefono. Senza, si usa solo il testo in basso. */
async function svSimboli(v){
  let o=null;try{o=await svTx('readonly',s=>s.get('simb'))}catch(e){}
  if(o)SV.S=o;
  if(!o||o.v!=v){const n=await svGet(SV_URL+'simboli.json',true);n.v=v;SV.S=n;SV.M=new Map();svTx('readwrite',s=>s.put(n,'simb')).catch(()=>{})}
}
/* Modello del simbolo di una stampa ("The List" porta il simbolo dell'espansione di origine, scritta nel numero) */
const svSigla=(S,n)=>S=='PLST'&&n.includes('-')?n.split('-')[0]:S;
function svModello(S){
  if(!SV.S)return null;const j=SV.S.set[S];if(j==null)return null;let m=SV.M.get(j);
  if(!m){const[w,h,b]=SV.S.img[j];m=VS.modelli({w,h,d:Uint8Array.from(atob(b),c=>c.charCodeAt(0))});SV.M.set(j,m)}return m;
}
/* Tra le stampe possibili, espansione con il simbolo che somiglia di più: {S,s,d} se si distingue bene dalle altre, altrimenti null.
   Una espansione alla volta, lasciando respirare lo schermo. */
async function svSimbolo(l,z,L){
  const T=SV.A.T,C=new Map();for(const i of l){const S=svSigla(T.set[T.s[i]],T.c[i]),m=svModello(S);if(m)C.set(m,C.has(m)?C.get(m):S)}
  if(!z||!C.size)return null;const P=VS.fondo(z),r=[];
  for(const[m,S]of C){r.push([VS.simbolo(P,m),S,m]);await new Promise(o=>setTimeout(o,0))}
  r.sort((a,b)=>b[0]-a[0]);L.sim2=r.slice(0,4).map(a=>[a[1],+a[0].toFixed(2)]);
  const manca=l.some(i=>!svModello(svSigla(T.set[T.s[i]],T.c[i])));
  const s=r[0][0],d=s-(r[1]?r[1][0]:.4);return s>=(manca?.6:.5)&&d>=.12||s>=.58&&d>=.08&&!manca?r[0][2]:null;      /* poco somigliante: serve più distacco */
}
function svReset(){svParti();SV.fi=null;SV.key=SV.done='';SV.via=SV.no=0;SV.pat=[];SV.P=null;SV.ult=null;svBordo(null)}

/* Ritaglio del video attorno alla sagoma, tre volte la misura che serve alla rete */
/* Due tele uguali, una nella memoria del processore e una nella scheda grafica: su ogni telefono è più veloce una o l'altra,
   quindi i primi giri le provano entrambe e poi resta la migliore. */
const svKK=[true,false].map(m=>{const c=document.createElement('canvas');c.width=VS.RW*3;c.height=VS.RH*3;return{c,g:c.getContext('2d',{willReadFrequently:m}),t:0,n:0}});
const svTela=()=>{const[a,b]=svKK;return a.n<4||b.n<4?(a.n<=b.n?a:b):a.t/a.n<=b.t/b.n?a:b};
function svRitaglio(){
  const R=scRect();if(!R)return null;const m=VS.MRG*R.w,w=R.w+2*m,h=w*VS.RH/VS.RW,x=R.x-m,y=R.y+R.h/2-h/2;
  const T=svTela(),svK=T.c,g=T.g,t0=performance.now();g.fillStyle='#000';g.fillRect(0,0,svK.width,svK.height);g.imageSmoothingQuality='high';
  g.drawImage(scV(),x,y,w,h,0,0,svK.width,svK.height);const im=g.getImageData(0,0,svK.width,svK.height);
  if(T.n<4){T.n++;if(T.n>1)T.t+=performance.now()-t0;if(T.n==4){T.n=1e9;T.t*=1e9/3}}      /* il primo giro di ogni tela non conta */
  const k=svK.width/w;return{g:VS.grigi(im),R,sag:[[R.x,R.y],[R.x+R.w,R.y],[R.x+R.w,R.y+R.h],[R.x,R.y+R.h]].map(p=>[(p[0]-x)*k,(p[1]-y)*k]),vid:p=>[p[0]/k+x,p[1]/k+y]};
}
/* Contorno verde sulla carta trovata */
function svBordo(q){
  const p=$('#scvp');if(!p)return;if(!q){p.setAttribute('points','');return}
  const v=scV(),b=v.getBoundingClientRect(),s=Math.max(b.width/v.videoWidth,b.height/v.videoHeight),ox=(b.width-v.videoWidth*s)/2,oy=(b.height-v.videoHeight*s)/2;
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
function svVedi(F=svRitaglio()){
  if(!F)return null;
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
const svOrd=l=>{const mia=x=>db.cards.some(o=>o.sid==x.sid||((o.set||'').toUpperCase()==x.set&&String(o.num||'')==x.num));return l.map(svIt).sort((x,y)=>mia(y)-mia(x))};
/* f: stampe rimaste dopo la lettura; tutte: quelle possibili, che restano a portata di mano se la scelta fosse sbagliata */
function svCarta(l,tutte){
  const sc=scScope(),f=sc?l.filter(i=>sc.has(SV.A.T.set[SV.A.T.s[i]])):l;
  if(!f.length)return{...svIt(l[0]),s:'ok',out:true};
  const a=svOrd(f);if(a.length>1)return{...a[0],s:'dub',alts:a.slice(0,16)};
  const o={...a[0],s:'ok'};if(tutte&&tutte.length>1)o.altre=svOrd(tutte).slice(0,12);return o;
}
/* Parte bassa della carta presa dal video a piena risoluzione. Si leggono solo pezzi piccoli: la metà sinistra dell'ultima riga
   (numero, sigla, lingua) e, se non basta, qualche riga di testo per capire se è italiano o inglese. */
const SVZ={inf:[.03,.895,.52,.095,1000],txt:[.05,.62,.6,.2,560],base:[.08,.82,.62,.09,620]};
function svZone(F,q,base){
  const v=scV(),p=q.map(F.vid),xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),y0=Math.max(0,Math.floor(Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*.5)),x0=Math.max(0,Math.floor(Math.min(...xs)-4));
  const w=Math.min(v.videoWidth,Math.ceil(Math.max(...xs)+4))-x0,h=Math.min(v.videoHeight,Math.ceil(Math.max(...ys)+4))-y0;if(w<20||h<10)return null;
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(v,x0,y0,w,h,0,0,w,h);
  const G=VS.grigi(g.getImageData(0,0,w,h)),Q=p.map(a=>[a[0]-x0,a[1]-y0]);return{inf:svTesto(G,Q,SVZ.inf),txt:svTesto(G,Q,base?SVZ.base:SVZ.txt),sim:VS.zona(G,Q,VS.SZ,VS.SZ[4])};
}
function svTesto(G,q,z){
  const s=VS.zona(G,q,z,z[4]),o=document.createElement('canvas');o.width=s.w;o.height=s.h;
  let mn=255,mx=0,m=0;for(const e of s.d){m+=e;if(e<mn)mn=e;if(e>mx)mx=e}const inv=m/s.d.length<128,k=255/Math.max(1,mx-mn),g=o.getContext('2d'),im=g.createImageData(s.w,s.h);
  for(let i=0;i<s.d.length;i++){let e=(s.d[i]-mn)*k;if(inv)e=255-e;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=e;im.data[i*4+3]=255}
  g.putImageData(im,0,0);return o;
}
const svNum=t=>String(t||'').replace(/^0+(?=\d)/,'').replace(/[^0-9]/g,'');
/* Lettere e cifre che il lettore scambia più spesso */
const svSim=t=>t.replace(/0/g,'O').replace(/1/g,'I').replace(/5/g,'S').replace(/8/g,'B');
const svLev=(a,b)=>scLevD(svSim(a),svSim(b));
const SVLN=/\b([A-Z0-9]{2,5})\s?[^A-Z0-9\s]{0,2}\s?(EN|EM|FN|IT|1T|I7)\b/g;
let svAnniP=null;
function svAnno(S){if(!svAnniP&&typeof ES!='undefined'&&ES.sets)svAnniP=new Map(ES.sets.map(s=>[s.c,+s.d.slice(0,4)]));return svAnniP&&svAnniP.get(S)||0}
/* Quanto una stampa va d'accordo con la riga letta: sigla, numero, anno del copyright. Promo e ristampe "The List" hanno
   scritte uguali alla stampa normale, quindi a parità vince quella normale. */
function svPunti(t,S,n){
  const N=svNum(n);let a=0,b=0,c=0;
  for(const w of t.match(/\b[A-Z0-9]{3,5}\b/g)||[]){const e=SC.lr.set[w]||w;if(e==S)a=3;else if(/[A-Z]/.test(w)&&svSim(e)==svSim(S))a=Math.max(a,2.5)}
  for(const m of t.matchAll(SVLN))if(S.length>2&&svLev(m[1],S)<=1)a=Math.max(a,2);
  for(const m of t.matchAll(/(\d{1,4})(\s?\/\s?\d{2,4})?/g)){
    const v=svNum(m[1]),fr=!!m[2]||/^0/.test(m[1])||m[1].length>=3;
    if(v==N)b=Math.max(b,fr?3:1);else if(fr&&N.length>2&&(v.length==2&&m[2]&&N.endsWith(v)||v.length==N.length&&scLevD(v,N)==1))b=Math.max(b,1.2);
  }
  const y=(t.match(/\b(?:19[89]|20[0-3])\d\b/g)||[]).map(Number),A=svAnno(S);if(y.length&&A){const d=Math.abs(Math.max(...y)-A);c=d==0?1.5:d==1?.8:-1}
  return a+b+c-(/^(PLST|PLIST|MB1|MB2)$/.test(S)||S.length==4&&S[0]=='P'||/[a-z★]$/.test(n)?.6:0);
}
function svScegli(l,t,sim){
  const T=SV.A.T,C=i=>T.set[T.s[i]]+'|'+svNum(T.c[i]),N=new Set(l.map(C));
  l=l.filter(i=>{const c=C(i);return c.length<5||c[0]!='P'||!N.has(c.slice(1))});      /* promo identica alla stampa normale: vale la normale */
  const p=l.map(i=>svPunti(t,T.set[T.s[i]],T.c[i])+(sim&&svModello(svSigla(T.set[T.s[i]],T.c[i]))==sim?2.5:0)),m=Math.max(...p);if(l.length<2||m<1.2)return l;
  return l.filter((_,j)=>p[j]>=m-(m>=2.5?.5:1));
}
/* Lingua: dalla riga in basso ("BRO • IT") oppure dalle parole del testo. '' se non si capisce. */
function svLingua(t,S){for(const m of t.matchAll(SVLN))if(svLev(m[1],S)<=1)return/^E|^F/.test(m[2])?'en':'it';return''}
const SVIT=/\b(terra|artefatto|creatura|istantaneo|stregoneria|incantesimo|leggendari[ao]|una?|gli|della?|del|di|che|carta|carte|quando|questa?|questo|aggiungi|pesca|bersaglio|giocatore|controlli|ogni|il|per|tuo|sono|nel|alla|pedina|equipaggiamento|base|palude|isola|montagna|pianura|foresta)\b/g;
const SVEN=/\b(land|artifact|creature|instant|sorcery|enchantment|legendary|the|of|this|when|whenever|card|cards|add|draw|target|player|you|your|control|each|with|and|to|equipment|basic|token|enters|put|swamp|island|mountain|plains|forest)\b/g;
function svParole(t){t=t.toLowerCase();const i=new Set(t.match(SVIT)||[]).size,e=new Set(t.match(SVEN)||[]).size;return i>e?'it':e>i?'en':''}
/* In sottofondo: legge la riga in basso, sceglie la stampa e, se la carta è italiana, prende nome e immagine italiani */
async function svLeggi(img,wl){
  const w=await scOcr();let tm;
  try{
    await w.setParameters({tessedit_char_whitelist:wl,tessedit_pageseg_mode:'6'});
    const{data}=await Promise.race([w.recognize(img),new Promise((_,no)=>tm=setTimeout(()=>{try{w.terminate()}catch(e){}SC.ocr=SC.ocrP=null;no(new Error('lettore fermo'))},20000))]);
    return(data&&data.text||'').trim();
  }finally{clearTimeout(tm)}
}
/* Nome e immagine italiani di una riga della coda */
async function svItaliana(x){
  const sid=x.sid,c=await sf(`/cards/${x.set.toLowerCase()}/${encodeURIComponent(x.num)}/it`);if(x.sid!=sid)return;
  if(c)Object.assign(x,scIt(c));else x.lang='it';scSave();scUna(x);
}
/* Mette nella coda la stampa scelta al posto di quella provvisoria; ritorna la riga, o null se intanto è stata tolta o corretta a mano */
async function svApplica(x,f,l,ln,L){
  const it=svCarta(f,l);if(it.out)return null;
  if(ln=='it'){if(it.alts)it.lang=it.lg='it';else{const c=await sf(`/cards/${it.set.toLowerCase()}/${encodeURIComponent(it.num)}/it`);if(c)Object.assign(it,scIt(c));else it.lang='it'}}
  const y=SC.q.find(o=>o.k===x.k);if(!y||y.ed||y.sid!=x.sid&&!y.alts)return null;
  L.res={set:it.set,num:it.num,name:it.name,lang:it.lang,s:it.s,via:'immagine'};
  if(it.sid==y.sid&&it.lang==y.lang&&(it.alts||[]).length==(y.alts||[]).length){if(it.altre&&!y.altre){y.altre=it.altre;scSave()}return y}
  const rd={set:'',nm:''},pari=SC.q.some(o=>o!==y&&!!o.f==!!y.f&&(o.b||'')==(y.b||'')&&(it.alts?o.alts&&o.name==it.name:!o.alts&&o.sid==it.sid&&o.lang==it.lang));let n=y;
  if(y.q<2&&!pari){delete y.alts;delete y.altre;Object.assign(y,it,{rd});scSave();scUna(y)}      /* resta al suo posto nella lista */
  else{if(--y.q<1)SC.q.splice(SC.q.indexOf(y),1);y.lids=(y.lids||[]).filter(i=>i!=L.id);scUna(y);n=scPush({...it,lid:L.id,rd},y.f,y.b||'')}
  if(SV.ult===L.id)scAdded(n,'');return n;
}
/* Prima il simbolo dell'espansione (subito), poi la riga in basso (in fila, è più lenta) per conferma, numero e lingua */
function svRifinisci({x,l,Z,L}){
  SV.jobs++;const t0=Date.now();
  const S=(async()=>{
    if(l.length<2||!Z)return{};const sim=await svSimbolo(l,Z.sim,L);L.mss=Date.now()-t0;
    if(sim){const y=await svApplica(x,svScegli(l,'',sim),l,'',L);if(!y)return{via:true};x={...y}}return{sim};
  })().catch(()=>({}));
  SV.cda=SV.cda.then(async()=>{
    const{sim,via}=await S;if(via)return;
    const t1=Date.now();let f=svScegli(l,'',sim),ln='';
    if(Z)try{
      L.inf=await svLeggi(Z.inf,SCWL);const t=L.inf.toUpperCase();f=svScegli(l,t,sim);ln=svLingua(t,SV.A.T.set[SV.A.T.s[f[0]]]);
      if(!ln){L.txt=await svLeggi(Z.txt,'');ln=svParole(L.txt)}
    }catch(e){L.ocrerr=String(e.message||e)}
    L.ln=ln;L.mso=Date.now()-t1;await svApplica(x,f,l,ln,L);
  }).catch(()=>{}).then(()=>{L.ms2=Date.now()-t0;if(SC.cal){const{img:_,...v}=L;scLogUpd([L.id],v)}SV.jobs--});
}
function svAggiungi(V,dubbio){
  const{F,c,q}=V,t=Date.now(),L={id:t+'-'+Math.random().toString(36).slice(2,6),t:new Date(t).toISOString(),md:'v',auto:!dubbio,sim:+c.s.toFixed(3),dist:+c.d.toFixed(3),ms:SV.ms,tp:SV.tp,vid:$('#scv').videoWidth+'x'+$('#scv').videoHeight};
  const l=svStampe(c),it=svCarta(l);if(SC.cal)L.img={card:scJpg(F.R,[0,0,1,1],360,.6)};
  if(dubbio&&!it.alts){it.s='dub';it.alts=[{...it}]}
  const rd={set:'',nm:''};L.res={set:it.set,num:it.num,name:it.name,lang:it.lang,s:it.s,via:'immagine'};if(SC.cal)scLog({...L});   /* subito nel registro: la lettura della riga in basso si aggiunge dopo */
  try{const fl=$('#scfl');fl.style.opacity=.35;setTimeout(()=>fl.style.opacity=0,90)}catch(e){}
  if(it.out){SC.pend={...it,lid:L.id,rd};try{navigator.vibrate&&navigator.vibrate([40,60,40])}catch(e){}
    scMsg(`<b>${esc(it.name)}</b> (${esc(it.set)}) non è in: ${esc(scScName())} <button class="sctg" id="scforce">Aggiungi comunque</button>`,'warn');fxBip(false);return}
  const base=/^Basic/.test(it.tl),x=scPush({...it,lid:L.id,rd});SV.ult=L.id;scAdded(x,'');fxBip(!dubbio);
  svParti();SV.att={x:{...x},l,L,F,q,base,Z:svZone(F,q,base),n:0};if(dubbio)svParti();
}
/* La riga in basso si legge meglio a carta ferma: la lettura parte appena il fotogramma non cambia più, o dopo pochi giri */
function svParti(){const a=SV.att;SV.att=null;if(a)svRifinisci(a)}
function svMeglio(F,q){const a=SV.att;if(!a)return;const z=svZone(F,q,a.base);if(z)a.Z=z}
/* Immagine piccolissima del fotogramma: se è uguale a quella di prima non serve rifare il riconoscimento, e il telefono riposa */
function svFirma(g){const o=new Float32Array(192),n=new Float32Array(192);for(let y=0;y<g.h;y+=4)for(let x=0;x<g.w;x+=4){const i=(y*16/g.h|0)*12+(x*12/g.w|0);o[i]+=g.d[y*g.w+x];n[i]++}for(let i=0;i<192;i++)o[i]/=n[i];return o}
const svDiv=(a,b)=>{if(!a||!b)return 99;let m=0;for(let i=0;i<192;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m};
/* Giro della scansione: la carta vale quando due fotogrammi di fila dicono lo stesso nome; per una copia uguale va tolta e rimessa */
function svGiro(){
  if(!SV.A||!SV.R||FX.cerca)return;
  const t=performance.now(),F=svRitaglio(),t1=performance.now();if(!F)return;
  const fi=svFirma(F.g),fermo=!FX.on||fxMoto(fi),mosso=!FX.on||FX.mosso;
  if(SV.done&&svDiv(fi,SV.fi)<7){SV.calma=true;if(SV.att){svMeglio(F,SV.att.q);svParti()}return}      /* stessa carta, ferma */
  const V=svVedi(F);SV.ms=Math.round(performance.now()-t);SV.tp=[Math.round(t1-t),Math.round(performance.now()-t1)];SV.fi=null;
  if(FX.on&&V.c&&fxLiscia(V))V.c=null;const ok=V.c&&svBuono(V.c),k=V.c?String(SV.A.nome[V.c.r]):'';svBordo(ok?V.q.map(V.F.vid):null);SV.calma=false;
  if(FX.on)fxPersa(ok,fermo);
  if(SV.att){if(ok&&k===SV.done){svMeglio(V.F,V.q);SV.att.q=V.q;if(++SV.att.n>=3)svParti()}else svParti()}
  if(!V.c||V.c.s<.33){if(++SV.via>=3){SV.calma=true;if(mosso&&performance.now()>(SV.tieni||0))SV.done=''}SV.key='';return}   /* sagoma vuota */
  SV.via=0;if(!ok){if(++SV.no>=6&&mosso)SV.done='';SV.key='';return}   /* coperta a lungo dalla mano: la prossima uguale è un'altra copia */
  SV.no=0;if(k===SV.done){SV.calma=true;SV.fi=fi;return}
  if(k!==SV.key&&(FX.on||!(V.c.s>=.7&&V.c.d>=.25))){SV.key=k;return}      /* se è sicurissima basta un fotogramma */
  if(!SC.burst||!fermo){SV.key=k;return}
  if(FX.on)fxPresa();SV.done=k;SV.key=k;SV.fi=fi;svAggiungi(V,false);if(FX.on)fxSegui(V);
}
/* Tasto di scatto: prende la carta che c'è, anche se il riconoscimento non è sicuro */
function svScatta(){
  if(!SV.A)return scMsg('Sto ancora preparando l’archivio…','warn');
  const V=svVedi();if(!V||!V.c||V.c.s<.3)return scMsg('Non vedo bene la carta: mettila dentro la sagoma, con più luce se serve','warn');
  SV.done=String(SV.A.nome[V.c.r]);svAggiungi(V,!svBuono(V.c));
}
