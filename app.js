/* Libreria Carte - app.js */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const key=n=>String(n).trim().toLowerCase();
const nat=(a,b)=>String(a).localeCompare(String(b),undefined,{numeric:true});
let db={cards:[]},deck=[],sel=-1,cache={};
function warn(m){const b=$('#errb');if(b){b.textContent=m+' - tocca per chiudere';b.style.display='block'}}
/* Archivio locale: IndexedDB (spazioso, salva in background), con passaggio automatico dai dati in localStorage */
const IDB={db:null};
function idbOpen(){return new Promise((ok,ko)=>{if(typeof indexedDB=='undefined')return ko(new Error('IndexedDB assente'));const r=indexedDB.open('libreria',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})}
function idbGet(k){return new Promise((ok,ko)=>{const q=IDB.db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)})}
function idbPut(k,v){return new Promise((ok,ko)=>{const tx=IDB.db.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>ok();tx.onerror=()=>ko(tx.error);tx.onabort=()=>ko(tx.error)})}
const dbReady=(async()=>{
  try{
    IDB.db=await idbOpen();
    let v=await idbGet('lib');
    if(!v){const old=localStorage.getItem('lib');if(old){await idbPut('lib',old);v=old}}  /* una volta sola: la vecchia copia resta come riserva */
    if(v){const d=typeof v=='string'?JSON.parse(v):v;if(d&&d.cards)db=d}
  }catch(e){IDB.db=null;try{db=JSON.parse(localStorage.getItem('lib'))||db}catch(_){}}
  try{if(typeof navigator!='undefined'&&navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
})();
let pst=null;
function persistNow(){
  pst=null;const s=JSON.stringify(db);
  if(IDB.db)idbPut('lib',s).catch(()=>warn('Non riesco a salvare sul dispositivo: le ultime modifiche restano solo nel cloud, se collegato'));
  else{try{localStorage.setItem('lib',s)}catch(e){warn('Memoria del browser piena: le ultime modifiche NON sono salvate su questo dispositivo')}}
}
const persist=()=>{clearTimeout(pst);pst=setTimeout(persistNow,400)};
if(typeof addEventListener=='function'){
  addEventListener('pagehide',()=>{if(pst){clearTimeout(pst);persistNow()}});
  addEventListener('visibilitychange',()=>{if(document.visibilityState=='hidden'&&pst){clearTimeout(pst);persistNow()}});
}
const save=()=>{db.updatedAt=Date.now();persist();autoUp()};
/* Grandezza delle carte nelle viste a griglia (un solo valore per tutta l'app) */
const cwv=()=>{try{return +localStorage.getItem('libcw')||104}catch(e){return 104}};
const cwSl=()=>`<label class="cwl" title="Grandezza delle carte"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="7" y="4" width="10" height="16" rx="2"/></svg><input type="range" class="cwr" min="80" max="300" step="10" value="${cwv()}" aria-label="Grandezza delle carte"></label>`;
const CI={Creatura:'creature',Planeswalker:'planeswalker',Terra:'land',Istantaneo:'instant',Stregoneria:'sorcery',Artefatto:'artifact',Incantesimo:'enchantment'};
const cti=k=>CI[k]?`<i class="ms ms-${CI[k]}"></i>`:'';
const owned=n=>{const k=key(n),f=key(n.split(' // ')[0]);return db.cards.filter(c=>{const x=key(c.name);return x===k||x===f})};
const sameEd=(c,w)=>(c.set||'').toUpperCase()==w.set&&(!w.num||String(c.num)==w.num);
const hit=d=>{const all=owned(d.name);if(!d.set)return{rows:all,alt:false};const ex=all.filter(c=>sameEd(c,d));return ex.length?{rows:ex,alt:false}:{rows:all,alt:all.length>0}};
const L=d=>[...new Set(hit(d).rows.map(c=>c.loc||'?'))].sort(nat);
const locs=n=>[...new Set(owned(n).map(c=>c.loc||'?'))].sort(nat);

/* Schede */
let curTab='home';
const H=typeof history!='undefined'&&history.pushState?history:null;
function go(t,fromPop){
  if(t=='col'&&typeof esOpenCol=='function')return esOpenCol();
  if(t!='scn'&&typeof scStop=='function')scStop(true);
  if(!fromPop&&t!==curTab&&H)H.pushState({t},'');
  curTab=t;
  if(document.body&&document.body.dataset)document.body.dataset.tab=t;
  if(typeof hdSet=='function')hdSet(t);
  document.querySelectorAll('nav button[data-t]').forEach(b=>{const on=b.dataset.t==t;if(on&&!b.classList.contains('on')&&typeof navAnim=='function')navAnim(b);b.classList.toggle('on',on)});
  document.querySelectorAll('section').forEach(e=>e.classList.toggle('on',e.id==t));
  {const s=$('#'+t);if(s){['in','sw-r','sw-l'].forEach(c=>s.classList.remove(c));void s.offsetWidth;s.classList.add(swipeDir?'sw-'+swipeDir:'in')}swipeDir=null}
  dbReady.then(()=>{
    if(t=='col'){colAnim=true;renderCol()}
    if(t=='home')renderHome();
    if(t=='mz'&&typeof mzShow=='function')mzShow(fromPop);
    if(t=='es'&&typeof esShow=='function')esShow(fromPop);
    if(t=='lab')renderLab(true);
    if(t=='cld'&&typeof renderBk=='function')renderBk();
    if(t=='scn'&&typeof scnShow=='function')scnShow();
    if(t=='prz'&&typeof przShow=='function')przShow();
  });
  if(window.scrollTo)window.scrollTo(0,0);
}

/* Scorrimento tra le schede con uno swipe orizzontale */
const ORD=['home','pre','mz','es','ric','scn','prz','cld'];
let swipeDir=null,sw0=null;
if(typeof addEventListener=='function'){
  addEventListener('touchstart',e=>{
    sw0=null;if(e.touches.length!==1)return;
    const p=e.touches[0],el=e.target;
    if(p.clientX<24||p.clientX>innerWidth-24)return;           /* i bordi restano al gesto "indietro" del telefono */
    if(el&&el.closest&&el.closest('input,textarea,select,.tw,.rqaex,.mzcols.cost,#pv,.bsheet,#selbar,nav,.lbx,.scam'))return;
    if((typeof openSh!='undefined'&&openSh)||($('#pv').style.display&&$('#pv').style.display!='none'))return;
    sw0={x:p.clientX,y:p.clientY,t:Date.now()};
  },{passive:true});
  addEventListener('touchend',e=>{
    if(!sw0)return;const s=sw0;sw0=null;
    const p=e.changedTouches[0],dx=p.clientX-s.x,dy=p.clientY-s.y;
    if(Date.now()-s.t>700||Math.abs(dx)<70||Math.abs(dx)<Math.abs(dy)*1.8)return;
    const O=typeof lkOn=='function'&&lkOn()?['home','mz','ric']:ORD,i=O.indexOf(curTab),j=i+(dx<0?1:-1);
    if(i<0||j<0||j>=O.length)return;
    swipeDir=dx<0?'r':'l';go(O[j]);
  },{passive:true});
}

/* Scryfall */
async function fetchCard(n){
  const k=key(n);if(cache[k])return cache[k];
  try{const r=await fetch('https://api.scryfall.com/cards/named?fuzzy='+encodeURIComponent(n));
    if(!r.ok)return null;return cache[k]=await r.json()}catch(e){return null}
}
async function show(n,el,want){
  const draw=c=>{
    const nm=c?c.name:n,isW=x=>want&&want.set&&sameEd(x,want)?1:0,o=(owned(nm).length?owned(nm):owned(n)).slice().sort((a,b)=>isW(b)-isW(a));
    const gen=c&&(c.image_uris||(c.card_faces&&c.card_faces[0].image_uris));
    const one=x=>{
      const i=(db.info||{})[ik(x)],src=(i&&i.i?i.i.replace('/small/','/normal/'):'')||(gen?gen.normal:'');
      return `<div style="width:min(100%,260px)">${src?`<img class="card" src="${esc(src)}" alt="">`:''}<div><b class="loc">${esc(x.loc||'?')}</b> · ${x.qty}× · ${ssi(x.set)} ${esc((db.sn||{})[x.set]||x.set)}${x.num?' #'+esc(x.num):''}${x.foil?' ✦'+x.foil:''}${isW(x)?' · <b style="color:var(--ac)">richiesta</b>':''}</div></div>`};
    el.innerHTML=`<h3>${esc(nm)}</h3>`+(want&&want.set&&o.length&&!o.some(isW)?`<p class="no">Edizione richiesta (${esc(want.set)}) non posseduta: ti mostro le altre.</p>`:'')+
      (o.length?`<div style="display:flex;flex-wrap:wrap;gap:14px">${o.map(one).join('')}</div>`
        :(gen?`<img class="card" src="${gen.normal}" alt="">`:'')+`<p class="no"><b>${c?'Non in collezione':'Nome non riconosciuto da Scryfall: prova con il nome inglese'}</b></p>`)+
      (c?`<p>${esc(c.type_line||'')}</p><small>${esc((c.oracle_text||'').replace(/\n/g,' / '))}</small>`:'');
  };
  if(owned(n).length)draw(null);else el.innerHTML='<small>Carico…</small>';
  draw(await fetchCard(n));
}
let t;
function ac(inp){clearTimeout(t);t=setTimeout(async()=>{
  if(inp.value.length<3)return;
  try{const r=await(await fetch('https://api.scryfall.com/cards/autocomplete?q='+encodeURIComponent(inp.value))).json();
    $('#ac').innerHTML=r.data.map(n=>`<option value="${esc(n)}">`).join('')}catch(e){}
},250)}
