/* Libreria Carte - stampa.js (v3.25.0) */
/* Stampa (o PDF) di mazzi, bozze e wishlist in tre formati: testo, carte in fila (sovrapposte come a schermo)
   e carte intere una accanto all'altra. L'analisi (curva, tipi, colori, ruoli, base di mana) si può togliere.
   Si riempie #lab-print, l'unico elemento visibile nello stile di stampa. */
const PR={d:null,z:[],o:{f:'g',g:'p',s:'m',an:1,ch:1},run:0,msg:'',busy:false};
try{Object.assign(PR.o,JSON.parse(localStorage.getItem('libpr')||'{}'))}catch(e){}
const PRW=194; /* larghezza utile in mm di un A4 con i margini di style.css */
const PRCOL={r:{s:6,m:5,l:4},g:{s:5,m:4,l:3}};
const prCards=(d,z)=>{const cs=d.cards.filter(c=>c.z==z);return z=='b'&&PR.o.ch&&cs.some(c=>c.p)?cs.filter(c=>c.p):cs};
const prNow=h=>h.replace(/ loading="lazy"/g,'');

function prOpen(d){
  if(!d)return;
  const zs=mzZones(d).filter(z=>d.cards.some(c=>c.z==z)),cur=mzZone(d);
  PR.d=d;PR.z=zs.includes(cur)?[cur]:zs.slice(0,1);PR.msg='';PR.busy=false;PR.run++;
  openSheet('shPr');prDraw();
}
function prDraw(){
  const d=PR.d,o=PR.o,el=$('#prx');if(!d||!el)return;
  const zs=mzZones(d).filter(z=>d.cards.some(c=>c.z==z)),dis=PR.busy?' disabled':'';
  const desc={t:'Elenco con quantità, costo, edizione e posizione.',r:'Carte sovrapposte in colonna, come nella pagina del mazzo.',g:'Carte intere, una accanto all\'altra.'}[o.f];
  el.innerHTML=`<h3>Stampa · ${esc(d.n)} <button class="lnk" data-pr="x">Chiudi</button></h3>
  <div class="prf"><small>Formato</small>${mzSeg([['t','Testo'],['r','In fila'],['g','Estesa']],o.f,'pf')}<small class="prd">${desc}</small></div>
  ${zs.length>1?`<div class="prf"><small>Cosa stampare</small>${zs.map(z=>`<label><input type="checkbox" data-pz="${z}"${PR.z.includes(z)?' checked':''}> ${ZN[z]} (${mzQ(d.cards.filter(c=>c.z==z))})</label>`).join('')}</div>`:''}
  <div class="prf"><small>Ordine</small>${mzSeg([['p','Per tipo'],['c','Per costo']],o.g,'pg')}</div>
  ${o.f!='t'?`<div class="prf"><small>Grandezza</small>${mzSeg([['s','Piccole'],['m','Medie'],['l',o.f=='g'?'Reali':'Grandi']],o.s,'ps')}</div>`:''}
  <div class="prf"><label><input type="checkbox" data-po="an"${o.an?' checked':''}> Curva di mana e analisi</label>
  ${PR.z.includes('b')&&d.cards.some(c=>c.z=='b'&&c.p)?`<label><input type="checkbox" data-po="ch"${o.ch?' checked':''}> Solo le carte scelte</label>`:''}</div>
  <div class="row"><button class="p" data-pr="go"${dis||(PR.z.length?'':' disabled')}>Stampa o salva PDF</button></div>
  <small id="prmsg">${esc(PR.msg)}</small>`;
}
function prMsg(t){PR.msg=t;const e=$('#prmsg');if(e)e.textContent=t}

/* ---------- Pagina da stampare ---------- */
const prGroups=cs=>PR.o.g=='c'?mzCostGroups(cs):mzGroups(cs).map(([k,a])=>[k,a,cti(k)]);
const prHead=(k,a,ic)=>`<div class="ppch">${ic||''}<span>${esc(k)}</span><b>${mzQ(a)}</b></div>`;
function prCard(d,c,W){
  const im=mzImg(d,c),nm=esc(mzName(d,c));
  return `<div class="ppc" style="width:${W}mm;height:${(W*1.397).toFixed(2)}mm">${im?`<img class="ppi" src="${esc(im)}" alt="${nm}">`:`<div class="ppn">${nm}</div>`}${c.q>1?`<span class="ppq">×${c.q}</span>`:''}</div>`;
}
const prChunk=(a,n)=>{const r=[];for(let i=0;i<a.length;i+=n)r.push(a.slice(i,i+n));return r};
/* In fila: colonne sovrapposte. Le colonne lunghe si dividono, così due file di colonne stanno in un foglio e nessuna si spezza */
function prStacks(d,cs){
  const n=PRCOL.r[PR.o.s],gap=4,W=+((PRW-gap*(n-1))/n).toFixed(2),step=W*.22,max=Math.floor((122-W*1.397)/step)+1;
  const cols=prGroups(cs).flatMap(([k,a,ic])=>{const p=prChunk(a,max);
    return p.map((b,i)=>`<div class="ppcol" style="width:${W}mm">${prHead(p.length>1?`${k} ${i+1}/${p.length}`:k,b,ic)}${b.map((c,j)=>`<div style="${j?`margin-top:${(step-W*1.397).toFixed(2)}mm`:''}">${prCard(d,c,W)}</div>`).join('')}</div>`)});
  return prChunk(cols,n).map(r=>`<div class="pprow" style="gap:${gap}mm">${r.join('')}</div>`).join('');
}
/* Estesa: carte intere in righe che non si spezzano tra due fogli. "Reali" = 63 × 88 mm.
   I gruppi piccoli stanno sulla stessa riga, ognuno col suo titolo, per risparmiare carta */
function prGrid(d,cs){
  const n=PRCOL.g[PR.o.s],gap=2,W=n==3?63:+((PRW-gap*(n-1))/n).toFixed(2),rows=[];let free=0;
  const row=a=>`<div class="pprow" style="gap:${gap}mm">${a.map(c=>prCard(d,c,W)).join('')}</div>`;
  prGroups(cs).forEach(([k,a,ic])=>{
    if(a.length<=n){
      const h=`<div style="width:${(W*a.length+gap*(a.length-1)).toFixed(2)}mm">${prHead(k,a,ic)}${row(a)}</div>`;
      if(a.length<=free){rows[rows.length-1].push(h);free-=a.length}else{rows.push([h]);free=n-a.length}
      return}
    prChunk(a,n).forEach((r,i)=>rows.push([`<div style="width:100%">${i?'':prHead(k,a,ic)}${row(r)}</div>`]));free=0;
  });
  return rows.map(r=>`<div class="ppblk" style="gap:${gap}mm">${r.join('')}</div>`).join('');
}
/* Commander: riquadro a parte prima delle altre carte */
function prCmd(d,cm){
  const W=PR.o.f=='g'&&PR.o.s=='l'?63:50;
  return `<div class="ppcm"><div class="ppch"><span>★ Commander</span></div><div class="ppcmw">${cm.map(c=>{const o=mzOwn(c),nm=mzName(d,c);
    return `<div class="ppcm1">${PR.o.f=='t'?'':prCard(d,c,W)}<div><b>${esc(nm)}</b>${nm!=c.n?`<small>${esc(c.n)}</small>`:''}<span>${mzMana(c.m)}</span><small>${esc(c.t||'')} · ${esc(c.s||'')}${c.u?' '+esc(c.u):''}</small><small>${o.q?'Posizione '+esc(o.locs.join(' · ')):'Non posseduta'}</small></div></div>`}).join('')}</div></div>`;
}
function prText(d,cs){
  return `<div class="pptx">${prGroups(cs).map(([k,a,ic])=>prHead(k,a,ic)+a.map(c=>{const o=mzOwn(c),nm=mzName(d,c);
    return `<div class="ppr"><b>${c.q}</b><span class="ppnm">${esc(nm)}${nm!=c.n?` <small>${esc(c.n)}</small>`:''}</span><span class="ppm">${mzMana(c.m)}</span><small class="pps">${esc(c.s||'')}${c.u?' '+esc(c.u):''}</small><small class="ppl">${o.q?esc(o.locs.join(' · ')):'—'}</small></div>`}).join('')).join('')}</div><small class="ppft">L'ultima colonna è la posizione in libreria (— = non posseduta).</small>`;
}
/* Analisi: numeri calcolati dall'app; ruoli, formato e base di mana solo per la lista del mazzo o la bozza */
function prAn(d,z,cs,roles){
  const main=d.k!='w'&&z==mzZones(d)[0],pool=main?spPool(d):cs,n=mzQ(pool),sp=pool.filter(c=>c.t!='Terra'),ns=mzQ(sp);
  const avg=ns?sp.reduce((s,c)=>s+(c.c||0)*c.q,0)/ns:0,own=pool.reduce((s,c)=>s+Math.min(mzOwn(c).q,c.q),0);
  const box=(t,h)=>h?`<div class="ppbox"><h4>${t}</h4>${h}</div>`:'',bar=(l,v,mx,t)=>`<div class="ppb"><span>${l}</span><i><u style="width:${mx?Math.min(100,Math.round(v/mx*100)):0}%"></u></i><b>${t||v}</b></div>`;
  const b=[0,0,0,0,0,0,0,0];sp.forEach(c=>{b[Math.min(7,Math.floor(c.c||0))]+=c.q});const mx=Math.max(1,...b);
  const curve=ns?`<div class="ppcv">${b.map((v,i)=>`<div><b>${v||''}</b><i style="height:${(v/mx*20).toFixed(1)}mm"></i><small>${i==7?'7+':i}</small></div>`).join('')}</div>`:'';
  const ty=mzGroups(pool).map(([k,a])=>[k,mzQ(a)]),tm=Math.max(1,...ty.map(x=>x[1]));
  const pip={W:0,U:0,B:0,R:0,G:0};sp.forEach(c=>(String(c.m||'').match(/\{[^}]+\}/g)||[]).forEach(s=>{for(const k in pip)if(s.includes(k))pip[k]+=c.q}));
  const pt=Object.values(pip).reduce((x,y)=>x+y,0),col=Object.keys(pip).filter(k=>pip[k]).map(k=>bar(msi(k),pip[k],pt,Math.round(pip[k]/pt*100)+'%')).join('');
  const fm=main&&typeof fmShort=='function'?fmShort(d):'';
  const tiles=[[n,n==1?'carta':'carte'],[avg.toFixed(2).replace('.',','),'costo medio'],[n-ns,'terre'],[`${own}/${n}`,'possedute']];
  const ro=main&&roles?SPROLES.map(([k,l,,t])=>{const v=mzQ(pool.filter(c=>roles[k].includes(c.n))),g=k=='cnt'?(pip.U?3:0):t;return bar(l,v,g||v,g?`${v} / ${g}`:v)}).join(''):'';
  let tr='';const X=main?trCalc(d,{roles}):null;
  if(X&&!X.wait)tr=`<div class="pptl">Terre: <b>${X.L}</b> · consigliate <b>${X.rec}</b></div>`+X.cols.map(k=>{const q=X.need[k];return bar(msi(k),X.src[k],q?q.v:X.src[k],q?`${X.src[k]} / ${q.v}`:X.src[k])}).join('')+(X.cols.length?'<small>Fonti di mana presenti / necessarie</small>':'');
  return `<div class="ppan"><div class="ppts">${tiles.map(([v,l])=>`<div><b>${v}</b><small>${l}</small></div>`).join('')}${fm?`<div class="ppfm"><b>${fm}</b><small>formato</small></div>`:''}</div>
  <div class="ppgr">${box('Curva di mana',curve)}${box('Tipi',ty.map(([k,v])=>bar(esc(k),v,tm)).join(''))}${box('Colori',col)}${box('Ruoli',ro)}${box('Base di mana',tr)}</div></div>`;
}
function prPage(roles){
  const d=PR.d,o=PR.o;mzIdx=mzIndex();
  return prNow(PR.z.map((z,i)=>{const cs=prCards(d,z);if(!cs.length)return '';
    const cm=fmCmd(d,cs,z).cm,rest=cs.filter(c=>!cm.includes(c));
    const part=z=='b'&&cs.length<d.cards.filter(c=>c.z=='b').length;
    return `<div class="pp${i?' ppnew':''}"><div class="pphd"><h2>${esc(d.n)}</h2><span>${d.k!='w'?ZN[z]+(part?' (carte scelte)':'')+' · ':''}${mzQ(cs)} ${mzQ(cs)==1?'carta':'carte'} · ${new Date().toLocaleDateString('it-IT')}</span></div>
    ${o.an?prAn(d,z,cs,roles):''}${cm.length?prCmd(d,cm):''}${o.f=='t'?prText(d,rest):o.f=='r'?prStacks(d,rest):prGrid(d,rest)}</div>`}).join(''));
}
const prWait=(p,ms)=>Promise.race([p,new Promise(z=>setTimeout(()=>z(null),ms))]).catch(()=>null);
async function prGo(){
  const d=PR.d,id=++PR.run,ok=()=>PR.run==id&&openSh=='shPr',root=$('#lab-print');let roles=null;
  PR.busy=true;PR.msg='Preparo la stampa…';prDraw();
  try{
    if(d.k!='w'&&PR.z.includes(mzZones(d)[0])){
      if(PR.o.an)prMsg('Preparo l\'analisi…');const pool=spPool(d);
      /* I dati di Scryfall servono anche senza analisi, per riconoscere il commander */
      [roles]=await Promise.all([PR.o.an?prWait(anRoles(pool,ok),20000):null,prWait(fmLoad(pool.map(c=>c.n)),20000)]);
      if(!ok())return;
      /* Nessuna carta in nessun ruolo: Scryfall non ha risposto, meglio non stampare degli zeri */
      if(roles&&!Object.values(roles).some(a=>a.length))roles=null;
    }
    root.innerHTML=prPage(roles);
    /* Le immagini devono essere già scaricate quando si apre la finestra di stampa */
    const t0=Date.now();
    for(;;){
      const a=[...root.querySelectorAll('img')],n=a.filter(x=>x.complete).length;
      if(n==a.length||Date.now()-t0>60000)break;
      prMsg(`Carico le immagini… ${n}/${a.length}`);await new Promise(z=>setTimeout(z,150));if(!ok())return;
    }
    let ko=0;root.querySelectorAll('img.ppi').forEach(x=>{if(x.complete&&x.naturalWidth)return;ko++;const s=document.createElement('div');s.className='ppn';s.textContent=x.alt;x.replaceWith(s)});
    PR.msg=ko?`${ko==1?'1 immagine non caricata: al suo posto c\'è':`${ko} immagini non caricate: al loro posto c'è`} il nome.`:'';
    if(PR.o.an&&d.k!='w'&&PR.z.includes(mzZones(d)[0])&&!roles)PR.msg+=' Ruoli non disponibili: Scryfall non risponde.';
    /* Il titolo della pagina diventa il nome del PDF */
    const t=document.title;document.title=d.n;addEventListener('afterprint',()=>{document.title=t},{once:true});
    if(typeof NAT!='undefined'&&NAT&&NAT.stampa)NAT.stampa().catch(()=>{});else window.print();
  }finally{if(PR.run==id){PR.busy=false;prDraw()}}
}
$('#shPr').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const D=b.dataset;
  if(D.pr=='x'){closeSheet(true);return}
  if(PR.busy)return;
  if(D.pr=='go'){prGo();return}
  if(D.pf)PR.o.f=D.pf;else if(D.pg)PR.o.g=D.pg;else if(D.ps)PR.o.s=D.ps;else return;
  prSave();
});
$('#shPr').addEventListener('change',e=>{
  const D=e.target.dataset;
  if(D.pz)PR.z=mzZones(PR.d).filter(z=>z==D.pz?e.target.checked:PR.z.includes(z));
  else if(D.po)PR.o[D.po]=e.target.checked?1:0;else return;
  prSave();
});
function prSave(){PR.msg='';try{localStorage.setItem('libpr',JSON.stringify(PR.o))}catch(e){}prDraw()}
