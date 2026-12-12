/* Libreria Carte - simboli.js (v3.18.0) */
/* Simboli di mana e delle espansioni: gli SVG ufficiali di Scryfall (svgs.scryfall.io).
   Gli elenchi (/symbology e /sets) si scaricano una volta a settimana e restano sul dispositivo;
   i file SVG li tiene la cache del browser, quindi Scryfall riceve poche richieste. */
const SY={s:{},m:{},at:0,busy:false};
const SYB='https://svgs.scryfall.io/';
try{const o=JSON.parse(localStorage.getItem('libsym')||'null');if(o){SY.s=o.s||{};SY.m=o.m||{};SY.at=o.at||0}}catch(e){}
/* Indirizzo dell'icona di un set: quello indicato da Scryfall, altrimenti sets/<codice>.svg */
const syUrlSet=c=>{c=String(c||'').toLowerCase();return SYB+(SY.s[c]||`sets/${c}.svg`)};
/* Simbolo di mana: "W", "2/W", "W/U/P", "T"… */
const SYX={'½':'HALF','∞':'INFINITY'};
const syUrlMana=x=>{const k='{'+x+'}';if(SY.m[k])return SYB+SY.m[k];const f=SYX[x]||String(x).replace(/\//g,'').toUpperCase();return `${SYB}card-symbols/${encodeURIComponent(f)}.svg`};
/* Icona del set. cls: 'rare' (colore oro, come nelle Espansioni), 'esbig', 'lbl' (etichette da stampare) */
const ssi=(s,cls)=>s?`<img class="ssi${cls?' '+cls:''}" src="${esc(syUrlSet(s))}" alt="${esc(String(s).toUpperCase())}" title="${esc((typeof db!='undefined'&&db.sn&&db.sn[String(s).toUpperCase()])||String(s).toUpperCase())}" data-c="${esc(String(s).toUpperCase())}" loading="lazy" decoding="async" onerror="syKo(this)">`:'';
const msi=x=>`<img class="msi" src="${esc(syUrlMana(x))}" alt="{${esc(x)}}" title="{${esc(x)}}" loading="lazy" decoding="async" onerror="syKoM(this)">`;
/* Costo di mana completo, es. "{2}{W}{U}" o "{1}{G} // {3}{G}" */
const msCost=m=>esc(m||'').replace(/\{([^}]+)\}/g,(_,x)=>msi(x));
/* Icona mancante: per i set promo e pedine (pXXX, tXXX) provo il set principale, poi scrivo il codice */
function syKo(i){
  const c=(i.dataset.c||'').toLowerCase();
  if(!i.dataset.r&&/^[pt][a-z0-9]{3}$/.test(c)&&!SY.s[c]){i.dataset.r=1;i.src=SYB+(SY.s[c.slice(1)]||`sets/${c.slice(1)}.svg`);return}
  const sp=document.createElement('span');sp.className='sycode'+(i.classList.contains('lbl')?' lb-code':'');sp.textContent=i.dataset.c||'';i.replaceWith(sp);
}
function syKoM(i){const sp=document.createElement('span');sp.className='sycode';sp.textContent=i.alt||'';i.replaceWith(sp)}
/* Elenchi da Scryfall, al massimo una volta a settimana */
async function syLoad(force){
  if(SY.busy||(!force&&Date.now()-SY.at<7*864e5&&Object.keys(SY.s).length))return;
  if(typeof sf!='function')return;
  SY.busy=true;
  try{
    const[a,b]=await Promise.all([sf('/symbology'),sf('/sets')]);
    const rel=u=>String(u||'').startsWith(SYB)?String(u).slice(SYB.length):'';
    if(a&&a.data){const m={};a.data.forEach(x=>{const r=rel(x.svg_uri);if(r)m[x.symbol]=r});SY.m=m}
    if(b&&b.data){const s={};b.data.forEach(x=>{const r=rel(x.icon_svg_uri);if(r)s[x.code]=r});SY.s=s}
    if(a&&b){SY.at=Date.now();try{localStorage.setItem('libsym',JSON.stringify({at:SY.at,s:SY.s,m:SY.m}))}catch(e){}}
  }finally{SY.busy=false}
}
if(typeof dbReady!='undefined')dbReady.then(()=>setTimeout(()=>syLoad().catch(()=>{}),1500));
