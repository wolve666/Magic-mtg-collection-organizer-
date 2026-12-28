/* v3.20.0 (v3.20.1 mazzi più affidabili): sezione Prezzi (separata dal resto, si carica solo quando la apri).
   Prezzi Cardmarket in euro presi da Scryfall (aggiornati una volta al giorno), copia locale valida 24 ore.
   Tre viste: Collezione (valore totale e carte più preziose), Mazzi (valore e costo di quello che manca), Carta (tutte le stampe). */
const PZ={v:'col',dk:null,busy:false,msg:'',c:null,q:'',res:null};
const PZK='libprz',PZTTL=864e5;
/* v3.28.0: la copia dei prezzi sta in IndexedDB. In localStorage (circa 5 MB) una collezione grande non ci stava:
   metà prezzi veniva buttata a ogni salvataggio e riscaricata all'apertura successiva. */
PZ.c={};
const pzLoad=()=>PZ.c;
const pzReady=(async()=>{
  let o=null;await dbReady;
  try{if(IDB.db)o=await idbGet('prz')}catch(e){}
  if(!o){try{o=JSON.parse(localStorage.getItem(PZK))}catch(e){}}
  if(o&&typeof o=='object')PZ.c=Object.assign(o,PZ.c);
  if(IDB.db)try{await idbPut('prz',PZ.c);localStorage.removeItem(PZK)}catch(e){}
})();
function pzStore(){if(IDB.db)return idbPut('prz',PZ.c).catch(()=>{});try{localStorage.setItem(PZK,JSON.stringify(PZ.c))}catch(e){}}
const pzE=v=>v==null||isNaN(v)?'–':(+v).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
/* Stessa coda di sf() in mazzi.js: Scryfall accetta 2 ricerche o elenchi al secondo e, se si esagera, blocca tutto per 30 secondi */
async function pzF(u,o){
  for(let t=0;t<4;t++){
    await sfWait(u);
    try{const r=await fetch('https://api.scryfall.com'+u,o);if(r.ok)return await r.json();if(r.status!=429&&r.status<500)return null;
      await sfBack(r,t)}
    catch(e){await new Promise(z=>setTimeout(z,800*(t+1)))}
  }
  return null;
}
/* Una carta di Scryfall -> voce della copia locale */
function pzRec(x){const p=x.prices||{},f=+p.eur||null,g=+p.eur_foil||null;
  return{e:f,f:g,u:(x.purchase_uris||{}).cardmarket||'',n:x.name,s:(x.set||'').toUpperCase(),k:x.collector_number,t:Date.now()}}
function pzPut(x){const C=pzLoad(),r=pzRec(x),n=x.name.toLowerCase();C[x.id]=r;C['S|'+r.s+'|'+r.k]=r;
  /* per nome vale la prima stampa trovata, ma se è vecchia va sostituita (prima restava scaduta e si riscaricava sempre) */
  [n,n.split(' // ')[0]].forEach(k=>{const o=C['N|'+k];if(!o||o.x||r.t-(o.t||0)>PZTTL/4||(o.s==r.s&&o.k==r.k))C['N|'+k]=r});return r}
/* Chiavi delle carte della collezione e dei mazzi */
const pzKc=c=>c.sid||(c.num?'S|'+String(c.set||'').toUpperCase()+'|'+c.num:'N|'+String(c.name||'').toLowerCase());
const pzKd=c=>c.i||'N|'+String(c.n||'').toLowerCase();
function pzIdOf(k){if(!k.includes('|'))return{id:k};const p=k.split('|');return p[0]=='S'?{set:p[1].toLowerCase(),collector_number:p[2]}:{name:p[1]}}
/* Scarica i prezzi mancanti o vecchi, 75 carte per richiesta, senza ridisegnare la pagina a ogni passo.
   Scryfall cambia i prezzi una volta al giorno: anche "Aggiorna prezzi" salta quelli presi da meno di 6 ore. */
const pzOn=()=>curTab=='prz'&&(PZ.v=='col'||PZ.v=='mz');
function pzProg(t){PZ.msg=t;const e=$('#pzmsg');if(e&&pzOn())e.textContent=t}
async function pzFetch(keys,force){
  const C=pzLoad(),now=Date.now(),need=[...new Set(keys)].filter(k=>k&&(!C[k]||now-(C[k].t||0)>(force?PZTTL/4:PZTTL)));
  if(!need.length){PZ.msg=force?'I prezzi sono già aggiornati.':'';return 0}
  PZ.busy=true;let miss=0,stop=false,vis=Date.now();const nuovi=need.some(k=>!C[k]);
  try{for(let i=0;i<need.length;i+=75){
    pzProg(`Aggiorno i prezzi… ${Math.min(i+75,need.length)}/${need.length}`);
    const part=need.slice(i,i+75),j=await pzF('/cards/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifiers:part.map(pzIdOf)})});
    if(!j||!j.data){stop=true;break}
    j.data.forEach(pzPut);
    /* carta che Scryfall non trova: lo ricordo, così non la richiede a ogni apertura */
    part.forEach(k=>{const r=C[k];if(r&&r.t>=now)return;if(r&&!r.x)r.t=Date.now();else C[k]={e:null,f:null,u:'',t:Date.now(),x:1}});
    miss+=(j.not_found||[]).length;
    if(i%750==675)pzStore();
    if(nuovi&&pzOn()&&Date.now()-vis>5000){vis=Date.now();pzRender()}
  }}finally{await pzStore();PZ.busy=false}
  PZ.msg=stop?'Scryfall non risponde: i prezzi già scaricati sono salvati, il resto alla prossima apertura.':miss?`${miss} carte senza prezzo su Scryfall.`:'';return need.length;
}
const pzP=(k,foil)=>{const r=pzLoad()[k];if(!r)return null;return foil?(r.f??r.e):(r.e??r.f)};
const pzLink=k=>{const r=pzLoad()[k];return r&&r.u?`<a class="pzcm" href="${esc(r.u)}" target="_blank" rel="noopener">Cardmarket</a>`:''};
function pzAge(keys){const C=pzLoad();let t=0;keys.forEach(k=>{if(C[k]&&C[k].t>t)t=C[k].t});return t?new Date(t).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):''}

/* ---------- Disegno ---------- */
function pzRender(){
  const el=$('#przx');if(!el)return;
  const tabs=`<div class="pzbar">${PZ.dk?'<button class="pzback" data-pz="back" aria-label="Indietro">‹</button>':''}<div class="seg">${[['col','Collezione'],['mz','Mazzi'],['carta','Carta'],['neg','Negozio']].map(([k,n])=>`<button data-pv="${k}" class="${PZ.v==k?'on':''}">${n}</button>`).join('')}</div></div>`;
  const m=PZ.v=='carta'?PZ.cm:PZ.v=='neg'?'':PZ.msg,msg=`<div class="pzmsg" id="pzmsg">${esc(m||'')}</div>`;
  el.innerHTML=tabs+msg+(PZ.v=='col'?pzCol():PZ.v=='mz'?(PZ.dk?pzDeck():pzDecks()):PZ.v=='neg'?ngView():pzCarta());
}
function pzRow(nm,sub,q,u,tot,k){
  return `<div class="pzr"><div class="pzn"><b>${esc(nm)}</b><small>${esc(sub)}</small></div><div class="pzv">${q>1?`<small>${q} × ${pzE(u)}</small>`:''}<b>${pzE(tot)}</b>${pzLink(k)}</div></div>`;
}
function pzCol(){
  const cs=db.cards||[];if(!cs.length)return '<p class="pzempty">La collezione è vuota.</p>';
  let tot=0,n=0,no=0;const rows=[];
  cs.forEach(c=>{const k=pzKc(c),p=pzP(k,c.foil),q=c.qty||1;if(p==null){no+=q;return}tot+=p*q;n+=q;rows.push({c,k,p,q,t:p*q})});
  rows.sort((a,b)=>b.p-a.p);
  const ag=pzAge(cs.map(pzKc));
  return `<div class="pztot"><small>Valore della collezione</small><b>${pzE(tot)}</b><small>${n.toLocaleString('it-IT')} carte con prezzo${no?` · ${no.toLocaleString('it-IT')} senza`:''}${ag?` · aggiornato ${ag}`:''}</small>
    <button class="p" data-pz="upd" ${PZ.busy?'disabled':''}>Aggiorna prezzi</button></div>
    <h3 class="pzh">Le più preziose</h3>${rows.slice(0,50).map(r=>pzRow(r.c.name,`${r.c.set||''} ${r.c.num||''}${r.c.foil?' · foil':''}${r.c.loc?' · '+r.c.loc:''}`,r.q,r.p,r.t,r.k)).join('')||'<p class="pzempty">Tocca "Aggiorna prezzi".</p>'}`;
}
const pzOwn=()=>{const s=new Set();(db.cards||[]).forEach(c=>s.add(String(c.name||'').toLowerCase()));return s};
function pzDeckVal(d,z){let t=0,no=0;(d.cards||[]).filter(c=>!z||c.z==z).forEach(c=>{const q=c.q||1,p=pzP(pzKd(c));if(p==null)no+=q;else t+=p*q});return{t,no}}
function pzDecks(){
  const D=Object.values(mzD()).filter(d=>d&&Array.isArray(d.cards));if(!D.length)return '<p class="pzempty">Nessun mazzo.</p>';
  D.sort((a,b)=>String(a.n).localeCompare(String(b.n)));
  return `<div class="pzh2">Valore della Lista di ogni mazzo (la Wishlist separata). Tocca un mazzo per il dettaglio.
    <button class="p" data-pz="upd" ${PZ.busy?'disabled':''}>Aggiorna prezzi</button></div>`+D.map(d=>{
    const main=d.cards.some(c=>c.z=='l')?'l':d.cards.some(c=>c.z=='w')?'w':'b',l=pzDeckVal(d,main),w=main=='w'?{t:0}:pzDeckVal(d,'w'),k={b:'Bozza',m:'Mazzo',w:'Wishlist'}[d.k]||'';
    const nc=d.cards.filter(c=>c.z==main).reduce((a,c)=>a+(c.q||1),0),wait=PZ.busy&&!l.t&&nc;
    return `<button class="pzd" data-pd="${esc(d.id)}"><span><b>${esc(d.n)}</b><small>${k}${main!='l'&&nc?` · ${ZN[main]}`:''}${w.t?` · Wishlist ${pzE(w.t)}`:''}${l.no?` · ${l.no} senza prezzo`:''}</small></span><b>${wait?'<i class="pzspin"></i>':pzE(l.t)}</b></button>`}).join('');
}
function pzDeck(){
  const d=mzD()[PZ.dk];if(!d){PZ.dk=null;return pzDecks()}
  const own=pzOwn(),zs=['l','w','b'].filter(z=>d.cards.some(c=>c.z==z));
  let miss=0,missN=0;d.cards.filter(c=>c.z!='b'&&!own.has(String(c.n||'').toLowerCase())).forEach(c=>{const p=pzP(pzKd(c));if(p!=null){miss+=p*c.q;missN+=c.q}});
  return `<div class="pztot"><small>${esc(d.n)}</small><b>${pzE(pzDeckVal(d,zs.includes('l')?'l':zs[0]).t)}</b>
    <small>${missN?`${missN==1?'Ti manca 1 carta':`Ti mancano ${missN} carte`}: circa ${pzE(miss)}`:'Hai già tutte le carte'}</small>
    <button class="p" data-pz="upd" ${PZ.busy?'disabled':''}>Aggiorna prezzi</button></div>`+
    zs.map(z=>{const cs=d.cards.filter(c=>c.z==z).map(c=>({c,k:pzKd(c),p:pzP(pzKd(c))})).sort((a,b)=>(b.p||0)-(a.p||0));
      return `<h3 class="pzh">${ZN[z]||z} · ${pzE(pzDeckVal(d,z).t)}</h3>`+cs.map(r=>pzRow(r.c.it||r.c.n,`${r.c.s||''} ${r.c.u||''}${own.has(String(r.c.n||'').toLowerCase())?' · ce l\'hai':''}`,r.c.q,r.p,r.p==null?null:r.p*r.c.q,r.k)).join('')}).join('');
}
function pzCarta(){
  const r=PZ.res;
  return `<div class="row pzs"><input id="pzq" placeholder="Nome della carta, in italiano o in inglese" value="${esc(PZ.q)}" enterkeyhint="search"><button class="p" data-pz="find" ${PZ.cb?'disabled':''}>Cerca</button></div>`+
    (!r?'<p class="pzempty">Vedi il prezzo di ogni stampa, dalla più economica.</p>':!r.length?'<p class="pzempty">Nessuna stampa con prezzo.</p>':
    `<h3 class="pzh">${esc(r[0].name)} · ${r.length} stampe</h3>`+r.map((x,i)=>{const p=x.prices||{},u=(x.purchase_uris||{}).cardmarket;
      return `<div class="pzr${i==0&&(+p.eur||+p.eur_foil)?' pzbest':''}"><div class="pzn"><b>${esc(x.set_name)}</b><small>${esc(x.set.toUpperCase())} ${esc(x.collector_number)}${i==0?' · la più economica':''}</small></div>
        <div class="pzv"><b>${pzE(+p.eur||null)}</b><small>foil ${pzE(+p.eur_foil||null)}</small>${u?`<a class="pzcm" href="${esc(u)}" target="_blank" rel="noopener">Cardmarket</a>`:''}</div></div>`}).join(''));
}
async function pzFind(){
  const q=($('#pzq')||{}).value||'';PZ.q=q.trim();if(!PZ.q)return;
  PZ.cb=true;PZ.cm='Cerco la carta…';pzRender();
  let x=null;try{const r=typeof mzResolve=='function'?await mzResolve(PZ.q):null;if(r)x=await pzF('/cards/'+r.card.i)}catch(e){}
  if(!x){PZ.cb=false;PZ.cm='Carta non trovata.';PZ.res=null;pzRender();return}
  const all=[];let u='/cards/search?unique=prints&order=eur&dir=asc&q='+encodeURIComponent('oracleid:'+x.oracle_id+' (eur>0 OR eurfoil>0)');
  for(let i=0;u&&i<5;i++){const j=await pzF(u.replace('https://api.scryfall.com',''));if(!j)break;all.push(...j.data);u=j.has_more?j.next_page:null}
  await pzReady;all.forEach(pzPut);pzStore();
  const v=y=>+(y.prices||{}).eur||+(y.prices||{}).eur_foil||1e9;all.sort((a,b)=>v(a)-v(b));
  PZ.res=all;PZ.cb=false;PZ.cm='';pzRender();
}
/* v3.20.1: se un aggiornamento è già in corso (es. la Collezione appena aperta) la richiesta dei Mazzi aspetta il suo turno invece di perdersi */
async function pzUpd(force){
  await pzReady;
  if(PZ.busy){PZ.pend={force:PZ.pend&&PZ.pend.force||force};return}
  const keys=PZ.v=='col'?(db.cards||[]).map(pzKc):PZ.dk&&mzD()[PZ.dk]?mzD()[PZ.dk].cards.map(pzKd):Object.values(mzD()).flatMap(d=>(d&&d.cards||[]).map(pzKd));
  await pzFetch(keys,force);if(pzOn())pzRender();
  if(PZ.pend){const f=PZ.pend.force;PZ.pend=null;if(curTab=='prz'&&PZ.v!='carta'&&PZ.v!='neg')return pzUpd(f)}
}
function pzNav(push){if(!H)return;const s={t:'prz',v:PZ.v,dk:PZ.dk};push?H.pushState(s,''):H.replaceState(s,'')}
function przShow(){pzRender();if(PZ.v!='carta'&&PZ.v!='neg')pzUpd(false)}

$('#prz').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.pv){PZ.v=b.dataset.pv;PZ.dk=null;PZ.msg='';pzNav(false);przShow();return}
  if(b.dataset.pd){PZ.dk=b.dataset.pd;pzNav(true);pzRender();pzUpd(false);return}
  const a=b.dataset.pz;
  if(a=='back'){if(H&&H.state&&H.state.dk)H.back();else{PZ.dk=null;pzRender()}return}
  if(a=='upd')pzUpd(true);
  if(a=='find')pzFind();
});
$('#prz').addEventListener('keydown',e=>{if(e.target.id=='pzq'&&e.key=='Enter'){e.preventDefault();pzFind()}});
if(typeof addEventListener=='function')addEventListener('popstate',e=>{
  const s=e.state||{};if(s.sh||s.t!='prz')return;
  const v=s.v||'col',dk=s.dk||null;
  if(v!==PZ.v||dk!==PZ.dk){PZ.v=v;PZ.dk=dk;if(curTab=='prz')pzRender()}
});
