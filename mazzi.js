/* Libreria Carte - mazzi.js */
/* 5. Mazzi: bozze (brainstorming + wishlist), mazzi (lista + wishlist) e wishlist generale.
   Nel cloud un record per mazzo in users/<uid>/decks: vince la modifica più recente. */
const MZ={dk:null,zone:{},view:'p',pend:null,msg:'',sc:null};
try{MZ.view=localStorage.getItem('libmzv')||'p'}catch(e){}
const mzD=()=>db.decks||(db.decks={});
const mzId=()=>'d'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ZN={b:'Brainstorming',l:'Lista',w:'Wishlist'};
const KN={b:'Bozza',m:'Mazzo',w:'Wishlist generale'};
const MZCATS=['Creatura','Planeswalker','Battaglia','Istantaneo','Stregoneria','Artefatto','Incantesimo','Altro','Terra','Non classificata'];
const mzZones=d=>d.k=='b'?['b','w']:d.k=='m'?['l','w']:['w'];
const mzZone=d=>{const z=MZ.zone[d.id];return mzZones(d).includes(z)?z:mzZones(d)[0]};
const mzLg=(d,c)=>c.lg||d.lg||'it';
const mzName=(d,c)=>mzLg(d,c)=='it'&&c.it?c.it:c.n;
const mzImg=(d,c)=>{const id=mzLg(d,c)=='it'&&c.si?c.si:c.i;return id?`https://cards.scryfall.io/normal/front/${id[0]}/${id[1]}/${id}.jpg`:''};
const mzQ=a=>a.reduce((s,c)=>s+(c.q||1),0);
const mzMana=m=>msCost(m);
const mzText=cs=>cs.map(c=>`${c.q} ${c.n}${c.s?` (${c.s})${c.u?' '+c.u:''}`:''}`).join('\n');
const MZSVG={back:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  fold:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  more:'<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  prn:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3"/><path d="M7 14h10v7H7z"/></svg>',
  pen:'<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>'};
function mzWish(){const D=mzD();return D.W||(D.W={id:'W',k:'w',n:'Wishlist generale',lg:'it',cards:[],up:0})}
function mzMsg(t){MZ.msg=t;const s=$('#mzst');if(s){s.textContent=t;s.classList.remove('idle')}}
function mzSave(d){if(d)d.up=typeof fbNow=='function'?fbNow():Date.now();db.updatedAt=Date.now();persist();mzPushLater();mzBcast();mzRender()}
/* v3.19.1: più finestre aperte sullo stesso dispositivo (app installata + scheda del browser) condividono la memoria.
   Ogni finestra avvisa le altre dei mazzi cambiati, così chi si chiude per ultima non salva una copia vecchia senza quei mazzi. */
let MZBC=null;try{MZBC=new BroadcastChannel('libreria-mazzi')}catch(e){}
function mzBcast(){if(MZBC)try{MZBC.postMessage({D:mzD(),del:db.dkDel||{}})}catch(e){}}
if(MZBC)MZBC.onmessage=e=>{
  const m=e.data||{},D=mzD(),dl=db.dkDel||{};let ch=false;
  Object.entries(m.del||{}).forEach(([id,t])=>{if((dl[id]||0)<t){(db.dkDel=db.dkDel||{})[id]=t;if(D[id]&&(D[id].up||0)<=t)delete D[id];ch=true}});
  Object.values(m.D||{}).forEach(x=>{if(!x||!x.id||!x.cards)return;const l=D[x.id];
    if((db.dkDel||{})[x.id]>=(x.up||0))return;
    if(!l||(l.up||0)<(x.up||0)){D[x.id]=x;ch=true}});
  if(ch){persist();if(curTab=='mz')mzRender()}
};

/* Carte possedute: indice per nome, ricostruito a ogni disegno (la collezione può avere migliaia di righe) */
let mzIdx=new Map();
function mzIndex(){const m=new Map();db.cards.forEach(c=>{const k=key(c.name);if(!m.has(k))m.set(k,[]);m.get(k).push(c)});return m}
function mzOwn(c){
  const k=key(c.n),f=key(c.n.split(' // ')[0]),o=[...(mzIdx.get(k)||[]),...(k!==f?mzIdx.get(f)||[]:[])];
  return{q:o.reduce((s,x)=>s+x.qty,0),locs:[...new Set(o.map(x=>x.loc||'?'))].sort(nat)};
}

/* Disegno */
function mzShow(fromPop){if(!fromPop&&MZ.dk&&innerWidth<900&&!MZ.pend)MZ.dk=null;mzRender()}
function mzRender(){
  if(!$('#mzside'))return;
  mzIdx=mzIndex();
  if(MZ.dk&&!mzD()[MZ.dk])MZ.dk=null;
  if(document.body&&document.body.classList)document.body.classList.toggle('mzdet',!!MZ.dk);
  mzSide();mzMain();
}
/* Elenco a sinistra: ricerca (nome del mazzo o carta contenuta) e cartelle dentro Bozze e Mazzi */
const MZFO=new Set();try{JSON.parse(localStorage.getItem('libmzfo')||'[]').forEach(x=>MZFO.add(x))}catch(e){}
const mzFolders=()=>[...new Set(Object.values(mzD()).map(d=>d.f).filter(Boolean))].sort(nat);
function mzSide(){
  const s=$('#mzside');
  if(!$('#mzsq')){
    s.innerHTML=`<div class="mzsh"><h3>Mazzi</h3><button class="p" data-a="new">+ Nuova bozza</button></div>
    <div class="mzsrch"><input id="mzsq" type="search" placeholder="Cerca mazzo o carta" aria-label="Cerca un mazzo per nome o per carta contenuta" autocomplete="off"></div><div id="mzsl"></div>`;
    $('#mzsq').value=MZ.q||'';
  }
  mzSideList();
}
function mzSideList(){
  const W=mzWish(),q=rqK(MZ.q||''),all=Object.values(mzD()).filter(d=>d.id!='W');
  /* Con la ricerca: mazzi il cui nome contiene il testo, oppure con una carta (nome inglese o italiano) che lo contiene */
  const hit=d=>{if(!q)return{ok:1};if(rqK(d.n).includes(q)||rqK(d.f||'').includes(q))return{ok:1};
    const c=d.cards.find(c=>rqK(c.n).includes(q)||(c.it&&rqK(c.it).includes(q)));return c?{ok:1,c:mzName(d,c)}:{ok:0}};
  const H=new Map();all.forEach(d=>H.set(d.id,hit(d)));
  const by=k=>all.filter(d=>d.k==k&&H.get(d.id).ok).sort((a,b)=>(b.up||0)-(a.up||0));
  const it=d=>{
    const z=d.cards.filter(c=>c.z==mzZones(d)[0]),h=H.get(d.id)||{};
    const sub=h.c?`contiene ${esc(h.c)}`:d.k=='b'?`${mzQ(z)} idee · ${mzQ(z.filter(c=>c.p))} scelte`:`${mzQ(z)} carte`;
    return `<button class="mzi ${d.id==MZ.dk?'on':''}" data-d="${esc(d.id)}"><span class="mzin">${esc(d.n)}</span><small>${sub}</small></button>`};
  const grp=(k,a)=>{
    const loose=a.filter(d=>!d.f),fs=[...new Set(a.filter(d=>d.f).map(d=>d.f))].sort(nat);
    return loose.map(it).join('')+fs.map(f=>{const ds=a.filter(d=>d.f==f),op=q||!MZFO.has(k+'|'+f);
      return `<div class="mzfo${op?' op':''}"><button class="mzfh" data-fo="${esc(k+'|'+f)}" aria-expanded="${op?'true':'false'}">${MZSVG.fold}<span>${esc(f)}</span><b>${ds.length}</b><i aria-hidden="true">›</i></button>${op?`<div class="mzfl">${ds.map(it).join('')}</div>`:''}</div>`}).join('');
  };
  const g=(t,k,empty)=>{const a=by(k);return `<div class="mzg">${t}</div>`+(a.length?grp(k,a):`<small class="mze">${q?'Nessun risultato.':empty}</small>`)};
  $('#mzsl').innerHTML=(MZ.pend?`<div class="mzpend">Carta condivisa: tocca la bozza o il mazzo dove aggiungerla. <button class="lnk" data-a="unpend">Annulla</button></div>`:'')+
    g('Bozze','b','Nessuna bozza: creane una per iniziare.')+g('Mazzi','m','Le bozze trasformate arrivano qui.')+
    (!q||rqK(W.n).includes(q)||W.cards.some(c=>rqK(c.n).includes(q)||(c.it&&rqK(c.it).includes(q)))?`<div class="mzg">Wishlist generale</div>`+it(W):'');
}
const mzSeg=(a,cur,attr)=>`<div class="seg">${a.map(([v,l])=>`<button data-${attr}="${v}" class="${v==cur?'on':''}">${l}</button>`).join('')}</div>`;
function mzMain(){
  const el=$('#mzmain'),d=mzD()[MZ.dk];
  if(!d){el.innerHTML=`<div class="mzempty"><h3>Scegli una bozza o un mazzo</h3><small>Oppure crea una nuova bozza: lì fai brainstorming, poi la trasformi in mazzo con un tasto.</small></div>`;return}
  const z=mzZone(d),cs=d.cards.filter(c=>c.z==z),zs=mzZones(d);
  /* Formati (formati.js): stato per i badge delle carte e il riquadro sotto i tasti */
  MZ.fs=d.k!='w'&&typeof fmState=='function'&&z==(d.k=='m'?'l':'b')?fmState(d):null;
  const C=typeof fmCmd=='function'?fmCmd(d,cs,z):{cm:[],cand:[]},rest=cs.filter(c=>!C.cm.includes(c));
  const cnt=zs.map(x=>`${ZN[x]} ${mzQ(d.cards.filter(c=>c.z==x))}`).join(' · ')+(d.k=='b'?` · scelte ${mzQ(d.cards.filter(c=>c.z=='b'&&c.p))}`:'');
  /* v3.19.0: pagina compatta per il telefono. Azioni secondarie nel menu ⋯, controlli su meno righe,
     riquadro Formato chiuso (si apre toccandolo o toccando il badge del formato) */
  const fh=d.k!='w'&&typeof fmHtml=='function'?fmHtml(d):'',fs=fh&&typeof fmShort=='function'?fmShort(d):'';
  const sl=(f,s)=>`<span class="lf">${f}</span><span class="ls">${s}</span>`;
  const more=`<details class="mzmore"><summary class="ib" aria-label="Altre azioni" title="Altre azioni">${MZSVG.more}</summary><div class="mzmenu">
    ${d.k!='w'?`<button data-a="ia">✦ Chiedi all'IA</button>`:''}<button data-a="pre">Manda al Prelievo</button><button data-a="copy">Copia lista</button>
    ${d.k!='w'?`<button data-a="fold">${MZSVG.fold} Sposta in una cartella</button><button data-a="ren">${MZSVG.pen} Rinomina</button><button class="dng" data-a="del">Elimina</button>`:''}</div></details>`;
  el.innerHTML=`<div class="mzhd">
    <button class="ib" data-a="back" aria-label="Indietro">${MZSVG.back}</button>
    <div class="mzti"><div class="mztl"><span class="mzk k-${d.k}">${KN[d.k]}</span>${d.f?`<span class="mzfk">${MZSVG.fold}${esc(d.f)}</span>`:''}</div><h2>${esc(d.n)}</h2><small>${cnt}</small></div>
    ${more}
  </div>
  ${cs.length?mzSum(d,cs,z):''}${cs.length&&d.k!='w'&&z!='w'&&typeof lkOn=='function'&&lkOn()?lkDeck(d,cs,z,C):''}
  <div class="mztb">${zs.length>1?mzSeg(zs.map(x=>[x,ZN[x]]),z,'z'):''}${mzSeg([['it',sl('Italiano','IT')],['en',sl('Inglese','EN')]],d.lg||'it','lg')}${mzSeg([['p',sl('Per tipo','Tipo')],['c',sl('Per costo','Costo')],['l','Elenco']],MZ.view,'v')}${MZ.view!='l'?cwSl():''}</div>
  ${d.k!='w'?`<div class="mzact">${d.k=='b'?'<button class="p glow" data-a="conv">Trasforma in mazzo</button>':''}<button class="mzan" data-a="an">◈ Analisi</button><button class="mzia" data-a="ia">✦ IA</button>${d.cards.length?`<button data-a="prn">${MZSVG.prn}Stampa</button>`:''}</div>`:''}
  ${fh?`<details class="mzfmd" id="mzfmd"${MZ.fmo?' open':''}><summary><b>Formato</b><span id="mzfms">${fs}</span></summary><div class="mzfm" id="mzfm">${fh}</div></details>`:''}
  <div class="mzadd"><input id="mzin" placeholder="Nome, link Scryfall o di un mazzo, lista" aria-label="Aggiungi carte" autocomplete="off"><button class="p" data-a="add">Aggiungi</button><div class="mzsug" id="mzsug"></div></div>
  ${z=='w'&&cs.length?`<div class="mzwb">${d.k=='w'?`<button data-a="prn">${MZSVG.prn}Stampa</button>`:''}<button data-a="wmv">Sposta tutto in un mazzo</button><button class="dng" data-a="wclr">Svuota wishlist</button></div>`:''}
  <small class="mzhint${MZ.msg||!cs.length?'':' idle'}" id="mzst">${esc(MZ.msg||`Puoi anche trascinare o condividere link e immagini: le carte vanno in ${ZN[z]}.`)}</small>${mzKoBox(d)}
  ${cs.length?mzCmdBox(d,z,C)+(MZ.view=='l'?mzList(d,rest,z):mzPiles(d,rest,z,MZ.view=='c'?mzCostGroups(rest):mzGroups(rest).map(([k,a])=>[k,a,cti(k)])))+(d.k!='w'&&z!='w'&&typeof lkOn=='function'&&lkOn()?'':mzCurve(cs,z)):'<div class="mzdz">Trascina qui le carte</div>'}`;
}
function mzGroups(cs){
  const g={};cs.forEach(c=>{const k=c.t||'Non classificata';(g[k]=g[k]||[]).push(c)});
  return Object.keys(g).sort((a,b)=>MZCATS.indexOf(a)-MZCATS.indexOf(b)).map(k=>[k,g[k].sort((a,b)=>(a.c||0)-(b.c||0)||nat(a.n,b.n))]);
}
const mzIb=c=>`<button class="mzib" data-sp="${esc(c.id)}" aria-label="Spunti su questa carta">i</button>`;
const mzPick=(c,z)=>z=='b'?`<button class="mzpk" data-pk="${esc(c.id)}" aria-label="${c.p?'Togli dalla scelta':'Scegli per il mazzo'}">✓</button>`:'';
/* Colonne per costo di mana (come una curva fatta di carte): 0, 1, 2… 7+, poi le terre a parte */
function mzCostGroups(cs){
  const g=new Map(),T=[];
  cs.forEach(c=>{if(c.t=='Terra'){T.push(c);return}const k=Math.min(7,Math.floor(c.c||0));if(!g.has(k))g.set(k,[]);g.get(k).push(c)});
  const ord=(a,b)=>MZCATS.indexOf(a.t||'Non classificata')-MZCATS.indexOf(b.t||'Non classificata')||nat(a.n,b.n);
  const out=[...g.keys()].sort((a,b)=>a-b).map(k=>[k==7?'7 o più':k==1?'1 mana':k+' mana',g.get(k).sort(ord),msi(k==7?'7':String(k))]);
  if(T.length)out.push(['Terre',T.sort(ord),cti('Terra')]);
  return out;
}
/* Riga di riepilogo: creature, altre magie, terre e legalità del formato in uso */
function mzSum(d,cs,z){
  const pool=z=='b'&&cs.some(c=>c.p)?cs.filter(c=>c.p):cs,cr=mzQ(pool.filter(c=>c.t=='Creatura')),te=mzQ(pool.filter(c=>c.t=='Terra')),n=mzQ(pool),ma=n-cr-te;
  const pl=(v,s,p)=>`<span><b>${v}</b> ${v==1?s:p}</span>`;
  let fb='';const S=MZ.fs;
  if(S&&!S.ready)fb='<span class="mzlg wait">Controllo formato…</span>';
  else if(S&&S.ready){const b=S.chk.iss.length,few=d.k=='m'&&(FMCMD.has(S.f)?n!=S.chk.min:n<S.chk.min);
    fb=`<button class="mzlg ${b?'ko':few?'few':'ok'}" data-a="fmgo" title="${b?esc(S.chk.iss.slice(0,12).map(i=>mzName(d,i.c)+': '+i.m).join('\n')):few?esc(`${FMN[S.f]}: ${n} carte su ${S.chk.min}`):'Tutte le carte sono legali'}">${esc(FMN[S.f])} ${b?`✕ ${b}`:few?`${n}/${S.chk.min}`:'✓'}</button>`}
  return `<div class="mzsum">${pl(cr,'creatura','creature')}<i>·</i>${pl(ma,'magia','magie')}<i>·</i>${pl(te,'terra','terre')}<i>·</i>${pl(n,'carta','carte')}${pool!==cs?'<small>(scelte)</small>':''}${fb}</div>`;
}
function mzTile(d,c,z){
  const o=mzOwn(c),im=mzImg(d,c),nm=mzName(d,c);
  return `<div class="mzc${c.p&&z=='b'?' pk':''}" data-c="${esc(c.id)}" title="${esc(nm)}">${im?`<img src="${esc(im)}" loading="lazy" alt="${esc(nm)}">`:`<div class="mzph">${esc(nm)}</div>`}<div class="mztop">${mzPick(c,z)}${c.q>1?`<span class="mzq">×${c.q}</span>`:''}<span class="mzs">${ssi(c.s)}</span>${MZ.fs?fmBadge(d,c,MZ.fs):''}${o.q||z!='w'?`<span class="mzo ${o.q?(o.q<c.q?'few':'ok'):'no'}">${o.q?esc(o.locs.join(' · ')):'✕'}</span>`:'<span class="mzo-sp"></span>'}${d.k!='w'?mzIb(c):''}${z=='w'?mzX(c):''}</div></div>`;
}
function mzPiles(d,cs,z,groups){
  return `<div class="mzcols${MZ.view=='c'?' cost':''}">${groups.map(([k,a,ic])=>`<div class="mzcol"><div class="mzch">${ic||''} ${esc(k)} <b>${mzQ(a)}</b></div><div>${a.map(c=>mzTile(d,c,z)).join('')}</div></div>`).join('')}</div>`;
}
/* v3.26.0: commander in un riquadro a parte, sopra le altre carte. Se non è chiaro qual è, lo chiede */
function mzCmdBox(d,z,C){
  if(C.cm.length)return `<div class="mzcmd"><div class="mzcmh">★ Commander</div><div class="mzcmw">${C.cm.map(c=>`<div class="mzcm1">${mzTile(d,c,z)}<div class="mzcmi"><b>${esc(mzName(d,c))}</b>${mzName(d,c)!=c.n?`<small>${esc(c.n)}</small>`:''}<span>${mzMana(c.m)}</span><small>${esc(c.t||'')}</small></div></div>`).join('')}</div>${C.auto?'<small>Riconosciuto da solo. Per cambiarlo apri un\'altra carta e tocca "Imposta come commander".</small>':''}</div>`;
  if(C.cand.length)return `<div class="mzcmd ask"><div class="mzcmh">★ Qual è il commander?</div><div class="mzcmq">${C.cand.slice(0,12).map(c=>`<button data-cm="${esc(c.id)}">${esc(mzName(d,c))}</button>`).join('')}</div>${C.cand.length>12?'<small>Se non è qui, apri la carta e tocca "Imposta come commander".</small>':''}</div>`;
  return '';
}
/* Imposta o toglie il commander: al massimo due (partner, background), il più vecchio lascia il posto */
function mzSetCm(d,c){
  if(c.cm)delete c.cm;
  else{const a=d.cards.filter(x=>x.cm).sort((x,y)=>x.cm-y.cm);if(a.length>1)delete a[0].cm;c.cm=Date.now()}
  mzSave(d);
}
function mzList(d,cs,z){
  return `<div class="mzl">${mzGroups(cs).map(([k,a])=>`<div class="mzlh">${cti(k)} ${esc(k)} <b>${mzQ(a)}</b></div>`+a.map(c=>{const o=mzOwn(c);
    return `<div class="mzr${c.p&&z=='b'?' pk':''}" data-c="${esc(c.id)}">${mzPick(c,z)}<span class="mzrq">×${c.q}</span><span class="mzrn">${esc(mzName(d,c))}</span>${MZ.fs?fmBadge(d,c,MZ.fs):''}<span class="mzrm">${mzMana(c.m)}</span><span class="mzrs">${ssi(c.s)}</span>${o.q?`<span class="plate">${esc(o.locs.join(' · '))}</span>${o.q<c.q?`<small class="no">ne hai ${o.q}</small>`:''}`:'<small class="no">non posseduta</small>'}${d.k!='w'?mzIb(c):''}${z=='w'?mzX(c):''}<span class="mzqb"><button data-st="-1" data-id="${esc(c.id)}" aria-label="Togli una copia">−</button><button data-st="1" data-id="${esc(c.id)}" aria-label="Aggiungi una copia">+</button></span></div>`}).join('')).join('')}</div>`;
}
function mzCurve(cs,z){
  const pool=z=='b'&&cs.some(c=>c.p)?cs.filter(c=>c.p):cs,sp=pool.filter(c=>c.t!='Terra'),b=[0,0,0,0,0,0,0,0];
  sp.forEach(c=>{b[Math.min(7,Math.floor(c.c||0))]+=c.q});
  const mx=Math.max(1,...b),n=mzQ(sp),avg=n?sp.reduce((s,c)=>s+(c.c||0)*c.q,0)/n:0;
  return `<div class="mzcv"><div class="mzcvh"><b>Curva di mana</b><small>${n} magie · ${mzQ(pool)-n} terre · costo medio ${avg.toFixed(2).replace('.',',')}${pool!==cs?' · solo le carte scelte':''}</small></div><div class="mzbars">${b.map((v,i)=>`<div class="mzbar"><div class="mzbw"><i style="height:${Math.round(v/mx*100)}%"></i></div><b>${v}</b><small>${i==7?'7+':i}</small></div>`).join('')}</div></div>`;
}

/* Navigazione: il dettaglio di un mazzo è un passo della cronologia, così il tasto indietro torna all'elenco */
function mzNav(){if(!H)return;const s=H.state||{};if(s.dk)H.replaceState({t:'mz',dk:MZ.dk},'');else H.pushState({t:'mz',dk:MZ.dk},'')}
function mzOpen(id){
  const d=mzD()[id];if(!d)return;
  MZ.dk=id;MZ.msg='';mzNav();mzRender();if(window.scrollTo)scrollTo(0,0);
  if(MZ.pend){const p=MZ.pend;MZ.pend=null;mzRender();mzAdd(d,p)}
}
if(typeof addEventListener=='function')addEventListener('popstate',e=>{
  const s=e.state||{};if(s.sh)return;
  const dk=s.t=='mz'?s.dk||null:MZ.dk;
  if(dk!==MZ.dk){MZ.dk=dk;MZ.msg='';if(curTab=='mz')mzRender()}
});

/* Azioni */
async function mzAct(a,d){
  if(a=='new'){const n=prompt('Nome della nuova bozza','Nuova bozza');if(!n||!n.trim())return;const id=mzId();mzD()[id]={id,k:'b',n:n.trim(),lg:'it',cards:[],up:0};MZ.dk=id;MZ.msg='';mzNav();mzSave(mzD()[id]);return}
  if(a=='unpend'){MZ.pend=null;mzRender();return}
  if(!d)return;
  if(a=='ia'){if(d.k!='w'){IA.t=d.k=='b'?'b':'c';openSheet('shIa');iaDraw()}return}
  if(a=='back'){if(H&&H.state&&H.state.dk)H.back();else{MZ.dk=null;mzRender()}return}
  if(a=='fmgo'){const w=$('#mzfmd');if(w){w.open=true;MZ.fmo=true}const x=$('#mzfmd');if(x&&x.scrollIntoView)x.scrollIntoView({behavior:'smooth',block:'center'});return}
  if(a=='fold'){
    const fs=mzFolders(),n=prompt(`Cartella per "${d.n}" (lascia vuoto per toglierla)${fs.length?'\nCartelle esistenti: '+fs.join(', '):''}`,d.f||'');
    if(n===null)return;const v=n.trim();
    /* Stesso nome scritto con maiuscole diverse: uso la cartella che c'è già */
    const ex=fs.find(x=>x.toLowerCase()==v.toLowerCase());
    if(v)d.f=ex||v;else delete d.f;
    MZ.msg=v?`Spostato nella cartella ${d.f}.`:'Tolto dalla cartella.';mzSave(d);return}
  if(a=='ren'){const n=prompt('Nuovo nome',d.n);if(n&&n.trim()){d.n=n.trim();mzSave(d)}return}
  if(a=='del'){
    if(!confirm(`Eliminare "${d.n}"? Sparisce anche dagli altri dispositivi.`))return;
    delete mzD()[d.id];mzKoSet(d.id,[]);(db.dkDel=db.dkDel||{})[d.id]=typeof fbNow=='function'?fbNow():Date.now();
    MZ.dk=null;mzSave(null);if(H&&H.state&&H.state.dk)H.back();return}
  if(a=='conv'){
    const b=d.cards.filter(c=>c.z=='b'),ch=b.filter(c=>c.p),rest=b.length-ch.length;
    if(!ch.length){alert('Prima scegli le carte del brainstorming con il tasto ✓.');return}
    if(!confirm(`"${d.n}" diventa un mazzo: le ${mzQ(ch)} carte scelte formano la lista.`+(rest?`\nLe altre ${rest} carte del brainstorming vengono tolte.`:'')+'\nLa wishlist resta com\'è.'))return;
    d.cards=d.cards.filter(c=>c.z!='b'||c.p);d.cards.forEach(c=>{if(c.z=='b'){c.z='l';delete c.p}});
    d.k='m';MZ.zone[d.id]='l';MZ.msg='Bozza trasformata in mazzo.';mzSave(d);return}
  if(a=='pre'){
    const z=mzZone(d);let cs=d.cards.filter(c=>c.z==z);if(z=='b'&&cs.some(c=>c.p))cs=cs.filter(c=>c.p);
    if(!cs.length){alert('Non ci sono carte da prelevare.');return}
    $('#list').value=mzText(cs);go('pre');$('#load').onclick();return}
  if(a=='copy'){const t=mzText(d.cards.filter(c=>c.z==mzZone(d)));try{await navigator.clipboard.writeText(t);mzMsg('Lista copiata.')}catch(e){prompt('Copia la lista:',t)}return}
  if(a=='add'){const i=$('#mzin'),v=i.value;i.value='';mzAdd(d,v)}
  if(a=='undo'){const u=MZ.undo,t=u&&mzD()[u.id];MZ.undo=null;if(t){t.cards=u.cards;MZ.msg='Ripristinato.';mzSave(t)}return}
  if(a=='wclr'){const ids=d.cards.filter(c=>c.z=='w').map(c=>c.id);if(ids.length&&confirm(`Svuotare la wishlist (${ids.length} carte)?`))mzRm(d,ids,'Wishlist svuotata.');return}
  if(a=='wmv'){const ids=d.cards.filter(c=>c.z=='w').map(c=>c.id);if(ids.length)mzMovePick(d,ids);return}
  if(a=='koretry'){mzKoRetry(d);return}
  if(a=='kocopy'){const t=mzKo(d.id).map(p=>p.l).join('\n');try{await navigator.clipboard.writeText(t);mzMsg('Elenco copiato.')}catch(e){prompt('Copia l\'elenco:',t)}return}
  if(a=='koclr'){if(confirm('Togliere tutte le carte da ricercare?')){mzKoSet(d.id,[]);mzRender()}return}
  if(a=='prn'){prOpen(d);return}
  if(a=='an')anOpen(d);
}
/* v3.21.0: Wishlist. X = toglie subito (con Annulla), Svuota tutto, Sposta in un mazzo esistente o nuovo */
const mzX=c=>`<button class="mzx" data-x="${esc(c.id)}" aria-label="Togli dalla wishlist" title="Togli">✕</button>`;
function mzUndoMsg(t){MZ.msg=t;mzRender();const s=$('#mzst');if(s&&MZ.undo){const b=document.createElement('button');b.className='lnk';b.dataset.a='undo';b.textContent='Annulla';s.append(' ',b)}}
function mzRm(d,ids,t){const set=new Set(ids),old=d.cards.slice();d.cards=d.cards.filter(c=>!set.has(c.id));if(d.cards.length==old.length)return;
  MZ.undo={id:d.id,cards:old};mzSave(d);mzUndoMsg(t)}
function mzMoveTo(d,ids,tid,nn){
  const D=mzD();let t=D[tid];
  if(!t){const id=mzId();t=D[id]={id,k:'m',n:nn||'Nuovo mazzo',lg:d.lg||'it',cards:[],up:0}}
  const tz=t.k=='b'?'b':t.k=='m'?'l':'w',set=new Set(ids),mv=d.cards.filter(c=>set.has(c.id));let n=0;
  mv.forEach(c=>{const ex=t.cards.find(x=>x.i==c.i&&x.z==tz);if(ex)ex.q+=c.q;else{const x={...c,id:mzId(),z:tz};delete x.p;delete x.cm;t.cards.push(x)}n+=c.q});
  t.up=typeof fbNow=='function'?fbNow():Date.now();
  mzRm(d,ids,`${n==1?'Spostata 1 carta':`Spostate ${n} carte`} in ${ZN[tz]} di "${t.n}".`);
}
function mzMovePick(d,ids){
  MZ.mv={dk:d.id,ids};const D=Object.values(mzD()).filter(x=>x.id!=d.id&&x.k!='w').sort((a,b)=>String(a.n).localeCompare(String(b.n)));
  $('#mzcd').innerHTML=`<h3>Sposta ${ids.length==1?'la carta':`${ids.length} carte`} in… <button class="lnk" data-mv="x">Chiudi</button></h3>
  <div class="mzmvl"><button class="p" data-mv="+">＋ Nuovo mazzo</button>${D.map(x=>`<button data-mv="${esc(x.id)}"><b>${esc(x.n)}</b><small>${x.k=='b'?'Bozza':'Mazzo'}${x.f?' · '+esc(x.f):''}</small></button>`).join('')}</div>`;
  openSheet('shCard');
}
function mzStep(d,c,v){
  c.q+=v;
  if(c.q<=0){if(c.z=='w'){c.q=1;mzRm(d,[c.id],`Tolta "${mzName(d,c)}".`);return true}if(!confirm(`Togliere "${mzName(d,c)}"?`)){c.q=1;return false}d.cards.splice(d.cards.indexOf(c),1);mzSave(d);return true}
  mzSave(d);return false;
}
$('#mz').addEventListener('click',e=>{
  if(e.target.closest('.bsheet'))return;
  const T=e.target.closest('button,[data-c]');if(!T)return;
  const d=mzD()[MZ.dk];
  if(T.dataset.d!=null){mzOpen(T.dataset.d);return}
  if(T.dataset.fo!=null){const k=T.dataset.fo;if(MZFO.has(k))MZFO.delete(k);else MZFO.add(k);try{localStorage.setItem('libmzfo',JSON.stringify([...MZFO]))}catch(_){}mzSideList();return}
  if(T.dataset.sg!=null){const x=MZ.sug&&MZ.sug[+T.dataset.sg];if(x&&d){$('#mzin').value='';mzSugClear();mzAdd(d,x.id)}return}
  {const m=T.closest('.mzmore');if(m)m.open=false}
  if(T.dataset.a){mzAct(T.dataset.a,d);return}
  if(!d)return;
  if(T.dataset.x!=null){const c=d.cards.find(x=>x.id==T.dataset.x);if(c)mzRm(d,[c.id],`Tolta "${mzName(d,c)}".`);return}
  if(T.dataset.cm!=null){const c=d.cards.find(x=>x.id==T.dataset.cm);if(c)mzSetCm(d,c);return}
  if(T.dataset.pk!=null){const c=d.cards.find(x=>x.id==T.dataset.pk);if(c){c.p=!c.p;mzSave(d)}return}
  if(T.dataset.st!=null){const c=d.cards.find(x=>x.id==T.dataset.id);if(c)mzStep(d,c,+T.dataset.st);return}
  if(T.dataset.z){MZ.zone[d.id]=T.dataset.z;MZ.msg='';mzRender();return}
  if(T.dataset.lg){d.lg=T.dataset.lg;mzSave(d);return}
  if(T.dataset.v){MZ.view=T.dataset.v;try{localStorage.setItem('libmzv',MZ.view)}catch(_){}mzRender();return}
  if(T.dataset.sp!=null){if(d.k!='w')spOpen(d,d.cards.find(x=>x.id==T.dataset.sp));return}
  if(T.dataset.c!=null){
    /* Doppio tocco: spunti. Tocco singolo: scheda della carta (con un breve ritardo per riconoscere il doppio) */
    const id=T.dataset.c,t=MZ.tap;
    if(d.k=='w'){mzCard(d,d.cards.find(x=>x.id==id));return}
    if(t&&t.id==id&&Date.now()-t.t<330){clearTimeout(t.h);MZ.tap=null;spOpen(d,d.cards.find(x=>x.id==id));return}
    if(t)clearTimeout(t.h);
    MZ.tap={id,t:Date.now(),h:setTimeout(()=>{MZ.tap=null;mzCard(d,d.cards.find(x=>x.id==id))},280)};
  }
});
/* Menu ⋯ e riquadro Formato: il menu si chiude toccando fuori, il riquadro ricorda se l'hai aperto */
document.addEventListener('click',e=>{document.querySelectorAll('#mz details.mzmore[open]').forEach(m=>{if(!m.contains(e.target))m.open=false})});
$('#mz').addEventListener('toggle',e=>{if(e.target.id=='mzfmd')MZ.fmo=e.target.open},true);
$('#mz').addEventListener('keydown',e=>{
  if(e.target.id!='mzin')return;
  if(e.key=='Escape'){mzSugClear();return}
  if(e.key=='Enter'){e.preventDefault();const d=mzD()[MZ.dk];if(d&&MZ.sug&&MZ.sug.length&&$('#mzsug').childElementCount){const x=MZ.sug[0];$('#mzin').value='';mzSugClear();mzAdd(d,x.id)}else mzAct('add',d)}
});
/* Suggerimenti mentre scrivi: nome anche in parte, in italiano o in inglese (come la Ricerca) */
let mzSgT=0,mzSgN=0;
function mzSugClear(){mzSgN++;MZ.sug=null;const b=$('#mzsug');if(b)b.innerHTML=''}
$('#mz').addEventListener('input',e=>{if(e.target.id=='mzsq'){MZ.q=e.target.value;mzSideList();return}if(e.target.id!='mzin')return;clearTimeout(mzSgT);const v=e.target.value;mzSgT=setTimeout(()=>mzSuggest(v),350)});
async function mzSuggest(v){
  const id=++mzSgN,box=$('#mzsug');if(!box)return;
  const f=rqK(v);if(f.length<3||/^https?:|\n|scryfall\./i.test(v)){MZ.sug=null;box.innerHTML='';return}
  const w=f.split(/\s+/).filter(Boolean),q=w.map(x=>'name:'+(/[^a-z0-9]/.test(x)?JSON.stringify(x):x)).join(' ');
  const enc=s=>'/cards/search?unique=cards&order=edhrec&q='+encodeURIComponent(s);
  const[a,b]=await Promise.all([sf(enc(q+' lang:it')),sf(enc(q))]);
  if(id!=mzSgN)return;
  const has=s=>{const k=rqK(s);return w.every(x=>k.includes(x))},m=new Map();
  ((a&&a.data)||[]).forEach(c=>{const p=mzPn(c);if(has(p)||has(c.name))m.set(c.name,{n:c.name,it:p,id:c.id})});
  ((b&&b.data)||[]).forEach(c=>{if(!m.has(c.name)&&has(c.name))m.set(c.name,{n:c.name,it:'',id:c.id})});
  const st=x=>rqK(x.it||x.n).startsWith(w[0])||rqK(x.n).startsWith(w[0])?0:1;
  const r=[...m.values()].sort((x,y)=>st(x)-st(y)).slice(0,8);MZ.sug=r;
  box.innerHTML=r.length?r.map((x,i)=>{const o=mzOwn({n:x.n});return `<button class="mzsg" data-sg="${i}"><img src="${esc(spSm(x.id))}" alt="" loading="lazy"><span class="mzsgn"><b>${esc(x.it||x.n)}</b>${x.it&&x.it!=x.n?`<small>${esc(x.n)}</small>`:''}</span>${o.q?`<span class="plate">${esc(o.locs.join(' · '))}</span>`:'<small class="no">non posseduta</small>'}</button>`}).join(''):'<small class="mzsge">Nessuna carta trovata</small>';
}
/* Una lista incollata nel campo resta su più righe (un campo a riga singola le unirebbe) */
$('#mz').addEventListener('paste',e=>{
  if(e.target.id!='mzin')return;const t=e.clipboardData&&e.clipboardData.getData('text');const d=mzD()[MZ.dk];
  if(d&&t&&/\n/.test(t.trim())){e.preventDefault();mzAdd(d,t)}
},true);
document.addEventListener('paste',e=>{
  if(curTab!='mz'||(e.target&&e.target.closest&&e.target.closest('input,textarea')))return;
  const d=mzD()[MZ.dk],t=e.clipboardData&&e.clipboardData.getData('text');
  if(d&&t){e.preventDefault();mzAdd(d,t)}
});
/* Trascinamento di immagini o link da Scryfall */
$('#mz').addEventListener('dragover',e=>{e.preventDefault();if(mzD()[MZ.dk])$('#mz').classList.add('drag')});
$('#mz').addEventListener('dragleave',e=>{if(!e.relatedTarget||!$('#mz').contains(e.relatedTarget))$('#mz').classList.remove('drag')});
$('#mz').addEventListener('drop',e=>{
  e.preventDefault();$('#mz').classList.remove('drag');
  const d=mzD()[MZ.dk];if(!d){mzMsg('Apri prima una bozza o un mazzo.');return}
  const dt=e.dataTransfer;let t=dt.getData('text/uri-list')||dt.getData('text/plain')||'';
  if(!t){const h=dt.getData('text/html'),m=h&&h.match(/(?:src|href)="([^"]+)"/);if(m)t=m[1]}
  if(!t&&dt.files&&dt.files.length)t=[...dt.files].map(f=>(f.name.match(MZUU)||[''])[0]).filter(Boolean).join('\n');
  if(!t){mzMsg('Non riconosco la carta: trascinala direttamente dalla pagina di Scryfall.');return}
  mzAdd(d,t);
});

/* Scryfall: al massimo una richiesta ogni 110 ms */
let mzT=0;
/* Limiti di Scryfall: 2 al secondo per ricerche, nomi ed elenchi, 10 per il resto. Dopo un 429 blocca per 30 secondi: riprovare prima non serve */
async function sfWait(p){const w=mzT-Date.now();mzT=Math.max(Date.now(),mzT)+(/^\/cards\/(search|named|random|collection)/.test(p)?550:110);if(w>0)await new Promise(z=>setTimeout(z,w))}
async function sfBack(r,t){const ra=+r.headers.get('Retry-After'),w=ra>0?ra*1000:r.status==429?31000:800*(t+1);mzT=Math.max(mzT,Date.now()+w);await new Promise(z=>setTimeout(z,w))}
async function sf(p){
  await sfWait(p);
  /* v3.19.1: se Scryfall risponde "troppe richieste" (429), errore del server o la rete cade, aspetta e riprova (fino a 3 volte) */
  for(let t=0;t<4;t++){
    try{const r=await fetch('https://api.scryfall.com'+p);if(r.ok)return await r.json();
      if(r.status!=429&&r.status<500)return null;
      await sfBack(r,t)}
    catch(e){await new Promise(z=>setTimeout(z,800*(t+1)))}
  }
  return null;
}
const MZUU=/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const mzPn=x=>x.printed_name||(x.card_faces?x.card_faces.map(f=>f.printed_name||f.name).join(' // '):'')||'';
/* Riconosce: ID nell'indirizzo (immagine o pagina), scryfall.com/card/set/numero, "4 Nome (SET) 123" oppure un nome */
async function mzResolve(line){
  let q=1,s=line;const m=s.match(/^(\d+)\s*x?\s+(.+)$/i);if(m){q=+m[1]||1;s=m[2]}
  let j=null,it='',si='';
  const u=s.match(MZUU),w=s.match(/scryfall\.com\/card\/([^/\s]+)\/([^/\s?#]+)/i);
  if(u)j=await sf('/cards/'+u[0].toLowerCase());
  else if(w)j=await sf(`/cards/${w[1].toLowerCase()}/${encodeURIComponent(decodeURIComponent(w[2]))}`);
  else if(!/^https?:/i.test(s)){
    const e=s.match(/^(.+?)\s+[\(\[]([\w-]+)[\)\]](?:\s+(\S+))?/);
    if(e&&e[3])j=await sf(`/cards/${e[2].toLowerCase()}/${encodeURIComponent(e[3])}`);
    if(!j&&e)j=await sf('/cards/named?fuzzy='+encodeURIComponent(e[1])+'&set='+e[2].toLowerCase());
    if(!j)j=await sf('/cards/named?fuzzy='+encodeURIComponent(e?e[1]:s));
    /* Nome italiano o parziale: stessa ricerca dei suggerimenti, prima carta trovata */
    if(!j){const w=rqK(e?e[1]:s).split(/\s+/).filter(Boolean),q=w.map(x=>'name:'+(/[^a-z0-9]/.test(x)?JSON.stringify(x):x)).join(' ');
      if(q){const r=await sf('/cards/search?unique=cards&order=edhrec&q='+encodeURIComponent(q+' lang:it'))||await sf('/cards/search?unique=cards&order=edhrec&q='+encodeURIComponent(q));if(r&&r.data&&r.data[0])j=r.data[0]}}
  }
  if(!j||j.object!='card')return null;
  if(j.lang&&j.lang!='en'){
    if(j.lang=='it'){it=mzPn(j);si=j.id}
    const en=await sf(`/cards/${j.set}/${encodeURIComponent(j.collector_number)}/en`);if(en)j=en;
  }
  if(!si){
    const x=await sf(`/cards/${j.set}/${encodeURIComponent(j.collector_number)}/it`);
    if(x){it=mzPn(x);si=x.id}
    else if(j.oracle_id){const r=await sf('/cards/search?unique=prints&q='+encodeURIComponent(`oracleid:${j.oracle_id} lang:it`));if(r&&r.data&&r.data[0])it=mzPn(r.data[0])}
  }
  db.sn=db.sn||{};db.sn[j.set.toUpperCase()]=j.set_name;
  const f0=j.card_faces&&j.card_faces[0];
  return{q,card:{n:j.name,s:j.set.toUpperCase(),u:j.collector_number,i:j.id,t:cat(j.type_line),c:j.cmc||0,m:j.mana_cost||(f0&&f0.mana_cost)||'',it:it&&it!=j.name?it:'',si}};
}
const MZDK=/^https?:\/\/(www\.)?(archidekt\.com\/decks\/|moxfield\.com\/decks\/|tappedout\.net\/mtg-decks\/|mtggoldfish\.com\/deck\/|deckstats\.net\/decks\/|scryfall\.com\/@[^/]+\/decks\/)\S*$/i;
async function mzImport(d,url){
  if(!SP.w){mzMsg('Per importare un mazzo serve il Worker delle combo.');return}
  mzMsg('Leggo il mazzo dal sito…');
  let j=null;try{const r=await fetch(SP.w.replace(/\/+$/,'')+'/deck?url='+encodeURIComponent(url));j=await r.json()}catch(e){}
  if(!j||!j.testo){mzMsg(`Non riesco a leggere il mazzo${j&&j.errore?` (${j.errore})`:''}. In alternativa esporta la lista dal sito (testo/MTGO) e incollala qui.`);return}
  const n=j.testo.split('\n').filter(Boolean).length,z=mzZone(d);
  if(!confirm(`Importare ${n} righe${j.nome?` da "${j.nome}"`:''} in ${ZN[z]} di "${d.n}"?`)){mzMsg('Importazione annullata.');return}
  await mzAdd(d,j.testo);
}
function mzAddOne(d,z,r,cm){let c=d.cards.find(c=>c.i==r.card.i&&c.z==z);if(c)c.q+=r.q;else d.cards.push(c={...r.card,id:mzId(),z,q:r.q});
  if(cm&&d.k!='w'&&z==mzZones(d)[0]&&d.cards.filter(x=>x.cm).length<2)c.cm=c.cm||Date.now()}
/* Righe sotto il titolo "Commander" di una lista incollata: fino alla riga vuota o al titolo successivo */
function mzCmLines(txt){
  const out=new Set();let on=false;
  String(txt||'').split(/\r?\n/).map(s=>s.trim()).forEach(s=>{
    if(/^(\/\/|#)?\s*commanders?\s*(\(\d+\))?\s*:?$/i.test(s)){on=true;return}
    if(!s||/^(\/\/|#)|^(sideboard|deck|mainboard)\b/i.test(s)){on=false;return}
    if(on)out.add(s)});
  return out.size<=2?out:new Set();
}
/* v3.20.1: carte da ricercare. Le righe di una lista restano salvate su questo dispositivo finché non vengono trovate:
   se Scryfall si blocca, la rete cade o l'app si chiude a metà, le ritrovi nel mazzo e puoi riprovarle dopo. */
const MZKO='libmzko';
const mzKoAll=()=>{try{return JSON.parse(localStorage.getItem(MZKO))||{}}catch(e){return{}}};
const mzKo=id=>mzKoAll()[id]||[];
function mzKoSet(id,a){const A=mzKoAll();if(a.length)A[id]=a;else delete A[id];try{localStorage.setItem(MZKO,JSON.stringify(A))}catch(e){}}
async function mzAdd(d,txt,zf){
  {const t=String(txt||'').trim();if(MZDK.test(t))return mzImport(d,t)}
  const lines=String(txt||'').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!/^(\/\/|#|sideboard|deck|commander|mainboard)\b/i.test(s));
  if(!lines.length){mzMsg('Non trovo carte da aggiungere.');return}
  const cml=mzCmLines(txt),z=zf||mzZone(d),ko=[],many=lines.length>1;let ok=0,fail=0,stop=false,i=0;
  const keep=mzKo(d.id).filter(p=>!(p.z==z&&lines.includes(p.l)));
  const flush=()=>{if(many)mzKoSet(d.id,keep.concat(ko.concat(lines.slice(i)).map(l=>({l,z}))))};
  flush();
  for(;i<lines.length;i++){
    mzMsg(many?`Aggiungo le carte… ${i+1}/${lines.length}`:'Cerco la carta…');
    const r=await mzResolve(lines[i]).catch(()=>null);
    if(!r){ko.push(lines[i]);if(++fail>=8){i++;stop=true;break}}else{fail=0;mzAddOne(d,z,r,cml.has(lines[i]));ok+=r.q}
    if(i%10==9){flush();if(ok)persist()}
  }
  /* Secondo giro sulle righe non riconosciute, dopo una pausa (non se Scryfall ha smesso di rispondere) */
  if(ko.length&&many&&!stop){
    const re=ko.splice(0);await new Promise(z=>setTimeout(z,1500));
    for(let j=0;j<re.length;j++){
      mzMsg(`Riprovo le carte non trovate… ${j+1}/${re.length}`);
      const r=await mzResolve(re[j]).catch(()=>null);
      if(!r){ko.push(re[j]);continue}
      mzAddOne(d,z,r,cml.has(re[j]));ok+=r.q;
    }
  }
  flush();
  const left=many?mzKo(d.id).length:0;
  MZ.msg=(ok?`Aggiunte ${ok} carte in ${ZN[z]}.`:'')+(stop?' Scryfall ha smesso di rispondere: mi fermo.':'')+(ko.length&&!many?` Non riconosciuta: ${ko[0]}`:'')+(left?` ${left} carte salvate in "Da ricercare": riprova più tardi.`:'');
  if(ok)mzSave(d);else{mzMsg(MZ.msg.trim());mzRender()}
}
async function mzKoRetry(d){
  const P=mzKo(d.id);if(!P.length)return;
  for(const z of [...new Set(P.map(p=>p.z))])await mzAdd(d,P.filter(p=>p.z==z).map(p=>p.l).join('\n'),z);
}
const mzKoBox=d=>{const P=mzKo(d.id);if(!P.length)return '';
  return `<details class="mzko"><summary><b>Da ricercare: ${P.length}</b><span>carte non trovate, salvate per dopo</span></summary>
    <div class="mzkol">${P.map(p=>`<span>${esc(p.l)}${p.z!='l'?` <small>(${ZN[p.z]||p.z})</small>`:''}</span>`).join('')}</div>
    <div class="mzkob"><button class="p" data-a="koretry">Riprova ora</button><button data-a="kocopy">Copia</button><button class="dng" data-a="koclr">Svuota</button></div></details>`};
/* v3.23.0: Art. = tutte le grafiche (stampe) della carta con lo stesso nome; toccandone una il mazzo usa quella stampa */
function mzArtGrid(c){const A=MZ.art;if(!A.list)return '<small class="mzart">Carico le grafiche…</small>';if(!A.list.length)return '<small class="mzart">Nessuna grafica trovata.</small>';
  return `<div class="mzart">${A.list.map(x=>`<button class="${x.id==c.i?'on':''}" data-art="${x.id}" title="${esc(x.set_name+' #'+x.collector_number)}"><img src="${esc(rqImg(x,'small'))}" loading="lazy" alt=""><small>${esc(x.set.toUpperCase())} #${esc(x.collector_number)}</small></button>`).join('')}</div>`}
async function mzArtLoad(d,c){
  MZ.art={cid:c.id,list:null};mzCardDraw(d,c);
  let p='/cards/search?unique=prints&order=released&dir=desc&include_extras=true&q='+encodeURIComponent('!'+JSON.stringify(c.n)),L=[];
  for(let i=0;p&&i<3;i++){const r=await sf(p);if(!r)break;L=L.concat((r.data||[]).filter(x=>rqImg(x)));p=r.has_more&&r.next_page?r.next_page.replace('https://api.scryfall.com',''):null}
  if(!MZ.art||MZ.art.cid!=c.id)return;MZ.art.list=L;if(MZ.sc==c.id)mzCardDraw(d,c);
}
/* v3.24.0: Valore = prezzo attuale della stampa (Cardmarket via Scryfall, copia della sezione Prezzi valida 24 ore) */
function mzValBox(c){const r=typeof pzLoad=='function'?pzLoad()[c.i]:null;
  if(!r)return `<div class="mzval"><small>${MZ.valErr?'Prezzo non disponibile ora: riprova più tardi.':'Cerco il prezzo…'}</small></div>`;
  return `<div class="mzval"><div><small>Normale</small><b>${pzE(r.e)}</b></div><div><small>Foil</small><b>${pzE(r.f)}</b></div>${c.q>1&&(r.e||r.f)?`<div><small>×${c.q}</small><b>${pzE((r.e??r.f)*c.q)}</b></div>`:''}${r.u?`<a class="pzcm" href="${esc(r.u)}" target="_blank" rel="noopener">Cardmarket</a>`:''}<small class="mzvals">${esc(r.s)} #${esc(r.k)} · aggiornato ${new Date(r.t).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</small></div>`}
async function mzValLoad(d,c){
  MZ.val=c.id;MZ.valErr=0;mzCardDraw(d,c);
  await pzReady;const r=pzLoad()[c.i];if(r&&Date.now()-(r.t||0)<PZTTL)return;
  const x=await pzF('/cards/'+c.i);if(x){pzLoad()[c.i]=pzPut(x);pzStore()}else MZ.valErr=1;
  if(MZ.val==c.id&&MZ.sc==c.id)mzCardDraw(d,c);
}
/* Foglio della singola carta */
function mzCard(d,c){if(!c)return;MZ.sc=c.id;MZ.art=null;MZ.val=null;mzCardDraw(d,c);openSheet('shCard')}
function mzCardDraw(d,c){
  const o=mzOwn(c),zs=mzZones(d).filter(x=>x!=c.z),im=mzImg(d,c);
  $('#mzcd').innerHTML=`<h3>${esc(mzName(d,c))} <button class="lnk" data-ca="close">Chiudi</button></h3>
  <div class="mzcdw">${im?`<img class="card" src="${esc(im)}" alt="">`:'<div></div>'}<div class="mzcdi">
    ${mzName(d,c)!=c.n?`<small>${esc(c.n)}</small>`:''}
    <div>${mzMana(c.m)} ${esc(c.t||'')}</div>
    <div>${ssi(c.s)} ${esc((db.sn||{})[c.s]||c.s)}${c.u?' #'+esc(c.u):''}</div>
    <div class="${o.q?'ok':'no'}">${o.q?`Ne hai ${o.q} · ${o.locs.map(l=>`<span class="plate">${esc(l)}</span>`).join(' ')}`:'Non in collezione'}</div>
    <div class="mzqrow"><button data-ca="-1" aria-label="Togli una copia">−</button><b>${c.q}</b><button data-ca="1" aria-label="Aggiungi una copia">+</button></div>
    <div class="mzlbl">Nome e immagine</div>${mzSeg([['','Come il mazzo'],['it','Italiano'],['en','Inglese']],c.lg||'','cl').replace(/<\/div>$/,`<button data-ca="art" class="${MZ.art&&MZ.art.cid==c.id?'on':''}">Art.</button><button data-ca="val" class="${MZ.val==c.id?'on':''}">Valore</button></div>`)}${c.it?'':'<small>Nessuna stampa italiana: resta in inglese.</small>'}
    ${d.k=='b'&&c.z=='b'?`<button data-ca="pick" class="${c.p?'p glow':''}">${c.p?'✓ Scelta per il mazzo':'Scegli per il mazzo'}</button>`:''}
    ${d.k!='w'&&c.z==mzZones(d)[0]&&c.t!='Terra'?`<button data-ca="cm" class="${c.cm?'p':''}">${c.cm?'★ È il commander (tocca per togliere)':'☆ Imposta come commander'}</button>`:''}
    ${zs.length?`<div class="mzlbl">Sposta in</div><div class="row">${zs.map(x=>`<button data-cz="${x}">${ZN[x]}</button>`).join('')}</div>`:''}
    ${MZ.art&&MZ.art.cid==c.id?mzArtGrid(c):''}${MZ.val==c.id?mzValBox(c):''}
    <button class="mzia" data-ca="spg">✦ Spiegami</button>
    ${d.id!='W'?'<button data-ca="wish">✦ Copia nella wishlist generale</button>':''}
    ${c.z=='w'?'<button data-ca="mv">Sposta in un mazzo</button>':''}
    <button class="dng" data-ca="rm">Togli la carta</button>
  </div></div>`;
}
$('#shCard').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.mv!=null){const v=b.dataset.mv,m=MZ.mv,s=m&&mzD()[m.dk];if(v=='x'||!s){closeSheet(true);return}
    let nn='';if(v=='+'){nn=prompt('Nome del nuovo mazzo','Nuovo mazzo');if(!nn||!nn.trim())return}
    closeSheet(true);mzMoveTo(s,m.ids,v=='+'?null:v,nn.trim());MZ.mv=null;return}
  const d=mzD()[MZ.dk],c=d&&d.cards.find(x=>x.id==MZ.sc);
  if(!c||b.dataset.ca=='close'){closeSheet(true);return}
  if(b.dataset.ca=='mv'){mzMovePick(d,[c.id]);return}
  if(b.dataset.ca=='val'){if(MZ.val==c.id){MZ.val=null;mzCardDraw(d,c)}else mzValLoad(d,c);return}
  if(b.dataset.ca=='art'){if(MZ.art&&MZ.art.cid==c.id){MZ.art=null;mzCardDraw(d,c)}else mzArtLoad(d,c);return}
  if(b.dataset.art){const x=MZ.art&&(MZ.art.list||[]).find(y=>y.id==b.dataset.art);if(!x)return;
    c.i=x.id;c.s=x.set.toUpperCase();c.u=x.collector_number;c.si=x.lang=='it'?x.id:'';db.sn=db.sn||{};db.sn[c.s]=x.set_name;
    mzSave(d);mzCardDraw(d,c);return}
  const a=b.dataset.ca;
  if(b.dataset.cl!=null){if(b.dataset.cl)c.lg=b.dataset.cl;else delete c.lg}
  else if(b.dataset.cz){c.z=b.dataset.cz;delete c.p;delete c.cm;MZ.msg=`Carta spostata in ${ZN[c.z]}.`;mzSave(d);closeSheet(true);return}
  else if(a=='1'||a=='-1'){if(mzStep(d,c,+a))closeSheet(true);else mzCardDraw(d,c);return}
  else if(a=='spg'){iaSpiega(d,c);return}
  else if(a=='cm'){mzSetCm(d,c);mzCardDraw(d,c);return}
  else if(a=='pick')c.p=!c.p;
  else if(a=='wish'){
    const W=mzWish(),ex=W.cards.find(x=>x.i==c.i);
    if(ex)ex.q++;else{const n={...c,id:mzId(),z:'w',q:1};delete n.p;delete n.lg;delete n.cm;W.cards.push(n)}
    MZ.msg='Copiata nella wishlist generale.';mzSave(W);closeSheet(true);return}
  else if(a=='rm'){closeSheet(true);if(c.z=='w')mzRm(d,[c.id],`Tolta "${mzName(d,c)}".`);else{d.cards.splice(d.cards.indexOf(c),1);mzSave(d)}return}
  else return;
  mzSave(d);mzCardDraw(d,c);
});

/* Cloud (Firebase): chiamato da cloud.js all'accesso e all'uscita */
const MZC={ref:null,sent:{},pt:null};
/* Chiudendo o mettendo in secondo piano l'app, i mazzi in attesa partono subito verso il cloud */
if(typeof addEventListener=='function'){const f=()=>{if(MZC.pt){clearTimeout(MZC.pt);MZC.pt=null;mzPush()}};
  addEventListener('pagehide',f);addEventListener('visibilitychange',()=>{if(document.visibilityState=='hidden')f()})}
function mzPushLater(){if(!MZC.ref||typeof fb=='undefined'||!fb.on)return;clearTimeout(MZC.pt);MZC.pt=setTimeout(mzPush,1200)}
async function mzPush(){
  if(!MZC.ref||!fb.on)return;
  const up={},D=mzD(),del=db.dkDel||{};
  Object.values(D).forEach(d=>{const s=JSON.stringify(d);if(MZC.sent[d.id]!==s){up[d.id]={j:s,up:d.up||0};MZC.sent[d.id]=s}});
  Object.keys(del).forEach(id=>{if(!D[id]&&MZC.sent[id]!=='D'){up[id]={d:1,up:del[id]};MZC.sent[id]='D'}});
  const ks=Object.keys(up);if(!ks.length)return;
  try{await MZC.ref.update(up)}catch(e){ks.forEach(k=>delete MZC.sent[k]);clearTimeout(MZC.pt);MZC.pt=setTimeout(mzPush,10000)}
}
function mzApply(id,r){
  if(!r)return false;
  const D=mzD(),l=D[id],del=(db.dkDel||{})[id]||0;
  if(r.d){MZC.sent[id]='D';if(l&&(l.up||0)<=r.up){delete D[id];(db.dkDel=db.dkDel||{})[id]=r.up;return true}return false}
  if(del>=(r.up||0))return false;
  if(l&&(l.up||0)>=(r.up||0)){if(JSON.stringify(l)===r.j)MZC.sent[id]=r.j;return false}
  try{const x=JSON.parse(r.j);if(!x||!x.cards)return false;D[id]=x;MZC.sent[id]=r.j;if(del)delete db.dkDel[id];return true}catch(e){return false}
}
async function mzCloudStart(){
  try{
    if(MZC.ref)MZC.ref.off();
    MZC.ref=firebase.database().ref('users/'+fb.uid+'/decks');MZC.sent={};
    const v=(await withTimeout(MZC.ref.once('value'),25000,'Il cloud dei mazzi non risponde.')).val()||{};
    let ch=false;Object.keys(v).forEach(k=>{if(mzApply(k,v[k]))ch=true});
    if(ch)persist();
    const on=x=>{if(mzApply(x.key,x.val())){persist();if(curTab=='mz')mzRender()}};
    MZC.ref.on('child_added',on);MZC.ref.on('child_changed',on);
    await mzPush();if(curTab=='mz')mzRender();
  }catch(e){console.warn('mazzi',e)}
}
function mzCloudStop(){if(MZC.ref)MZC.ref.off();MZC.ref=null}
/* Dopo il ripristino di un backup: i mazzi del backup vincono, quelli nati dopo vengono tolti */
function mzAfterRestore(){
  const n=typeof fbNow=='function'?fbNow():Date.now(),D=mzD();
  Object.values(D).forEach(d=>{d.up=n});
  Object.keys(MZC.sent).forEach(id=>{if(!D[id]&&MZC.sent[id]!=='D')(db.dkDel=db.dkDel||{})[id]=n});
  mzPushLater();
}

/* Condivisione da Android (l'app installata compare nel menu Condividi) */
(function(){
  if(typeof location=='undefined'||!location.search)return;
  const p=new URLSearchParams(location.search),t=[p.get('url'),p.get('text'),p.get('title')].filter(Boolean).join('\n');
  if(!t)return;
  const m=t.match(/https?:\/\/[^\s]*scryfall\.(?:com|io)[^\s]*/i),v=m?m[0]:(p.get('text')||p.get('title')||'').trim();
  try{if(H)H.replaceState(null,'',location.pathname)}catch(e){}
  if(v)dbReady.then(()=>setTimeout(()=>{MZ.pend=v;MZ.dk=null;go('mz')},0));
})();

