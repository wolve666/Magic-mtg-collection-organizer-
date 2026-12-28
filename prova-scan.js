/* Libreria Carte - prova-scan.js */
/* Pagina di prova (prova-scan.html) del riconoscimento dall'immagine. Non tocca la collezione: i dati stanno in un IndexedDB suo (libprova). */
const $=s=>document.querySelector(s),esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const zz=ms=>new Promise(r=>setTimeout(r,ms));
const P={A:null,sets:[],st:null,on:false,tm:0,last:-1,seen:0,done:-1,via:0,log:[],t0:0,t1:0,ms:[]};
const SOGLIA={s:.4,dist:.1};          /* somiglianza minima e distacco minimo dalla seconda illustrazione */

/* Archivio sul dispositivo: una voce per espansione */
let dbp;
const db=()=>dbp||(dbp=new Promise((ok,ko)=>{const q=indexedDB.open('libprova',1);q.onupgradeneeded=()=>q.result.createObjectStore('set',{keyPath:'c'});q.onsuccess=()=>ok(q.result);q.onerror=()=>ko(q.error)}));
const tx=async(m,f)=>{const d=await db();return new Promise((ok,ko)=>{const t=d.transaction('set',m),r=f(t.objectStore('set'));t.oncomplete=()=>ok(r.result);t.onerror=()=>ko(t.error)})};
async function carica(){
  P.sets=await tx('readonly',o=>o.getAll());
  const n=P.sets.reduce((a,s)=>a+s.meta.length,0),raw=new Int8Array(n*VS.D),meta=[];
  P.sets.forEach(s=>{raw.set(s.raw,meta.length*VS.D);s.meta.forEach(m=>meta.push(m))});
  P.A=n?VS.archivio(meta,raw):null;P.last=P.done=-1;
  $('#sets').innerHTML=P.sets.map(s=>`<button data-c="${esc(s.c)}" aria-label="Togli ${esc(s.c)}">${esc(s.c)} · ${s.meta.length} ✕</button>`).join('');
  $('#st').textContent=n?`${n} immagini pronte (${(n*VS.D/1048576).toFixed(1)} MB)`:'Nessuna espansione scaricata';
}
async function lista(c){
  let u='https://api.scryfall.com/cards/search?unique=prints&order=set&q='+encodeURIComponent('e:'+c),o=[];
  while(u){
    const r=await fetch(u);if(r.status==404)break;if(!r.ok)throw new Error(r.status==429?'Scryfall chiede di aspettare: riprova tra un minuto':'Scryfall non risponde ('+r.status+')');
    const j=await r.json();o=o.concat(j.data);u=j.has_more?j.next_page:'';if(u)await zz(550);
  }
  return o;
}
async function scarica(c){
  const cs=await lista(c),v=[];
  cs.forEach(x=>{const f=x.image_uris?x:x.card_faces&&x.card_faces.find(k=>k.image_uris);if(f)v.push({x,u:f.image_uris.small,ill:x.illustration_id||f.illustration_id||''})});
  if(!v.length)throw new Error('Nessuna carta trovata per '+c);
  const imp=new Array(v.length);let i=0,fatte=0,rotte=0;
  const k=document.createElement('canvas'),g=k.getContext('2d',{willReadFrequently:true});
  await Promise.all(Array.from({length:6},async()=>{
    while(i<v.length){const n=i++;
      for(let t=0;t<3&&!imp[n];t++)try{
        const r=await fetch(v[n].u,{mode:'cors'});if(!r.ok)throw 0;
        const b=await createImageBitmap(await r.blob());k.width=b.width;k.height=b.height;g.drawImage(b,0,0);
        imp[n]=VS.compatta(VS.impronta(VS.raddrizza(VS.grigi(g.getImageData(0,0,b.width,b.height)),VS.intero(b.width,b.height))));
      }catch(e){await zz(400*(t+1))}
      if(!imp[n])rotte++;$('#st').textContent=`${c}: ${++fatte} di ${v.length} immagini`;
    }
  }));
  const buone=v.map((_,n)=>n).filter(n=>imp[n]);if(!buone.length)throw new Error('Non riesco a scaricare le immagini di '+c);
  const raw=new Int8Array(buone.length*VS.D);buone.forEach((n,j)=>raw.set(imp[n],j*VS.D));
  await tx('readwrite',o=>o.put({c,raw,meta:buone.map(n=>{const{x,u,ill}=v[n];return{sid:x.id,name:x.name,set:x.set.toUpperCase(),num:x.collector_number,img:u,ill}})}));
  return rotte;
}
$('#fo').onsubmit=async e=>{
  e.preventDefault();const cs=[...new Set($('#co').value.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean))];if(!cs.length)return;
  $('#sc').disabled=true;const er=[];let rotte=0;
  for(const c of cs){try{$('#st').textContent=c+': cerco le carte…';rotte+=await scarica(c)}catch(x){er.push(x.message||String(x))}}
  await carica();if(rotte)er.push(rotte+' immagini non scaricate');
  if(er.length)$('#st').innerHTML+=` · <span class="ko">${esc(er.join('; '))}</span>`;else $('#co').value='';
  $('#sc').disabled=false;
};
$('#sets').onclick=async e=>{const b=e.target.closest('button');if(!b)return;await tx('readwrite',o=>o.delete(b.dataset.c));await carica()};

const msg=(t,c)=>{$('#ms').innerHTML=c?`<span class="${c}">${t}</span>`:t};
async function avvia(){
  try{
    P.st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:960}},audio:false});
    const v=$('#v');v.srcObject=P.st;await v.play();
    const t=P.st.getVideoTracks()[0],cp=t.getCapabilities?t.getCapabilities():{};$('#to').hidden=!cp.torch;
    if(cp.focusMode&&cp.focusMode.includes('continuous'))t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});
    P.on=true;P.last=P.done=-1;P.seen=P.via=0;$('#go').textContent='Ferma';msg('Metti una carta nella cornice');giro();
  }catch(e){msg(e&&e.name=='NotAllowedError'?'Permesso della fotocamera negato':'Fotocamera non disponibile','ko')}
}
function ferma(){P.on=false;clearTimeout(P.tm);if(P.st)P.st.getTracks().forEach(t=>t.stop());P.st=null;P.torcia=false;$('#v').srcObject=null;$('#po').setAttribute('points','');$('#go').textContent='Avvia';msg('Fotocamera spenta')}
/* Ritaglio del video attorno alla cornice, piccolo: basta per i bordi e per l'impronta */
const K=document.createElement('canvas'),KG=K.getContext('2d',{willReadFrequently:true});
function ritaglio(){
  const v=$('#v'),vw=v.videoWidth,vh=v.videoHeight;if(!vw)return null;
  const b=v.getBoundingClientRect(),r=$('#gd').getBoundingClientRect(),s=Math.max(b.width/vw,b.height/vh),ox=(b.width-vw*s)/2,oy=(b.height-vh*s)/2;
  const m=.18,x=r.left-b.left-r.width*m,y=r.top-b.top-r.height*m,w=r.width*(1+2*m),h=r.height*(1+2*m),k=200/r.width;
  K.width=Math.round(w*k);K.height=Math.round(h*k);KG.fillStyle='#000';KG.fillRect(0,0,K.width,K.height);KG.imageSmoothingQuality='high';
  KG.drawImage(v,(x-ox)/s,(y-oy)/s,w/s,h/s,0,0,K.width,K.height);
  const g0=r.width*m*k,g1=r.height*m*k,gw=r.width*k,gh=r.height*k;
  return{g:VS.grigi(KG.getImageData(0,0,K.width,K.height)),q:[[g0,g1],[g0+gw,g1],[g0+gw,g1+gh],[g0,g1+gh]],sch:p=>[p[0]/k+x,p[1]/k+y]};
}
function giro(){
  if(!P.on)return;
  try{if(P.A&&document.visibilityState=='visible')guarda();else if(!P.A)msg('Scarica prima un’espansione','wa')}catch(e){msg('Errore: '+esc(e.message||e),'ko')}
  P.tm=setTimeout(giro,60);
}
/* Una carta vale quando due fotogrammi di fila dicono la stessa cosa. Per contarne un'altra uguale bisogna togliere la prima dalla cornice. */
function guarda(){
  const R=ritaglio();if(!R)return;
  const t=performance.now(),r=VS.riconosci(P.A,R.g,R.q);P.ms.push(performance.now()-t);if(P.ms.length>50)P.ms.shift();
  const si=r&&r.s>=SOGLIA.s&&r.dist>=SOGLIA.dist;
  $('#po').setAttribute('points',si?r.q.map(p=>R.sch(p).map(n=>n.toFixed(1)).join(',')).join(' '):'');
  if(!si){P.last=-1;P.seen=0;if(++P.via>=4&&P.done!=-1){P.done=-1;msg('Avanti la prossima')}return}
  P.via=0;const m=P.A.meta[r.i],k=m.ill||m.sid;
  if(k===P.done)return;
  if(k!==P.last){P.last=k;P.seen=1;return}
  if(++P.seen<2)return;
  P.done=k;const ora=Date.now();P.t0=P.t0||ora;P.t1=ora;
  P.log.unshift({m,alt:r.eg.map(i=>P.A.meta[i]),s:r.s,dist:r.dist,ko:false});
  try{navigator.vibrate&&navigator.vibrate(50)}catch(e){}
  msg(`${esc(m.name)}<small>${esc(m.set)} #${esc(m.num)}${r.eg.length?' · stessa illustrazione in altre '+r.eg.length+' stampe':''}</small>`,r.eg.length?'wa':'ok');disegna();
}
function conti(){
  const n=P.log.length,ko=P.log.filter(x=>x.ko).length,min=(P.t1-P.t0)/60000,ms=P.ms.length?P.ms.reduce((a,b)=>a+b,0)/P.ms.length:0;
  return{n,ko,ritmo:n>1&&min>0?Math.round((n-1)/min):0,ms:Math.round(ms)};
}
function disegna(){
  const c=conti();$('#ri2').textContent=c.n?`${c.n} lette · ${c.ko} sbagliate · ${c.ritmo?c.ritmo+' al minuto · ':''}${c.ms} ms a fotogramma`:'';
  $('#li').innerHTML=P.log.map((x,i)=>`<li class="${x.ko?'x':''}"><img src="${esc(x.m.img)}" alt="" loading="lazy"><div><b>${esc(x.m.name)}</b><small>${esc(x.m.set)} #${esc(x.m.num)} · somiglianza ${Math.round(x.s*100)}%${x.alt.length?' · anche '+esc(x.alt.slice(0,4).map(a=>a.set+' #'+a.num).join(', ')):''}</small></div><button data-i="${i}">${x.ko?'Era giusta':'Sbagliata'}</button></li>`).join('');
}
$('#li').onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=P.log[+b.dataset.i];x.ko=!x.ko;disegna()};
$('#go').onclick=()=>P.on?ferma():avvia();
$('#to').onclick=()=>{const t=P.st&&P.st.getVideoTracks()[0];if(t){P.torcia=!P.torcia;t.applyConstraints({advanced:[{torch:P.torcia}]}).catch(()=>{})}};
$('#ri').onclick=async()=>{
  const c=conti(),t=`Prova scansione: ${c.n} lette, ${c.ko} sbagliate, ${c.ritmo} al minuto, ${c.ms} ms a fotogramma\nEspansioni: ${P.sets.map(s=>s.c).join(' ')}\n`+P.log.map(x=>`${x.ko?'SBAGLIATA':'ok'}\t${x.m.name}\t${x.m.set} #${x.m.num}\t${x.s.toFixed(2)}\t${x.dist.toFixed(2)}\t${x.alt.length}`).join('\n');
  try{await navigator.clipboard.writeText(t);$('#ri').textContent='Copiati';setTimeout(()=>$('#ri').textContent='Copia risultati',1500)}catch(e){$('#st').textContent='Copia non riuscita'}
};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='hidden'&&P.on)ferma()});
carica().catch(e=>$('#st').textContent='Archivio non disponibile: '+(e.message||e));
