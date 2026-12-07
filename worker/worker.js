/* Libreria Carte - Worker Cloudflare per Commander Spellbook.
   Fa da ponte tra l'app (GitHub Pages) e backend.commanderspellbook.com, che non accetta chiamate dai browser.
   Passa solo: GET /variants/ (combo di una carta), POST /find-my-combos (analisi del mazzo)
   e GET /deck?url=... (importa una lista da Archidekt, Moxfield, TappedOut, MTGGoldfish, Deckstats, Scryfall).
   Dalla v3.10.0: POST /chiedi traduce una richiesta in linguaggio naturale in filtri Scryfall o in un elenco di nomi
   con Cloudflare Workers AI (collegamento "AI" nelle Bindings del Worker). L'app verifica poi tutto su Scryfall. */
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

/* Chiedi alla libreria: l'IA restituisce solo un piccolo JSON, così consuma pochissimo */
const AI_MOD=['@cf/meta/llama-3.3-70b-instruct-fp8-fast','@cf/meta/llama-3.1-8b-instruct'];
const AI_SYS=`You turn requests (Italian or English) about Magic: The Gathering cards into JSON for a personal card library app.
Reply with ONE JSON object only, no other text:
{"modo":"filtri|elenco|combo","q":"","carte":[],"carta":"","possesso":"all|own|miss","scatola":"","ordine":"name|cmc|released|rarity|color|power|edhrec","spiega":""}
- "filtri": the request fits Scryfall search syntax. Put it in "q". Useful syntax: c=g (exactly), c>=rg, c<=wu, id<=wub (commander identity), c:m (multicolor), c:c (colorless), t:creature, t:goblin, t:legendary, mv<=2, pow>=4, tou<=1, kw:trample, o:"draw a card" (English rules text), r:c r:u r:r r:m, s:tmp (set code), b:tmp (whole block), f:commander, f:modern, is:commander, is:fullart, is:dual, otag:removal, otag:ramp, otag:card-draw, otag:board-wipe, otag:tutor, otag:counterspell, otag:mana-rock, otag:sweeper, -t:land, "or" between options in parentheses.
- "elenco": the user wants recommendations, opinions or similarity ("migliori", "alternative a", "sostituti economici di", "carte simili a") that syntax cannot express. Put up to 20 real card names in English in "carte". Prefer well-known cards.
- "combo": the user asks for combos with one card. Put its English name in "carta".
- Translate Italian card names to the official English name. Italian colors: bianco w, blu u, nero b, rosso r, verde g, incolore c.
- "possesso": "own" if the user says ho, possiedo, mie, in collezione, nella scatola; "miss" if non ho, mi mancano, da comprare; otherwise "all". If a box number (scatola) is named, set "scatola" to it and "possesso" to "own".
- "ordine": "edhrec" for migliori, più giocate, popolari; "cmc" for più economiche di mana; otherwise "name".
- "spiega": what you understood, in Italian, at most 10 words.
Example: "creature verdi sotto i 3 mana con travolgere che ho nella scatola 12" -> {"modo":"filtri","q":"t:creature c=g mv<=2 kw:trample","carte":[],"carta":"","possesso":"own","scatola":"12","ordine":"name","spiega":"Creature verdi, mana 2 o meno, travolgere"}
Example: "le migliori rimozioni bianche per commander che non ho" -> {"modo":"filtri","q":"c=w otag:removal f:commander","carte":[],"carta":"","possesso":"miss","scatola":"","ordine":"edhrec","spiega":"Rimozioni bianche legali in Commander"}
Example: "sostituti economici di Rhystic Study" -> {"modo":"elenco","q":"","carte":["Mystic Remora","Esper Sentinel","Phyrexian Arena","Sylvan Library","Trouble in Pairs"],"carta":"","possesso":"all","scatola":"","ordine":"name","spiega":"Alternative a Rhystic Study per pescare"}
Example: "combo con Thassa's Oracle" -> {"modo":"combo","q":"","carte":[],"carta":"Thassa's Oracle","possesso":"all","scatola":"","ordine":"name","spiega":"Combo con Thassa's Oracle"}`;
async function chiedi(env,q){
  if(!env.AI)throw new Error('Workers AI non collegata al Worker (Bindings → Workers AI, nome AI)');
  q=String(q||'').trim().slice(0,300);if(q.length<3)throw new Error('Richiesta troppo corta');
  let ult;
  for(const m of AI_MOD){
    try{
      const r=await env.AI.run(m,{messages:[{role:'system',content:AI_SYS},{role:'user',content:q}],max_tokens:400,temperature:0.1});
      let o=r&&r.response;
      if(typeof o=='string'){const a=o.indexOf('{'),b=o.lastIndexOf('}');o=JSON.parse(o.slice(a,b+1))}
      if(!o||typeof o!='object')throw new Error('Risposta IA vuota');
      const s=v=>String(v==null?'':v).slice(0,400);
      return{modo:['filtri','elenco','combo'].includes(o.modo)?o.modo:'filtri',q:s(o.q),carte:(Array.isArray(o.carte)?o.carte:[]).map(s).filter(Boolean).slice(0,25),
        carta:s(o.carta),possesso:['all','own','miss'].includes(o.possesso)?o.possesso:'all',scatola:s(o.scatola).slice(0,20),ordine:s(o.ordine)||'name',spiega:s(o.spiega).slice(0,120),modello:m};
    }catch(e){ult=e}
  }
  throw ult||new Error('IA non disponibile');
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
      if(req.method==='POST'&&u.pathname.replace(/\/?$/,'/')==='/chiedi/'){
        try{const b=JSON.parse((await req.text()).slice(0,2000)||'{}');return risposta(req,JSON.stringify(await chiedi(env,b.q)),200)}
        catch(e){return risposta(req,JSON.stringify({errore:String(e.message||e)}),502)}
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
