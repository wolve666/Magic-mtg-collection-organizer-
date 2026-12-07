/* Libreria Carte - Worker Cloudflare per Commander Spellbook.
   Fa da ponte tra l'app (GitHub Pages) e backend.commanderspellbook.com, che non accetta chiamate dai browser.
   Passa solo due indirizzi: GET /variants/ (combo di una carta) e POST /find-my-combos (analisi del mazzo). */
const ORIGINI=['https://wolve666.github.io','http://localhost','http://127.0.0.1'];
const API='https://backend.commanderspellbook.com';

function cors(req){
  const o=req.headers.get('Origin')||'';
  const ok=ORIGINI.some(x=>o===x||o.startsWith(x+':'));
  return{'Access-Control-Allow-Origin':ok?o:ORIGINI[0],'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400','Vary':'Origin'};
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
      return risposta(req,JSON.stringify({ok:true,servizio:'Libreria Carte - combo'}),u.pathname==='/'?200:404);
    }catch(e){
      return risposta(req,JSON.stringify({errore:String(e)}),500);
    }
  }
};
