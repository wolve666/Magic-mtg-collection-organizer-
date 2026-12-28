/* Archivio delle impronte di tutte le carte per la scansione dall'immagine (visione.js).
   Uso: node archivio.mjs <cartella cache> <cartella uscita>. Lo lancia .github/workflows/archivio.yml ogni settimana.
   Scarica da Scryfall solo le immagini che non sono già in cache. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import {Readable} from 'node:stream';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import {simboli} from './simboli.mjs';
const VS=createRequire(import.meta.url)('../visione.js');
const [,,CACHE,OUT]=process.argv,D=VS.D,H={'User-Agent':'LibreriaCarte/1.0',Accept:'application/json;q=0.9,*/*;q=0.8'};
const LIMITE=+process.env.LIMITE||0,zz=ms=>new Promise(r=>setTimeout(r,ms));
fs.mkdirSync(CACHE,{recursive:true});fs.mkdirSync(OUT,{recursive:true});

/* 1. Elenco di tutte le stampe (una riga = una carta) */
const bulk=await(await fetch('https://api.scryfall.com/bulk-data',{headers:H})).json();
const voce=(bulk.data||[]).find(b=>b.type=='default_cards')||{},campi=Object.keys(voce).filter(k=>/download_uri$/.test(k)&&voce[k]);
console.log('Elenco carte:',JSON.stringify(voce));
const dove=voce[campi.find(k=>/jsonl/.test(k))||campi[0]];if(!dove)throw new Error('Scryfall non indica da dove scaricare l’elenco delle carte');
const dl=await fetch(dove,{headers:H});if(!dl.ok)throw new Error('Elenco carte: http '+dl.status);
/* Il file può essere JSON (una carta per riga) o JSONL, anche compresso */
const tutto=Buffer.from(await dl.arrayBuffer()),gz=tutto[0]==0x1f&&tutto[1]==0x8b,corpo=Readable.from((function*(){for(let i=0;i<tutto.length;i+=1<<20)yield tutto.subarray(i,i+(1<<20))})());
const carte=[];let lette=0;
for await(let r of readline.createInterface({input:gz?corpo.pipe(zlib.createGunzip()):corpo,crlfDelay:Infinity})){
  r=r.trim().replace(/,$/,'');if(r[0]!='{')continue;lette++;const x=JSON.parse(r);
  if(x.digital||x.oversized||x.layout=='art_series'||x.set_type=='memorabilia'||x.image_status=='missing'||x.image_status=='placeholder')continue;
  const f=x.image_uris?x:x.card_faces&&x.card_faces.find(k=>k.image_uris);if(!f)continue;
  const ill=x.illustration_id||f.illustration_id||x.id;
  carte.push({id:x.id,n:x.name,s:x.set.toUpperCase(),sn:x.set_name,num:x.collector_number,d:x.released_at,t:x.type_line||(x.card_faces&&x.card_faces[0].type_line)||'',ill,u:f.image_uris.small,
    k:[ill,x.frame,x.border_color,x.full_art?1:0,(x.frame_effects||[]).join('+')].join('|')});
}
if(carte.length<50000)throw new Error(`Elenco carte incompleto: ${lette} righe, ${carte.length} carte`);
carte.sort((a,b)=>b.d.localeCompare(a.d)||a.id.localeCompare(b.id));
if(LIMITE)carte.length=LIMITE;

/* 2. Una impronta per illustrazione e tipo di cornice; quelle già fatte si riprendono dalla cache */
const fi=path.join(CACHE,'imp.bin'),fk=path.join(CACHE,'chiavi.json');
let ck={alg:VS.VER,k:[]},buf=Buffer.alloc(0);
try{const c=JSON.parse(fs.readFileSync(fk));if(c.alg==VS.VER){const b=fs.readFileSync(fi);if(b.length==c.k.length*D){ck=c;buf=b}}}catch(e){}
const fatte=new Map(ck.k.map((k,i)=>[k,i])),da=[],viste=new Set();
for(const c of carte)if(!viste.has(c.k)){viste.add(c.k);if(!fatte.has(c.k))da.push(c)}
console.log(`${carte.length} stampe, ${viste.size} impronte, ${da.length} da calcolare`);
const nuove=new Array(da.length);let i=0,rotte=0,n=0;
await Promise.all(Array.from({length:16},async()=>{
  while(i<da.length){const j=i++;
    for(let t=0;t<4&&!nuove[j];t++)try{
      const r=await fetch(da[j].u,{headers:H});if(!r.ok)throw new Error('http '+r.status);
      const{data,info}=await sharp(Buffer.from(await r.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      nuove[j]=VS.compatta(VS.impronta(VS.raddrizza(VS.grigi({data,width:info.width,height:info.height}),VS.intero(info.width,info.height))));
    }catch(e){await zz(1000*(t+1))}
    if(!nuove[j])rotte++;if(++n%5000==0)console.log(n,'fatte,',rotte,'saltate');
  }
}));
if(rotte>da.length*.02+20)throw new Error('Troppe immagini non scaricate: '+rotte);
const ok=da.map((c,j)=>j).filter(j=>nuove[j]);
buf=Buffer.concat([buf,...ok.map(j=>Buffer.from(nuove[j].buffer,nuove[j].byteOffset,D))]);
ck.k.push(...ok.map(j=>da[j].k));
fs.writeFileSync(fi,buf);fs.writeFileSync(fk,JSON.stringify(ck));

/* 3. Tabelle per l'app: riga = impronta; ogni stampa punta alla sua riga e alla sua illustrazione */
const pos=new Map(ck.k.map((k,j)=>[k,j])),righe=[],riga=new Map(),idx=(m,v)=>{if(!m.has(v))m.set(v,m.size);return m.get(v)};
const N=new Map(),S=new Map(),SN=new Map(),T=new Map(),I=new Map(),st={n:[],s:[],c:[],t:[],i:[],r:[]},ids=[];
for(const c of carte){
  if(!pos.has(c.k))continue;
  if(!riga.has(c.k)){riga.set(c.k,righe.length);righe.push(pos.get(c.k))}
  st.n.push(idx(N,c.n));st.s.push(idx(S,c.s));SN.set(c.s,c.sn);st.c.push(c.num);st.t.push(idx(T,c.t));st.i.push(idx(I,c.ill));st.r.push(riga.get(c.k));ids.push(c.id.replace(/-/g,''));
}
fs.writeFileSync(path.join(OUT,'righe.bin'),Buffer.concat(righe.map(j=>buf.subarray(j*D,(j+1)*D))));
fs.writeFileSync(path.join(OUT,'sid.bin'),Buffer.from(ids.join(''),'hex'));
fs.writeFileSync(path.join(OUT,'carte.json'),JSON.stringify({nomi:[...N.keys()],set:[...S.keys()],setn:[...S.keys()].map(s=>SN.get(s)),tipi:[...T.keys()],...st}));
fs.writeFileSync(path.join(OUT,'info.json'),JSON.stringify({alg:VS.VER,d:D,n:righe.length,stampe:ids.length,data:new Date().toISOString().slice(0,10)}));
console.log(`${righe.length} righe, ${ids.length} stampe`);

/* 4. Simboli delle espansioni */
await simboli(path.join(OUT,'simboli.json'),H);
