/* Libreria Carte - Worker Cloudflare per Commander Spellbook.
   Fa da ponte tra l'app (GitHub Pages) e backend.commanderspellbook.com, che non accetta chiamate dai browser.
   Passa solo: GET /variants/ (combo di una carta), POST /find-my-combos (analisi del mazzo)
   e GET /deck?url=... (importa una lista da Archidekt, Moxfield, TappedOut, MTGGoldfish, Deckstats, Scryfall).
   Dalla v3.10.0: POST /chiedi traduce una richiesta in linguaggio naturale in filtri Scryfall o in un elenco di nomi
   con Cloudflare Workers AI (collegamento "AI" nelle Bindings del Worker). L'app verifica poi tutto su Scryfall.
   Dalla v3.11.0 /chiedi accetta anche tipo "mazzo" (costruisci una bozza), "completa" (cosa manca) e "spiega" (spiega una carta).
   Dalla v3.12.0 anche "posto" (scatola per le espansioni nuove), "riordina" (spostamenti tra scatole), "racconta" (la collezione
   in parole) e "analisi" (commento dell'Analisi mazzo). Dalla v3.17.0 POST /vedi legge una carta da una foto (scansione). Dalla v3.13.0 le posizioni possono essere file di cassetto (C2-F3). All'IA arrivano solo conteggi e nomi di espansioni o carte del mazzo. */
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
- "possesso": "own" if the user says ho, possiedo, mie, in collezione, nella scatola; "miss" if non ho, mi mancano, da comprare; otherwise "all". If a storage position is named, set "scatola" to it and "possesso" to "own": a box number as is ("scatola 12" -> "12"), a drawer row as C<drawer>-F<row> ("cassetto 2 fila 3" -> "C2-F3"), a whole drawer as C<drawer> ("cassetto 2" -> "C2").
- "ordine": "edhrec" for migliori, più giocate, popolari; "cmc" for più economiche di mana; otherwise "name".
- "spiega": what you understood, in Italian, at most 10 words.
Example: "creature verdi sotto i 3 mana con travolgere che ho nella scatola 12" -> {"modo":"filtri","q":"t:creature c=g mv<=2 kw:trample","carte":[],"carta":"","possesso":"own","scatola":"12","ordine":"name","spiega":"Creature verdi, mana 2 o meno, travolgere"}
Example: "le migliori rimozioni bianche per commander che non ho" -> {"modo":"filtri","q":"c=w otag:removal f:commander","carte":[],"carta":"","possesso":"miss","scatola":"","ordine":"edhrec","spiega":"Rimozioni bianche legali in Commander"}
Example: "sostituti economici di Rhystic Study" -> {"modo":"elenco","q":"","carte":["Mystic Remora","Esper Sentinel","Phyrexian Arena","Sylvan Library","Trouble in Pairs"],"carta":"","possesso":"all","scatola":"","ordine":"name","spiega":"Alternative a Rhystic Study per pescare"}
Example: "combo con Thassa's Oracle" -> {"modo":"combo","q":"","carte":[],"carta":"Thassa's Oracle","possesso":"all","scatola":"","ordine":"name","spiega":"Combo con Thassa's Oracle"}`;
const AI_MAZZO=`You are an expert Magic: The Gathering deck builder helping with a personal card library app.
Reply with ONE JSON object only, no other text:
{"comandante":"","formato":"commander","ruoli":[{"r":"Rampa","n":10,"carte":["English card name"]}],"spiega":""}
- Build the deck the user asks for (Italian or English request). Default format: commander (99 cards + commander) unless they say otherwise; for 60-card formats use 4-ofs logic but still list each name once.
- "ruoli": roles in Italian, typically: Rampa, Pescata, Rimozioni, Rimozioni di massa, Sinergie, Minacce, Protezione, Terre (only non-basic lands; basics are added by the user). "n" = how many slots the role should take in the final deck.
- For every role list n+4 real card names in English (extra candidates, the app keeps the ones the user owns first). Only real, existing cards legal in the format and in the commander's color identity.
- If the user names a commander (Italian or English), put its English name in "comandante" and build around it. If they name only a theme, choose a fitting commander.
- "spiega": the deck plan in Italian, at most 25 words.`;
const AI_COMPLETA=`You are an expert Magic: The Gathering deck builder. The user gives the cards already in a draft deck (names in English) and maybe a note.
Reply with ONE JSON object only, no other text:
{"comandante":"","formato":"commander","ruoli":[{"r":"Rimozioni","n":3,"carte":["English card name"]}],"spiega":""}
- Work out the plan and the colors of the draft, then list ONLY the roles that are missing or too thin (Rampa, Pescata, Rimozioni, Rimozioni di massa, Sinergie, Minacce, Protezione, Terre non base), with "n" = how many cards to add and n+3 real candidate names in English for each role.
- Never suggest cards already in the draft. Respect the draft's colors.
- "spiega": in Italian, at most 25 words, what the draft is missing.`;
const AI_SPIEGA=`You explain Magic: The Gathering cards in simple, friendly Italian to an experienced casual player.
You get the card name, its official rules text, its official rulings and maybe the names of the cards in the user's draft deck.
Reply with ONE JSON object only, no other text:
{"cosa":"","come":"","ruling":[""],"lega":[""],"consiglio":""}
- "cosa": what the card does, plainly, 1-3 sentences. Use official Italian Magic terms (tappa, stappa, segnalino, cimitero, esilio, mana, lancia, abilità innescata...).
- Name the card by its real card type from the type line (artefatto, creatura, incantesimo, istantaneo, stregoneria, terra, planeswalker): "pedina" means ONLY a token created by an effect, never the card itself.
- "come": how and when to play it well, common interactions or traps, 1-3 sentences.
- "ruling": up to 4 of the given rulings rewritten as short Italian sentences, only the useful ones. Empty array if none are given.
- "lega": names (exactly as given) of up to 6 cards from the draft that work especially well with it. Empty if no draft is given.
- "consiglio": one short tip about this card in that draft, or empty.
Never invent rules: rely on the given text and rulings.`;
const AI_POSTO=`You help organize a physical Magic: The Gathering collection.
Cards live in positions: drawer rows coded C<drawer>-F<row> (C2-F3 = drawer 2, row 3; the order is C1-F1, C1-F2, ... then C2-F1, ...) and, for older parts of the collection, plain numbered boxes.
You get the default capacity, the positions in use with their sets (code, name, year, block, card count) and own capacity, the empty positions ready to use ("posizioni_libere") and the NEW sets that have no position yet.
Reply with ONE JSON object only, no other text:
{"assegna":[{"c":"SET CODE","b":"position","perche":""}],"spiega":""}
- Give every new set a position. Prefer the position that holds the same block or sets released close in time, so the storage stays in chronological/block order.
- Never exceed the capacity of a position: if the natural one is too full, use the nearest position with room or the first of "posizioni_libere" (or, if that list is empty, the given "prossima_scatola_nuova").
- "perche": Italian, max 12 words. "spiega": Italian, max 25 words. Use only the given set codes and positions.`;
const AI_RIORDINA=`You help organize a physical Magic: The Gathering collection.
Cards live in positions: drawer rows coded C<drawer>-F<row> (C2-F3 = drawer 2, row 3; the order is C1-F1, C1-F2, ... then C2-F1, ...) and, for older parts of the collection, plain numbered boxes.
You get the default capacity, the positions in use with their sets (code, name, year, block, card count) and own capacity, and the empty positions ready to use ("posizioni_libere").
Reply with ONE JSON object only, no other text:
{"mosse":[{"c":"SET CODE","da":"position","a":"position","perche":""}],"spiega":""}
- Propose at most 8 moves of whole sets between positions so that: no position exceeds its capacity, sets of the same block stay together, positions follow release order where it is cheap to do.
- Prefer few moves of small sets. If everything is already fine, return an empty "mosse" and say so.
- A move can target an empty position from "posizioni_libere" (or "prossima_scatola_nuova") only if needed.
- "perche": Italian, max 12 words. "spiega": Italian, max 30 words. Use only the given codes and positions.`;
const AI_RACCONTA=`You describe a Magic: The Gathering collection to its owner, in warm, lively Italian, like a friendly librarian.
You get statistics computed by the app. Reply with ONE JSON object only, no other text:
{"titolo":"","testo":"","curiosita":[""]}
- "titolo": max 8 words. "testo": 4-6 sentences about what stands out (colors, eras, most complete sets, rarities, boxes). "curiosita": 2-4 short fun facts taken from the numbers.
- Use only the given numbers, never invent figures.`;
const AI_ANALISI=`You are an expert Magic: The Gathering deck builder reviewing a deck for its owner, in clear Italian.
You get the deck statistics computed by the app (card count, average mana value, lands, roles with targets, colors, combos) and the card list in English.
Reply with ONE JSON object only, no other text:
{"giudizio":"","punti":[""],"scambi":[{"togli":"","metti":"","perche":""}]}
- "giudizio": 2-3 sentences on how the deck plays and its main weakness.
- "punti": 3-5 short concrete observations (curve, ramp, card draw, removal, mana base, win conditions).
- "scambi": 3-5 swaps. "togli" must be a card name exactly as in the given list; "metti" a real card in English that fits the deck's colors and format. "perche": max 15 words.
- Rely on the given numbers, do not invent them.`;
async function ia(env,sys,user,max){
  let ult;
  for(const m of AI_MOD){
    try{
      const r=await env.AI.run(m,{messages:[{role:'system',content:sys},{role:'user',content:user}],max_tokens:max,temperature:0.2});
      let o=r&&r.response;
      if(typeof o=='string'){const a=o.indexOf('{'),b=o.lastIndexOf('}');o=JSON.parse(o.slice(a,b+1))}
      if(!o||typeof o!='object')throw new Error('Risposta IA vuota');
      return[o,m];
    }catch(e){ult=e}
  }
  throw ult||new Error('IA non disponibile');
}
const ST=(v,n)=>String(v==null?'':v).slice(0,n||400);
const ruoli=o=>(Array.isArray(o.ruoli)?o.ruoli:[]).slice(0,10).map(x=>({r:ST(x&&x.r,40)||'Altro',n:Math.max(1,Math.min(40,parseInt(x&&x.n)||1)),carte:(Array.isArray(x&&x.carte)?x.carte:[]).map(c=>ST(c,80)).filter(Boolean).slice(0,45)})).filter(x=>x.carte.length);
async function chiedi(env,b){
  if(!env.AI)throw new Error('Workers AI non collegata al Worker (Bindings → Workers AI, nome AI)');
  const tipo=b&&b.tipo||'filtri';
  if(tipo=='mazzo'||tipo=='completa'){
    const q=ST(b.q,300).trim(),cs=(Array.isArray(b.carte)?b.carte:[]).map(c=>ST(c,80)).slice(0,130);
    if(tipo=='mazzo'&&q.length<3)throw new Error('Richiesta troppo corta');
    if(tipo=='completa'&&cs.length<3)throw new Error('La bozza ha troppe poche carte');
    const u=tipo=='mazzo'?q:`Draft deck cards:\n${cs.join('\n')}${q?`\nNote: ${q}`:''}`;
    const[o,m]=await ia(env,tipo=='mazzo'?AI_MAZZO:AI_COMPLETA,u,tipo=='mazzo'?1800:900);
    return{tipo,comandante:ST(o.comandante,80),formato:ST(o.formato,20),ruoli:ruoli(o),spiega:ST(o.spiega,300),modello:m};
  }
  if(tipo=='posto'||tipo=='riordina'||tipo=='racconta'||tipo=='analisi'){
    const dati=JSON.stringify(b.dati||{}).slice(0,14000);
    const SY={posto:AI_POSTO,riordina:AI_RIORDINA,racconta:AI_RACCONTA,analisi:AI_ANALISI}[tipo];
    const[o,m]=await ia(env,SY,dati,tipo=='racconta'?700:1000);
    const A=(v,k)=>(Array.isArray(v)?v:[]).slice(0,k);
    if(tipo=='posto')return{tipo,assegna:A(o.assegna,60).map(x=>({c:ST(x&&x.c,10).toUpperCase(),b:ST(x&&x.b,20),perche:ST(x&&x.perche,160)})),spiega:ST(o.spiega,300),modello:m};
    if(tipo=='riordina')return{tipo,mosse:A(o.mosse,8).map(x=>({c:ST(x&&x.c,10).toUpperCase(),da:ST(x&&x.da,20),a:ST(x&&x.a,20),perche:ST(x&&x.perche,160)})),spiega:ST(o.spiega,300),modello:m};
    if(tipo=='racconta')return{tipo,titolo:ST(o.titolo,80),testo:ST(o.testo,1200),curiosita:A(o.curiosita,4).map(x=>ST(x,200)),modello:m};
    return{tipo,giudizio:ST(o.giudizio,600),punti:A(o.punti,5).map(x=>ST(x,240)),scambi:A(o.scambi,5).map(x=>({togli:ST(x&&x.togli,80),metti:ST(x&&x.metti,80),perche:ST(x&&x.perche,200)})),modello:m};
  }
  if(tipo=='spiega'){
    const n=ST(b.carta,100).trim();if(!n)throw new Error('Carta mancante');
    const ru=(Array.isArray(b.ruling)?b.ruling:[]).map(x=>ST(x,400)).slice(0,10),cs=(Array.isArray(b.bozza)?b.bozza:[]).map(c=>ST(c,80)).slice(0,100);
    const u=`Card: ${n}\nRules text:\n${ST(b.testo,1500)}\nRulings:\n${ru.join('\n')||'(none)'}${cs.length?`\nDraft deck:\n${cs.join('\n')}`:''}`;
    const[o,m]=await ia(env,AI_SPIEGA,u,700);
    const A=(v,k,l)=>(Array.isArray(v)?v:[]).map(x=>ST(x,l)).filter(Boolean).slice(0,k);
    return{tipo,cosa:ST(o.cosa,700),come:ST(o.come,700),ruling:A(o.ruling,4,400),lega:A(o.lega,6,80).filter(x=>cs.includes(x)),consiglio:ST(o.consiglio,400),modello:m};
  }
  const q=ST(b&&b.q,300).trim();if(q.length<3)throw new Error('Richiesta troppo corta');
  {
    {
      const[o,m]=await ia(env,AI_SYS,q,400);
      const s=v=>ST(v);
      return{modo:['filtri','elenco','combo'].includes(o.modo)?o.modo:'filtri',q:s(o.q),carte:(Array.isArray(o.carte)?o.carte:[]).map(s).filter(Boolean).slice(0,25),
        carta:s(o.carta),possesso:['all','own','miss'].includes(o.possesso)?o.possesso:'all',scatola:s(o.scatola).slice(0,20),ordine:s(o.ordine)||'name',spiega:s(o.spiega).slice(0,120),modello:m};
    }
  }
}

/* Scansione (v3.17.0): l'IA guarda la foto di UNA carta e legge nome, sigla, numero e lingua. L'app poi verifica tutto su Scryfall. */
const VIS_MOD=['@cf/mistralai/mistral-small-3.1-24b-instruct','@cf/google/gemma-3-12b-it'];
const AI_VEDI=`This photo shows one Magic: The Gathering card. Read it carefully and reply with ONE JSON object only, no other text:
{"nome":"","inglese":"","sigla":"","numero":"","lingua":""}
- "nome": the card name exactly as printed in the title bar at the top (any language).
- "inglese": the official English name of the card if you know it, otherwise "".
- "sigla": the set code printed in the bottom-left corner (3 to 5 letters or digits, e.g. "DMU", "M21", "2X2"), only if clearly readable, otherwise "".
- "numero": the collector number printed in the bottom-left corner (the digits before the slash, e.g. "123" from "123/281"), only if clearly readable, otherwise "".
- "lingua": the two-letter language code printed next to the set code (EN, IT, DE, FR, ES, PT, JA, ...); if missing, the language of the card text.
Never guess set code or number: leave them empty when unsure.`;
async function vedi(env,b){
  if(!env.AI)throw new Error('Workers AI non collegata al Worker (Bindings → Workers AI, nome AI)');
  const img=String(b&&b.img||'');
  if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)||img.length>1500000)throw new Error('Immagine non valida');
  let ult;
  for(const m of VIS_MOD){
    try{
      const r=await env.AI.run(m,{messages:[{role:'user',content:[{type:'text',text:AI_VEDI},{type:'image_url',image_url:{url:img}}]}],max_tokens:200,temperature:0});
      let o=r&&(r.response!=null?r.response:r.choices&&r.choices[0]&&r.choices[0].message&&r.choices[0].message.content);
      if(typeof o=='string'){const a=o.indexOf('{'),z=o.lastIndexOf('}');o=JSON.parse(o.slice(a,z+1))}
      if(!o||typeof o!='object'||!(o.nome||o.inglese))throw new Error('Risposta IA vuota');
      return{nome:ST(o.nome,120),inglese:ST(o.inglese,120),sigla:ST(o.sigla,8),numero:ST(o.numero,10),lingua:ST(o.lingua,4),modello:m};
    }catch(e){ult=e}
  }
  throw ult||new Error('IA non disponibile');
}

/* Dalla v3.27.0: prezzi e quantità di un solo negozio su CardTrader. Solo lettura: esistono unicamente le GET qui sotto.
   Il token sta nel segreto CARDTRADER_TOKEN del Worker e non esce mai da qui: gli errori riportano solo il codice.
   CardTrader non ha un filtro per venditore e per ogni stampa dà solo le offerte più economiche (circa 25): chiedo quindi
   italiano, inglese e foil separati, e "pieno" dice all'app se l'elenco era tagliato (il negozio potrebbe esserci lo stesso). */
const CT='https://api.cardtrader.com/api/v2',CT_TAGLIO=15,ctMem=new Map();
class CtErr extends Error{constructor(m,st){super(m);this.st=st}}
async function ctGet(env,path){
  const t=String(env&&env.CARDTRADER_TOKEN||'').trim().replace(/^Bearer\s+/i,'');
  if(!t)throw new CtErr('token-mancante',503);
  const r=await fetch(CT+path,{headers:{Authorization:'Bearer '+t,Accept:'application/json','User-Agent':'LibreriaCarte/1.0'}});
  if(r.status===401||r.status===403)throw new CtErr('token-rifiutato',502);
  if(r.status===429||r.status===503)throw new CtErr('attendi',429);
  if(!r.ok)throw new CtErr('CardTrader '+r.status,502);
  return r.json();
}
/* Memoria del Worker più cache di Cloudflare: le risposte di CardTrader cambiano al massimo una volta al giorno */
async function ctCache(ctx,k,sec,fn){
  const m=ctMem.get(k);if(m&&m.t>Date.now())return m.v;
  const q=new Request('https://libreria-combo.cache/'+k),c=await caches.default.match(q);
  let v;
  if(c)v=await c.json();
  else{v=await fn();ctx.waitUntil(caches.default.put(q,new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+sec}})))}
  if(ctMem.size>200)ctMem.clear();
  if(!c)ctMem.set(k,{v,t:Date.now()+sec*1000});
  return v;
}
const ctLista=j=>Array.isArray(j)?j:j&&Array.isArray(j.array)?j.array:[];
/* Espansione (sigla Scryfall) -> {idScryfall:[blueprint,...]} */
async function ctSet(env,ctx,sigla){
  const s=String(sigla||'').toLowerCase();if(!/^[a-z0-9]{2,8}$/.test(s))throw new CtErr('Sigla non valida',400);
  const ex=await ctCache(ctx,'esp',86400,async()=>{const o={};ctLista(await ctGet(env,'/expansions')).filter(e=>e.game_id===1).forEach(e=>{o[String(e.code).toLowerCase()]=e.id});return o});
  if(!ex[s])return{trovata:false,carte:{}};
  const carte=await ctCache(ctx,'set-'+ex[s],604800,async()=>{const o={};ctLista(await ctGet(env,'/blueprints/export?expansion_id='+ex[s])).forEach(b=>{if(b.scryfall_id)(o[b.scryfall_id]=o[b.scryfall_id]||[]).push(b.id)});return o});
  return{trovata:true,carte};
}
const ctNome=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
async function ctOfferte(env,ctx,bp,venditore,lingue,foil){
  /* Uno o più negozi separati da virgola: la richiesta a CardTrader è la stessa */
  const vs=[...new Set(String(venditore||'').split(',').map(ctNome).filter(Boolean))].slice(0,20);if(!/^\d{1,10}$/.test(bp||''))throw new CtErr('Carta non valida',400);
  if(!vs.length||vs.some(v=>v.length<3))throw new CtErr('Nome del negozio troppo corto',400);
  /* Filtri v3.29.0: chiedere a CardTrader solo le lingue (e il foil) che servono fa vedere offerte che altrimenti
     resterebbero fuori dalle più economiche. foil=false non è affidabile: il non foil lo filtro qui. */
  const ls=[...new Set(String(lingue||'').toLowerCase().split(',').filter(x=>/^[a-z]{2}(-[a-z]{2})?$/.test(x)))].slice(0,8),b=ls.length?ls:['it','en'];
  const F='&foil=true',L=l=>'&language='+l,qs=[];
  if(foil!=='1')b.forEach(l=>qs.push(L(l)));
  if(foil!=='1'&&!ls.length)qs.push('');  /* tutte le lingue */
  if(foil==='1'||(foil!=='0'&&ls.length))b.forEach(l=>qs.push(L(l)+F));
  if(foil!=='0'&&!ls.length)qs.push(F);
  /* CardTrader rinnova queste offerte al massimo ogni 24 ore: le tengo 12 ore. "nuove" = richieste fatte ora, l'app rallenta in base a quelle */
  let nuove=0,pieno=false;const o=new Map();
  const una=q=>ctCache(ctx,'off-'+bp+q.replace(/&/g,'-'),43200,async()=>{nuove++;
    const j=await ctGet(env,`/marketplace/products?blueprint_id=${bp}${q}`),l=(j&&j[bp])||[];
    return{pieno:l.length>=CT_TAGLIO,o:l.map(x=>{const u=x.user||{},p=x.properties_hash||{},z=x.price||{};
      return x.on_vacation||u.on_vacation?null:{i:x.id,u:u.username||'',q:x.quantity||0,b:x.bundle_size||1,p:z.cents!=null?z.cents:x.price_cents,v:z.currency||x.price_currency||'EUR',c:p.condition||'',l:p.mtg_language||'',f:p.mtg_foil?1:0,n:[p.signed&&'firmata',p.altered&&'alterata',x.graded&&'gradata'].filter(Boolean).join(', ')}}).filter(x=>x&&x.q>0&&x.p!=null)}});
  /* al massimo 10 richieste al secondo: a gruppi di 5 */
  for(let i=0;i<qs.length;i+=5){
    if(i&&nuove)await new Promise(z=>setTimeout(z,600));
    (await Promise.all(qs.slice(i,i+5).map(una))).forEach(d=>{if(d.pieno)pieno=true;d.o.forEach(x=>o.set(x.i,x))});
  }
  const ok=x=>{const n=ctNome(x.u);return vs.some(v=>n.includes(v))&&(!ls.length||ls.includes(x.l.toLowerCase()))&&(foil==='1'?x.f:foil==='0'?!x.f:true)};
  return{nuove,cache:!nuove,pieno,offerte:[...o.values()].filter(ok).sort((a,b)=>a.p-b.p)};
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
      /* L'IA consuma la quota gratuita: solo dall'app */
      if(req.method==='POST'&&/^\/(chiedi|vedi)\/?$/.test(u.pathname)){
        const o=req.headers.get('Origin')||'';
        if(!ORIGINI.some(x=>o===x||o.startsWith(x+':')))return risposta(req,JSON.stringify({errore:'Origine non ammessa'}),403);
      }
      if(req.method==='POST'&&u.pathname.replace(/\/?$/,'/')==='/chiedi/'){
        try{const b=JSON.parse((await req.text()).slice(0,20000)||'{}');return risposta(req,JSON.stringify(await chiedi(env,b)),200)}
        catch(e){return risposta(req,JSON.stringify({errore:String(e.message||e)}),502)}
      }
      if(req.method==='POST'&&u.pathname.replace(/\/?$/,'/')==='/vedi/'){
        const t=await req.text();if(t.length>1600000)return risposta(req,JSON.stringify({errore:'Foto troppo grande'}),413);
        try{return risposta(req,JSON.stringify(await vedi(env,JSON.parse(t||'{}'))),200)}
        catch(e){return risposta(req,JSON.stringify({errore:String(e.message||e)}),502)}
      }
      if(req.method==='GET'&&u.pathname.replace(/\/?$/,'/')==='/deck/'){
        try{return risposta(req,JSON.stringify(await mazzo(u.searchParams.get('url')||'')),200)}
        catch(e){return risposta(req,JSON.stringify({errore:String(e.message||e)}),502)}
      }
      if(req.method==='GET'&&/^\/negozio\/(set|offerte)\/?$/.test(u.pathname)){
        const o=req.headers.get('Origin')||'';
        if(!ORIGINI.some(x=>o===x||o.startsWith(x+':')))return risposta(req,JSON.stringify({errore:'Origine non ammessa'}),403);
        try{const P=u.searchParams;return risposta(req,JSON.stringify(u.pathname.includes('/set')?await ctSet(env,ctx,P.get('sigla')):await ctOfferte(env,ctx,P.get('id'),P.get('venditore'),P.get('lingue'),P.get('foil'))),200)}
        catch(e){return risposta(req,JSON.stringify({errore:e instanceof CtErr?e.message:'CardTrader non risponde'}),e.st||502)}
      }
      return risposta(req,JSON.stringify({ok:true,servizio:'Libreria Carte - combo'}),u.pathname==='/'?200:404);
    }catch(e){
      return risposta(req,JSON.stringify({errore:String(e)}),500);
    }
  }
};
