/* Libreria Carte - bib.js (v3.16.0: espansioni intere nelle file)
   Bibliotecario nella Home: Nuove carte (scatola per le carte senza posizione), Riordina (spostamenti tra scatole)
   e Racconta (la collezione in parole). Le espansioni già in una scatola si assegnano senza IA; all'IA arrivano
   solo conteggi e nomi di espansioni, mai le singole carte. Ogni modifica chiede conferma. */
const BIB={t:'n',n:0,nw:null,rd:null,rc:null};
const bibCap=()=>{try{return +localStorage.getItem('libcap')||800}catch(e){return 800}};
const bibCapB=()=>{try{return JSON.parse(localStorage.getItem('libcapb')||'{}')}catch(e){return{}}};
const capOf=b=>typeof posParse=='function'&&posParse(b)?casCap(b):(+bibCapB()[b]||bibCap());
const bibF=v=>Number(v||0).toLocaleString('it-IT');
function bibBoxes(){
  const B={},free={};
  db.cards.forEach(c=>{const s=String(c.set||'?').toUpperCase(),l=String(c.loc||'').trim();
    if(!l){free[s]=(free[s]||0)+(c.qty||0);return}
    const x=B[l]=B[l]||{q:0,s:{}};x.q+=c.qty||0;x.s[s]=(x.s[s]||0)+(c.qty||0)});
  return{B,free};
}
const bibSet=c=>{const x=(ES.sets||[]).find(y=>y.c==c);return x?{c,n:x.n,anno:x.d.slice(0,4),blocco:x.bl||''}:{c,n:(db.sn||{})[c]||c,anno:'',blocco:''}};
const bibData=B=>({capienza:casOn()?CAS.cap:bibCap(),formato_posizioni:casOn()?'C<cassetto>-F<fila> (es. C2-F3); i numeri semplici sono vecchie scatole':'numeri di scatola',posizioni_libere:casOn()?casFree(B,12):[],scatole:Object.keys(B).sort(nat).map(b=>({b,capienza:capOf(b),carte:B[b].q,espansioni:Object.entries(B[b].s).map(([c,q])=>({...bibSet(c),q}))}))});
const bibNext=B=>(casOn()&&casFree(B))||String(Math.max(0,...Object.keys(B).map(x=>parseInt(x)).filter(x=>!isNaN(x)))+1);
const bibBar=(b,q,add)=>{const cap=capOf(b),t=q+(add||0),w=Math.min(100,Math.round(t/cap*100));
  return `<div class="bibb"><span><span class="plate">${esc(b)}</span> ${bibF(q)}${add?` → <b>${bibF(t)}</b>`:''} / ${bibF(cap)}${t>cap?' <small class="no">troppo piena</small>':''}</span><span class="fill"><i class="${t>cap?'ov':t>cap*.9?'hi':''}" style="width:${w}%"></i></span></div>`};

/* Nuove carte: ogni espansione va in una fila INTERA, mai a metà tra due file.
   Un'espansione = il set principale con i suoi set collegati (Commander, pedine, promo dello stesso set).
   Ordine di calcolo: prima le tue scelte, poi le espansioni che hanno già una fila, poi le nuove dalla più vecchia.
   Per ogni espansione: resta nella sua fila se c'è posto; altrimenti si sposta TUTTA (vecchie + nuove) nella prima
   fila con posto sufficiente; se è più grande di una fila occupa file vuote consecutive, dall'inizio della prima. */
const BRC={S:null,m:new Map()};
const bibRoot=c=>{const S=ES.sets;if(!S)return c;if(BRC.S!==S){BRC.S=S;BRC.m=new Map(S.map(x=>[x.c,x]))}let s=BRC.m.get(c),g=0;while(s&&s.p&&g++<3){const p=BRC.m.get(s.p);if(!p)break;s=p}return s?s.c:c};
const bibDate=c=>{const s=(ES.sets||[]).find(x=>x.c==c);return s?s.d:''};
function bibPlan(){
  const{B,free}=bibBoxes(),rows=casAll(),inR=new Set(rows),used={},cap=r=>casCap(r),G=new Map();
  rows.forEach(r=>used[r]=B[r]?B[r].q:0);
  Object.entries(free).forEach(([c,q])=>{const k=bibRoot(c);let g=G.get(k);if(!g)G.set(k,g={k,codes:[],q:0,rows:[],mv:[],hq:0,src:''});g.codes.push(c);g.q+=q});
  G.forEach(g=>{g.home={};rows.forEach(r=>{if(!B[r])return;let n=0;Object.entries(B[r].s).forEach(([c,q])=>{if(bibRoot(c)==g.k)n+=q});if(n)g.home[r]=n});
    g.hl=Object.keys(g.home).sort(nat);g.hq=g.hl.reduce((s,r)=>s+g.home[r],0);g.d=bibDate(g.k)});
  const ov=(BIB.nw&&BIB.nw.ov)||{},list=[...G.values()];
  const rank=g=>ov[g.k]!=null?0:g.hl.length?1:2;
  list.sort((a,b)=>rank(a)-rank(b)||(a.d||'9999').localeCompare(b.d||'9999')||bibSet(a.k).n.localeCompare(bibSet(b.k).n));
  const fit=n=>rows.find(r=>used[r]+n<=cap(r));
  /* file vuote consecutive (preferendo lo stesso cassetto) che bastano per n carte */
  const run=n=>{for(const same of[1,0])for(let i=0;i<rows.length;i++){if(used[rows[i]])continue;let t=0,j=i,o=[];
    while(j<rows.length&&!used[rows[j]]&&(!same||posParse(rows[j]).c==posParse(rows[i]).c)){o.push(rows[j]);t+=cap(rows[j]);if(t>=n)return o;j++}}return null};
  list.forEach(g=>{
    if(ov[g.k]!=null){if(ov[g.k]){g.rows=[{r:ov[g.k],room:Infinity}];g.src='tu';if(inR.has(ov[g.k]))used[ov[g.k]]+=g.q}return}
    if(g.hl.length==1){const r=g.hl[0];if(used[r]+g.q<=cap(r)){g.rows=[{r,room:Infinity}];g.src='casa';used[r]+=g.q;return}}
    const tot=g.q+g.hq;g.hl.forEach(r=>used[r]-=g.home[r]);
    const r=fit(tot);
    if(r){g.rows=[{r,room:Infinity}];g.mv=g.hl.slice();g.src=g.hl.length?'sposta':'nuova';used[r]+=tot;return}
    const o=run(tot);
    if(o){let left=tot;g.rows=o.map((x,i)=>{const n=i==o.length-1?left:cap(x);left-=n;used[x]+=n;return{r:x,room:i==o.length-1?Infinity:cap(x)}});g.mv=g.hl.slice();g.src='grande';return}
    g.hl.forEach(r=>used[r]+=g.home[r]);
    const h=g.hl.find(r=>used[r]+g.q<=cap(r));   /* già divisa da prima: le nuove vanno in una delle sue file */
    if(h){g.rows=[{r:h,room:Infinity}];g.src='casa';used[h]+=g.q;return}
    const ai=BIB.nw&&BIB.nw.a&&BIB.nw.a[g.k];if(ai){g.rows=[{r:ai.b,room:Infinity}];g.src='ia';g.perche=ai.perche;if(inR.has(ai.b))used[ai.b]+=g.q;return}
    g.src='';
  });
  return{B,used,list,rows};
}
/* Senza cassetti (solo vecchie scatole): proposta semplice per espansione */
function bibNuove(){
  const{B,free}=bibBoxes(),rows=Object.entries(free).sort((a,b)=>b[1]-a[1]).map(([c,q])=>{
    let home='',mx=0;Object.keys(B).forEach(b=>{const v=B[b].s[c]||0;if(v>mx){mx=v;home=b}});
    const ai=BIB.nw&&BIB.nw.a&&BIB.nw.a[c],ov=BIB.nw&&BIB.nw.ov&&BIB.nw.ov[c],b=ov!=null?ov:home||(ai&&ai.b)||'';
    return{k:c,codes:[c],q,hq:0,mv:[],rows:b?[{r:b,room:Infinity}]:[],src:ov!=null?'tu':home?'casa':ai?'ia':'',perche:!home&&ai?ai.perche:''};
  });
  return{B,list:rows};
}
const bibGet=()=>casOn()?bibPlan():bibNuove();
function bibWhy(g){
  const R=g.rows.map(x=>x.r);
  if(g.src=='casa')return 'già lì: c\'è ancora posto';
  if(g.src=='nuova')return 'fila con posto per tutta l\'espansione';
  if(g.src=='sposta')return `nella sua fila non c'entra più: sposto tutta l'espansione (${bibF(g.hq)} già lì + ${bibF(g.q)} nuove)`;
  if(g.src=='grande')return `più grande di una fila: occupa ${R.length} file di seguito, da ${R[0]} a ${R[R.length-1]}${g.hq?` (sposto anche le ${bibF(g.hq)} già in collezione)`:''}`;
  if(g.src=='tu')return 'scelta da te';
  if(g.src=='ia')return 'IA'+(g.perche?': '+g.perche:'');
  return casOn()?'nessuna fila ha posto per tutta l\'espansione: aggiungi file o cassetti':'';
}
function bibDrawN(){
  const P=bibGet(),L=P.list,tot=L.reduce((s,g)=>s+g.q,0),unk=L.filter(g=>!g.rows.length);
  if(!L.length)return '<small class="rqhint">Tutte le carte hanno una posizione.</small>';
  const S=BIB.nw||{},add={};
  if(casOn())P.rows.forEach(r=>{const d=P.used[r]-(P.B[r]?P.B[r].q:0);if(d)add[r]=d});
  else L.forEach(g=>{if(g.rows[0])add[g.rows[0].r]=(add[g.rows[0].r]||0)+g.q});
  L.forEach(g=>{if(g.src=='tu'||g.src=='ia'){const r=g.rows[0].r;if(!(r in add)&&!(casOn()&&P.rows.includes(r)))add[r]=(add[r]||0)+g.q}});
  let h=`<div class="bibg"><div><small class="rqh">${bibF(tot)} carte senza posizione · ${L.length} espansioni</small>`;
  if(casOn())h+=`<small class="rqhint">Ogni espansione va in una fila intera, mai divisa tra due file. Le più grandi di una fila occupano file vuote di seguito.</small>`;
  h+=L.map(g=>{const s=bibSet(g.k),R=g.rows.map(x=>x.r),why=bibWhy(g),sub=g.codes.filter(c=>c!=g.k).length;
    return `<div class="bibr"><span class="n">${ssi(g.k)} ${esc(s.n)} <small>· ${bibF(g.q)}${s.anno?' · '+esc(s.anno):''}${sub?` · +${sub} collegat${sub==1?'o':'i'}`:''}</small>${why?`<br><small class="softt${g.src==''?' no':''}">${esc(why)}</small>`:''}</span><span class="bibsrc">${R.length>1?esc(R.join(' + ')):g.src=='casa'?'già nella':g.src=='ia'?'IA':g.src=='tu'?'tua scelta':g.src=='sposta'?'sposto':g.src?'nuova':'?'}</span><input class="bibin" data-bn="${esc(g.k)}" value="${esc(R[0]||'')}" placeholder="?" size="4" aria-label="Posizione per ${esc(s.n)}"></div>`}).join('');
  if(S.busy)h+=`<p class="iabz">${esc(S.busy)}</p>`;else if(S.err)h+=`<p class="no">${esc(S.err)}</p>`;
  if(S.spiega)h+=`<p class="iapl">${esc(S.spiega)}</p>`;
  h+=`<div class="iaft">${unk.length?`<button data-bi="nai">✦ Chiedi all'IA la posizione per ${unk.length} espansion${unk.length==1?'e':'i'} senza posto</button>`:''}<button class="p" data-bi="nap">Assegna tutte</button></div></div>`;
  h+=`<div><small class="rqh">Posizioni coinvolte</small>${Object.keys(add).sort(nat).map(b=>bibBar(b,P.B[b]?P.B[b].q:0,add[b])).join('')||'<small class="rqhint">Scrivi o fatti proporre una posizione (es. 2-3).</small>'}</div></div>`;
  return h;
}
async function bibAskN(){
  const{B,list}=bibGet(),unk=list.filter(g=>!g.rows.length);if(!unk.length)return;
  const id=++BIB.n;BIB.nw={...(BIB.nw||{}),busy:'Scelgo le posizioni per le espansioni senza posto…',err:''};bibDraw();
  try{
    await esSets().catch(()=>{});
    const dati={...bibData(B),nuove:unk.map(g=>({...bibSet(g.k),q:g.q})),prossima_scatola_nuova:bibNext(B)};
    const r=await iaCall({tipo:'posto',dati},'');if(id!=BIB.n)return;
    const a={...((BIB.nw&&BIB.nw.a)||{})};
    (r.assegna||[]).forEach(x=>{const b=posNorm(x.b);if(unk.some(u=>u.k==x.c)&&/^[\w.\-]{1,12}$/.test(b))a[x.c]={b,perche:x.perche}});
    BIB.nw={...(BIB.nw||{}),a,busy:'',spiega:r.spiega||''};
  }catch(e){if(id!=BIB.n)return;BIB.nw={...(BIB.nw||{}),busy:'',err:'L\'IA non risponde: '+String(e.message||e)}}
  bibDraw();
}
/* Mette le carte dell'espansione nelle file del piano: in ordine di set e numero; se le file sono più d'una
   riempie ciascuna fino alla capienza (una riga di carte con più copie può essere divisa tra due file). */
function bibPut(g){
  const codes=new Set(casOn()?null:g.codes),isG=c=>{const s=String(c.set||'?').toUpperCase();return casOn()?bibRoot(s)==g.k:codes.has(s)};
  const cs=db.cards.filter(c=>{const l=String(c.loc||'').trim();return isG(c)&&(!l||g.mv.includes(l))});
  cs.sort((a,b)=>((a.set||'').toUpperCase()==g.k?0:1)-((b.set||'').toUpperCase()==g.k?0:1)||nat(a.set||'',b.set||'')||nat(a.num||'',b.num||'')||String(a.name).localeCompare(String(b.name)));
  let i=0,room=g.rows[0].room;
  cs.forEach(c=>{
    let q=c.qty||0;
    while(i<g.rows.length-1&&room<=0){i++;room=g.rows[i].room}
    while(q>room&&i<g.rows.length-1){
      const nf=Math.min(c.foil||0,room),cp={...c,qty:room,loc:g.rows[i].r};if(nf)cp.foil=nf;else delete cp.foil;
      db.cards.push(cp);c.qty-=room;if(nf)c.foil-=nf;q-=room;i++;room=g.rows[i].room;
    }
    c.loc=g.rows[i].r;room-=q;
  });
}
function bibApplyN(){
  const{list}=bibGet(),ok=list.filter(g=>g.rows.length);if(!ok.length)return;
  const n=ok.reduce((s,g)=>s+g.q,0),mv=ok.filter(g=>g.mv.length),mq=mv.reduce((s,g)=>s+g.hq,0);
  if(!confirm(`Assegnare una posizione a ${bibF(n)} carte di ${ok.length} espansioni?`+(mv.length?`\nSposto anche ${bibF(mq)} carte già in collezione di ${mv.length} espansion${mv.length==1?'e':'i'}, così restano intere.`:'')+(ok.length<list.length?`\n${list.length-ok.length} espansioni restano senza posizione.`:'')))return;
  ok.forEach(bibPut);
  BIB.nw=null;save();renderHome();
}
/* Riordina */
function bibDrawR(){
  const{B}=bibBoxes(),bs=Object.keys(B).sort(nat),S=BIB.rd||{};
  if(!bs.length)return '<small class="rqhint">Ancora nessuna carta in posizione.</small>';
  const over=bs.filter(b=>B[b].q>capOf(b));
  let h=`<div class="bibg"><div><small class="rqh">${bs.length} posizioni usate${over.length?` · ${over.length} troppo pien${over.length==1?'a':'e'}`:''}</small>${bs.map(b=>bibBar(b,B[b].q)).join('')}</div><div>`;
  if(S.busy)h+=`<p class="iabz">${esc(S.busy)}</p>`;else if(S.err)h+=`<p class="no">${esc(S.err)}</p>`;
  if(S.mosse){
    h+=S.spiega?`<p class="iapl">${esc(S.spiega)}</p>`:'';
    h+=S.mosse.length?S.mosse.map((x,i)=>{const s=bibSet(x.c),q=(B[x.da]&&B[x.da].s[x.c])||0;
      return `<div class="bibr${x.done?' done':''}"><span class="n">${ssi(x.c)} ${esc(s.n)} <small>· ${bibF(x.done?x.q:q)}</small><br><small>${esc(x.perche||'')}</small></span><span><span class="plate">${esc(x.da)}</span> → <span class="plate">${esc(x.a)}</span></span>${x.done?'<small>✓ fatto</small>':q?`<button data-bm="${i}">Sposta</button>`:'<small class="no">non più valida</small>'}</div>`}).join('')+(S.mosse.some(x=>!x.done)?`<div class="iaft"><button class="p" data-bi="rall">Applica tutte</button></div>`:''):'<small class="rqhint">Va già tutto bene così.</small>';
  }
  h+=`<div class="iaft"><button data-bi="rai">✦ Proponi un riordino</button></div><small class="rqhint">Ogni spostamento cambia la posizione di tutte le carte di quell'espansione che stanno nella posizione di partenza.</small></div></div>`;
  return h;
}
async function bibAskR(){
  const{B}=bibBoxes();if(!Object.keys(B).length)return;
  const id=++BIB.n;BIB.rd={busy:'Studio cassetti e scatole…'};bibDraw();
  try{
    await esSets().catch(()=>{});
    const r=await iaCall({tipo:'riordina',dati:{...bibData(B),prossima_scatola_nuova:bibNext(B)}},'');if(id!=BIB.n)return;
    const mosse=(r.mosse||[]).map(x=>({...x,da:posNorm(x.da),a:posNorm(x.a)})).filter(x=>B[x.da]&&B[x.da].s[x.c]&&x.a&&x.a!=x.da&&/^[\w.\-]{1,12}$/.test(x.a));
    BIB.rd={mosse,spiega:r.spiega||''};
  }catch(e){if(id!=BIB.n)return;BIB.rd={err:'L\'IA non risponde: '+String(e.message||e)}}
  bibDraw();
}
function bibMove(xs){
  const{B}=bibBoxes(),ok=xs.filter(x=>!x.done&&B[x.da]&&B[x.da].s[x.c]);if(!ok.length)return;
  const n=ok.reduce((s,x)=>s+B[x.da].s[x.c],0);
  if(!confirm(ok.length==1?`Spostare ${bibF(n)} carte di ${bibSet(ok[0].c).n} da ${posName(ok[0].da)} a ${posName(ok[0].a)}?`:`Applicare ${ok.length} spostamenti (${bibF(n)} carte)?`))return;
  ok.forEach(x=>{x.q=B[x.da].s[x.c];db.cards.forEach(c=>{if(String(c.loc||'').trim()==x.da&&String(c.set||'?').toUpperCase()==x.c)c.loc=x.a});x.done=true});
  save();renderHome();
}

/* Racconta: statistiche calcolate dall'app, scritte dall'IA */
function bibStats(){
  const cs=db.cards,inf=c=>(db.info||{})[ik(c)]||{},n=cs.reduce((s,c)=>s+(c.qty||0),0),cat={},sets={},anni={},{B,free}=bibBoxes();
  let foil=0;
  cs.forEach(c=>{const q=c.qty||0,t=inf(c).t||'Non classificata',s=String(c.set||'?').toUpperCase();cat[t]=(cat[t]||0)+q;if(c.foil)foil+=q;
    const x=sets[s]=sets[s]||{q:0,u:new Set()};x.q+=q;x.u.add(String(c.num||c.name));
    const a=bibSet(s).anno;if(a){const d=a.slice(0,3)+'0';anni[d]=(anni[d]||0)+q}});
  const top=Object.entries(sets).sort((a,b)=>b[1].q-a[1].q).slice(0,8).map(([c,x])=>({...bibSet(c),carte:x.q}));
  const comp=Object.entries(sets).map(([c,x])=>{const s=(ES.sets||[]).find(y=>y.c==c),k=s&&(s.ps||s.k);return k?{nome:s.n,completamento:Math.min(100,Math.round(x.u.size/k*100))}:null}).filter(Boolean).sort((a,b)=>b.completamento-a.completamento).slice(0,6);
  const bs=Object.keys(B).sort(nat).map(b=>({b,carte:B[b].q,riempimento:Math.round(B[b].q/capOf(b)*100)}));
  return{carte_totali:n,stampe_diverse:cs.length,espansioni:Object.keys(sets).length,foil,senza_scatola:Object.values(free).reduce((a,b)=>a+b,0),per_tipo:cat,per_decennio:anni,espansioni_piu_ricche:top,espansioni_piu_complete:comp,scatole:bs,mazzi:Object.values(typeof mzD=='function'?mzD():{}).filter(d=>d.k=='m').length,bozze:Object.values(typeof mzD=='function'?mzD():{}).filter(d=>d.k=='b').length};
}
function bibDrawC(){
  const S=BIB.rc||{};let h='';
  if(S.busy)h+=`<p class="iabz">${esc(S.busy)}</p>`;else if(S.err)h+=`<p class="no">${esc(S.err)}</p>`;
  else if(S.r)h+=`<div class="iasp"><h3 class="bibt">${esc(S.r.titolo||'La tua collezione')}</h3><p>${esc(S.r.testo||'')}</p>${(S.r.curiosita||[]).length?`<ul>${S.r.curiosita.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}<small>I numeri li calcola l'app, l'IA li racconta.</small></div>`;
  return h+`<div class="iaft"><button class="p" data-bi="cai">✦ ${S.r?'Racconta di nuovo':'Raccontami la collezione'}</button></div>`;
}
async function bibAskC(){
  if(!db.cards.length)return;const id=++BIB.n;BIB.rc={busy:'Sfoglio la collezione…'};bibDraw();
  try{await esSets().catch(()=>{});const r=await iaCall({tipo:'racconta',dati:bibStats()},'');if(id!=BIB.n)return;BIB.rc={r}}
  catch(e){if(id!=BIB.n)return;BIB.rc={err:'L\'IA non risponde: '+String(e.message||e)}}
  bibDraw();
}

function bibDraw(){
  const el=$('#bib');if(!el)return;
  if(casOn()&&!ES.sets&&!BIB.ls){BIB.ls=1;esSets().then(()=>{if(BIB.t=='n')bibDraw()}).catch(()=>{})}   /* serve per unire i set collegati */
  const body=BIB.t=='n'?bibDrawN():BIB.t=='r'?bibDrawR():bibDrawC(),fr=Object.values(bibBoxes().free).reduce((a,b)=>a+b,0);
  el.innerHTML=`<div class="bibh"><h3>✦ Bibliotecario</h3>${casOn()?'<button id="bibcas" class="lnk">Cassetti e capienze</button>':`<label class="bibcap">Capienza scatola <input id="bibcap" type="number" min="50" step="50" value="${bibCap()}"></label>`}</div>
  ${mzSeg([['n',`Nuove carte${fr?' · '+bibF(fr):''}`],['r','Riordina'],['c','Racconta']],BIB.t,'bt')}<div class="bibx">${body}</div>
  <small class="rqhint">Capienza diversa per una fila o una scatola: tieni premuto il suo riquadro qui sopra.</small>`;
}
$('#bib').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id=='bibcas'){casOpen();return}
  if(b.dataset.bt){BIB.t=b.dataset.bt;bibDraw();return}
  const a=b.dataset.bi;
  if(a=='nai')bibAskN();else if(a=='nap')bibApplyN();else if(a=='rai')bibAskR();else if(a=='cai')bibAskC();
  else if(a=='rall'&&BIB.rd&&BIB.rd.mosse){bibMove(BIB.rd.mosse)}
  else if(b.dataset.bm!=null&&BIB.rd&&BIB.rd.mosse){bibMove([BIB.rd.mosse[+b.dataset.bm]])}
});
$('#bib').addEventListener('change',e=>{
  const t=e.target;
  if(t.id=='bibcap'){const v=Math.max(50,parseInt(t.value)||800);try{localStorage.setItem('libcap',v)}catch(_){}renderHome();return}
  if(t.dataset.bn){BIB.nw=BIB.nw||{};BIB.nw.ov=BIB.nw.ov||{};BIB.nw.ov[t.dataset.bn]=posNorm(t.value);bibDraw()}
});
/* Capienza della singola scatola: pressione lunga sul riquadro (o tasto destro sul PC) */
(function(){
  let tm=0;const sh=$('#hshelf');
  const ask=k=>{if(!k)return;if(posParse(k)){const v=prompt(`Capienza di ${posName(k)} (vuoto = ${CAS.cap} come le altre file)`,(CAS.cp||{})[k]||'');if(v==null)return;const n=parseInt(v);CAS.cp={...CAS.cp};if(n>0)CAS.cp[k]=n;else delete CAS.cp[k];casSave();renderHome();return}const m=bibCapB(),v=prompt(`Capienza della scatola ${k} (vuoto = ${bibCap()} come le altre)`,m[k]||'');if(v==null)return;const n=parseInt(v);if(n>0)m[k]=n;else delete m[k];try{localStorage.setItem('libcapb',JSON.stringify(m))}catch(_){}renderHome()};
  sh.addEventListener('pointerdown',e=>{const b=e.target.closest('.box,.lkr');if(!b)return;clearTimeout(tm);tm=setTimeout(()=>{tm=-1;ask(b.dataset.loc)},650)});
  ['pointerup','pointerleave','pointercancel'].forEach(x=>sh.addEventListener(x,()=>{if(tm>0)clearTimeout(tm)}));
  sh.addEventListener('click',e=>{if(tm==-1){tm=0;e.stopImmediatePropagation();e.preventDefault()}},true);
  sh.addEventListener('contextmenu',e=>{const b=e.target.closest('.box,.lkr');if(!b)return;e.preventDefault();ask(b.dataset.loc)});
})();
