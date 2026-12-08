/* Libreria Carte - cassetti.js (v3.13.0)
   Cassetti e file: impostazioni (numero di cassetti, file per cassetto, capienza di ogni fila),
   formato delle posizioni "C2-F3" (cassetto 2, fila 3) usato in tutta l'app e conversione delle vecchie scatole.
   Le vecchie scatole (numeri semplici) restano valide finché non le converti. */
const CAS_DEF={n:5,f:4,cap:800,fc:{},cp:{},at:0};
let CAS=(()=>{try{return{...CAS_DEF,...JSON.parse(localStorage.getItem('libcas')||'{}')}}catch(e){return{...CAS_DEF}}})();
function casSave(fromCloud){
  if(!fromCloud)CAS.at=Date.now();
  try{localStorage.setItem('libcas',JSON.stringify(CAS))}catch(e){}
  if(!fromCloud&&typeof fb!='undefined'&&fb.on&&CASC.ref)CASC.ref.set(JSON.stringify(CAS)).catch(()=>{});
}
/* Posizioni */
const posParse=l=>{const m=/^C(\d+)-F(\d+)$/.exec(String(l||''));return m?{c:+m[1],f:+m[2]}:null};
const posCode=(c,f)=>`C${c}-F${f}`;
function posNorm(s){
  s=String(s==null?'':s).trim();if(!s)return '';
  let m=/^c(?:assetto)?\s*(\d+)\s*[-.\/,:·\s]?\s*f(?:ila)?\s*(\d+)$/i.exec(s)||/^(\d+)\s*[-.\/,:·\s]\s*(\d+)$/.exec(s);
  if(m)return posCode(+m[1],+m[2]);
  if((m=/^c(?:assetto)?\s*(\d+)$/i.exec(s)))return 'C'+(+m[1]);
  return s;
}
const posName=l=>{const p=posParse(l);return p?`Cassetto ${p.c} · Fila ${p.f}`:l?`Scatola ${l}`:'Senza posizione'};
/* "C3" = tutto il cassetto 3; altrimenti posizione esatta */
function posIn(loc,B){
  B=posNorm(B);if(!B)return true;loc=String(loc||'');
  const m=/^C(\d+)$/.exec(B);return m?loc.indexOf(B+'-F')===0:loc===B;
}
const casRows=c=>Math.max(0,+(CAS.fc||{})[c]||CAS.f||0);
const casCap=l=>+(CAS.cp||{})[l]||CAS.cap||800;
function casAll(){const o=[];for(let c=1;c<=CAS.n;c++)for(let f=1;f<=casRows(c);f++)o.push(posCode(c,f));return o}
const casOn=()=>CAS.n>0;
/* prima fila configurata ancora vuota (per le espansioni nuove) */
function casFree(B,k){const o=casAll().filter(x=>!B[x]);return k?o.slice(0,k):o[0]||''}

/* Sincronizzazione con Firebase: un solo valore, vince il più recente */
const CASC={ref:null};
function casCloudStart(){
  try{
    CASC.ref=firebase.database().ref('users/'+fb.uid+'/cassetti');
    CASC.ref.on('value',x=>{const v=x.val();if(!v){casSave(false);return}
      let r;try{r=typeof v=='string'?JSON.parse(v):v}catch(e){return}
      if((r.at||0)>(CAS.at||0)){CAS={...CAS_DEF,...r};casSave(true);if(typeof renderHome=='function')renderHome();if($('#shCas').classList.contains('on'))casDraw()}
      else if((r.at||0)<(CAS.at||0))casSave(false)});
  }catch(e){}
}
function casCloudStop(){try{if(CASC.ref)CASC.ref.off()}catch(e){}CASC.ref=null}

/* Foglio delle impostazioni */
const CV={map:null};
function casLegacy(){
  const m={};db.cards.forEach(c=>{const l=String(c.loc||'').trim();if(!l||posParse(l))return;m[l]=(m[l]||0)+(c.qty||0)});
  return Object.keys(m).sort(nat).map(b=>({b,q:m[b]}));
}
function casUsed(){const u={};db.cards.forEach(c=>{const l=String(c.loc||'');if(posParse(l))u[l]=(u[l]||0)+(c.qty||0)});return u}
/* proposta: le scatole in ordine riempiono le file in ordine, senza superare la capienza */
function casPropose(){
  const L=casLegacy(),U=casUsed(),rows=casAll(),m={};let i=0,used={...U};
  L.forEach(x=>{
    while(i<rows.length&&(used[rows[i]]||0)>0&&(used[rows[i]]||0)+x.q>casCap(rows[i]))i++;
    if(i>=rows.length){m[x.b]='';return}
    m[x.b]=rows[i];used[rows[i]]=(used[rows[i]]||0)+x.q;
    if(used[rows[i]]>=casCap(rows[i]))i++;
  });
  return m;
}
function casDraw(){
  const el=$('#casx');if(!el)return;
  const f=v=>Number(v||0).toLocaleString('it-IT'),U=casUsed(),L=casLegacy(),rows=casAll(),undo=db.cards.some(c=>c.pl!=null);
  let h=`<div class="cas3"><label>Cassetti<input type="number" min="0" max="40" data-cs="n" value="${CAS.n}"></label><label>File per cassetto<input type="number" min="1" max="40" data-cs="f" value="${CAS.f}"></label><label>Capienza di una fila<input type="number" min="10" step="10" data-cs="cap" value="${CAS.cap}"></label></div>
  <small class="rqhint">Le posizioni si scrivono come <b>C2-F3</b> (cassetto 2, fila 3). Puoi digitare anche <b>2-3</b>, <b>2.3</b> o <b>2 3</b>: l'app le trasforma da sola. Per cercare un cassetto intero scrivi <b>C2</b>.</small>`;
  for(let c=1;c<=CAS.n;c++){
    h+=`<div class="casd"><div class="casdh"><b>Cassetto ${c}</b><label>file <input type="number" min="0" max="40" data-fc="${c}" value="${casRows(c)}"></label></div><div class="casrw">`;
    for(let r=1;r<=casRows(c);r++){const k=posCode(c,r),q=U[k]||0,cap=casCap(k);
      h+=`<label class="casr${q>cap?' ov':''}"><span class="plate">F${r}</span><input type="number" min="10" step="10" data-cp="${k}" value="${(CAS.cp||{})[k]||''}" placeholder="${CAS.cap}" aria-label="Capienza ${posName(k)}"><small>${f(q)} carte</small></label>`}
    h+='</div></div>';
  }
  if(L.length){
    const m=CV.map||{};
    h+=`<h3 class="cast">Converti le vecchie scatole</h3><small class="rqhint">Scegli in quale fila va ogni scatola: cambia solo la posizione delle carte, nient'altro. Prima della conversione faccio un backup nel cloud (se collegato) e potrai annullarla da qui.</small>
    <div class="casconv">${L.map(x=>`<div class="bibr"><span class="n"><span class="plate">${esc(x.b)}</span> <small>${f(x.q)} carte</small></span><span>→</span><select data-cv="${esc(x.b)}"><option value="">resta scatola</option>${rows.map(k=>`<option value="${k}"${m[x.b]==k?' selected':''}>${k} · ${f(U[k]||0)}/${f(casCap(k))}</option>`).join('')}</select></div>`).join('')}</div>
    <div class="iaft"><button data-ca="prop">Proponi in ordine</button><button class="p" data-ca="conv">Converti</button></div>`;
  }
  if(undo)h+=`<div class="iaft"><button data-ca="undo">Annulla l'ultima conversione</button></div>`;
  el.innerHTML=h;
}
function casOpen(){CV.map=null;casDraw();openSheet('shCas')}
$('#casx').addEventListener('change',e=>{
  const t=e.target,v=parseInt(t.value);
  if(t.dataset.cs){const k=t.dataset.cs;CAS[k]=k=='n'?Math.max(0,Math.min(40,v||0)):k=='f'?Math.max(1,Math.min(40,v||1)):Math.max(10,v||800)}
  else if(t.dataset.fc){CAS.fc={...CAS.fc};if(v>=0&&v!=CAS.f)CAS.fc[t.dataset.fc]=Math.min(40,v);else delete CAS.fc[t.dataset.fc]}
  else if(t.dataset.cp){CAS.cp={...CAS.cp};if(v>0)CAS.cp[t.dataset.cp]=v;else delete CAS.cp[t.dataset.cp]}
  else if(t.dataset.cv!=null){CV.map=CV.map||{};CV.map[t.dataset.cv]=t.value;return}
  else return;
  casSave();casDraw();renderHome();
});
$('#casx').addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;const a=b.dataset.ca;
  if(a=='prop'){CV.map=casPropose();casDraw();if(Object.values(CV.map).some(x=>!x))alert('Le file non bastano per tutte le scatole: aumenta cassetti, file o capienza.');return}
  if(a=='conv'){
    const m=CV.map||{},ok=Object.keys(m).filter(k=>m[k]);if(!ok.length){alert('Scegli prima la fila di almeno una scatola, oppure tocca "Proponi in ordine".');return}
    const n=db.cards.filter(c=>m[String(c.loc||'').trim()]).reduce((s,c)=>s+(c.qty||0),0);
    if(!confirm(`Sposto ${n.toLocaleString('it-IT')} carte di ${ok.length} scatole nelle file scelte?`))return;
    try{if(typeof autoBackup=='function'&&fb.on)await autoBackup(true)}catch(_){}
    db.cards.forEach(c=>{const l=String(c.loc||'').trim(),t=m[l];if(t){c.pl=l;c.loc=t}else if(c.pl!=null&&posParse(c.loc))delete c.pl});
    db.cards.forEach(c=>{if(c.pl!=null&&!ok.includes(c.pl))delete c.pl});
    /* le etichette già stampate passano alla fila nuova */
    try{const p=JSON.parse(localStorage.getItem('liblab'))||{};ok.forEach(k=>{delete p[k]});localStorage.setItem('liblab',JSON.stringify(p))}catch(_){}
    CV.map=null;save();renderHome();casDraw();return;
  }
  if(a=='undo'){
    const xs=db.cards.filter(c=>c.pl!=null);if(!xs.length)return;
    if(!confirm(`Riporto ${xs.length} righe nelle vecchie scatole?`))return;
    xs.forEach(c=>{c.loc=c.pl;delete c.pl});save();renderHome();casDraw();
  }
});
$('#casgo').onclick=casOpen;
