/* Libreria Carte - home.js */
/* Home: numeri, cassetti e scatole */
let memWarned=false;
function memInfo(){
  let ch=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);ch+=k.length+(localStorage.getItem(k)||'').length}}catch(e){}
  let mine=0;try{mine=(localStorage.getItem('lib')||'').length}catch(e){}
  const LIM=5e6,rows=db.cards.length,per=rows?mine/rows:0;
  return{pct:Math.round(ch/LIM*100),mb:ch/1e6,left:per?Math.max(0,Math.floor((LIM-ch)/per)):0};
}
function updMem(){
  const el=$('#hmem');if(!el)return;
  const show=(pct,txt)=>{el.innerHTML=`<b style="color:${pct>=80?'var(--bad)':pct>=60?'var(--warn)':'inherit'}">${pct}%</b><span>${txt}</span>`;if(pct>=70&&!memWarned){memWarned=true;warn('Lo spazio di archivio sul dispositivo è al '+pct+'%')}};
  const fmt=v=>v.toFixed(1).replace('.',',');
  if(IDB.db&&typeof navigator!='undefined'&&navigator.storage&&navigator.storage.estimate)
    navigator.storage.estimate().then(e=>show(e.quota?Math.round(e.usage/e.quota*100):0,`Archivio locale · ${fmt(e.usage/1e6)} MB usati su ${fmt(e.quota/1e9)} GB`)).catch(()=>{});
  else{const m=memInfo();show(m.pct,`Memoria locale · ${fmt(m.mb)} MB, ancora ~${m.left.toLocaleString('it-IT')} righe`)}
}
function renderHome(){
  const cs=db.cards,n=cs.reduce((a,c)=>a+c.qty,0),sets=new Set(cs.map(c=>c.set).filter(Boolean)),box={};
  let free=0;
  cs.forEach(c=>{const l=c.loc||'';if(!l)free+=c.qty;const b=box[l]=box[l]||{q:0};b.q+=c.qty});
  const named=Object.keys(box).filter(k=>k).sort(nat),mx=Math.max(1,...Object.values(box).map(b=>b.q)),f=v=>v.toLocaleString('it-IT');
  $('#hn').textContent=f(n);
  $('#hs').innerHTML=[['Stampe diverse',cs.length],['Espansioni',sets.size],['Posizioni usate',named.length],['Senza posizione',free]].map(([l,v])=>`<div class="stat"><b>${f(v)}</b><span>${l}</span></div>`).join('')+'<div class="stat" id="hmem"><b>…</b><span>Archivio locale</span></div>';updMem();
  const cap=k=>typeof capOf=='function'?capOf(k):mx;
  const tile=(k,lab)=>{const q=(box[k]||{q:0}).q,c=k?cap(k):mx;return `<button class="box${q?'':' vuota'}" data-loc="${esc(k)}" title="${esc(posName(k))}"><span class="plate">${esc(lab||k||'–')}</span><span class="bq">${f(q)}${k?' / '+f(c):''} carte${k?'':' senza posizione'}</span><span class="fill"><i class="${k&&q>c?'ov':k&&q>c*.9?'hi':''}" style="width:${Math.min(100,Math.round(q/c*100))}%"></i></span></button>`};
  /* cassetti con le loro file (anche vuote), poi le vecchie scatole, poi le carte senza posizione */
  const dr={},old=[];
  if(typeof casOn=='function'&&casOn())casAll().forEach(k=>{const p=posParse(k);(dr[p.c]=dr[p.c]||new Set()).add(k)});
  named.forEach(k=>{const p=typeof posParse=='function'&&posParse(k);if(p)(dr[p.c]=dr[p.c]||new Set()).add(k);else old.push(k)});
  const grp=(t,sub,inner)=>`<div class="casg"><div class="casgh"><b>${t}</b><small>${sub}</small></div><div class="shelf">${inner}</div></div>`;
  let h=Object.keys(dr).sort((a,b)=>a-b).map(c=>{const ks=[...dr[c]].sort(nat),q=ks.reduce((s,k)=>s+((box[k]||{}).q||0),0),t=ks.reduce((s,k)=>s+cap(k),0);
    return grp('Cassetto '+c,`${f(q)} / ${f(t)} carte · ${ks.length} file`,ks.map(k=>tile(k,'F'+posParse(k).f)).join(''))}).join('');
  if(old.length)h+=grp('Scatole',`${f(old.reduce((s,k)=>s+box[k].q,0))} carte${typeof casOn=='function'&&casOn()?' · da convertire in file con il tasto Cassetti':''}`,old.map(k=>tile(k)).join(''));
  if(box[''])h+=grp('Senza posizione','',tile(''));
  $('#hshelf').innerHTML=cs.length||Object.keys(dr).length?h:'<small>Importa o aggiungi delle carte per vedere cassetti e scatole.</small>';
  if(typeof lkOn=='function'&&lkOn())lkHome();
  if(typeof bibDraw=='function')bibDraw();
  if(typeof boxSets=='function'){const n=labChanged(boxSets()).length;$('#labgo').textContent='Etichette'+(n?' · '+n:'');$('#labgo').title=n?n+' da stampare':''}
}
$('#hshelf').onclick=e=>{
  const b=e.target.closest('.box,.lkr');if(!b)return;
  ['#cf','#cfn'].forEach(x=>{$(x).value=''});
  go('col');
  $('#cfe').value='';$('#cfc').value='';$('#cg').value='';
  $('#cfl').value='L:'+b.dataset.loc;renderCol();
};
$('#fix').onclick=async()=>{
  try{
    if(navigator.serviceWorker){const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)if(r.scope==location.origin+location.pathname.replace(/[^\/]*$/,''))await r.unregister()}
    if(window.caches){for(const k of await caches.keys())if(k.indexOf('libreria-')==0)await caches.delete(k)}
  }catch(e){}
  location.reload();
};
