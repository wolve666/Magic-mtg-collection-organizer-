/* Libreria Carte - spunti.js */
/* Spunti su una carta della bozza (EDHREC, Commander Spellbook, Scryfall) e Analisi mazzo.
   EDHREC e Scryfall si chiamano direttamente; Commander Spellbook passa dal Worker Cloudflare. */
const SP={d:null,c:null,tab:'g',f:'all',w:'',ed:null,cb:null,alt:null,err:{}};
/* Indirizzo del Worker: quello pubblicato è già dentro l'app; uno diverso salvato sul dispositivo ha la precedenza */
const SPWK='https://libreria-combo.wolve666.workers.dev';
SP.w=SPWK;try{SP.w=localStorage.getItem('libspw')||SPWK}catch(e){}
const SPTABS=[['g','Giocate insieme'],['c','Combo'],['q','Quasi combo'],['a','Alternative']];
const spSlug=n=>n.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const spSm=id=>id?`https://cards.scryfall.io/small/front/${id[0]}/${id[1]}/${id}.jpg`:'';
const spNm=id=>id?`https://cards.scryfall.io/normal/front/${id[0]}/${id[1]}/${id}.jpg`:'';
const spFront=n=>String(n).split(' // ')[0];

/* Scryfall POST con la stessa coda di mazzi.js (una richiesta ogni 110 ms) */
async function sfPost(p,b){
  const w=mzT-Date.now();mzT=Math.max(Date.now(),mzT)+110;if(w>0)await new Promise(z=>setTimeout(z,w));
  try{const r=await fetch('https://api.scryfall.com'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});return r.ok?await r.json():null}catch(e){return null}
}

/* EDHREC: pagina della carta (con cache in memoria) */
const SPE=new Map();
function spEd(n){
  const k=key(n);if(SPE.has(k))return SPE.get(k);
  const p=(async()=>{
    for(const x of n.includes(' // ')?[spFront(n),n]:[n]){
      try{const r=await fetch(`https://json.edhrec.com/pages/cards/${spSlug(x)}.json`);if(r.ok){const j=await r.json();if(j&&j.container&&j.container.json_dict)return j}}catch(e){}
    }
    return null})();
  SPE.set(k,p);p.then(j=>{if(!j)SPE.delete(k)});return p;
}
function spWith(j){
  const m=new Map();
  ((j&&j.container.json_dict.cardlists)||[]).forEach(l=>{if(/commanders|newcards/.test(l.tag||''))return;
    (l.cardviews||[]).forEach(v=>{if(!v.name||m.has(v.name))return;const pct=v.potential_decks?v.num_decks/v.potential_decks:0,lf=v.lift||1;m.set(v.name,{n:v.name,i:v.id,pct,lift:lf,sc:pct*lf})})});
  return[...m.values()].sort((a,b)=>b.sc-a.sc).slice(0,60);
}

/* Dati Scryfall delle carte suggerite: costo, tipo, nome e stampa italiani */
const SPI=new Map();
async function spInfo(list){
  const need=list.filter(x=>!SPI.has(key(x.n)));if(!need.length)return;
  for(let k=0;k<need.length;k+=75){
    const ch=need.slice(k,k+75),r=await sfPost('/cards/collection',{identifiers:ch.map(x=>x.i?{id:x.i}:{name:x.n})}),got=(r&&r.data)||[];
    ch.forEach((x,ix)=>{const c=x.i?got.find(g=>g.id==x.i):got.find(g=>key(g.name)==key(x.n)||key(spFront(g.name))==key(x.n));if(!c)return;
      const f=c.card_faces&&c.card_faces[0];
      SPI.set(key(x.n),{n:c.name,i:c.id,o:c.oracle_id,m:c.mana_cost||(f&&f.mana_cost)||'',t:c.type_line||'',c:c.cmc||0,ci:c.color_identity||[]})});
  }
  const os=need.map(x=>SPI.get(key(x.n))).filter(x=>x&&x.o);
  for(let k=0;k<os.length;k+=18){
    const ch=os.slice(k,k+18),r=await sf('/cards/search?q='+encodeURIComponent('lang:it ('+ch.map(x=>'oracleid:'+x.o).join(' or ')+')'));
    ((r&&r.data)||[]).forEach(c=>{const x=ch.find(y=>y.o==c.oracle_id);if(x&&!x.it){x.it=mzPn(c);x.si=c.id}});
  }
}
const spInf=n=>SPI.get(key(n))||{};
const spName=n=>{const x=spInf(n);return SP.d&&(SP.d.lg||'it')=='it'&&x.it?x.it:n};
const spImg=(n,i)=>{const x=spInf(n);return SP.d&&(SP.d.lg||'it')=='it'&&x.si?x.si:(x.i||i)};

/* Commander Spellbook tramite il Worker */
async function spWk(path,body){
  if(!SP.w)throw new Error('nw');
  const r=await fetch(SP.w.replace(/\/+$/,'')+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  if(!r.ok)throw new Error('http '+r.status);return r.json();
}
const SPFT=[[/^Infinite colorless mana$/i,'Mana incolore infinito'],[/^Infinite colored mana$/i,'Mana colorato infinito'],[/^Infinite mana$/i,'Mana infinito'],[/^Infinite damage$/i,'Danni infiniti'],[/^Infinite lifegain$/i,'Punti vita infiniti'],[/^Infinite lifeloss$/i,'Perdita di vita infinita'],[/^Infinite card draw$/i,'Pescate infinite'],[/^Infinite draw triggers$/i,'Trigger di pescata infiniti'],[/^Infinite turns$/i,'Turni infiniti'],[/^Infinite storm count$/i,'Conteggio tempesta infinito'],[/^Infinite magecraft triggers$/i,'Trigger di magia infiniti'],[/^Infinite ETB$/i,'Entrate in campo infinite'],[/^Infinite LTB$/i,'Uscite dal campo infinite'],[/^Infinite death triggers$/i,'Trigger di morte infiniti'],[/^Infinite sacrifice triggers$/i,'Sacrifici infiniti'],[/^Infinite mill$/i,'Macinare infinito'],[/^Infinite self-mill$/i,'Automacinare infinito'],[/^Infinite tokens$/i,'Pedine infinite'],[/^Infinite creature tokens$/i,'Pedine creatura infinite'],[/^Infinite \+1\/\+1 counters$/i,'Segnalini +1/+1 infiniti'],[/^Infinite untap/i,'Stap infiniti'],[/^Infinite combat phases$/i,'Fasi di combattimento infinite'],[/^Infinite cast triggers$/i,'Trigger di lancio infiniti'],[/^Infinite mana nonland permanents you control can produce$/i,'Mana infinito dai permanenti non terra'],[/^Infinite untap of nonland permanents you control$/i,'Stap infiniti dei permanenti non terra'],[/^Win the game$/i,'Vinci la partita'],[/^Lock$/i,'Blocco (lock)'],[/^Near-infinite/i,'Quasi infinito'],[/^Infinite /i,'∞ ']];
const spFeat=s=>{for(const[r,t]of SPFT)if(r.test(s))return t.startsWith('∞')?s.replace(r,t):t;return s};
function spVar(v){
  return{id:v.id,pop:v.popularity||0,pcs:(v.uses||[]).map(u=>({n:u.card.name,img:u.card.imageUriFrontNormal||u.card.imageUriFrontSmall||''})),
    req:(v.requires||[]).map(r=>r.template&&r.template.name).filter(Boolean),res:[...new Set((v.produces||[]).map(p=>spFeat(p.feature.name)))],
    pre:[v.easyPrerequisites,v.notablePrerequisites].filter(Boolean).join('\n'),desc:v.description||''};
}
const SPC=new Map();
function spCombos(n){
  const k=key(n);if(SPC.has(k))return SPC.get(k);
  const p=spWk(`/variants/?limit=40&ordering=-popularity&q=${encodeURIComponent(`card:"${n}"`)}`).then(j=>(j.results||[]).map(spVar));
  SPC.set(k,p);p.catch(()=>SPC.delete(k));return p;
}

/* Stato di una carta rispetto al mazzo e alla collezione */
function spDeckKeys(d){const s=new Set();d.cards.forEach(c=>{if(c.z!='w'){s.add(key(c.n));s.add(key(spFront(c.n)))}});return s}
function spWishKeys(d){const s=new Set();d.cards.forEach(c=>{if(c.z=='w')s.add(key(c.n))});return s}
const spIn=(S,n)=>S.has(key(n))||S.has(key(spFront(n)));
function spOwnHtml(n,dk,wk){
  if(dk&&spIn(dk,n))return '<span class="ok">nel mazzo ✓</span>';
  const o=mzOwn({n});
  return (o.q?`Ne hai ${o.q} ${o.locs.map(l=>`<span class="plate">${esc(l)}</span>`).join('')}`:'<span class="no">non posseduta</span>')+(wk&&spIn(wk,n)?' <small>· in wishlist</small>':'');
}
function spPool(d){
  const z=d.k=='m'?'l':'b';let cs=d.cards.filter(c=>c.z==z);
  if(z=='b'&&cs.some(c=>c.p))cs=cs.filter(c=>c.p);return cs;
}

/* Pannello degli spunti */
function spOpen(d,c){
  if(!d||!c)return;
  SP.d=d;SP.c=c;SP.f='all';SP.ed=null;SP.cb=null;SP.alt=null;SP.altBusy=false;SP.err={};
  if(openSh!='shSp')openSheet('shSp');
  $('#shSp').scrollTop=0;spDraw();spLoad();
}
async function spLoad(){
  const c=SP.c,me=()=>SP.c===c&&openSh=='shSp';
  spEd(c.n).then(async j=>{
    if(!me())return;
    SP.ed=j?spWith(j):[];if(!j)SP.err.g='EDHREC non ha dati su questa carta (succede con le carte non giocabili in Commander).';
    spDraw();await spInfo(SP.ed);if(me())spDraw();
  });
  if(SP.w)spCombos(c.n).then(a=>{if(me()){SP.cb=a;spDraw()}}).catch(e=>{if(me()){SP.cb=[];SP.err.c='Il Worker non risponde: controlla l\'indirizzo.';spDraw()}});
}
async function spLoadAlt(){
  const c=SP.c,me=()=>SP.c===c&&openSh=='shSp';if(SP.alt||SP.altBusy)return;SP.altBusy=true;
  const j=await spEd(c.n),sim=((j&&j.similar)||[]).filter(n=>key(n)!=key(c.n)).slice(0,8).map(n=>({n}));
  await spInfo([{n:c.n,i:c.i},...sim]);
  const me0=spInf(c.n),mt=(me0.t||c.t||'').split(' — ')[0].split(' // ')[0].replace(/Legendary |Snow |Basic |World |Tribal |Kindred /g,'').split(' ').pop();
  const ci=me0.ci&&me0.ci.length?me0.ci.join('').toLowerCase():'c',cm=Math.floor(me0.c||c.c||0);
  const r=await sf('/cards/search?order=edhrec&q='+encodeURIComponent(`t:${mt} cmc>=${Math.max(0,cm-1)} cmc<=${cm+1} id<=${ci} -!"${c.n}" legal:commander`));
  const ex=new Set(sim.map(x=>key(x.n)));
  const more=((r&&r.data)||[]).filter(x=>!ex.has(key(x.name))).slice(0,Math.max(4,12-sim.length)).map(x=>({n:x.name,i:x.id,sf:1}));
  await spInfo(more);
  SP.altBusy=false;if(!me())return;
  SP.alt=[...sim.map(x=>({...x,src:'EDHREC'})),...more.map(x=>({...x,src:'Scryfall'}))];spDraw();
}
function spDraw(){
  const d=SP.d,c=SP.c,el=$('#spx');if(!d||!c||!el)return;
  const dk=spDeckKeys(d),wk=spWishKeys(d),o=mzOwn(c);
  const cbs=(SP.cb||[]).map(v=>({...v,miss:v.pcs.filter(p=>key(p.n)!=key(c.n)&&!spIn(dk,p.n))})).sort((a,b)=>a.miss.length-b.miss.length||b.pop-a.pop);
  const qs=cbs.filter(v=>v.miss.length==1).sort((a,b)=>(mzOwn(b.miss[0]).q?1:0)-(mzOwn(a.miss[0]).q?1:0)||b.pop-a.pop);
  const cnt={g:SP.ed?SP.ed.length:'…',c:SP.w?(SP.cb?cbs.length:'…'):'!',q:SP.w?(SP.cb?qs.length:'…'):'!',a:SP.alt&&SP.alt.length?SP.alt.length:''};
  let body='';
  if(SP.tab=='g')body=spListG(dk,wk);
  else if(SP.tab=='a'){if(!SP.alt){spLoadAlt();body='<small class="spw">Cerco le alternative…</small>'}else if(!SP.alt.length)body='<small class="spw">Nessuna alternativa trovata.</small>';else body=`<div class="spnote">Carte simili per effetto (EDHREC), completate da Scryfall con stesso tipo, costo vicino e stessi colori.</div>`+SP.alt.map(x=>spRow(x,dk,wk,`${esc(x.src)}`,true)).join('')}
  else if(!SP.w)body=spWkForm();
  else if(SP.err.c)body=`<small class="no">${esc(SP.err.c)}</small>`+spWkForm();
  else if(!SP.cb)body='<small class="spw">Cerco le combo su Commander Spellbook…</small>';
  else{const a=SP.tab=='c'?cbs:qs;
    body=(SP.tab=='q'?'<div class="spnote">Combo a cui, con questa carta e il resto del mazzo, manca <b>un solo pezzo</b>. Prima quelle col pezzo già in collezione.</div>':'')+
      (a.length?a.map(v=>spCombo(v,dk)).join(''):`<small class="spw">${SP.tab=='c'?'Nessuna combo nota con questa carta.':'Nessuna quasi combo con le carte di questo mazzo.'}</small>`)}
  el.innerHTML=`<div class="sph"><button class="ib" data-sa="close" aria-label="Indietro">${MZSVG.back}</button>
    <img src="${esc(mzImg(d,c))}" alt=""><div><h3>${esc(mzName(d,c))}</h3><small>${mzMana(c.m)} ${esc(c.t||'')} · ${ssi(c.s)} ${esc((db.sn||{})[c.s]||c.s)}</small>
    <div class="spown">${o.q?`Ne hai ${o.q} ${o.locs.map(l=>`<span class="plate">${esc(l)}</span>`).join('')}`:'<span class="no">non in collezione</span>'}</div></div></div>
  <div class="sptabs">${SPTABS.map(([k,l])=>`<button data-st2="${k}" class="${SP.tab==k?'on':''}">${l}${cnt[k]!==''?`<b>${cnt[k]}</b>`:''}</button>`).join('')}</div>
  ${SP.tab=='g'||SP.tab=='a'?`<div class="spflt">Mostra ${mzSeg([['all','Tutte'],['own','Possedute'],['out','Non nel mazzo']],SP.f,'sf')}</div>`:''}
  <div class="spbody">${body}</div>`;
}
function spFilt(n,dk){return SP.f=='own'?mzOwn({n}).q>0:SP.f=='out'?!spIn(dk,n):true}
function spListG(dk,wk){
  if(!SP.ed)return '<small class="spw">Leggo EDHREC…</small>';
  if(SP.err.g)return `<small class="spw">${esc(SP.err.g)}</small>`;
  const a=SP.ed.filter(x=>spFilt(x.n,dk));
  return a.length?a.map(x=>spRow(x,dk,wk,`insieme nel ${Math.round(x.pct*100)}% dei mazzi${x.lift>1.005?` · sinergia +${Math.round((x.lift-1)*100)}%`:''}`,false,x.pct)).join(''):'<small class="spw">Nessuna carta con questo filtro.</small>';
}
function spRow(x,dk,wk,sub,alt,pct){
  if(alt&&!spFilt(x.n,dk))return '';
  const inf=spInf(x.n),id=spImg(x.n,x.i),inD=spIn(dk,x.n);
  return `<div class="spr"><img src="${esc(spSm(id))}" loading="lazy" alt="" data-zoom="${esc(id||'')}"><div class="sprm"><span class="sprn">${esc(spName(x.n))}</span>
    <small>${inf.m?mzMana(inf.m)+' · ':''}${sub}</small>${pct!=null?`<div class="spbar"><i style="width:${Math.min(100,Math.round(pct*100))}%"></i></div>`:''}</div>
    <div class="spro"><div class="spown">${spOwnHtml(x.n,dk,wk)}</div>${inD?'':`<div class="spbt"><button class="p" data-add="${esc(x.i||inf.i||x.n)}">+ ${SP.d.k=='m'?'Mazzo':'Bozza'}</button>${alt?`<button data-swap="${esc(x.i||inf.i||x.n)}" title="Sostituisce la carta aperta">Scambia</button>`:''}<button data-wish="${esc(x.i||inf.i||x.n)}" aria-label="Copia nella wishlist generale">✦</button></div>`}</div></div>`;
}
function spCombo(v,dk){
  const c=SP.c;
  return `<div class="spcb"><h4>${esc(v.res.slice(0,3).join(' · ')||'Combo')}${v.miss.length?` <small>· mancano ${v.miss.length}</small>`:' <small class="ok">· completa nel mazzo</small>'}</h4>
  <div class="sppcs">${v.pcs.map(p=>{const inD=key(p.n)==key(c.n)||spIn(dk,p.n),o=mzOwn(p);
    return `<div class="sppc${inD?'':' miss'}"><img src="${esc(p.img)}" loading="lazy" alt="${esc(p.n)}"><span>${inD?'<span class="ok">nel mazzo ✓</span>':o.q?`manca · ${o.locs.map(l=>`<span class="plate">${esc(l)}</span>`).join('')}`:'<span class="no">non posseduta</span>'}</span></div>`}).join('')}
  ${v.req.map(r=>`<div class="sppc req"><span>Serve anche: ${esc(r)}</span></div>`).join('')}</div>
  <details><summary>Requisiti e passaggi</summary>${v.pre?`<p>${esc(v.pre).replace(/\n/g,'<br>')}</p>`:''}<p>${esc(v.desc).replace(/\n/g,'<br>')}</p></details>
  <div class="spbt l">${v.miss.length?`<button class="p" data-addm="${esc(v.miss.map(p=>p.n).join('\n'))}">+ ${v.miss.length==1?esc(spFront(v.miss[0].n)):'Aggiungi i '+v.miss.length+' pezzi mancanti'}</button>`:''}<a class="btn" href="https://commanderspellbook.com/combo/${esc(v.id)}/" target="_blank" rel="noopener">Apri su Commander Spellbook</a></div></div>`;
}
function spWkForm(){
  return `<div class="spnote">Le combo arrivano da Commander Spellbook tramite il tuo Worker Cloudflare gratuito (istruzioni nella cartella <b>worker</b> del progetto). Incolla qui il suo indirizzo: resta salvato su questo dispositivo.</div>
  <div class="mzadd"><input id="spwk" placeholder="https://libreria-combo.xxx.workers.dev" value="${esc(SP.w)}" autocomplete="off"><button class="p" data-sa="wk">Salva</button></div>`;
}
const spZoneTo=d=>{if(d.k!='w')MZ.zone[d.id]=d.k=='m'?'l':'b'};
async function spAddTo(d,v){spZoneTo(d);await mzAdd(d,v);if(SP.d&&openSh=='shSp')spDraw()}
$('#shSp').addEventListener('click',async e=>{
  const im=e.target.closest('img[data-zoom]');if(im&&im.dataset.zoom){im.classList.toggle('big');if(im.classList.contains('big'))im.src=spNm(im.dataset.zoom);return}
  const b=e.target.closest('button');if(!b)return;
  const d=SP.d;if(!d)return;
  if(b.dataset.sa=='close'){closeSheet(true);return}
  if(b.dataset.sa=='wk'){const v=($('#spwk').value||'').trim();SP.w=/^https:\/\//i.test(v)?v:SPWK;try{if(SP.w==SPWK)localStorage.removeItem('libspw');else localStorage.setItem('libspw',SP.w)}catch(_){}SP.err.c='';SPC.clear();SP.cb=null;spDraw();spLoad();return}
  if(b.dataset.st2){SP.tab=b.dataset.st2;spDraw();return}
  if(b.dataset.sf){SP.f=b.dataset.sf;spDraw();return}
  if(b.dataset.add){b.disabled=true;b.textContent='…';await spAddTo(d,b.dataset.add);return}
  if(b.dataset.addm){b.disabled=true;await spAddTo(d,b.dataset.addm);return}
  if(b.dataset.wish){b.disabled=true;await mzAdd(mzWish(),b.dataset.wish);b.textContent='✓';return}
  if(b.dataset.swap){
    const c=SP.c,r=await mzResolve(b.dataset.swap).catch(()=>null);if(!r){b.textContent='Non trovata';return}
    if(!confirm(`Sostituire "${mzName(d,c)}" con "${r.card.it&&(d.lg||'it')=='it'?r.card.it:r.card.n}"?`))return;
    const keep={id:c.id,z:c.z,q:c.q,p:c.p};Object.keys(c).forEach(k=>delete c[k]);Object.assign(c,r.card,keep);if(!keep.p)delete c.p;
    MZ.msg='Carta sostituita.';mzSave(d);spOpen(d,c);return}
});

/* Analisi mazzo */
const SPROLES=[['ramp','Accelerazione','otag:ramp',10],['draw','Pescate','otag:card-advantage',10],['rem','Rimozioni','otag:removal -otag:board-wipe',8],['cnt','Contromagie','otag:counterspell',0],['wipe','Spazzate','otag:board-wipe',2]];
const AN={d:null,res:null,role:null};
/* Ruoli delle carte: etichette funzionali di Scryfall, a gruppi di nomi (usati da Analisi e Stampa).
   Restituisce null se 'on' dice di fermarsi. Il risultato resta in memoria se Scryfall ha risposto. */
const ANRC=new Map();
async function anRoles(pool,on){
  const names=[...new Set(pool.map(c=>c.n))],id=names.slice().sort().join('|'),roles={};
  if(ANRC.has(id))return ANRC.get(id);
  let any=false;
  for(const[k,,q]of SPROLES){
    const hit=new Set();
    for(let i=0;i<names.length;i+=25){
      const ch=names.slice(i,i+25);let r=await sf('/cards/search?unique=cards&q='+encodeURIComponent(`${q} (${ch.map(n=>`!"${spFront(n)}"`).join(' or ')})`));
      if(r)any=true;
      ((r&&r.data)||[]).forEach(x=>ch.forEach(n=>{if(key(spFront(n))==key(spFront(x.name))||key(n)==key(x.name))hit.add(n)}));
    }
    roles[k]=[...hit];if(!on())return null;
  }
  if(any)ANRC.set(id,roles);
  return roles;
}
async function anOpen(d){
  if(!d)return;
  AN.d=d;AN.res={roles:null,combo:null,sug:null,err:''};AN.role=null;
  openSheet('shAn');$('#shAn').scrollTop=0;anDraw();
  const pool=spPool(d),me=()=>AN.d===d&&openSh=='shAn';
  if(!pool.length)return;
  const names=[...new Set(pool.map(c=>c.n))];
  anRoles(pool,me).then(r=>{if(r&&me()){AN.res.roles=r;anDraw()}});
  /* Combo complete e quasi combo */
  if(SP.w)spWk('/find-my-combos',{main:pool.map(c=>({card:c.n,quantity:c.q||1})),commanders:[]}).then(j=>{
    if(typeof fmSetCombos=='function')fmSetCombos(d,pool,(j.results&&j.results.included||[]).map(spVar));
    if(!me())return;const r=j.results||{},dk=new Set(names.flatMap(n=>[key(n),key(spFront(n))]));
    const mk=v=>{const x=spVar(v);x.miss=x.pcs.filter(p=>!spIn(dk,p.n));return x};
    AN.res.combo={inc:(r.included||[]).map(mk),alm:(r.almostIncluded||[]).map(mk).filter(x=>x.miss.length==1).sort((a,b)=>(mzOwn(b.miss[0]).q?1:0)-(mzOwn(a.miss[0]).q?1:0)||b.pop-a.pop).slice(0,20)};anDraw();
  }).catch(()=>{if(me()){AN.res.combo={inc:[],alm:[],err:1};anDraw()}});
  /* Carte consigliate: somma degli spunti EDHREC delle carte del mazzo (al massimo 15 non terre) */
  (async()=>{
    const base=pool.filter(c=>c.t!='Terra').sort((a,b)=>(b.q||1)-(a.q||1)).slice(0,15),tot=new Map(),dk=spDeckKeys(d);
    for(const c of base){
      const j=await spEd(c.n);if(!me())return;
      spWith(j).slice(0,40).forEach(x=>{if(spIn(dk,x.n))return;const t=tot.get(x.n)||{n:x.n,i:x.i,k:0,sc:0};t.k++;t.sc+=x.sc;tot.set(x.n,t)});
    }
    const top=[...tot.values()].sort((a,b)=>b.k-a.k||b.sc-a.sc).slice(0,24);
    await spInfo(top);if(!me())return;AN.res.sug=top;anDraw();
  })();
}
function anDraw(){
  const d=AN.d,el=$('#anx');if(!d||!el)return;
  SP.d=d;
  const pool=spPool(d),R=AN.res,dk=spDeckKeys(d),wk=spWishKeys(d);
  const head=`<div class="sph"><button class="ib" data-aa="close" aria-label="Indietro">${MZSVG.back}</button><div><h3>Analisi · ${esc(d.n)}</h3><small>${d.k=='b'?(d.cards.some(c=>c.z=='b'&&c.p)?'Carte scelte del brainstorming':'Tutto il brainstorming (nessuna carta ancora scelta)'):'Lista del mazzo'}</small></div></div>`;
  if(!pool.length){el.innerHTML=head+'<small class="spw">Non ci sono carte da analizzare.</small>';return}
  const n=mzQ(pool),lands=pool.filter(c=>c.t=='Terra'),sp=pool.filter(c=>c.t!='Terra'),nsp=mzQ(sp);
  const avg=nsp?sp.reduce((s,c)=>s+(c.c||0)*(c.q||1),0)/nsp:0;
  let own=0;const locs=new Set(),miss=[];
  pool.forEach(c=>{const o=mzOwn(c),h=Math.min(o.q,c.q||1);own+=h;o.locs.forEach(l=>locs.add(l));if(h<(c.q||1))miss.push(c)});
  const pip={W:0,U:0,B:0,R:0,G:0};sp.forEach(c=>{(String(c.m||'').match(/\{[^}]+\}/g)||[]).forEach(s=>{for(const k in pip)if(s.includes(k))pip[k]+=(c.q||1)})});
  const ptot=Object.values(pip).reduce((a,b)=>a+b,0),PC={W:'#efe7c8',U:'#3b82c4',B:'#6f5f68',R:'#d24b33',G:'#3f9b5a'},PN={W:'bianche',U:'blu',B:'nere',R:'rosse',G:'verdi'},nl=mzQ(lands);
  const cmb=R.combo;
  const tiles=[[n,`carte${d.k=='b'?' nel pool':''}`],[avg.toFixed(2).replace('.',','),'costo medio'],[nl,'terre'],[`${own}/${n}`,`possedute${miss.length?` · ${n-own} mancanti`:''}`],[locs.size,'posizioni da aprire'],[cmb?`${cmb.inc.length} + ${cmb.alm.length}`:SP.w?'…':'—','combo · quasi combo']];
  const roles=R.roles?SPROLES.map(([k,l,,t])=>{const a=R.roles[k],v=mzQ(pool.filter(c=>a.includes(c.n))),tg=k=='cnt'?(pip.U?3:0):t;
    return `<button class="anrole${AN.role==k?' on':''}" data-ar="${k}"><span>${l}</span><span class="spbar${tg&&v<tg?' w':''}"><i style="width:${tg?Math.min(100,Math.round(v/tg*100)):v?100:0}%"></i></span><b>${v}${tg?` / ${tg}`:''}</b></button>`+
      (AN.role==k?`<div class="anlist">${a.length?a.map(x=>{const c=pool.find(y=>y.n==x);return esc(c?mzName(d,c):x)}).join(' · '):'Nessuna carta con questo ruolo.'}</div>`:'')}).join(''):'<small class="spw">Leggo i ruoli da Scryfall…</small>';
  el.innerHTML=head+`<div class="antiles">${tiles.map(([b,s])=>`<div class="antile"><b>${b}</b><small>${s}</small></div>`).join('')}</div>${anIaH(d,{n,avg,nl,own,pip,ptot})}
  ${typeof fmHtml=='function'?`<div class="anbox anfm"><h3>Formato e bracket <small>Scryfall · Commander Spellbook</small></h3>${fmHtml(d,true)}</div>`:''}
  ${typeof trHtml=='function'?`<div class="anbox antr"><h3>Base di mana <small>calcolo alla Karsten</small></h3>${trHtml(d)}</div>`:''}
  <div class="angrid">
   <div class="anbox"><h3>Ruoli <small>riferimento Commander</small></h3>${roles}<small class="spw">Ruoli dalle etichette funzionali di Scryfall. Tocca un ruolo per vedere le carte.</small></div>
   <div class="anbox"><h3>Colori</h3>${ptot?`<div class="anpips">${Object.keys(pip).filter(k=>pip[k]).map(k=>`<i style="flex:${pip[k]};background:${PC[k]}"></i>`).join('')}</div>
     <small class="spw">${Object.keys(pip).filter(k=>pip[k]).map(k=>`${msi(k)} ${Math.round(pip[k]/ptot*100)}%`).join(' · ')}${nl?` — su ${nl} terre: ${Object.keys(pip).filter(k=>pip[k]).map(k=>`${Math.round(pip[k]/ptot*nl)} ${PN[k]}`).join(', ')}`:''}</small>`:'<small class="spw">Nessun simbolo di mana colorato.</small>'}
     ${miss.length?`<h3 class="mt">Da procurare</h3>${miss.slice(0,12).map(c=>`<div class="anmiss">${esc(mzName(d,c))} <small>${mzOwn(c).q?`ne hai ${mzOwn(c).q} su ${c.q}`:'non posseduta'}</small></div>`).join('')}${miss.length>12?`<small class="spw">… e altre ${miss.length-12}</small>`:''}`:''}
   </div>
  </div>
  <div class="anbox"><h3>Combo nel mazzo <small>Commander Spellbook</small></h3>${!SP.w?spWkForm():!cmb?'<small class="spw">Cerco le combo…</small>':cmb.err?'<small class="no">Il Worker non risponde: controlla l\'indirizzo.</small>'+spWkForm():
    (cmb.inc.length?cmb.inc.map(v=>spCombo(v,dk)).join(''):'<small class="spw">Nessuna combo completa.</small>')+(cmb.alm.length?`<h3 class="mt">Quasi combo <small>manca un pezzo</small></h3>`+cmb.alm.map(v=>spCombo(v,dk)).join(''):'')}</div>
  <div class="anbox"><h3>Carte consigliate per questo mazzo <small>EDHREC, somma delle tue carte</small></h3>${R.sug?R.sug.map(x=>spRow(x,dk,wk,`legata a ${x.k} tue carte`)).join(''):'<small class="spw">Leggo EDHREC per le carte del mazzo…</small>'}</div>`;
}
/* Commento dell'IA sull'analisi (v3.12.0): numeri dell'app, parole e scambi dell'IA, scambi verificati su Scryfall */
function anIaH(d,S){
  const X=AN.res.ia;let h='<div class="anbox anai"><h3>✦ Commento dell\'IA</h3>';
  if(!X)return h+`<small class="spw">L'IA legge i numeri qui sotto e la lista, poi ti dice come gira il mazzo e cosa cambiare.</small><div class="iaft"><button class="p" data-aa="ia"${AN.res.roles?'':' disabled'}>${AN.res.roles?'Commenta il mazzo':'Aspetto i ruoli…'}</button></div></div>`;
  if(X.busy)return h+`<p class="iabz">${esc(X.busy)}</p></div>`;
  if(X.err)return h+`<p class="no">${esc(X.err)}</p><div class="iaft"><button data-aa="ia">Riprova</button></div></div>`;
  const r=X.r,pool=spPool(d),nm=n=>{const c=pool.find(y=>key(y.n)==key(n));return c?mzName(d,c):n};
  h+=`<p>${esc(r.giudizio||'')}</p>${(r.punti||[]).length?`<ul>${r.punti.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`;
  if(X.sw&&X.sw.length)h+='<div class="mzlbl">Scambi proposti</div>'+X.sw.map((x,i)=>{const o=mzOwn(x.c);
    return `<div class="answ"><span class="n"><s>${esc(nm(x.togli))}</s> → <b>${esc(x.c.it||x.c.n)}</b><br><small>${esc(x.perche||'')}</small></span>${o.q?`<span class="loc">${esc(o.locs.join(', '))} ×${o.q}</span>`:'<small class="no">manca</small>'}${x.done?'<small>✓ fatto</small>':`<button data-aa="sw" data-i="${i}">Scambia</button>`}</div>`}).join('');
  if(X.ko&&X.ko.length)h+=`<small class="spw">Scartati perché non trovati: ${esc(X.ko.join(', '))}</small>`;
  return h+'<div class="iaft"><button class="lnk" data-aa="ia" data-f="1">Rifai il commento</button></div></div>';
}
async function anIa(d,force){
  const pool=spPool(d),R=AN.res;if(!pool.length||!R.roles)return;
  R.ia={busy:'Leggo il mazzo… (circa 10-20 secondi)'};anDraw();
  const n=mzQ(pool),sp=pool.filter(c=>c.t!='Terra'),nsp=mzQ(sp),pip={W:0,U:0,B:0,R:0,G:0};
  sp.forEach(c=>{(String(c.m||'').match(/\{[^}]+\}/g)||[]).forEach(s=>{for(const k in pip)if(s.includes(k))pip[k]+=(c.q||1)})});
  const pt=Object.values(pip).reduce((a,b)=>a+b,0)||1;
  const dati={formato:(typeof fmCur=='function'&&fmCur(d))||d.fmt||'commander',carte:n,costo_medio:nsp?+(sp.reduce((s,c)=>s+(c.c||0)*(c.q||1),0)/nsp).toFixed(2):0,terre:n-nsp,
    ruoli:Object.fromEntries(SPROLES.map(([k,l,,t])=>[l,{carte:mzQ(pool.filter(c=>R.roles[k].includes(c.n))),obiettivo:t}])),
    colori_percento:Object.fromEntries(Object.keys(pip).filter(k=>pip[k]).map(k=>[k,Math.round(pip[k]/pt*100)])),
    combo:R.combo?{complete:R.combo.inc.length,quasi:R.combo.alm.length}:null,lista:pool.map(c=>`${c.q||1} ${c.n}`)};
  try{
    const r=await iaCall({tipo:'analisi',dati},force?'':'an|'+d.id+'|'+pool.map(c=>c.n+c.q).join(',').length+'|'+n);
    if(AN.d!==d)return;
    R.ia={busy:'Verifico gli scambi su Scryfall…'};anDraw();
    const ver=await iaVerify((r.scambi||[]).map(x=>x.metti)),dk=new Set(pool.map(c=>key(c.n))),ko=[];
    const sw=(r.scambi||[]).filter(x=>dk.has(key(x.togli))).map(x=>{const c=ver.get(key(x.metti));if(!c){ko.push(x.metti);return null}return dk.has(key(c.n))?null:{...x,c}}).filter(Boolean);
    mzIdx=mzIndex();if(AN.d===d){R.ia={r,sw,ko};anDraw()}
  }catch(e){if(AN.d===d){R.ia={err:'L\'IA non risponde: '+String(e.message||e)};anDraw()}}
}
function anSwap(d,x){
  const z=d.k=='b'?'b':'l',o=d.cards.find(c=>c.z==z&&key(c.n)==key(x.togli)&&(d.k!='b'||c.p))||d.cards.find(c=>c.z==z&&key(c.n)==key(x.togli));
  if(!confirm(`Togliere ${o?mzName(d,o):x.togli} e mettere ${x.c.it||x.c.n}?`))return;
  if(o){if((o.q||1)>1)o.q--;else d.cards.splice(d.cards.indexOf(o),1)}
  const ex=d.cards.find(c=>c.i==x.c.i&&c.z==z);if(ex)ex.q++;else d.cards.push({...x.c,id:mzId(),z,q:1,...(d.k=='b'&&o&&o.p?{p:true}:{})});
  x.done=true;mzSave(d);anDraw();
}
$('#shAn').addEventListener('click',async e=>{
  const im=e.target.closest('img[data-zoom]');if(im&&im.dataset.zoom){im.classList.toggle('big');if(im.classList.contains('big'))im.src=spNm(im.dataset.zoom);return}
  const b=e.target.closest('button');if(!b)return;const d=AN.d;if(!d)return;
  if(b.dataset.aa=='close'){closeSheet(true);return}
  if(b.dataset.aa=='ia'){anIa(d,!!b.dataset.f);return}
  if(b.dataset.aa=='sw'){const x=AN.res.ia&&AN.res.ia.sw&&AN.res.ia.sw[+b.dataset.i];if(x&&!x.done)anSwap(d,x);return}
  if(b.dataset.ar){AN.role=AN.role==b.dataset.ar?null:b.dataset.ar;anDraw();return}
  if(b.dataset.sa=='wk'){const v=($('#spwk').value||'').trim();SP.w=/^https:\/\//i.test(v)?v:SPWK;try{if(SP.w==SPWK)localStorage.removeItem('libspw');else localStorage.setItem('libspw',SP.w)}catch(_){}SPC.clear();anOpen(d);return}
  if(b.dataset.add||b.dataset.addm){b.disabled=true;b.textContent='…';spZoneTo(d);await mzAdd(d,b.dataset.add||b.dataset.addm);b.textContent='✓ Aggiunta';return}
  if(b.dataset.wish){b.disabled=true;await mzAdd(mzWish(),b.dataset.wish);b.textContent='✓';return}
});
