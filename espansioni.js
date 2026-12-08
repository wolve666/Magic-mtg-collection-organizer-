/* Libreria Carte - espansioni.js */
/* 6. Espansioni in stile UrzaGatherer: tutti i set (anche a 0%), barre di completamento, sottosezioni
   (principale, Collector, Commander, pedine, promo…) e tasti rapidi + e − per normali e foil. */
const ES={bo:new Set(),sets:null,cards:{},st:null,sub:'m',f:'all',fc:new Set(),fr:new Set(),tab:'p',q:'',ord:'d',own:new Map(),loc:''};
try{ES.loc=localStorage.getItem('libesloc')||'';ES.bo=new Set(JSON.parse(localStorage.getItem('libesbo')||'[]'))}catch(e){}
const ESGRP={core:'p',expansion:'p',masters:'p',draft_innovation:'p',funny:'p',commander:'c'};
const ESLAB={token:'Pedine',promo:'Promo',commander:'Commander',memorabilia:'Memorabilia',minigame:'Minigiochi',box:'Box',masterpiece:'Masterpiece',alchemy:'Alchemy',spellbook:'Spellbook',from_the_vault:'From the Vault',premium_deck:'Premium Deck',duel_deck:'Duel Deck',starter:'Starter',planechase:'Planechase',archenemy:'Archenemy',vanguard:'Vanguard',treasure_chest:'Treasure Chest',arsenal:'Arsenal'};
const esSym=(s,cl)=>`<i class="ss ss-${esc((s.p||s.c).toLowerCase())} ss-fw ${cl||''}"></i>`;
const esX=(num,ps)=>{if(!ps)return false;const s=String(num);return !/^\d+$/.test(s)||parseInt(s,10)>ps};
const esBar=(n,k)=>{const p=k?Math.min(100,Math.round(n/k*100)):0;return `<div class="esbar"><i style="width:${p}%" class="${p>=100?'ok':''}"></i></div>`};
const esPct=(n,k)=>k?Math.min(100,Math.round(n/k*100)):0;

/* Elenco dei set da Scryfall, conservato sul dispositivo per una settimana */
async function esSets(force){
  if(ES.sets&&!force)return ES.sets;
  let c=null;try{c=JSON.parse(localStorage.getItem('libsets2'))}catch(e){}
  if(c&&!force&&Date.now()-c.at<7*864e5){ES.sets=c.s;return ES.sets}
  const r=await sf('/sets');
  if(!r){if(c){ES.sets=c.s;return ES.sets}throw new Error('Non riesco a scaricare le espansioni da Scryfall: controlla la connessione.')}
  ES.sets=r.data.filter(s=>!s.digital).map(s=>({c:s.code.toUpperCase(),n:s.name,t:s.set_type,d:s.released_at||'',k:s.card_count||0,p:s.parent_set_code?s.parent_set_code.toUpperCase():'',ps:s.printed_size||0,bl:s.block||'',bc:s.block_code?s.block_code.toUpperCase():''}));
  try{localStorage.setItem('libsets2',JSON.stringify({at:Date.now(),s:ES.sets}))}catch(e){}
  return ES.sets;
}
/* Carte possedute per set: numeri distinti, copie e foil */
function esOwn(){
  const m=new Map();
  db.cards.forEach(c=>{
    const s=(c.set||'').toUpperCase();if(!s)return;
    let o=m.get(s);if(!o)m.set(s,o={nums:new Map(),q:0,f:0});
    const k=c.num?String(c.num):'~'+key(c.name),e=o.nums.get(k)||{q:0,f:0};
    e.q+=c.qty||0;e.f+=c.foil||0;o.nums.set(k,e);o.q+=c.qty||0;o.f+=c.foil||0;
  });
  return m;
}
const esN=(code,fn)=>{const o=ES.own.get(code);if(!o)return 0;let n=0;o.nums.forEach((e,k)=>{if(e.q>0&&(!fn||fn(k)))n++});return n};

/* Sottosezioni di un set. Principale = carte delle buste normali (campo "booster" di Scryfall);
   Collector = varianti, bundle, buy-a-box, promo pack dello stesso codice. Poi i set collegati,
   compresi quelli di secondo livello (es. Foundations → Commander → Pedine). */
const ESORD={commander:1,token:2,promo:3,memorabilia:8,minigame:9};
const esKids=c=>ES.sets.filter(x=>x.p==c).sort((a,b)=>(ESORD[a.t]||5)-(ESORD[b.t]||5)||a.n.length-b.n.length||a.n.localeCompare(b.n));
const esOwnIn=(code,list)=>{const o=ES.own.get(code);if(!o)return 0;return list.filter(c=>{const e=o.nums.get(String(c.u));return e&&e.q>0}).length};
function esSubs(s){
  const L=ES.cards[s.c],a=[];
  if(L){
    const any=L.some(c=>c.b),m=any?L.filter(c=>c.b):L,x=any?L.filter(c=>!c.b):[];
    a.push({id:'m',lab:s.n,code:s.c,k:m.length,n:esOwnIn(s.c,m),fil:any?c=>c.b:null});
    if(x.length)a.push({id:'x',lab:'Collector e varianti',code:s.c,k:x.length,n:esOwnIn(s.c,x),fil:c=>!c.b});
  }else a.push({id:'m',lab:s.n,code:s.c,k:s.k,n:esN(s.c),fil:null,wait:1});
  esKids(s.c).forEach(k=>{
    a.push({id:k.c,lab:k.n,code:k.c,k:k.k,n:esN(k.c),kid:k});
    esKids(k.c).forEach(g=>a.push({id:g.c,lab:'— '+g.n,code:g.c,k:g.k,n:esN(g.c),kid:g}));
  });
  return a;
}
const esDesc=c=>esKids(c).reduce((n,k)=>n+1+esKids(k.c).length,0);

/* Disegno */
function esShow(fromPop){
  if(!fromPop&&ES.st&&innerWidth<900&&!ES.keep)ES.st=null;
  ES.keep=false;
  if(ES.sets){esRender();return}
  if(ES.st=='*')esMain();
  $('#eslist').innerHTML='<small>Carico le espansioni da Scryfall…</small>';
  esSets().then(esRender).catch(e=>{$('#eslist').innerHTML=`<small class="no">${esc(e.message)}</small>`});
}
function esRender(){
  if(!ES.sets||!$('#eslist'))return;
  ES.own=esOwn();
  if(document.body&&document.body.classList)document.body.classList.toggle('esdet',!!ES.st);
  esList();esMain();
}
function esList(){
  const all=ES.sets,codes=new Set(all.map(s=>s.c)),q=key(ES.q);
  let a=all.filter(s=>!s.p||!codes.has(s.p)).filter(s=>(ES.tab=='a'||(ESGRP[s.t]||'s')==ES.tab)&&(!q||key(s.n).includes(q)||key(s.c)==q));
    const n=s=>esN(s.c);
  a.sort(ES.ord=='n'?(x,y)=>x.n.localeCompare(y.n):ES.ord=='c'?(x,y)=>esPct(n(y),y.k)-esPct(n(x),x.k)||y.d.localeCompare(x.d):(x,y)=>y.d.localeCompare(x.d));
  document.querySelectorAll('#es .estabs button').forEach(b=>b.classList.toggle('on',b.dataset.et==ES.tab));
  const row=s=>esRow(s,n),tq=db.cards.reduce((x,c)=>x+(c.qty||0),0);
  $('#eslist').innerHTML=(q?'':`<button class="esi escoll ${ES.st=='*'?'on':''}" data-st="*"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></svg><span class="esin"><b>Tutta la collezione</b><small>${tq.toLocaleString('it-IT')} carte · ${db.cards.length.toLocaleString('it-IT')} righe</small></span></button>`)+(a.length?(ES.ord=='b'?esBlocks(a,row):a.map(row).join('')):'<small>Nessuna espansione trovata.</small>');
}
/* Vista per blocchi (dati Scryfall): una riga per blocco, chiusa; toccandola si aprono le sue espansioni */
function esBlocks(a,row){
  const g=new Map(),out=[];
  a.forEach(s=>{if(!s.bl){out.push({d:s.d,h:row(s)});return}let b=g.get(s.bl);if(!b){g.set(s.bl,b={n:s.bl,c:s.bc,l:[]});}b.l.push(s)});
  g.forEach(b=>{
    if(b.l.length<2){out.push({d:b.l[0].d,h:row(b.l[0])});return}
    b.l.sort((x,y)=>x.d.localeCompare(y.d));
    const k=b.l.reduce((t,s)=>t+esN(s.c),0),tot=b.l.reduce((t,s)=>t+s.k,0),y1=b.l[0].d.slice(0,4),y2=b.l[b.l.length-1].d.slice(0,4),op=ES.bo.has(b.n),sym=ES.sets.find(x=>x.c==b.c)||b.l[0];
    out.push({d:b.l[b.l.length-1].d,h:`<div class="esblk ${op?'op':''}"><button class="esi esbh ${k?'':'zero'}" data-bk="${esc(b.n)}" aria-expanded="${op}">${esSym(sym,k?'ss-rare ss-grad':'')}<span class="esin"><b>${esc(b.n)}</b><small>Blocco · ${y1}${y2!=y1?'–'+y2:''} · ${b.l.length} espansioni · ${k}/${tot}</small>${esBar(k,tot)}</span><b class="esp">${esPct(k,tot)}%</b><i class="esch" aria-hidden="true">›</i></button>${op?`<div class="esbl">${b.l.map(row).join('')}</div>`:''}</div>`});
  });
  return out.sort((x,y)=>y.d.localeCompare(x.d)).map(x=>x.h).join('');
}
function esRow(s,n){const o=ES.own.get(s.c),k=n(s);
    return `<button class="esi ${s.c==ES.st?'on':''} ${k?'':'zero'}" data-st="${esc(s.c)}">${esSym(s,k?'ss-rare ss-grad':'')}<span class="esin"><b>${esc(s.n)}</b><small>${esc(s.c)} · ${s.d.slice(0,4)} · ${k}/${s.k}${o&&o.f?` · ✦${o.f}`:''}${(d=>d?` · ${d} sottosezioni`:'')(esDesc(s.c))}</small>${esBar(k,s.k)}</span><b class="esp">${esPct(k,s.k)}%</b></button>`}
function esMain(){
  const el=$('#esdet'),col=ES.st=='*';
  if(document.body&&document.body.classList)document.body.classList.toggle('esdet',!!ES.st);
  el.style.display=col?'none':'';$('#escol').style.display=col?'':'none';
  if(col){colAnim=true;renderCol();return}
  const s=ES.st&&ES.sets.find(x=>x.c==ES.st);
  if(!s){el.innerHTML='<div class="mzempty"><h3>Scegli un\'espansione</h3><small>Vedi tutte le sottosezioni, le carte che hai e quelle che mancano, e aggiungi le copie con + e −.</small></div>';return}
  const subs=esSubs(s),sub=subs.find(x=>x.id==ES.sub)||subs[0],L=ES.cards[sub.code];
  if(!ES.cards[s.c]&&sub.code!=s.c)esLoad(s.c).then(()=>{if(ES.st==s.c)esRender()});
  const tot=subs.reduce((a,x)=>a+x.k,0),own=subs.reduce((a,x)=>a+x.n,0);
  let grid='<small>Carico le carte…</small>';
  if(L){
    const o=ES.own.get(sub.code),info=c=>(o&&(o.nums.get(String(c.u))))||{q:0,f:0};
    const cs=L.filter(c=>!sub.fil||sub.fil(c)).filter(c=>(!ES.fc.size||ES.fc.has(c.col))&&(!ES.fr.size||ES.fr.has(c.r))).filter(c=>{const i=info(c);return ES.f=='own'?i.q>0:ES.f=='miss'?!i.q:ES.f=='foil'?i.f>0:true});
    grid=(cs.length?`<small class="escnt">${cs.length} carte</small>`:'')+(cs.length?`<div class="gridc esg">${cs.map(c=>{const i=info(c);
      return `<div class="esc ${i.q?'own':'miss'}"><div class="art">${c.img?`<img src="${esc(c.img)}" loading="lazy" alt="">`:''}${i.q?`<span class="qb">×${i.q}</span>`:''}${i.f?`<span class="fb">✦${i.f}</span>`:''}<div class="qg"><button data-ei="${esc(c.i)}" data-ev="1" aria-label="Aggiungi copia">+</button><button class="fo" data-ei="${esc(c.i)}" data-ef="1" data-ev="1" aria-label="Aggiungi foil">+</button><button data-ei="${esc(c.i)}" data-ev="-1" aria-label="Togli copia">−</button><button class="fo" data-ei="${esc(c.i)}" data-ef="1" data-ev="-1" aria-label="Togli foil">−</button></div></div><div class="esn"><b>#${esc(c.u)}</b> ${esc(c.n)}</div></div>`}).join('')}</div>`:'<small>Nessuna carta con questi filtri.</small>');
  }else esLoad(sub.code).then(()=>{if(ES.st==s.c)esRender()}).catch(e=>{const g=$('#esgrid');if(g)g.innerHTML=`<small class="no">${esc(e.message)}</small>`});
  const lg=ESLOGO[s.c];
  el.innerHTML=`${lg?`<div class="eslogo"><img src="${esc(lg)}" referrerpolicy="no-referrer" alt="${esc(s.n)}" onerror="this.parentNode.remove()"></div>`:''}<div class="mzhd"><button class="ib" data-ea="back" aria-label="Indietro">${MZSVG.back}</button>${esSym(s,'ss-rare ss-grad esbig')}<div class="mzti"><h2>${esc(s.n)}</h2><small>${esc(s.c)} · ${esc(s.d.split('-').reverse().join('/'))} · ${own}/${tot} carte in tutte le sottosezioni</small></div></div>
  <div class="essel"><select id="essub" aria-label="Sottoespansione">${subs.map(x=>`<option value="${esc(x.id)}" ${x.id==sub.id?'selected':''}>${esc(x.lab)} · ${x.n}/${x.k}${x.wait?'':` · ${esPct(x.n,x.k)}%`}</option>`).join('')}</select>${esBar(sub.n,sub.k)}</div>
  <div class="esfil">${esChips(ESCOL,ES.fc,'fc')}${esChips(ESRAR,ES.fr,'fr')}${ES.fc.size||ES.fr.size?'<button class="lnk" data-ea="fx">Azzera colori e rarità</button>':''}</div>
  <div class="mztb">${mzSeg([['all','Tutte'],['own','Possedute'],['miss','Mancanti'],['foil','Foil']],ES.f,'ef2')}${cwSl()}<label class="esloc">Posizione per le nuove carte <input id="esloc" value="${esc(ES.loc)}" placeholder="es. 12" size="6"></label></div>
  <div id="esgrid">${grid}</div>`;
}

/* Colore per i filtri: Terre a parte, due o più colori = Multicolore, nessun colore = Incolore */
function esCol(c){
  const tl=c.type_line||'';if(/\bLand\b/.test(tl.split(' // ')[0]))return 'L';
  const co=c.colors||(c.card_faces&&c.card_faces[0].colors)||[];
  return co.length>1?'M':co.length?co[0]:'C';
}
const ESCOL=[['W','Bianco'],['U','Blu'],['B','Nero'],['R','Rosso'],['G','Verde'],['C','Incolore'],['M','Multicolore'],['L','Terre']];
const ESRAR=[['common','Comune'],['uncommon','Non comune'],['rare','Rara'],['mythic','Mitica']];
const esChips=(a,set,attr)=>`<div class="eschips">${a.map(([v,l])=>`<button data-${attr}="${v}" class="${set.has(v)?'on':''}">${l}</button>`).join('')}</div>`;

/* Carte di un set da Scryfall (tutte le pagine), tenute in memoria finché l'app resta aperta */
async function esLoad(code){
  if(ES.cards[code])return ES.cards[code];
  const out=[],q0='/cards/search?order=set&unique=prints&include_extras=true&include_variations=true&q=';
  let p=q0+encodeURIComponent('e:'+code.toLowerCase()),any=false;
  while(p){
    const r=await sf(p);
    if(!r){if(!out.length&&!any){any=true;p=q0+encodeURIComponent('e:'+code.toLowerCase()+' lang:any');continue}break}
    r.data.forEach(c=>{const im=c.image_uris||(c.card_faces&&c.card_faces[0].image_uris);out.push({i:c.id,n:c.name,u:c.collector_number,b:!!c.booster,col:esCol(c),r:c.rarity,t:cat(c.type_line),img:im?im.small:`https://cards.scryfall.io/small/front/${c.id[0]}/${c.id[1]}/${c.id}.jpg`})});
    p=r.has_more&&r.next_page?r.next_page.replace('https://api.scryfall.com',''):null;
  }
  out.sort((a,b)=>nat(a.u,b.u));
  return ES.cards[code]=out;
}
/* Tasti rapidi: lavorano sulla riga già in collezione (stesso ID o stesso numero); se non c'è la crea con la posizione scelta */
function esStep(code,id,foil,v){
  const c=(ES.cards[code]||[]).find(x=>x.i==id);if(!c)return;
  const rows=db.cards.filter(r=>(r.set||'').toUpperCase()==code&&(r.sid==c.i||String(r.num||'')==c.u));
  if(v>0){
    let r=rows[0];
    if(!r){r={sid:c.i,name:c.n,set:code,num:c.u,qty:0,foil:0,loc:ES.loc};db.cards.push(r);db.info=db.info||{};db.info[c.i]={t:c.t,i:c.img};
      const s=ES.sets.find(x=>x.c==code);if(s){db.sn=db.sn||{};db.sn[code]=s.n}}
    r.qty+=1;if(foil)r.foil=(r.foil||0)+1;
  }else{
    const r=foil?rows.find(x=>(x.foil||0)>0):rows.find(x=>x.qty>(x.foil||0));if(!r)return;
    r.qty-=1;if(foil)r.foil-=1;
    if(r.qty<=0){picked.delete(r);db.cards.splice(db.cards.indexOf(r),1)}
  }
  save();esRender();
}

/* Navigazione ed eventi */
function esOpenCol(){ES.st='*';ES.keep=true;go('es');if(H)H.replaceState({t:'es',st:'*'},'')}
function esOpen(code){
  ES.st=code;ES.sub='m';ES.f='all';
  if(H){const s=H.state||{};s.st?H.replaceState({t:'es',st:code},''):H.pushState({t:'es',st:code},'')}
  esRender();if(innerWidth<900&&window.scrollTo)scrollTo(0,0);
}
if(typeof addEventListener=='function')addEventListener('popstate',e=>{
  const s=e.state||{};if(s.sh)return;
  const st=s.t=='es'?s.st||null:ES.st;
  if(st!==ES.st){ES.st=st;if(curTab=='es')esRender()}
});
$('#es').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.st){esOpen(b.dataset.st);return}
  if(b.dataset.bk){const k=b.dataset.bk;ES.bo.has(k)?ES.bo.delete(k):ES.bo.add(k);try{localStorage.setItem('libesbo',JSON.stringify([...ES.bo]))}catch(_){}esList();return}
  if(b.dataset.et){ES.tab=b.dataset.et;esList();return}
  if(b.dataset.sub){ES.sub=b.dataset.sub;esMain();return}
  if(b.dataset.ef2){ES.f=b.dataset.ef2;esMain();return}
  if(b.dataset.fc||b.dataset.fr){const S=b.dataset.fc?ES.fc:ES.fr,v=b.dataset.fc||b.dataset.fr;S.has(v)?S.delete(v):S.add(v);esMain();return}
  if(b.dataset.ea=='fx'){ES.fc.clear();ES.fr.clear();esMain();return}
  if(b.dataset.ei){const sub=esSubs(ES.sets.find(x=>x.c==ES.st)).find(x=>x.id==ES.sub);if(sub)esStep(sub.code,b.dataset.ei,!!b.dataset.ef,+b.dataset.ev);return}
  if(b.dataset.ea=='back'){if(H&&H.state&&H.state.st)H.back();else{ES.st=null;esRender()}return}
  if(b.id=='esref'){ES.sets=null;$('#eslist').innerHTML='<small>Aggiorno l\'elenco…</small>';esSets(true).then(esRender).catch(x=>alert(x.message))}
});
$('#esq').addEventListener('input',e=>{ES.q=e.target.value;esList()});
$('#esord').addEventListener('change',e=>{ES.ord=e.target.value;esList()});
$('#es').addEventListener('change',e=>{if(e.target.id=='essub'){ES.sub=e.target.value;esMain();return}if(e.target.id=='esloc'){ES.loc=e.target.value=posNorm(e.target.value);try{localStorage.setItem('libesloc',ES.loc)}catch(_){}}});
