/* Libreria Carte - negozio.js (v3.27.0): Prezzi, vista Negozio.
   Quantità e prezzi di un solo venditore CardTrader per carte scritte a mano, un mazzo o la wishlist.
   Passa dal Worker (il token CardTrader sta solo lì). CardTrader mostra solo le offerte più economiche di ogni stampa:
   quando l'elenco è tagliato e il negozio non c'è, la carta è "non visibile", non "assente". */
const NG={src:'txt',txt:'',all:false,miss:true,busy:false,stop:false,msg:'',err:'',res:null,sets:new Map()};
const NGMAX=20,NGBASI=/^(snow-covered )?(plains|island|swamp|mountain|forest|wastes)$/i;
const ngShop=()=>{try{return localStorage.getItem('libneg')||'Galactus'}catch(e){return 'Galactus'}};
const ngE=(c,v)=>(c/100).toLocaleString('it-IT',{style:'currency',currency:v||'EUR'});
const NGERR={'token-mancante':'Manca il token di CardTrader nel Worker (segreto CARDTRADER_TOKEN).','token-rifiutato':'CardTrader rifiuta il token: va creato di nuovo e reinserito nel Worker.','attendi':'CardTrader è occupato: riprova tra qualche minuto.'};
async function ngW(path){
  for(let t=0;;t++){
    let r,j=null;
    try{r=await fetch(rqAiW()+path);j=await r.json()}catch(e){throw Object.assign(new Error('Il Worker non risponde: controlla la connessione.'),{fatal:1})}
    if(r.ok)return j;
    if(r.status==404)throw Object.assign(new Error('Il Worker va aggiornato: la ricerca per negozio non c\'è ancora.'),{fatal:1});
    const m=j&&j.errore||'';
    if(r.status==429&&t<3&&!NG.stop){await new Promise(z=>setTimeout(z,2500*(t+1)));continue}
    throw Object.assign(new Error(NGERR[m]||m||'Errore '+r.status),{fatal:m.startsWith('token')||m=='attendi'});
  }
}
function ngSet(s){
  s=s.toLowerCase();
  if(!NG.sets.has(s)){const p=ngW('/negozio/set?sigla='+encodeURIComponent(s));NG.sets.set(s,p);p.catch(()=>NG.sets.delete(s))}
  return NG.sets.get(s);
}
/* Carte da cercare: {n nome, it, q, s sigla, i id Scryfall}; le stesse carte si sommano */
async function ngCards(){
  let cs=[];const ko=[];
  if(NG.src=='txt'){
    const ls=NG.txt.split('\n').map(x=>x.trim()).filter(Boolean);
    for(let i=0;i<ls.length&&!NG.stop;i++){NG.msg=`Riconosco le carte… ${i+1}/${ls.length}`;ngProg();
      const r=await mzResolve(ls[i]).catch(()=>null);if(r)cs.push({...r.card,q:r.q});else ko.push(ls[i])}
  }else{
    const d=mzD()[NG.src];if(!d)return{cs,ko};
    const own=NG.miss?pzOwn():null,main=d.cards.some(c=>c.z=='l')?['l','w']:d.k=='b'?['b','w']:['w'];
    cs=d.cards.filter(c=>main.includes(c.z)&&!NGBASI.test(c.n)&&!(own&&(own.has(c.n.toLowerCase())||own.has(c.n.split(' // ')[0].toLowerCase()))));
  }
  const m=new Map();cs.forEach(c=>{const k=NG.all?c.n:c.i||c.n,o=m.get(k);if(o)o.q+=c.q||1;else m.set(k,{n:c.n,it:c.it||'',q:c.q||1,s:c.s||'',i:c.i||''})});
  return{cs:[...m.values()],ko};
}
/* Stampe da controllare: solo quella scelta, oppure tutte (le NGMAX più economiche) */
async function ngPrints(c){
  if(!NG.all&&c.i&&c.s)return{p:[{i:c.i,s:c.s,u:''}],cut:false};
  const q=NG.all?`!"${c.n}" game:paper`:`!"${c.n}"`;
  const j=await pzF('/cards/search?unique=prints&order=eur&dir=asc&q='+encodeURIComponent(q));
  if(!j||!j.data)throw new Error('Scryfall non risponde');
  const a=j.data.map(x=>({i:x.id,s:x.set,u:x.collector_number}));
  return NG.all?{p:a.slice(0,NGMAX),cut:a.length>NGMAX||!!j.has_more}:{p:a.slice(0,1),cut:false};
}
async function ngOne(c,shop){
  const r={c,o:[],cut:false,known:false,full:false,err:''};
  try{
    const{p,cut}=await ngPrints(c);r.cut=cut;
    for(const x of p){
      if(NG.stop){r.err='Ricerca fermata';break}
      const ids=(await ngSet(x.s)).carte[x.i]||[];
      for(const id of ids){
        if(NG.stop){r.err='Ricerca fermata';break}
        r.known=true;const t=Date.now(),j=await ngW(`/negozio/offerte?id=${id}&venditore=${encodeURIComponent(shop)}`);
        if(j.pieno)r.full=true;
        j.offerte.forEach(o=>r.o.push({...o,s:x.s.toUpperCase(),num:x.u,id}));
        /* ogni richiesta ne vale tre per CardTrader, che ne accetta 10 al secondo */
        const w=350-(Date.now()-t);if(w>0)await new Promise(z=>setTimeout(z,w));
      }
    }
  }catch(e){if(e.fatal)throw e;r.err=e.message}
  r.o.sort((a,b)=>a.p-b.p);return r;
}
async function ngGo(){
  if(NG.busy)return;
  const shop=ngShop();NG.err='';NG.res=null;
  if(shop.replace(/[^a-z0-9]/gi,'').length<3){NG.err='Scrivi il nome del negozio, almeno 3 lettere.';pzRender();return}
  if(NG.src=='txt'&&!NG.txt.trim()){NG.err='Scrivi almeno una carta.';pzRender();return}
  NG.busy=true;NG.stop=false;NG.msg='Preparo la ricerca…';pzRender();
  const R={shop,all:NG.all,r:[],ko:[],n:0};
  try{
    const{cs,ko}=await ngCards();R.ko=ko;R.n=cs.length;NG.res=R;
    for(const c of cs){if(NG.stop)break;NG.msg=`Cerco da ${shop}… ${R.r.length+1}/${cs.length}`;ngProg();R.r.push(await ngOne(c,shop));ngProg()}
  }catch(e){NG.err=e.message}
  NG.busy=false;NG.msg='';if(PZ.v=='neg')pzRender();
}
function ngProg(){const a=$('#ngp'),b=$('#ngr');if(a)a.textContent=NG.msg;if(b)b.innerHTML=ngRes()}
/* Spesa per le copie che servono, dalle offerte più economiche; i lotti si comprano interi */
function ngCost(r){let k=r.c.q,t=0;for(const o of r.o){if(k<=0)break;const b=o.b||1,n=Math.min(Math.ceil(k/b),Math.floor(o.q/b)||0);t+=n*o.p;k-=n*b}return{t,got:r.c.q-Math.max(k,0)}}
function ngRow(r){
  const nm=`<b>${esc(r.c.it||r.c.n)}</b> <small>${r.c.q>1?`ne servono ${r.c.q}`:''}</small>`;
  if(r.o.length)return `<div class="ngc">${nm}${r.o.map(o=>`<div class="ngo"><span>${esc(o.s)}${o.num?' '+esc(o.num):''} · ${esc([o.c,String(o.l).toUpperCase(),o.f?'foil':'',o.n,o.b>1?`lotto da ${o.b}`:''].filter(Boolean).join(' · '))}<br><small>${o.q} ${o.q==1?'copia':'copie'} · ${esc(o.u)} · <a class="pzcm" href="https://www.cardtrader.com/cards/${+o.id}" target="_blank" rel="noopener">CardTrader</a></small></span><b>${ngE(o.p,o.v)}</b></div>`).join('')}${r.err?`<small>Controllo incompleto: ${esc(r.err)}</small>`:''}</div>`;
  const w=r.err?'Controllo incompleto: '+r.err:!r.known?'Stampa non trovata su CardTrader':r.full?'Non è tra le offerte più economiche: il negozio potrebbe averla a un prezzo più alto':'Nessuna offerta di questo negozio'+(NG.res.all?'':' in questa stampa')+(r.cut?` (controllate le ${NGMAX} stampe più economiche)`:'');
  return `<div class="ngc">${nm}<br><small>${esc(w)}</small></div>`;
}
function ngRes(){
  const R=NG.res;if(!R)return '';
  const ok=R.r.filter(r=>r.o.length),no=R.r.filter(r=>!r.o.length),cur=new Set(ok.flatMap(r=>r.o.map(o=>o.v)));
  const t=ok.reduce((a,r)=>a+ngCost(r).t,0),copie=ok.reduce((a,r)=>a+ngCost(r).got,0);
  return (R.n?`<div class="pztot"><small>${esc(R.shop)} su CardTrader</small><b>${ok.length} su ${R.n}</b><small>${R.r.length<R.n?`Controllate ${R.r.length} carte su ${R.n}. `:''}${ok.length&&cur.size==1?`${copie} ${copie==1?'copia':'copie'} al prezzo più basso: ${ngE(t,[...cur][0])}, spedizione esclusa`:''}</small></div>`:'<p class="pzempty">Nessuna carta da cercare.</p>')+
    (R.ko.length?`<div class="pzmsg">Non riconosciute: ${esc(R.ko.join(', '))}</div>`:'')+
    (ok.length?`<h3 class="pzh">Disponibili</h3>${ok.map(ngRow).join('')}`:'')+(no.length?`<h3 class="pzh">Non trovate</h3>${no.map(ngRow).join('')}`:'');
}
function ngView(){
  const D=Object.values(mzD()).filter(d=>d&&Array.isArray(d.cards)&&d.cards.length).sort((a,b)=>(b.id=='W')-(a.id=='W')||String(a.n).localeCompare(String(b.n))),x=NG.busy?'disabled':'';
  if(NG.src!='txt'&&!D.some(d=>d.id==NG.src))NG.src='txt';
  return `<div class="ngf">
    <label>Negozio su CardTrader<input id="ngshop" value="${esc(ngShop())}" autocomplete="off" ${x}></label>
    <label>Cosa cercare<select id="ngsrc" ${x}><option value="txt">Carte scritte da me</option>${D.map(d=>`<option value="${esc(d.id)}" ${NG.src==d.id?'selected':''}>${esc(d.n)}</option>`).join('')}</select></label>
    ${NG.src=='txt'?`<textarea id="ngtxt" aria-label="Carte da cercare" placeholder="Una carta per riga, es.&#10;2 Sol Ring&#10;Fulmine" ${x}>${esc(NG.txt)}</textarea>`
      :`<label class="ngk"><input type="checkbox" id="ngmiss" ${NG.miss?'checked':''} ${x}> Solo le carte che non ho</label>`}
    <label class="ngk"><input type="checkbox" id="ngall" ${NG.all?'checked':''} ${x}> Tutte le stampe (più lento)</label>
    <div class="row">${NG.busy?'<button data-ng="stop">Ferma</button>':'<button class="p" data-ng="go">Cerca nel negozio</button>'}</div>
    </div><div class="pzmsg" id="ngp">${esc(NG.err||NG.msg)}</div><div id="ngr">${ngRes()}</div>`;
}
$('#prz').addEventListener('click',e=>{const b=e.target.closest('[data-ng]');if(!b)return;
  if(b.dataset.ng=='go')ngGo();else{NG.stop=true;b.disabled=true;b.textContent='Mi fermo…'}});
$('#prz').addEventListener('input',e=>{const t=e.target;
  if(t.id=='ngshop')try{localStorage.setItem('libneg',t.value.trim())}catch(_){}
  if(t.id=='ngtxt')NG.txt=t.value});
$('#prz').addEventListener('change',e=>{const t=e.target;
  if(t.id=='ngsrc'){NG.src=t.value;pzRender()}
  if(t.id=='ngmiss')NG.miss=t.checked;
  if(t.id=='ngall')NG.all=t.checked});
