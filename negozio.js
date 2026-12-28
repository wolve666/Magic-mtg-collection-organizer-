/* Libreria Carte - negozio.js (v3.27.0, v3.28.0 negozi preferiti): Prezzi, vista Negozio.
   Quantità e prezzi dei venditori CardTrader preferiti (uno, alcuni o tutti) per carte scritte a mano, un mazzo o la wishlist.
   Passa dal Worker (il token CardTrader sta solo lì). CardTrader mostra solo le offerte più economiche di ogni stampa:
   quando l'elenco è tagliato e il negozio non c'è, la carta è "non visibile", non "assente". */
const NG={src:'txt',txt:'',all:false,miss:true,busy:false,stop:false,msg:'',err:'',res:null,sets:new Map()};
const NGMAX=20,NGBASI=/^(snow-covered )?(plains|island|swamp|mountain|forest|wastes)$/i;
/* Negozi preferiti: [{n nome, on cercare qui}], salvati su questo dispositivo */
const ngN=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
let NGF=null;
function ngFav(){
  if(NGF)return NGF;
  try{NGF=JSON.parse(localStorage.getItem('libnegs'))}catch(e){}
  if(!Array.isArray(NGF)){NGF=[{n:'Galactus Roma',on:1}];let o='';try{o=localStorage.getItem('libneg')||''}catch(e){}if(ngN(o).length>2&&!'galactusroma'.includes(ngN(o)))NGF.push({n:o,on:1})}
  return NGF;
}
function ngFavSave(){try{localStorage.setItem('libnegs',JSON.stringify(NGF))}catch(e){}}
/* Filtri: lingue scelte (nessuna = tutte) e foil ('' tutte, '1' solo foil, '0' solo non foil) */
const NGL=[['it','Italiano'],['en','Inglese'],['jp','Giapponese'],['de','Tedesco'],['fr','Francese'],['es','Spagnolo'],['pt','Portoghese']];
const NGX={l:[],f:''};
try{const o=JSON.parse(localStorage.getItem('libnegx'))||{};NGX.l=NGL.map(x=>x[0]).filter(x=>(o.l||[]).includes(x));NGX.f=['1','0'].includes(o.f)?o.f:''}catch(e){}
function ngXSave(){NG.res=null;NG.err='';try{localStorage.setItem('libnegx',JSON.stringify(NGX))}catch(e){}pzRender()}
/* Accetta il nome oppure il link del profilo CardTrader */
function ngAdd(){
  const i=$('#ngnew');let s=(i&&i.value||'').trim();const m=s.match(/\/users\/([^\/?#\s]+)/i);
  if(m)try{s=decodeURIComponent(m[1])}catch(e){s=m[1]}
  NG.err='';
  if(!s)return;
  if(/^https?:/i.test(s)||ngN(s).length<3)NG.err='Scrivi il nome del negozio (almeno 3 lettere) o il link del suo profilo CardTrader.';
  else if(ngFav().length>=20)NG.err='Puoi tenere al massimo 20 negozi.';
  else{const f=ngFav().find(x=>ngN(x.n)==ngN(s));if(f){f.on=1;if(m)f.u=s}else NGF.push({n:s.replace(/,/g,' '),on:1,...(m?{u:s}:{})});ngFavSave()}
  pzRender();if(NG.err){const x=$('#ngnew');if(x)x.value=s}
}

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
        r.known=true;const t=Date.now(),j=await ngW(`/negozio/offerte?id=${id}&venditore=${encodeURIComponent(shop)}&lingue=${NGX.l.join(',')}&foil=${NGX.f}`);
        if(j.pieno)r.full=true;
        j.offerte.forEach(o=>r.o.push({...o,s:x.s.toUpperCase(),num:x.u,id}));
        /* ogni richiesta ne vale più d'una per CardTrader, che ne accetta 10 al secondo */
        const w=(j.nuove||0)*115-(Date.now()-t);if(w>0)await new Promise(z=>setTimeout(z,w));
      }
    }
  }catch(e){if(e.fatal)throw e;r.err=e.message}
  r.o.sort((a,b)=>a.p-b.p);return r;
}
async function ngGo(){
  if(NG.busy)return;
  const shops=ngFav().filter(f=>f.on).map(f=>f.n),shop=shops.map(ngN).join(',');NG.err='';NG.res=null;
  if(!shops.length){NG.err='Scegli almeno un negozio.';pzRender();return}
  if(NG.src=='txt'&&!NG.txt.trim()){NG.err='Scrivi almeno una carta.';pzRender();return}
  NG.busy=true;NG.stop=false;NG.msg='Preparo la ricerca…';pzRender();
  const R={shops,filt:!!(NGX.l.length||NGX.f),all:NG.all,r:[],ko:[],n:0};
  try{
    const{cs,ko}=await ngCards();R.ko=ko;R.n=cs.length;NG.res=R;
    for(const c of cs){if(NG.stop)break;NG.msg=`Cerco ${shops.length==1?'da '+shops[0]:'in '+shops.length+' negozi'}… ${R.r.length+1}/${cs.length}`;ngProg();R.r.push(await ngOne(c,shop));ngProg()}
  }catch(e){NG.err=e.message}
  NG.busy=false;NG.msg='';if(PZ.v=='neg')pzRender();
}
function ngProg(){const a=$('#ngp'),b=$('#ngr');if(a)a.textContent=NG.msg;if(b)b.innerHTML=ngRes()}
/* Spesa per le copie che servono, dalle offerte più economiche; i lotti si comprano interi */
function ngCost(r,s,pick){let k=r.c.q,t=0;for(const o of r.o){if(s&&!ngN(o.u).includes(ngN(s)))continue;if(k<=0)break;const b=o.b||1,n=Math.min(Math.ceil(k/b),Math.floor(o.q/b)||0);t+=n*o.p;k-=n*b;if(pick)o.k=n}return{t,got:r.c.q-Math.max(k,0)}}
/* v3.31.0: l'API non dà tutte le offerte di un venditore, ma la pagina del negozio su CardTrader sì (ha un filtro per nome e uno
   per wishlist, che però non si possono mettere nel link). Il tasto copia il nome della carta e apre il negozio: basta incollare. */
const ngUrl=s=>{const f=ngFav().find(x=>ngN(x.n)==ngN(s));return 'https://www.cardtrader.com/it-IT/users/'+encodeURIComponent(f&&f.u||String(s).toLowerCase().replace(/[^a-z0-9_-]+/g,''))};
const ngLinks=c=>`<div class="ngl">${NG.res.shops.map(s=>`<a href="${esc(ngUrl(s))}" target="_blank" rel="noopener" data-ngc="${esc(c.n.split(' // ')[0])}">Cerca da ${esc(s)} ↗</a>`).join('')}</div>`;
/* La copia parte mentre la pagina è ancora attiva; se il browser la rifiuta uso il vecchio metodo */
function ngCopy(t,ok){
  const old=()=>{const x=document.createElement('textarea');x.value=t;x.style.cssText='position:fixed;opacity:0';document.body.append(x);x.select();let r=false;try{r=document.execCommand('copy')}catch(e){}x.remove();return r};
  const fine=r=>ngToast(r?ok:'Copia non riuscita: scrivi il nome a mano.');
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>fine(true),()=>fine(old()));else fine(old());
}
function ngToast(t){const e=$('#ngp');if(e&&!NG.busy)e.textContent=t;const n=$('#ngcm');if(n)n.textContent=t}
/* v3.30.0: offerte scelte. o.k = quante volte prendo l'offerta (copie, o lotti se si vende a lotti); il totale conta solo queste */
const ngMax=o=>Math.floor(o.q/(o.b||1));
function ngPicked(R,s){let n=0,t=0,c=0;R.r.forEach(r=>{let q=0;r.o.forEach(o=>{if(o.k&&(!s||ngN(o.u).includes(ngN(s)))){q+=o.k*(o.b||1);t+=o.k*o.p}});if(q)c++;n+=q});return{n,t,c}}
/* Tocco su un'offerta: prende le copie che ancora servono (almeno una), o la toglie */
function ngPick(ri,oi,d){
  const r=NG.res&&NG.res.r[ri],o=r&&r.o[oi];if(!o)return;
  if(d=='t'){if(o.k)o.k=0;else{const has=r.o.reduce((a,x)=>a+(x.k||0)*(x.b||1),0);o.k=Math.min(ngMax(o),Math.max(1,Math.ceil((r.c.q-has)/(o.b||1))))}}
  else o.k=Math.max(0,Math.min(ngMax(o),(o.k||0)+ +d));
  ngProg();
}
const ngPl=(a,b)=>NG.res&&NG.res.shops.length>1?b:a;
function ngRow(r){
  const ri=NG.res.r.indexOf(r);
  const nm=`<b>${esc(r.c.it||r.c.n)}</b> <small>${r.c.q>1?`ne servono ${r.c.q}`:''}</small>`;
  if(r.o.length)return `<div class="ngc">${nm}${r.o.map((o,oi)=>`<div class="ngo${o.k?' on':''}"><span>${esc(o.s)}${o.num?' '+esc(o.num):''} · ${esc([o.c,String(o.l).toUpperCase(),o.f?'foil':'',o.n,o.b>1?`lotto da ${o.b}`:''].filter(Boolean).join(' · '))}<br><small>${o.q} ${o.q==1?'copia':'copie'} · <b>${esc(o.u)}</b> · <a class="pzcm" href="https://www.cardtrader.com/cards/${+o.id}" target="_blank" rel="noopener">CardTrader</a></small></span><div class="ngp"><b>${ngE(o.p,o.v)}</b>${ngMax(o)<1?'':o.k?`<div class="ngq"><button data-ngk="${ri},${oi},-1" aria-label="Una in meno">−</button><b>${o.k*(o.b||1)}</b><button data-ngk="${ri},${oi},1" aria-label="Una in più" ${o.k>=ngMax(o)?'disabled':''}>+</button></div>`:`<button class="ngsc" data-ngk="${ri},${oi},t">Scegli</button>`}</div></div>`).join('')}${r.err?`<small>Controllo incompleto: ${esc(r.err)}</small>`:''}</div>`;
  const w=r.err?'Controllo incompleto: '+r.err:!r.known?'Stampa non trovata su CardTrader':r.full?`${ngPl('Il negozio','I negozi')} non ${ngPl('è','sono')} tra le offerte più economiche, le uniche che CardTrader passa all'app: guarda prezzo e copie sulla sua pagina`:ngPl('Nessuna offerta di questo negozio','Nessuna offerta di questi negozi')+(NG.res.all?'':' in questa stampa')+(NG.res.filt?' con questi filtri':'')+(r.cut?` (controllate le ${NGMAX} stampe più economiche)`:'');
  return `<div class="ngc">${nm}<br><small>${esc(w)}</small>${ngLinks(r.c)}</div>`;
}
/* Con più negozi: quante carte ha ciascuno e quanto ho scelto lì */
function ngPer(R,ok,cur){
  if(R.shops.length<2||!ok.length)return '';
  return R.shops.map(s=>{const h=ok.map(r=>ngCost(r,s)).filter(c=>c.got>0);return{s,n:h.length,t:h.reduce((a,c)=>a+c.t,0),p:ngPicked(R,s)}})
    .sort((a,b)=>b.n-a.n||a.t-b.t).map(x=>`<div class="pzr"><div class="pzn"><b>${esc(x.s)}</b><small>ha ${x.n} ${x.n==1?'carta':'carte'} su ${R.n}</small></div><div class="pzv"><small>${x.p.n?`${x.p.n} ${x.p.n==1?'copia scelta':'copie scelte'}`:'niente di scelto'}</small>${x.p.n&&cur.size==1?`<b>${ngE(x.p.t,[...cur][0])}</b>`:''}</div></div>`).join('');
}
function ngRes(){
  const R=NG.res;if(!R)return '';
  const ok=R.r.filter(r=>r.o.length),no=R.r.filter(r=>!r.o.length),cur=new Set(ok.flatMap(r=>r.o.map(o=>o.v))),p=ngPicked(R);
  return (R.n?`<div class="pztot"><small>${R.shops.length==1?esc(R.shops[0])+' su CardTrader':`In ${R.shops.length} negozi su CardTrader`}</small><b>${ok.length} su ${R.n}</b><small>${R.r.length<R.n?`Controllate ${R.r.length} carte su ${R.n}. `:ok.length?'Carte trovate. Tocca Scegli su quelle che ti interessano: il totale conta solo loro.':''}</small>${ok.length?'<button data-ng="min">Scegli tutte al prezzo più basso</button>':''}</div>${ngPer(R,ok,cur)}`:'<p class="pzempty">Nessuna carta da cercare.</p>')+
    (R.ko.length?`<div class="pzmsg">Non riconosciute: ${esc(R.ko.join(', '))}</div>`:'')+
    (ok.length?`<h3 class="pzh">Disponibili</h3>${ok.map(ngRow).join('')}`:'')+(no.length?`<h3 class="pzh">Da controllare nel negozio</h3><div class="ngh"><small>Il tasto sotto ogni carta ne copia il nome e apre il negozio su CardTrader: incollalo nel filtro per nome e vedi tutte le copie, con i prezzi.</small><details><summary>Controllarle tutte insieme</summary><ol><li>Copia la lista con il tasto qui sotto.</li><li>Su CardTrader crea una wishlist, premi Incolla testo e salvala.</li><li>Apri il negozio e scegli quella lista in Filtra per wishlist.</li></ol><div class="row"><button data-ng="cpl">Copia la lista (${no.length})</button><a class="ngw" href="https://www.cardtrader.com/it-IT/wishlists/new" target="_blank" rel="noopener">Nuova wishlist ↗</a></div></details><small id="ngcm" role="status"></small></div>${no.map(ngRow).join('')}`:'')+
    (p.n?`<div class="ngt0"><span><small>${p.c} ${p.c==1?'carta':'carte'}, ${p.n} ${p.n==1?'copia':'copie'} · spedizione esclusa</small><b>${cur.size==1?ngE(p.t,[...cur][0]):'Valute diverse'}</b></span><button data-ng="zero">Azzera</button></div>`:'');
}
function ngView(){
  const D=Object.values(mzD()).filter(d=>d&&Array.isArray(d.cards)&&d.cards.length).sort((a,b)=>(b.id=='W')-(a.id=='W')||String(a.n).localeCompare(String(b.n))),x=NG.busy?'disabled':'',on=ngFav().filter(f=>f.on).length;
  if(NG.src!='txt'&&!D.some(d=>d.id==NG.src))NG.src='txt';
  return `<div class="ngf">
    <div class="ngs"><small>Negozi preferiti: tocca per scegliere dove cercare</small>${ngFav().map((f,i)=>`<span class="ngt${f.on?' on':''}"><button data-ngt="${i}" aria-pressed="${!!f.on}" ${x}>${f.on?'✓ ':''}${esc(f.n)}</button><button data-ngx="${i}" aria-label="Togli ${esc(f.n)} dai preferiti" ${x}>✕</button></span>`).join('')}
    <div class="row"><input id="ngnew" placeholder="Nome o link del profilo CardTrader" aria-label="Nuovo negozio" autocomplete="off" ${x}><button data-ng="add" ${x}>Aggiungi</button></div></div>
    <label>Cosa cercare<select id="ngsrc" ${x}><option value="txt">Carte scritte da me</option>${D.map(d=>`<option value="${esc(d.id)}" ${NG.src==d.id?'selected':''}>${esc(d.n)}</option>`).join('')}</select></label>
    ${NG.src=='txt'?`<textarea id="ngtxt" aria-label="Carte da cercare" placeholder="Una carta per riga, es.&#10;2 Sol Ring&#10;Fulmine" ${x}>${esc(NG.txt)}</textarea>`
      :`<label class="ngk"><input type="checkbox" id="ngmiss" ${NG.miss?'checked':''} ${x}> Solo le carte che non ho</label>`}
    <div class="ngs"><small>Lingua${NGX.l.length?'':': tutte'}</small>${NGL.map(([k,n])=>{const s=NGX.l.includes(k);return `<span class="ngt${s?' on':''}"><button data-ngl="${k}" aria-pressed="${s}" ${x}>${s?'✓ ':''}${n}</button></span>`}).join('')}</div>
    <label>Foil<select id="ngfoil" ${x}>${[['','Foil e non foil'],['0','Solo non foil'],['1','Solo foil']].map(([k,n])=>`<option value="${k}" ${NGX.f==k?'selected':''}>${n}</option>`).join('')}</select></label>
    <label class="ngk"><input type="checkbox" id="ngall" ${NG.all?'checked':''} ${x}> Tutte le stampe (più lento)</label>
    <div class="row">${NG.busy?'<button data-ng="stop">Ferma</button>':`<button class="p" data-ng="go">${on>1?`Cerca in ${on} negozi`:'Cerca nel negozio'}</button>`}</div>
    </div><div class="pzmsg" id="ngp">${esc(NG.err||NG.msg)}</div><div id="ngr">${ngRes()}</div>`;
}
$('#prz').addEventListener('click',e=>{const cp=e.target.closest('[data-ngc]');
  if(cp){ngCopy(cp.dataset.ngc,`"${cp.dataset.ngc}" copiato: incollalo nel filtro del negozio.`);return}
  const c=e.target.closest('[data-ngt],[data-ngx]');
  if(c&&!NG.busy){const t=c.dataset.ngt;if(t!=null)ngFav()[t].on=ngFav()[t].on?0:1;else ngFav().splice(+c.dataset.ngx,1);ngFavSave();NG.err='';pzRender();return}
  const k=e.target.closest('[data-ngk]');if(k){ngPick(...k.dataset.ngk.split(','));return}
  const l=e.target.closest('[data-ngl]');
  if(l&&!NG.busy){const k=l.dataset.ngl;NGX.l=NGX.l.includes(k)?NGX.l.filter(y=>y!=k):[...NGX.l,k];ngXSave();return}
  const b=e.target.closest('[data-ng]');if(!b)return;
  if(b.dataset.ng=='add'){ngAdd();return}
  if(b.dataset.ng=='cpl'){if(NG.res)ngCopy(NG.res.r.filter(r=>!r.o.length).map(r=>`${r.c.q} ${r.c.n}`).join('\n'),'Lista copiata: incollala nella wishlist di CardTrader.');return}
  if(b.dataset.ng=='min'||b.dataset.ng=='zero'){if(!NG.res)return;NG.res.r.forEach(r=>{r.o.forEach(o=>o.k=0);if(b.dataset.ng=='min')ngCost(r,'',true)});ngProg();return}
  if(b.dataset.ng=='go')ngGo();else{NG.stop=true;b.disabled=true;b.textContent='Mi fermo…'}});
$('#prz').addEventListener('input',e=>{const t=e.target;
  if(t.id=='ngtxt')NG.txt=t.value});
$('#prz').addEventListener('keydown',e=>{if(e.target.id=='ngnew'&&e.key=='Enter'){e.preventDefault();ngAdd()}});
$('#prz').addEventListener('change',e=>{const t=e.target;
  if(t.id=='ngsrc'){NG.src=t.value;pzRender()}
  if(t.id=='ngfoil'){NGX.f=t.value;ngXSave()}
  if(t.id=='ngmiss')NG.miss=t.checked;
  if(t.id=='ngall')NG.all=t.checked});
