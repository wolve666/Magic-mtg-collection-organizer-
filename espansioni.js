/* Libreria Carte - espansioni.js */
/* 6. Espansioni in stile UrzaGatherer: tutti i set (anche a 0%), barre di completamento, sottosezioni
   (principale, Collector, Commander, pedine, promo…) e tasti rapidi + e − per normali e foil. */
const ES={sets:null,cards:{},st:null,sub:'m',f:'all',tab:'p',q:'',ord:'d',own:new Map(),loc:''};
try{ES.loc=localStorage.getItem('libesloc')||''}catch(e){}
const ESGRP={core:'p',expansion:'p',masters:'p',draft_innovation:'p',funny:'p',commander:'c'};
const ESLAB={token:'Pedine',promo:'Promo',commander:'Commander',memorabilia:'Memorabilia',minigame:'Minigiochi',box:'Box',masterpiece:'Masterpiece',alchemy:'Alchemy',spellbook:'Spellbook',from_the_vault:'From the Vault',premium_deck:'Premium Deck',duel_deck:'Duel Deck',starter:'Starter',planechase:'Planechase',archenemy:'Archenemy',vanguard:'Vanguard',treasure_chest:'Treasure Chest',arsenal:'Arsenal'};
const esSym=(s,cl)=>`<i class="ss ss-${esc((s.p||s.c).toLowerCase())} ss-fw ${cl||''}"></i>`;
const esX=(num,ps)=>{if(!ps)return false;const s=String(num);return !/^\d+$/.test(s)||parseInt(s,10)>ps};
const esBar=(n,k)=>{const p=k?Math.min(100,Math.round(n/k*100)):0;return `<div class="esbar"><i style="width:${p}%" class="${p>=100?'ok':''}"></i></div>`};
const esPct=(n,k)=>k?Math.min(100,Math.round(n/k*100)):0;

/* Elenco dei set da Scryfall, conservato sul dispositivo per una settimana */
async function esSets(force){
  if(ES.sets&&!force)return ES.sets;
  let c=null;try{c=JSON.parse(localStorage.getItem('libsets'))}catch(e){}
  if(c&&!force&&Date.now()-c.at<7*864e5){ES.sets=c.s;return ES.sets}
  const r=await sf('/sets');
  if(!r){if(c){ES.sets=c.s;return ES.sets}throw new Error('Non riesco a scaricare le espansioni da Scryfall: controlla la connessione.')}
  ES.sets=r.data.filter(s=>!s.digital).map(s=>({c:s.code.toUpperCase(),n:s.name,t:s.set_type,d:s.released_at||'',k:s.card_count||0,p:s.parent_set_code?s.parent_set_code.toUpperCase():'',ps:s.printed_size||0}));
  try{localStorage.setItem('libsets',JSON.stringify({at:Date.now(),s:ES.sets}))}catch(e){}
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

/* Sottosezioni di un set: principale e Collector dallo stesso codice (numeri oltre la numerazione stampata), poi i set figli */
function esSubs(s){
  const kids=ES.sets.filter(x=>x.p==s.c).sort((a,b)=>a.d.localeCompare(b.d)||a.n.localeCompare(b.n));
  const L=ES.cards[s.c],a=[];
  const mk=L?L.filter(c=>!esX(c.u,s.ps)).length:(s.ps||s.k),xk=L?L.length-mk:(s.ps?Math.max(0,s.k-s.ps):0);
  a.push({id:'m',lab:'Principale',code:s.c,k:mk,n:esN(s.c,k=>k[0]=='~'||!esX(k,s.ps)),fil:c=>!esX(c.u,s.ps)});
  if(xk>0)a.push({id:'x',lab:'Collector',code:s.c,k:xk,n:esN(s.c,k=>k[0]!='~'&&esX(k,s.ps)),fil:c=>esX(c.u,s.ps)});
  const cnt={};kids.forEach(k=>{cnt[k.t]=(cnt[k.t]||0)+1});
  kids.forEach(k=>{
    const strip=k.n.replace(s.n,'').replace(/^[\s:–-]+/,'').trim();
    const lab=ESLAB[k.t]?ESLAB[k.t]+(cnt[k.t]>1&&strip?' · '+strip:''):(strip||k.n);
    a.push({id:k.c,lab,code:k.c,k:k.k,n:esN(k.c),kid:k});
  });
  return a;
}

/* Disegno */
function esShow(fromPop){
  if(!fromPop&&ES.st&&innerWidth<900)ES.st=null;
  if(ES.sets){esRender();return}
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
  const kids={};all.forEach(s=>{if(s.p)kids[s.p]=(kids[s.p]||0)+1});
  const n=s=>esN(s.c);
  a.sort(ES.ord=='n'?(x,y)=>x.n.localeCompare(y.n):ES.ord=='c'?(x,y)=>esPct(n(y),y.k)-esPct(n(x),x.k)||y.d.localeCompare(x.d):(x,y)=>y.d.localeCompare(x.d));
  document.querySelectorAll('#es .estabs button').forEach(b=>b.classList.toggle('on',b.dataset.et==ES.tab));
  $('#eslist').innerHTML=a.length?a.map(s=>{const o=ES.own.get(s.c),k=n(s);
    return `<button class="esi ${s.c==ES.st?'on':''} ${k?'':'zero'}" data-st="${esc(s.c)}">${esSym(s,k?'ss-rare ss-grad':'')}<span class="esin"><b>${esc(s.n)}</b><small>${esc(s.c)} · ${s.d.slice(0,4)} · ${k}/${s.k}${o&&o.f?` · ✦${o.f}`:''}${kids[s.c]?` · ${kids[s.c]} sottosezioni`:''}</small>${esBar(k,s.k)}</span><b class="esp">${esPct(k,s.k)}%</b></button>`}).join('')
    :'<small>Nessuna espansione trovata.</small>';
}
function esMain(){
  const el=$('#esmain'),s=ES.st&&ES.sets.find(x=>x.c==ES.st);
  if(!s){el.innerHTML='<div class="mzempty"><h3>Scegli un\'espansione</h3><small>Vedi tutte le sottosezioni, le carte che hai e quelle che mancano, e aggiungi le copie con + e −.</small></div>';return}
  const subs=esSubs(s),sub=subs.find(x=>x.id==ES.sub)||subs[0],L=ES.cards[sub.code];
  const tot=subs.reduce((a,x)=>a+x.k,0),own=subs.reduce((a,x)=>a+x.n,0);
  let grid='<small>Carico le carte…</small>';
  if(L){
    const o=ES.own.get(sub.code),info=c=>(o&&(o.nums.get(String(c.u))))||{q:0,f:0};
    const cs=L.filter(c=>!sub.fil||sub.fil(c)).filter(c=>{const i=info(c);return ES.f=='own'?i.q>0:ES.f=='miss'?!i.q:ES.f=='foil'?i.f>0:true});
    grid=cs.length?`<div class="gridc esg">${cs.map(c=>{const i=info(c);
      return `<div class="esc ${i.q?'own':'miss'}"><div class="art">${c.img?`<img src="${esc(c.img)}" loading="lazy" alt="">`:''}${i.q?`<span class="qb">×${i.q}</span>`:''}${i.f?`<span class="fb">✦${i.f}</span>`:''}<div class="qg"><button data-ei="${esc(c.i)}" data-ev="1" aria-label="Aggiungi copia">+</button><button class="fo" data-ei="${esc(c.i)}" data-ef="1" data-ev="1" aria-label="Aggiungi foil">+</button><button data-ei="${esc(c.i)}" data-ev="-1" aria-label="Togli copia">−</button><button class="fo" data-ei="${esc(c.i)}" data-ef="1" data-ev="-1" aria-label="Togli foil">−</button></div></div><div class="esn"><b>#${esc(c.u)}</b> ${esc(c.n)}</div></div>`}).join('')}</div>`:'<small>Nessuna carta con questo filtro.</small>';
  }else esLoad(sub.code).then(()=>{if(ES.st==s.c)esRender()}).catch(e=>{const g=$('#esgrid');if(g)g.innerHTML=`<small class="no">${esc(e.message)}</small>`});
  el.innerHTML=`<div class="mzhd"><button class="ib" data-ea="back" aria-label="Indietro">${MZSVG.back}</button>${esSym(s,'ss-rare ss-grad esbig')}<div class="mzti"><h2>${esc(s.n)}</h2><small>${esc(s.c)} · ${esc(s.d.split('-').reverse().join('/'))} · ${own}/${tot} carte in tutte le sottosezioni</small></div></div>
  <div class="essubs">${subs.map(x=>`<button class="est ${x.id==sub.id?'on':''}" data-sub="${esc(x.id)}"><span>${x.kid?esSym(x.kid):esSym(s)} ${esc(x.lab)}</span><small>${x.n}/${x.k} · ${esPct(x.n,x.k)}%</small>${esBar(x.n,x.k)}</button>`).join('')}</div>
  <div class="mztb">${mzSeg([['all','Tutte'],['own','Possedute'],['miss','Mancanti'],['foil','Foil']],ES.f,'ef2')}<label class="esloc">Posizione per le nuove carte <input id="esloc" value="${esc(ES.loc)}" placeholder="es. 12" size="6"></label></div>
  <div id="esgrid">${grid}</div>`;
}

/* Carte di un set da Scryfall (tutte le pagine), tenute in memoria finché l'app resta aperta */
async function esLoad(code){
  if(ES.cards[code])return ES.cards[code];
  const out=[];let p='/cards/search?order=set&unique=prints&include_extras=true&include_variations=true&q='+encodeURIComponent('e:'+code.toLowerCase());
  while(p){
    const r=await sf(p);if(!r){if(out.length)break;ES.cards[code]=[];return[]}
    r.data.forEach(c=>{const im=c.image_uris||(c.card_faces&&c.card_faces[0].image_uris);out.push({i:c.id,n:c.name,u:c.collector_number,t:cat(c.type_line),img:im?im.small:`https://cards.scryfall.io/small/front/${c.id[0]}/${c.id[1]}/${c.id}.jpg`})});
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
  if(b.dataset.et){ES.tab=b.dataset.et;esList();return}
  if(b.dataset.sub){ES.sub=b.dataset.sub;esMain();return}
  if(b.dataset.ef2){ES.f=b.dataset.ef2;esMain();return}
  if(b.dataset.ei){const sub=esSubs(ES.sets.find(x=>x.c==ES.st)).find(x=>x.id==ES.sub);if(sub)esStep(sub.code,b.dataset.ei,!!b.dataset.ef,+b.dataset.ev);return}
  if(b.dataset.ea=='back'){if(H&&H.state&&H.state.st)H.back();else{ES.st=null;esRender()}return}
  if(b.id=='esref'){ES.sets=null;$('#eslist').innerHTML='<small>Aggiorno l\'elenco…</small>';esSets(true).then(esRender).catch(x=>alert(x.message))}
});
$('#esq').addEventListener('input',e=>{ES.q=e.target.value;esList()});
$('#esord').addEventListener('change',e=>{ES.ord=e.target.value;esList()});
$('#es').addEventListener('change',e=>{if(e.target.id=='esloc'){ES.loc=e.target.value.trim();try{localStorage.setItem('libesloc',ES.loc)}catch(_){}}});
