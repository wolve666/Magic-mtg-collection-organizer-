/* Libreria Carte - Worker Cloudflare per Commander Spellbook.
   Fa da ponte tra l'app (GitHub Pages) e backend.commanderspellbook.com, che non accetta chiamate dai browser.
   Passa solo: GET /variants/ (combo di una carta), POST /find-my-combos (analisi del mazzo)
   e GET /deck?url=... (importa una lista da Archidekt, Moxfield, TappedOut, MTGGoldfish, Deckstats, Scryfall). */
const ORIGINI=['https://wolve666.github.io','http://localhost','http://127.0.0.1'];
const API='https://backend.commanderspellbook.com';

function cors(req){
  const o=req.headers.get('Origin')||'';
  const ok=ORIGINI.some(x=>o===x||o.startsWith(x+':'));
  return{'Access-Control-Allow-Origin':ok?o:ORIGINI[0],'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400','Vary':'Origin'};
}
const UA={'User-Agent':'Mozilla/5.0 (LibreriaCarte personale)',Accept:'application/json, text/plain, */*'};
/* Le righe arrivano nel formato "1 Nome (SET) 123", che l'app sa già leggere */
const riga=(q,n,s,cn)=>`${q||1} ${n}${s?` (${String(s).toUpperCase()})${cn?' '+cn:''}`:''}`;
const soloMain=t=>{const o=[];for(const l of String(t).replace(/\r/g,'').split('\n')){const x=l.trim();if(/^(sideboard|maybeboard|considering)\b/i.test(x))break;if(x&&!/^\/\//.test(x))o.push(x.replace(/^SB:\s*/,''))}return o.join('\n')};
async function mazzo(link){
  const u=new URL(link),h=u.hostname.replace(/^www\./,''),p=u.pathname;let m;
  if(h==='archidekt.com'&&(m=p.match(/\/decks\/(\d+)/))){
    const r=await fetch(`https://archidekt.com/api/decks/${m[1]}/`,{headers:UA});if(!r.ok)throw new Error('Archidekt '+r.status);
    const j=await r.json(),fuori=new Set((j.categories||[]).filter(c=>!c.includedInDeck).map(c=>c.name));
    const cs=(j.cards||[]).filter(c=>!(c.categories||[]).some(k=>fuori.has(k)));
    return{nome:j.name,testo:cs.map(c=>riga(c.quantity,c.card.oracleCard.name,c.card.edition&&c.card.edition.editioncode,c.card.collectorNumber)).join('\n')};
  }
  if(h==='moxfield.com'&&(m=p.match(/\/decks\/([\w-]+)/))){
    const r=await fetch(`https://api2.moxfield.com/v3/decks/all/${m[1]}`,{headers:UA});if(!r.ok)throw new Error('Moxfield '+r.status);
    const j=await r.json(),b=j.boards||{},o=[];
    for(const k of['commanders','companions','mainboard'])Object.values((b[k]&&b[k].cards)||{}).forEach(c=>o.push(riga(c.quantity,c.card.name,c.card.set,c.card.cn)));
    return{nome:j.name,testo:o.join('\n')};
  }
  let url=null;
  if(h==='tappedout.net'&&/\/mtg-decks\//.test(p))url=`https://tappedout.net${p.replace(/\/?$/,'/')}?fmt=txt`;
  else if(h==='mtggoldfish.com'&&(m=p.match(/\/deck\/(\d+)/)))url=`https://www.mtggoldfish.com/deck/download/${m[1]}`;
  else if(h==='deckstats.net'&&/\/decks\//.test(p))url=`https://deckstats.net${p}${u.search?u.search+'&':'?'}export_txt=1`;
  else if(h==='scryfall.com'&&/\/decks\//.test(p))url=`https://scryfall.com${p.replace(/\/$/,'')}/export/text`;
  if(!url)throw new Error('Sito non supportato');
  const r=await fetch(url,{headers:UA});if(!r.ok)throw new Error(h+' '+r.status);
  const t=await r.text();if(/<html/i.test(t.slice(0,500)))throw new Error(h+' blocca le richieste automatiche');
  /* MTGGoldfish separa il sideboard con una riga vuota */
  return{nome:'',testo:h==='mtggoldfish.com'?t.replace(/\r/g,'').split(/\n\s*\n/)[0]:soloMain(t)};
}

const risposta=(req,body,status,extra)=>new Response(body,{status,headers:{'Content-Type':'application/json; charset=utf-8',...cors(req),...(extra||{})}});

export default{
  async fetch(req,env,ctx){
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors(req)});
    const u=new URL(req.url);
    try{
      if(req.method==='GET'&&u.pathname.replace(/\/?$/,'/')==='/variants/'){
        /* Combo di una carta: risposta tenuta in cache per un giorno */
        const cache=caches.default,k=new Request(API+'/variants/'+u.search);
        let r=await cache.match(k);
        if(!r){
          const up=await fetch(k,{headers:{Accept:'application/json','User-Agent':'LibreriaCarte/1.0'}});
          if(!up.ok)return risposta(req,JSON.stringify({errore:'Spellbook '+up.status}),502);
          r=new Response(await up.text(),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=86400'}});
          ctx.waitUntil(cache.put(k,r.clone()));
        }
        return risposta(req,await r.text(),200);
      }
      if(req.method==='POST'&&u.pathname.replace(/\/?$/,'/')==='/find-my-combos/'){
        const body=await req.text();
        if(body.length>200000)return risposta(req,JSON.stringify({errore:'Lista troppo lunga'}),413);
        const up=await fetch(API+'/find-my-combos',{method:'POST',body,headers:{'Content-Type':'application/json',Accept:'application/json','User-Agent':'LibreriaCarte/1.0'}});
        return risposta(req,await up.text(),up.ok?200:502);
      }
      if(req.method==='GET'&&u.pathname.replace(/\/?$/,'/')==='/deck/'){
        try{return risposta(req,JSON.stringify(await mazzo(u.searchParams.get('url')||'')),200)}
        catch(e){return risposta(req,JSON.stringify({errore:String(e.message||e)}),502)}
      }
      return risposta(req,JSON.stringify({ok:true,servizio:'Libreria Carte - combo'}),u.pathname==='/'?200:404);
    }catch(e){
      return risposta(req,JSON.stringify({errore:String(e)}),500);
    }
  }
};
