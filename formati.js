/* Libreria Carte - formati.js (v3.14.0) */
/* Formati del mazzo: avvisi per carte bandite, ristrette o non legali, formato suggerito
   dall'analisi delle carte e, per Commander, stima del bracket (sistema ufficiale 1-5, Game Changers).
   Legalità e Game Changers arrivano da Scryfall, tenuti in memoria per 3 giorni (i ban cambiano). */
const FMS=[['standard','Standard',60,4],['pioneer','Pioneer',60,4],['modern','Modern',60,4],['legacy','Legacy',60,4],['vintage','Vintage',60,4],['pauper','Pauper',60,4],
  ['commander','Commander',100,1],['paupercommander','Pauper Commander',100,1],['brawl','Brawl',100,1],['standardbrawl','Standard Brawl',60,1],['oathbreaker','Oathbreaker',60,1]];
const FMN=Object.fromEntries(FMS.map(f=>[f[0],f[1]]));
const FMCMD=new Set(['commander','paupercommander','brawl','standardbrawl','oathbreaker']);
const FMTTL=3*864e5;
const BRK=[null,['Exhibition','mazzi a tema, senza pretese'],['Battlecruiser','come un buon precon'],['Clash','mazzo potenziato'],['High-Power','alta potenza'],['Unlimited','senza limiti, cEDH compreso']];
/* v3.22.0: aggiornamento ufficiale del 14/12/2026. Game Changers aggiunti e tolti (valgono anche se Scryfall non si è ancora aggiornato),
   Fast Mana permanente (vietato nel bracket 3, massimo 3 nel 4), carte tolte dalla banlist Commander */
const FMGCADD=new Set(['griselbrand','sylvan primordial','entomb','demonic consultation','tainted pact','displacer kitten','mana drain','mox opal','mox amber','gemstone caverns']);
const FMGCREM=new Set(['biorhythm','coalition victory','consecrated sphinx','panoptic mirror']);
const FMFAST=new Set(["serra's sanctum","gaea's cradle",'ancient tomb','chrome mox','gemstone caverns','grim monolith',"lion's eye diamond",'mana vault',"mishra's workshop",'mox amber','mox diamond','mox opal']);
const FMUNB=new Set(['griselbrand','sylvan primordial']);
const FM={c:new Map(),busy:new Set(),gc:null,cb:{},cbBusy:{},fail:0};
try{const o=JSON.parse(localStorage.getItem('libfm4')||'{}'),n=Date.now();Object.keys(o).forEach(k=>{if(n-(o[k].ts||0)<FMTTL)FM.c.set(k,o[k])})}catch(e){}
try{localStorage.removeItem('libfm');localStorage.removeItem('libfm2');localStorage.removeItem('libfm3')}catch(e){}
let fmSt=0;
function fmStore(){clearTimeout(fmSt);fmSt=setTimeout(()=>{try{localStorage.setItem('libfm4',JSON.stringify(Object.fromEntries(FM.c)))}catch(e){}},800)}
const fmK=n=>key(String(n).split(' // ')[0]);
const fmInf=n=>FM.c.get(fmK(n));

/* Testo delle regole (anche delle carte a due facce) */
const fmTxt=j=>[j.oracle_text,...(j.card_faces||[]).map(f=>f.oracle_text)].filter(Boolean).join('\n');
const FMX=/\btakes? an extra turn\b|\bextra turns?\b after this one/i;
const FMMLD=/\b(destroy|exile) all (nonbasic )?lands\b|\b(destroy|exile) all (permanents|nonland permanents and lands)\b|\beach player sacrifices (all|half|\w+) (of the )?lands\b|\bsacrifices? all lands\b|\blands (don't|do not) untap\b|\blands? (your opponents control )?(don't|do not) untap during\b/i;
const FMTUT=/search(es)? (your|their) library for (?![^.]*\b(basic|land card|lands)\b)[^.]*\bcards?\b/i;
const FMANY=/deck can have (any number of|up to \w+) cards named/i;
function fmPack(j){
  const t=fmTxt(j),tl=j.type_line||'',l={};
  FMS.forEach(([f])=>{const v=(j.legalities||{})[f];if(v&&v!='legal')l[f]=v=='not_legal'?'n':v=='banned'?'b':'r'});
  {const k=String(j.name||'').split(' // ')[0].toLowerCase();if(FMUNB.has(k)&&l.commander=='b')delete l.commander}
  const gk=String(j.name||'').split(' // ')[0].toLowerCase(),g=FMGCADD.has(gk)?1:FMGCREM.has(gk)?0:j.game_changer===true?1:j.game_changer===false?0:-1;
  return{ts:Date.now(),n:j.name,l,g,
    x:FMX.test(t)?1:0,m:FMMLD.test(t)?1:0,tu:FMTUT.test(t)&&!/\bLand\b/.test(tl.split(' // ')[0])?1:0,
    a:/\bBasic\b/.test(tl)||FMANY.test(t)?1:0,pm:fmProd(j,t),cm:/\bLegendary\b.*\bCreature\b/.test(tl.split(' // ')[0])||/can be your commander/i.test(t)?1:0,ci:(j.color_identity||[]).join('')};
}
/* Mana prodotto (terre e fonti di mana, per terre.js): le fetch cercano tipi base, "basic land" = qualsiasi colore base */
const FMBT={Plains:'W',Island:'U',Swamp:'B',Mountain:'R',Forest:'G'};
function fmProd(j,t){
  const p=new Set((j.produced_mana||[]).filter(c=>'WUBRG'.includes(c)));
  if(!p.size&&/\bLand\b/.test(j.type_line||'')){
    const m=t.match(/search your library for an? ([^.]*?)card/i);
    if(m){if(/\bbasic land\b/i.test(m[1]))return '*';Object.keys(FMBT).forEach(k=>{if(m[1].includes(k))p.add(FMBT[k])})}
  }
  return [...p].join('');
}
/* Scryfall /cards/collection: 75 carte per richiesta, con la stessa coda di sf() */
async function fmPost(ids){
  const w=mzT-Date.now();mzT=Math.max(Date.now(),mzT)+110;if(w>0)await new Promise(z=>setTimeout(z,w));
  try{const r=await fetch('https://api.scryfall.com/cards/collection',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({identifiers:ids})});return r.ok?await r.json():null}catch(e){return null}
}
async function fmLoad(names){
  const miss=[...new Set(names.map(fmK))].filter(k=>!FM.c.has(k)&&!FM.busy.has(k));
  if(!miss.length||Date.now()-FM.fail<60000)return false;
  const full=new Map();names.forEach(n=>{const k=fmK(n);if(!full.has(k))full.set(k,n)});
  miss.forEach(k=>FM.busy.add(k));
  let got=false;
  try{
    for(let i=0;i<miss.length;i+=75){
      const ch=miss.slice(i,i+75);
      let r=await fmPost(ch.map(k=>({name:full.get(k)})));
      if(!r){FM.fail=Date.now();break}
      const put=a=>(a||[]).forEach(j=>{const p=fmPack(j);[fmK(j.name),key(j.name)].forEach(k=>FM.c.set(k,p));got=true});
      put(r&&r.data);
      /* Nomi non trovati per intero: riprovo con la sola prima faccia */
      const nf=ch.filter(k=>!FM.c.has(k));
      if(nf.length){const r2=await fmPost(nf.map(k=>({name:spFront(full.get(k))})));put(r2&&r2.data);
        /* Carte che Scryfall non conosce (es. proxy o nomi sbagliati): non le controllo */
        if(r2)ch.filter(k=>!FM.c.has(k)).forEach(k=>{FM.c.set(k,{ts:Date.now(),n:full.get(k),l:{},g:0,x:0,m:0,tu:0,a:1,cm:0,nf:1});got=true})}
    }
    /* Vecchie risposte senza il campo game_changer: uso l'elenco ufficiale di Scryfall */
    if([...FM.c.values()].some(x=>x.g<0)){
      if(!FM.gc){const s=new Set();let p='/cards/search?q='+encodeURIComponent('is:gamechanger')+'&unique=cards';
        for(let k=0;p&&k<4;k++){const j=await sf(p);if(!j)break;(j.data||[]).forEach(c=>s.add(fmK(c.name)));p=j.has_more&&j.next_page?j.next_page.replace('https://api.scryfall.com',''):''}
        if(s.size)FM.gc=s}
      if(FM.gc)FM.c.forEach((x,k)=>{if(x.g<0){const n=String(x.n).split(' // ')[0].toLowerCase();x.g=FMGCADD.has(n)?1:FMGCREM.has(n)?0:FM.gc.has(fmK(x.n))?1:0}});
    }
  }finally{miss.forEach(k=>FM.busy.delete(k))}
  if(got)fmStore();
  return got;
}

/* Combo a due carte (Commander Spellbook tramite il Worker): servono al bracket */
const fmSig=pool=>pool.map(c=>c.n).sort().join('|');
function fmCombos(d,pool){
  const s=fmSig(pool),c=FM.cb[d.id];
  if(c&&c.s==s)return c;
  if(!SP.w||FM.cbBusy[d.id]==s)return null;
  FM.cbBusy[d.id]=s;
  spWk('/find-my-combos',{main:pool.map(c=>({card:c.n,quantity:c.q||1})),commanders:[]}).then(j=>{
    const r=(j&&j.results&&j.results.included)||[];fmSetCombos(d,pool,r.map(spVar));
  }).catch(()=>{FM.cb[d.id]={s,err:1,two:[]}}).finally(()=>{delete FM.cbBusy[d.id];fmRedraw(d)});
  return null;
}
function fmSetCombos(d,pool,vars){FM.cb[d.id]={s:fmSig(pool),two:vars.filter(v=>v.pcs.length==2&&!v.req.length).map(v=>v.pcs.map(p=>p.n))}}
function fmRedraw(d){
  if(curTab=='mz'&&MZ.dk==d.id&&$('#mzfm')){
    /* Mentre scrivi nel campo non ridisegno tutto, solo il riquadro dei formati */
    if(document.activeElement&&document.activeElement.id=='mzin'){$('#mzfm').innerHTML=fmHtml(d);const t=$('#mzfms');if(t)t.innerHTML=fmShort(d)}else mzRender();
  }
  if(typeof AN!='undefined'&&AN.d===d&&openSh=='shAn')anDraw();
}

/* Controllo di un formato: carte vietate, copie in eccesso, numero di carte */
function fmCheck(pool,f){
  const F=FMS.find(x=>x[0]==f),iss=[];if(!F)return{ok:true,iss,n:0};
  const byN=new Map();pool.forEach(c=>{const k=fmK(c.n);byN.set(k,(byN.get(k)||0)+(c.q||1))});
  const seen=new Set();
  pool.forEach(c=>{
    const k=fmK(c.n);if(seen.has(k))return;seen.add(k);
    const x=FM.c.get(k);if(!x)return;
    const v=x.l[f],q=byN.get(k);
    if(v=='b')iss.push({c,t:'b',m:'bandita'});
    else if(v=='n')iss.push({c,t:'n',m:'non legale'});
    else if(v=='r'&&q>1)iss.push({c,t:'r',m:`ristretta: massimo 1 copia (ne hai ${q})`});
    else if(!x.a&&q>F[3])iss.push({c,t:'q',m:F[3]==1?`solo 1 copia ammessa (ne hai ${q})`:`massimo ${F[3]} copie (ne hai ${q})`});
  });
  return{ok:!iss.length,iss,n:mzQ(pool),min:F[2]};
}
/* Formato suggerito: forma del mazzo (numero di carte, copie singole, leggendari) + legalità */
function fmGuess(pool){
  const n=mzQ(pool),one=pool.every(c=>(c.q||1)==1||(fmInf(c.n)||{}).a),leg=pool.filter(c=>(fmInf(c.n)||{}).cm).length;
  const free=f=>fmCheck(pool,f).ok,cnt=f=>fmCheck(pool,f).iss.reduce((s,i)=>s+(i.t=='b'||i.t=='n'?10:1),0);
  let list,why;
  if(one&&n>=80){list=['paupercommander','commander','brawl'];why=`${n} carte tutte in copia singola${leg?` con ${leg} possibil${leg==1?'e':'i'} comandant${leg==1?'e':'i'}`:''}`}
  else if(one&&n>=50&&leg){list=['standardbrawl','oathbreaker','brawl','commander'];why=`${n} carte in copia singola con un leggendario`}
  else{list=['standard','pioneer','pauper','modern','legacy','vintage'];why=n<55?`${n} carte con copie multiple: è una base da 60`:`${n} carte con copie multiple`}
  /* Pauper solo se tutte le carte sono comuni: lo preferisco se è legale */
  const pref=list.filter(f=>f=='pauper'||f=='paupercommander').find(free);
  const best=pref||list.filter(f=>f!='pauper'&&f!='paupercommander').find(free);
  if(best){const i=list.filter(f=>f!='pauper'&&f!='paupercommander').indexOf(best);
    return{f:best,why:why+(best=='pauper'||best=='paupercommander'?', tutte comuni':i>0&&!FMCMD.has(best)?`, tutte legali in ${FMN[best]} (non nei formati più recenti)`:', tutte legali')}}
  const f=list.filter(f=>f!='pauper'&&f!='paupercommander').reverse().sort((a,b)=>cnt(a)-cnt(b))[0];
  return{f,why:why+', ma qualche carta non è legale'};
}
/* Bracket Commander (aggiornamento del 14/12/2026):
   1 Exhibition e 2 Battlecruiser: niente Game Changers, al massimo un turno extra, niente combo a 2 carte, niente distruzione di terre di massa.
   3 Clash: fino a 3 Game Changers ma nessun Fast Mana permanente. 4 High-Power: fino a 6 (massimo 3 Fast Mana), turni extra e combo ammessi.
   5 Unlimited: senza limiti (unico che ammette la distruzione di terre di massa). */
function fmBracket(pool,cb){
  const L=p=>pool.filter(c=>(fmInf(c.n)||{})[p]),gc=L('g').filter(c=>fmInf(c.n).g==1),x=L('x'),m=L('m'),tu=L('tu');
  const fast=gc.filter(c=>FMFAST.has(String(c.n).split(' // ')[0].toLowerCase()));
  const two=cb&&cb.two?cb.two:null,why=[];let b=2,lo=null;const up=(v,t)=>{b=Math.max(b,v);why.push(t)};
  if(gc.length>6)up(5,`${gc.length} Game Changers (nel bracket 4 al massimo 6)`);
  else if(gc.length>3)up(4,`${gc.length} Game Changers (nel bracket 3 al massimo 3)`);
  else if(gc.length)up(3,`${gc.length} Game Changer${gc.length>1?'s':''} (1-2 non ne ammettono)`);
  if(fast.length>3)up(5,`${fast.length} Fast Mana permanenti (nel bracket 4 al massimo 3)`);
  else if(fast.length)up(4,`Fast Mana permanente (${fast.length}): non ammesso nel bracket 3`);
  if(m.length)up(5,'distruzione di terre di massa (ammessa solo nel bracket 5)');
  if(x.length>1)up(4,`${x.length} carte con turni extra (fino al 3 al massimo una)`);
  else if(x.length)why.push('1 carta con turni extra (va bene fino al 3)');
  if(two&&two.length)up(4,`${two.length} combo a 2 carte (ammesse dal bracket 4)`);
  if(tu.length>=4&&b<3)up(3,`${tu.length} tutor: tanti per un 1-2`);
  if(b==2&&!x.length&&tu.length<=1&&(!two||!two.length))lo=1;
  return{b,lo,gc,x,m,tu,two,why};
}
/* Formato in uso: scelto a mano, altrimenti quello suggerito */
const fmPool=d=>d&&d.k!='w'?spPool(d):[];
function fmState(d){
  const pool=fmPool(d);if(!pool.length)return null;
  const ready=pool.every(c=>FM.c.has(fmK(c.n)));
  if(!ready){fmLoad(pool.map(c=>c.n)).then(g=>{if(g)fmRedraw(d)});return{pool,ready:false}}
  const g=fmGuess(pool),f=d.fmt&&FMN[d.fmt]?d.fmt:g.f,chk=fmCheck(pool,f);
  return{pool,ready:true,g,f,chk};
}
const fmCur=d=>{const s=fmState(d);return s&&s.ready?s.f:d.fmt||''};
/* v3.26.0: commander del mazzo. Vale quello scelto a mano (c.cm); altrimenti, nei formati Commander, lo riconosco da solo
   se una sola carta leggendaria copre l'identità di colore di tutto il mazzo. cand = possibili commander tra cui scegliere */
function fmCmd(d,cs,z){
  if(d.k=='w'||z!=mzZones(d)[0])return{cm:[],cand:[]};
  const set=cs.filter(c=>c.cm);if(set.length)return{cm:set,cand:[]};
  const S=fmState(d);if(!S||!S.ready||!FMCMD.has(S.f))return{cm:[],cand:[]};
  const id=new Set(S.pool.flatMap(c=>[...((fmInf(c.n)||{}).ci||'')])),leg=S.pool.filter(c=>(fmInf(c.n)||{}).cm);
  const full=leg.filter(c=>[...id].every(k=>((fmInf(c.n)||{}).ci||'').includes(k)));
  return full.length==1?{cm:full,auto:1,cand:[]}:{cm:[],cand:full.length?full:leg};
}
/* Badge sulla carta: bandita, ristretta o non legale nel formato in uso */
function fmBadge(d,c,S){
  if(!S||!S.ready)return '';const x=S.chk.iss.find(i=>fmK(i.c.n)==fmK(c.n));if(!x)return '';
  const t={b:'BAN',n:'✕',r:'R',q:'×'}[x.t];
  return `<span class="fmb fm-${x.t}" title="${esc(`${FMN[S.f]}: ${x.m}`)}">${t}</span>`;
}
/* Riassunto di una riga per il riquadro Formato chiuso: formato in uso e bracket */
function fmShort(d){
  const S=fmState(d);if(!S||!S.ready)return '';
  const{pool,f,chk}=S,b=chk.iss.length;let t=`${esc(FMN[f])} ${b?`<i class="ko">✕ ${b}</i>`:'<i class="ok">✓</i>'}`;
  if(f=='commander'||f=='brawl'){const B=fmBracket(pool,FM.cb[d.id]&&FM.cb[d.id].s==fmSig(pool)?FM.cb[d.id]:null);t+=` · bracket ${B.lo?`${B.lo}–${B.b}`:B.b}`}
  return t;
}
function fmHtml(d,full){
  const S=fmState(d);if(!S)return '';
  if(!S.ready)return '<small class="spw">Controllo legalità e formati su Scryfall…</small>';
  const{pool,g,f,chk}=S,n=chk.n;
  const sel=`<select data-fm aria-label="Formato del mazzo"><option value="">Automatico (${esc(FMN[g.f])})</option>${FMS.map(([v,l])=>`<option value="${v}"${v==d.fmt?' selected':''}>${l}</option>`).join('')}</select>`;
  let h=`<div class="fmhd"><b>Formato</b>${sel}</div>`;
  h+=`<small class="spw">Suggerito: <b>${esc(FMN[g.f])}</b> · ${esc(g.why)}.</small>`;
  /* Avvisi del formato in uso */
  if(chk.iss.length)h+=`<div class="fmwarn"><b>⚠ ${chk.iss.length} ${chk.iss.length==1?'carta non va bene':'carte non vanno bene'} in ${esc(FMN[f])}</b>${chk.iss.slice(0,full?40:8).map(i=>`<div>${esc(mzName(d,i.c))} <small>· ${esc(i.m)}</small></div>`).join('')}${chk.iss.length>(full?40:8)?`<small>… e altre ${chk.iss.length-(full?40:8)}</small>`:''}</div>`;
  else h+=`<div class="fmok">✓ Tutte le carte sono legali in ${esc(FMN[f])}.</div>`;
  if(d.k=='m'&&n<chk.min)h+=`<small class="spw">${esc(FMN[f])} chiede ${FMCMD.has(f)?'':'almeno '}${chk.min} carte: qui ce ne sono ${n}.</small>`;
  else if(d.k=='m'&&FMCMD.has(f)&&n>chk.min)h+=`<small class="no">${esc(FMN[f])} chiede ${chk.min} carte esatte: qui ce ne sono ${n}.</small>`;
  /* Legalità negli altri formati, in breve */
  h+=`<div class="fmchips">${FMS.filter(([v])=>!FMCMD.has(v)==!FMCMD.has(f)).map(([v,l])=>{const k=fmCheck(pool,v),b=k.iss.filter(i=>i.t!='q').length;
    return `<span class="fmchip ${b?'ko':'ok'}" title="${b?esc(k.iss.filter(i=>i.t!='q').map(i=>mzName(d,i.c)+': '+i.m).join('\n')):'Tutte legali'}">${esc(l)} ${b?`✕${b}`:'✓'}</span>`}).join('')}</div>`;
  /* Bracket solo per i formati Commander */
  if(f=='commander'||f=='brawl'){
    const cb=fmCombos(d,pool),B=fmBracket(pool,cb);
    h+=`<div class="fmbr"><div class="fmbrn">${B.lo?`${B.lo}–${B.b}`:B.b}</div><div><b>Bracket stimato: ${B.lo?`${BRK[B.lo][0]} o ${BRK[B.b][0]}`:BRK[B.b][0]}</b><small> · ${esc(BRK[B.b][1])}</small>
      ${B.why.length?`<ul>${B.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:'<small class="spw">Nessun Game Changer, niente turni extra, distruzione di terre o combo a 2 carte.</small>'}
      ${B.gc.length?`<div class="fmgc">Game Changers: ${B.gc.map(c=>`<span>${esc(mzName(d,c))}</span>`).join('')}</div>`:''}
      ${full&&B.x.length?`<small class="spw">Turni extra: ${B.x.map(c=>esc(mzName(d,c))).join(', ')}</small>`:''}
      ${full&&B.m.length?`<small class="spw">Terre di massa: ${B.m.map(c=>esc(mzName(d,c))).join(', ')}</small>`:''}
      ${full&&B.tu.length?`<small class="spw">Tutor: ${B.tu.map(c=>esc(mzName(d,c))).join(', ')}</small>`:''}
      ${full&&B.two&&B.two.length?`<small class="spw">Combo a 2 carte: ${B.two.slice(0,8).map(p=>esc(p.join(' + '))).join(' · ')}</small>`:''}
      <small class="spw">${!SP.w?'Combo non controllate (serve il Worker). ':!cb?'Cerco le combo a 2 carte… ':cb.err?'Combo non controllate: il Worker non risponde. ':''}Il cEDH sta nel bracket 5. Regole dell'aggiornamento del 14/12/2026. Stima indicativa, da confermare a voce col gruppo.</small></div></div>`;
  }
  return h;
}
$('#mz').addEventListener('change',e=>{
  const s=e.target.closest&&e.target.closest('select[data-fm]');if(!s)return;
  const d=AN&&AN.d&&openSh=='shAn'?AN.d:mzD()[MZ.dk];if(!d)return;
  if(s.value)d.fmt=s.value;else delete d.fmt;
  mzSave(d);if(openSh=='shAn')anDraw();
});
