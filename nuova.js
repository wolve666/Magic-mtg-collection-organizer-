/* Libreria Carte - nuova.js (v3.38.0)
   Grafica "Nuova", scelta con un tasto accanto a quella classica. Qui c'è solo ciò che cambia nella struttura:
   Home con le file viste dall'alto, riepilogo del mazzo, menu Altro. I colori stanno in nuova.css.
   La scelta resta su questo dispositivo (localStorage 'liblook'); dati e funzioni sono gli stessi. */
const lkOn=()=>document.documentElement.dataset.look=='nuova';
const lkN=v=>Number(v||0).toLocaleString('it-IT',{useGrouping:'always'});
const LKT={home:['Home','Libreria'],ric:['Ricerca','Cerca']};
function lkFonts(){
  if($('#lkfont'))return;const l=document.createElement('link');l.id='lkfont';l.rel='stylesheet';
  l.href='https://fonts.googleapis.com/css2?family=Albert+Sans:wght@400;600;700&family=Grenze:wght@600;700&display=swap';document.head.append(l);
}
function lkLabels(){
  const on=lkOn();
  Object.keys(LKT).forEach(t=>{const s=document.querySelector(`nav button[data-t="${t}"] span`);if(s){s.textContent=LKT[t][+on];s.parentNode.title=LKT[t][+on]}});
  HDN.ric=LKT.ric[+on];HDN.cld=on?'Cloud':'Cloud e backup';document.body.classList.remove('navw');
}
function lkSet(v){
  const r=document.documentElement;
  try{localStorage.setItem('liblook',v)}catch(e){}
  if(v=='nuova'){r.dataset.look='nuova';lkFonts()}else r.removeAttribute('data-look');
  lkLabels();hdSet(curTab);renderHome();
  if(curTab=='mz')mzRender();
  setTop();setTimeout(setTop,400);
}

/* Titolo della Home: quante carte ci sono */
const lkTitle=()=>lkN(db.cards.reduce((a,c)=>a+(c.qty||0),0))+' carte';

/* Una fila vista dall'alto: ogni tratto è un'espansione, largo quanto le sue carte */
function lkRow(k,lab,b,cap){
  const q=b?b.q:0,mx=Math.max(cap,q,1),nm=s=>(db.sn||{})[s]||s;
  const segs=b?Object.keys(b.s).sort((x,y)=>nat(nm(x),nm(y))):[];
  return `<button class="lkr" data-loc="${esc(k)}" aria-label="${esc(posName(k))}: ${lkN(q)} carte su ${lkN(cap)}" title="${esc(segs.map(s=>nm(s)+' '+b.s[s]).join(' · ')||'Vuota')}"><b>${esc(lab)}</b><span class="lks">${segs.map((s,i)=>`<i class="e${i%3}" style="width:${(b.s[s]/mx*100).toFixed(2)}%"><em>${esc(s)}</em></i>`).join('')}</span><span class="lkq${q>cap?' ov':''}">${lkN(q)}</span></button>`;
}
function lkHome(){
  if(!lkOn())return;
  if(curTab=='home')$('#hsec').textContent=lkTitle();
  const {B,free}=bibBoxes(),fr=Object.values(free).reduce((a,b)=>a+b,0),dr={},old=[];
  if(casOn())casAll().forEach(k=>{const c=posParse(k).c;(dr[c]=dr[c]||new Set()).add(k)});
  Object.keys(B).sort(nat).forEach(k=>{const p=posParse(k);if(p)(dr[p.c]=dr[p.c]||new Set()).add(k);else old.push(k)});
  const sum=ks=>ks.reduce((s,k)=>s+(B[k]?B[k].q:0),0),box=(t,ks,f)=>`<div class="lkd"><div class="lkdh"><h3>${t}</h3><small>${lkN(sum(ks))} carte</small></div>${ks.map(k=>lkRow(k,f(k),B[k],capOf(k))).join('')}</div>`;
  let h=Object.keys(dr).sort((a,b)=>a-b).map(c=>box('Cassetto '+c,[...dr[c]].sort(nat),k=>'F'+posParse(k).f)).join('');
  if(old.length)h+=box('Scatole',old,k=>k);
  $('#hshelf').innerHTML=h||'<small>Aggiungi delle carte per vedere cassetti e file.</small>';
  $('#lkt').innerHTML=fr?`<p><b>${lkN(fr)} ${fr==1?'carta':'carte'} senza posto</b><small>Ti dico io in quale fila metterle.</small></p><button class="p" id="lkfix">Sistemale</button>`:'';
}
/* Dove si trova questa carta? */
function lkFind(){
  const q=key($('#lkf').value),el=$('#lkres');if(q.length<2){el.innerHTML='';return}
  const m=db.cards.filter(c=>key(c.name).includes(q)).sort((a,b)=>key(b.name).startsWith(q)-key(a.name).startsWith(q)||nat(a.name,b.name));
  el.innerHTML=m.slice(0,6).map(c=>`<button data-n="${esc(c.name)}"><span>${esc(c.name)}<small>${ssi(c.set)} ${esc((db.sn||{})[c.set]||c.set||'')} · ${c.qty}×</small></span>${c.loc?`<b class="loc">${esc(c.loc)}</b>`:'<small>senza posto</small>'}</button>`).join('')+(m.length>6?`<button data-n="">Vedi tutte le ${lkN(m.length)} stampe</button>`:'')||'<p>Nessuna carta con questo nome. Scrivilo come sulla carta, in inglese.</p>';
}
function lkGoCol(n){['#cfe','#cfc','#cfl','#cg','#cfn'].forEach(x=>{$(x).value=''});go('col');$('#cf').value=n;renderCol()}

/* Mazzo: quante carte ho in casa, dove sono, curva per colore */
const LKC=c=>{const l=c.cl||'';return l.length>1?'M':l||(c.t=='Terra'?'T':'C')};
function lkDeck(d,cs,z,C){
  const pool=z=='b'&&cs.some(c=>c.p)?cs.filter(c=>c.p):cs,tot=mzQ(pool),by={};let ho=0;
  pool.forEach(c=>{const o=mzOwn(c),q=Math.min(o.q,c.q||1);ho+=q;if(q){const l=o.locs.find(x=>x!='?')||'?';(by[l]=by[l]||{q:0,n:[]}).q+=q;by[l].n.push(mzName(d,c))}});
  const im=C.cm&&C.cm[0]?mzImg(d,C.cm[0]):'',W=Object.keys(by).sort((a,b)=>(a=='?')-(b=='?')||by[b].q-by[a].q||nat(a,b)),K=Array.from({length:8},()=>[]);
  pool.filter(c=>c.t!='Terra').forEach(c=>{const g=K[Math.min(7,Math.floor(c.c||0))];for(let i=0;i<(c.q||1);i++)g.push(LKC(c))});
  const mx=Math.max(1,...K.map(g=>g.length)),h=Math.max(2,Math.min(8,Math.floor(120/mx)-2));
  return `<div class="lkm"><div class="lkmh">${im?`<img src="${esc(im)}" alt="">`:''}<div><h3>${ho==tot?`Hai tutte le ${tot} carte`:`${ho} carte su ${tot} sono in casa`}</h3>${d.k=='m'&&ho?'<button class="p" data-a="pre">Prendi le carte dai cassetti</button>':''}</div></div>
  <div class="lkmc"><h4>Curva di mana</h4><div class="lkcv" role="img" aria-label="Curva di mana: ${K.map((g,i)=>`costo ${i==7?'7 o più':i}, ${g.length}`).join('; ')}">${K.map((g,i)=>`<div><b>${g.length||''}</b>${g.sort((a,b)=>'WUBRGMC'.indexOf(a)-'WUBRGMC'.indexOf(b)).map(x=>`<i class="c${x}" style="height:${h}px"></i>`).join('')}<small>${i==7?'7+':i}</small></div>`).join('')}</div></div>
  ${W.length?`<div class="lkmw"><h4>Dove sono</h4>${W.slice(0,5).map(l=>`<div>${l=='?'?'<small>senza posto</small>':`<b class="loc">${esc(l)}</b>`}<span>${esc(by[l].n.slice(0,2).join(', '))}${by[l].n.length>2?` e altre ${by[l].n.length-2}`:''}</span><b>${by[l].q}</b></div>`).join('')}${W.length>5?`<small>e altre ${W.length-5} posizioni</small>`:''}</div>`:''}</div>`;
}

/* Tasti */
document.querySelectorAll('.lkb').forEach(b=>b.onclick=()=>lkSet(lkOn()?'classica':'nuova'));
$('#lkf').oninput=lkFind;
$('#lkres').onclick=e=>{const b=e.target.closest('button');if(b)lkGoCol(b.dataset.n||$('#lkf').value.trim())};
$('#lkt').onclick=e=>{if(!e.target.closest('#lkfix'))return;BIB.t='n';bibDraw();$('#bib').scrollIntoView({behavior:'smooth',block:'start'})};
$('#navalt').onclick=()=>openSheet('shAlt');
$('#shAlt').addEventListener('click',e=>{
  const b=e.target.closest('[data-g]');if(!b)return;const t=b.dataset.g,s=H&&H.state&&H.state.sh;
  if(s)addEventListener('popstate',()=>setTimeout(()=>go(t),0),{once:true});
  closeSheet(true);if(!s)go(t);
});
if(lkOn()){lkFonts();lkLabels();dbReady.then(()=>{hdSet(curTab);renderHome()})}
