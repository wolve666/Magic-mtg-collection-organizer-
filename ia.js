/* Libreria Carte - ia.js (v3.11.0)
   IA nei Mazzi: Costruisci (bozza da una richiesta), Completa la bozza (solo i ruoli che mancano) e Spiegami (una carta).
   L'IA (Workers AI tramite il Worker /chiedi) propone solo nomi e testi: l'app verifica ogni carta su Scryfall,
   mette prima quelle che possiedi con la scatola e aggiunge alla bozza solo quello che scegli tu. */
const IA={t:'b',st:null,n:0};
const iaW=()=>rqAiW();

async function iaCall(body,ck,force){
  if(ck&&!force){const c=rqAiC()[ck];if(c)return c}
  const r=await fetch(iaW()+'/chiedi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||j.errore)throw new Error(j.errore||'http '+r.status);
  if(ck)rqAiSave(ck,j);
  return j;
}

/* Verifica dei nomi su Scryfall (75 per richiesta) e nomi italiani (20 per ricerca) */
async function iaVerify(names){
  const out=new Map(),u=[...new Set(names.map(n=>String(n||'').trim()).filter(Boolean))];
  for(let i=0;i<u.length;i+=75){
    const j=await sfPost('/cards/collection',{identifiers:u.slice(i,i+75).map(name=>({name}))});
    ((j&&j.data)||[]).forEach(x=>{
      const f0=x.card_faces&&x.card_faces[0],c={n:x.name,s:x.set.toUpperCase(),u:x.collector_number,i:x.id,t:cat(x.type_line),c:x.cmc||0,m:x.mana_cost||(f0&&f0.mana_cost)||'',it:'',si:''};
      out.set(key(x.name),c);out.set(key(x.name.split(' // ')[0]),c);
      db.sn=db.sn||{};db.sn[c.s]=x.set_name;
    });
  }
  const cs=[...new Set(out.values())];
  for(let i=0;i<cs.length;i+=20){
    const q='('+cs.slice(i,i+20).map(c=>'!"'+c.n.replace(/"/g,'')+'"').join(' or ')+') lang:it';
    const r=await sf('/cards/search?unique=cards&q='+encodeURIComponent(q));
    ((r&&r.data)||[]).forEach(x=>{const c=out.get(key(x.name));if(c){const p=mzPn(x);if(p&&p!=c.n)c.it=p}});
  }
  return out;
}

/* Piano: per ogni ruolo prima le carte possedute, scelte le prime n; le altre restano come riserve */
async function iaPlan(res,d){
  const all=[res.comandante,...res.ruoli.flatMap(r=>r.carte)].filter(Boolean);
  const ver=await iaVerify(all);mzIdx=mzIndex();
  const inD=new Set(d.cards.map(c=>key(c.n))),used=new Set(),ko=[];
  let cmd=null;
  if(res.comandante){const c=ver.get(key(res.comandante));if(c&&!inD.has(key(c.n))){cmd={c,o:mzOwn(c),on:true};used.add(key(c.n))}}
  const R=res.ruoli.map(r=>{
    const cs=[];
    r.carte.forEach(n=>{const c=ver.get(key(n));if(!c){ko.push(n);return}const k=key(c.n);if(used.has(k)||inD.has(k))return;used.add(k);cs.push({c,o:mzOwn(c)})});
    cs.sort((a,b)=>(b.o.q>0)-(a.o.q>0));
    cs.forEach((x,i)=>x.on=i<r.n);
    return{r:r.r,n:r.n,cs};
  }).filter(r=>r.cs.length);
  return{R,cmd,ko,spiega:res.spiega||''};
}

const iaNm=(d,c)=>mzLg(d,c)=='it'&&c.it?c.it:c.n;
const iaZ=d=>d.k=='b'?'b':'l';
const iaAll=P=>[...(P.cmd?[P.cmd]:[]),...P.R.flatMap(r=>r.cs)];

function iaSpH(o,d){
  const nm=n=>{const c=d&&d.cards.find(x=>x.n==n);return c?mzName(d,c):n};
  return `<div class="iasp"><p>${esc(o.cosa||'')}</p>${o.come?`<p><b>Come giocarla</b> · ${esc(o.come)}</p>`:''}${o.lega&&o.lega.length?`<p><b>Lega con</b> ${o.lega.map(n=>esc(nm(n))).join(', ')}</p>`:''}${o.consiglio?`<p><b>Consiglio</b> · ${esc(o.consiglio)}</p>`:''}${o.ruling&&o.ruling.length?`<div class="mzlbl">Chiarimenti ufficiali</div><ul>${o.ruling.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}<small>Spiegazione dell'IA basata sul testo e sui chiarimenti ufficiali di Scryfall.</small></div>`;
}

function iaDraw(){
  const d=mzD()[MZ.dk],el=$('#iax');if(!el)return;
  if(!d){el.innerHTML='';return}
  if(d.k!='b'&&IA.t=='b')IA.t='c';
  const S=IA.st&&IA.st.d==d.id&&IA.st.t==IA.t?IA.st:null;
  const tabs=[...(d.k=='b'?[['b','Costruisci']]:[]),['c','Completa'],['s','Spiegami']];
  let h=`<h3>✦ IA · ${esc(d.n)} <button class="lnk" data-ia="close">Chiudi</button></h3>${mzSeg(tabs,IA.t,'iat')}`;
  if(IA.t=='b')h+=`<div class="iain"><textarea id="iaq" rows="2" placeholder="mazzo Commander attorno a Krenko, prima con le mie carte">${esc(S&&S.q||'')}</textarea><button class="p" data-ia="go">Costruisci</button></div>`;
  else if(IA.t=='c')h+=`<div class="iain"><input id="iaq" placeholder="Nota facoltativa: più rimozioni, meno di 3 mana…" value="${esc(S&&S.q||'')}"><button class="p" data-ia="go">Completa la bozza</button></div><small class="rqhint">All'IA mando solo i nomi delle carte della ${d.k=='b'?'bozza':'lista'}, mai la collezione.</small>`;
  else if(!S)h+='<small class="rqhint">Tocca una carta della bozza e premi ✦ Spiegami nella sua scheda, oppure usalo dalla Ricerca.</small>';
  if(S){
    if(S.busy)h+=`<p class="iabz">${esc(S.busy)}</p>`;
    else if(S.err)h+=`<p class="no">${esc(S.err)}</p>`;
    else if(S.sp)h+=`<div class="mzlbl">${esc(S.cn||'')}</div>${iaSpH(S.sp,d)}<button class="lnk" data-ia="redo">Rifai la spiegazione</button>`;
    else if(S.P){
      const P=S.P,all=iaAll(P),sel=all.filter(x=>x.on&&!x.done),miss=sel.filter(x=>!x.o.q);
      const row=x=>`<button class="iac${x.on?' on':''}${x.done?' done':''}" data-ic="${esc(x.c.i)}"${x.done?' disabled':''}><span class="iack">${x.done?'✓':x.on?'■':''}</span><span class="n">${esc(iaNm(d,x.c))}${iaNm(d,x.c)!=x.c.n?`<small> · ${esc(x.c.n)}</small>`:''}<br><small>${mzMana(x.c.m)} ${esc(x.c.t||'')}</small></span>${x.o.q?`<span class="loc">${esc(x.o.locs.join(', '))} ×${x.o.q}</span>`:'<small class="no">manca</small>'}</button>`;
      h+=P.spiega?`<p class="iapl">${esc(P.spiega)}</p>`:'';
      if(P.cmd)h+=`<div class="iarh">Comandante</div>${row(P.cmd)}`;
      P.R.forEach(r=>{const on=r.cs.filter(x=>x.on),ow=on.filter(x=>x.o.q).length;
        h+=`<div class="iarh">${esc(r.r)} <b>${on.length}/${r.n} · ${ow} hai</b></div>${r.cs.map(row).join('')}`});
      if(P.ko.length)h+=`<small class="rqhint">Scartate perché non trovate su Scryfall: ${esc(P.ko.join(', '))}</small>`;
      h+=`<div class="iaft"><button class="p" data-ia="add">Aggiungi le scelte (${sel.length}) a ${ZN[iaZ(d)]}</button><button data-ia="wish">Mancanti scelte (${miss.length}) in Wishlist</button><button class="lnk" data-ia="redo">Rifai</button></div><small class="rqhint">Tocca una carta per sceglierla o toglierla: le riserve sono già in fondo a ogni ruolo.</small>`;
    }
  }
  el.innerHTML=h;
}

async function iaGo(force){
  const d=mzD()[MZ.dk];if(!d)return;
  const t=IA.t,id=++IA.n,inp=$('#iaq'),q=(inp?inp.value:'').trim();
  if(t=='s'){const S=IA.st;if(S&&S.c)iaSpiega(d,S.c,true);return}
  if(t=='b'&&q.length<3){inp&&inp.focus();return}
  const names=d.cards.filter(c=>c.z==(d.k=='b'?'b':'l')).map(c=>c.n);
  if(t=='c'&&names.length<3){IA.st={d:d.id,t,q,err:`Metti almeno 3 carte in ${ZN[iaZ(d)]} prima di completare.`};iaDraw();return}
  IA.st={d:d.id,t,q,busy:t=='b'?'Costruisco il mazzo… (circa 15-30 secondi)':'Guardo cosa manca alla bozza…'};iaDraw();
  try{
    const body=t=='b'?{tipo:'mazzo',q}:{tipo:'completa',q,carte:names};
    const ck=t=='b'?'mz|'+rqK(q):'';
    const res=await iaCall(body,ck,force);
    if(id!=IA.n)return;
    if(!res.ruoli||!res.ruoli.length)throw new Error('L\'IA non ha proposto carte: prova a riformulare.');
    IA.st.busy='Verifico le carte su Scryfall e nella tua collezione…';iaDraw();
    const P=await iaPlan(res,d);
    if(id!=IA.n)return;
    if(!iaAll(P).length)throw new Error('Nessuna carta proposta è nuova per questa bozza.');
    IA.st={d:d.id,t,q,P};
  }catch(e){if(id!=IA.n)return;IA.st={d:d.id,t,q,err:'L\'IA non risponde: '+String(e.message||e)}}
  iaDraw();
}

function iaAdd(onlyMiss){
  const d=mzD()[MZ.dk],S=IA.st;if(!d||!S||!S.P)return;
  const xs=iaAll(S.P).filter(x=>x.on&&!x.done&&(!onlyMiss||!x.o.q));if(!xs.length)return;
  const z=onlyMiss?'w':iaZ(d);
  xs.forEach(x=>{const ex=d.cards.find(c=>c.i==x.c.i&&c.z==z);if(ex)ex.q++;else d.cards.push({...x.c,id:mzId(),z,q:1});x.done=true});
  MZ.msg=`Aggiunte ${xs.length} carte in ${ZN[z]} con l'IA.`;mzSave(d);iaDraw();
}

/* Spiegami: testo e chiarimenti ufficiali da Scryfall, spiegati dall'IA in italiano */
async function iaSpBody(card,rul,bozza){
  const f=card.card_faces&&!card.oracle_text?card.card_faces:[card];
  const testo=f.map(x=>`${x.name} ${x.mana_cost||''}\n${x.type_line||''}\n${x.oracle_text||''}${x.power!=null?`\n${x.power}/${x.toughness}`:''}`).join('\n//\n');
  return{tipo:'spiega',carta:card.name,testo,ruling:(rul||[]).map(r=>r.comment),bozza:bozza||[]};
}
async function iaSpiega(d,c,force){
  IA.t='s';const id=++IA.n;
  IA.st={d:d.id,t:'s',c,cn:mzName(d,c),busy:'Leggo la carta e i chiarimenti ufficiali…'};
  if(openSh!='shIa')openSheet('shIa');iaDraw();
  try{
    const card=await sf('/cards/'+c.i);if(!card)throw new Error('Scryfall non risponde');
    const ru=await sf('/cards/'+c.i+'/rulings');
    const bz=[...new Set(d.cards.filter(x=>x.n!=c.n&&(x.z=='b'||x.z=='l')).map(x=>x.n))];
    const sp=await iaCall(await iaSpBody(card,ru&&ru.data,bz),'sp|'+key(c.n)+'|'+d.id+'|'+bz.length,force);
    if(id!=IA.n)return;IA.st={d:d.id,t:'s',c,cn:mzName(d,c),sp};
  }catch(e){if(id!=IA.n)return;IA.st={d:d.id,t:'s',c,cn:mzName(d,c),err:'L\'IA non risponde: '+String(e.message||e)}}
  iaDraw();
}
/* Spiegami nella Ricerca: usa la carta e i rulings già caricati */
async function iaSpiegaRq(force){
  const c=RQ.cd;if(!c)return;const id=++IA.n;
  RQ.spx={n:c.name,h:'<p class="iabz">Ci penso…</p>'};rqDetail();
  try{const sp=await iaCall(await iaSpBody(c,RQ.ru),'sp|'+key(c.name),force);if(id!=IA.n)return;RQ.spx={n:c.name,h:iaSpH(sp,null)}}
  catch(e){if(id!=IA.n)return;RQ.spx={n:c.name,h:`<p class="no">L'IA non risponde: ${esc(String(e.message||e))}</p>`}}
  if(RQ.cd&&RQ.cd.name==c.name)rqDetail();
}

$('#shIa').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.iat){IA.t=b.dataset.iat;iaDraw();return}
  const a=b.dataset.ia;
  if(a=='close'){closeSheet(true);return}
  if(a=='go'){iaGo(false);return}
  if(a=='redo'){iaGo(true);return}
  if(a=='add'){iaAdd(false);return}
  if(a=='wish'){iaAdd(true);return}
  if(b.dataset.ic&&IA.st&&IA.st.P){const x=iaAll(IA.st.P).find(y=>y.c.i==b.dataset.ic);if(x&&!x.done){x.on=!x.on;iaDraw()}}
});
$('#shIa').addEventListener('keydown',e=>{if(e.target.id=='iaq'&&e.key=='Enter'&&!e.shiftKey){e.preventDefault();iaGo(false)}});
