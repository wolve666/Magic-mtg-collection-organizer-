/* Libreria Carte - ricerca.js */
/* 3. Ricerca: a sinistra le carte trovate su Scryfall (nome in italiano o inglese + filtri), a destra le stampe
   che possiedi. Toccando una carta si apre una terza colonna con la scheda completa. */
const RQ={t:0,n:0,on:null,res:[],q:null,more:false,next:null,lim:60,
  F:{c:new Set(),cm:'eq',r:new Set(),t:'',st:'',mvo:'=',mv:'',pwo:'>=',pw:'',tgo:'>=',tg:'',fmt:'',cmd:false,o:'',kw:'',a:'',own:'all',loc:'',ord:'name',dir:'auto',raw:''},
  rc:null,cd:null,pr:[],it:null,ru:[],sel:null,face:0,tok:0,atok:0,ai:null};
const rqK=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const RQCOL=[['w','Bianco'],['u','Blu'],['b','Nero'],['r','Rosso'],['g','Verde'],['c','Incolore'],['m','Multicolore']];
const RQRAR=[['c','Comune'],['u','Non comune'],['r','Rara'],['m','Mitica']];
const RQTYP=[['','Qualsiasi tipo'],['creature','Creatura'],['instant','Istantaneo'],['sorcery','Stregoneria'],['artifact','Artefatto'],['enchantment','Incantesimo'],['planeswalker','Planeswalker'],['land','Terra'],['battle','Battaglia'],['legendary','Leggendario'],['token','Pedina']];
const RQFMT=[['','Qualsiasi formato'],['standard','Standard'],['pioneer','Pioneer'],['modern','Modern'],['legacy','Legacy'],['vintage','Vintage'],['commander','Commander'],['pauper','Pauper'],['brawl','Brawl'],['oathbreaker','Oathbreaker']];
const RQORD=[['name','Nome'],['cmc','Costo di mana'],['released','Data di uscita'],['rarity','Rarità'],['color','Colore'],['power','Forza'],['edhrec','Popolarità EDHREC']];
const RQLEG=[['standard','Standard'],['pioneer','Pioneer'],['modern','Modern'],['legacy','Legacy'],['vintage','Vintage'],['commander','Commander'],['pauper','Pauper'],['brawl','Brawl']];
const RQRN={common:'C',uncommon:'U',rare:'R',mythic:'M',special:'S',bonus:'B'};
const rqImg=(c,sz)=>{const f=c&&(c.image_uris||(c.card_faces&&c.card_faces[0].image_uris));return f?f[sz||'small']:''};
const rqOps=v=>['=','<=','>='].map(o=>`<option${o==v?' selected':''}>${o}</option>`).join('');

/* Query Scryfall dai filtri */
function rqFq(){
  const F=RQ.F,p=[],col=[...F.c].filter(x=>'wubrg'.includes(x)).join('');
  if(col)p.push(F.cm=='id'?'id<='+col:'c'+({eq:'=',ge:'>=',le:'<='}[F.cm])+col);
  if(F.c.has('c'))p.push(F.cm=='id'?'id:c':'c:c');
  if(F.c.has('m'))p.push('c:m');
  if(F.r.size)p.push('('+[...F.r].map(x=>'r:'+x).join(' or ')+')');
  if(F.t)p.push('t:'+F.t);
  F.st.split(/[,\s]+/).filter(Boolean).forEach(x=>p.push('t:'+x));
  if(F.mv!=='')p.push('mv'+F.mvo+F.mv);
  if(F.pw!=='')p.push('pow'+F.pwo+F.pw);
  if(F.tg!=='')p.push('tou'+F.tgo+F.tg);
  if(F.fmt)p.push('f:'+F.fmt);
  if(F.cmd)p.push('is:commander');
  if(F.o.trim())p.push('o:'+JSON.stringify(F.o.trim()));
  if(F.kw.trim())p.push('kw:'+JSON.stringify(F.kw.trim()));
  if(F.a.trim())p.push('a:'+JSON.stringify(F.a.trim()));
  const S=$('#ss').value.trim().toLowerCase(),N=$('#sn').value.trim();
  if(S)p.push('s:'+S);if(S&&N)p.push('cn:'+N);
  if(F.raw.trim())p.push(F.raw.trim());
  return p.join(' ');
}
const rqNf=()=>{const F=RQ.F;return F.c.size+F.r.size+[F.t,F.st,F.mv,F.pw,F.tg,F.fmt,F.o,F.kw,F.a,F.raw].filter(x=>String(x).trim()!=='').length+(F.cmd?1:0)+(F.own!='all'?1:0)+(F.loc?1:0)};

/* Colonna di destra: le stampe che possiedi */
function rqOwned(){
  const f=rqK($('#sq').value),S=$('#ss').value.trim().toUpperCase(),N=$('#sn').value.trim().toLowerCase();
  const inf=c=>(db.info||{})[ik(c)]||{},act=f.length>=2||S||N||RQ.F.loc||(RQ.on&&rqFq()),B=RQ.F.loc;
  let m=[];
  if(act)m=db.cards.filter(c=>(f.length<2?(!RQ.on||!rqFq()||RQ.on.has(c.name)):(rqK(c.name).includes(f)||(RQ.on&&RQ.on.has(c.name))))&&(!S||(c.set||'').toUpperCase()==S)&&(!N||String(c.num||'').toLowerCase()==N)&&(!B||posIn(c.loc,B)));
  m.sort((a,b)=>key(a.name).localeCompare(key(b.name))||String(a.set||'').localeCompare(String(b.set||''))||nat(a.num||'',b.num||''));
  const it=n=>{const r=RQ.res.find(x=>x.en==n);return r&&r.it&&r.it!=n?r.it:''};
  let h=`<small class="rqh">In collezione${act?` · ${m.length} stamp${m.length==1?'a':'e'}`:''}</small>`;
  if(!act)h+='<small class="rqhint">Qui compaiono le stampe che possiedi.</small>';
  else if(!m.length)h+='<p class="no">Nessuna in collezione</p>';
  h+=m.slice(0,60).map(c=>`<div class="item rqo${RQ.rc&&RQ.rc.n==c.name?' sel':''}" data-i="${db.cards.indexOf(c)}">${inf(c).i?`<img src="${esc(inf(c).i)}" loading="lazy" width="30" alt="">`:''}<span class="n">${esc(it(c.name)||c.name)}<br><small>${ssi(c.set)} ${esc(c.set)}${c.num?' #'+esc(c.num):''}${c.foil?' ✦':''} · ${c.qty}×</small></span><span class="loc">${esc(c.loc||'?')}</span></div>`).join('');
  if(m.length>60)h+=`<small>…altre ${m.length-60}: restringi la ricerca</small>`;
  $('#sl').innerHTML=h;
}

/* Colonna centrale: risultati da Scryfall */
function rqList(){
  const f=rqK($('#sq').value),fq=rqFq(),el=$('#sr');
  if(f.length<3&&!fq){el.innerHTML='<small class="rqh">Carte su Scryfall</small><small class="rqhint">'+(RQ.F.loc?'Nella colonna delle possedute trovi il contenuto di '+esc(/^C\d+$/.test(posNorm(RQ.F.loc))?'Cassetto '+posNorm(RQ.F.loc).slice(1):posName(posNorm(RQ.F.loc)))+'.':'Scrivi almeno 3 lettere del nome, in italiano o in inglese, oppure usa i Filtri o Chiedi alla libreria.')+'</small>';return}
  const sig=f+'|'+fq;
  if(RQ.q!=sig){el.innerHTML='<small class="rqh">Carte su Scryfall</small><small>Cerco su Scryfall…</small>';return}
  const own=new Map(),B=RQ.F.loc;db.cards.forEach(c=>{if(B&&!posIn(c.loc,B))return;const o=own.get(c.name)||{q:0,l:new Set()};o.q+=c.qty||0;if(c.loc)o.l.add(c.loc);own.set(c.name,o)});
  const om=B&&RQ.F.own=='all'?'own':RQ.F.own,r=RQ.res.filter(x=>om=='all'||(om=='own')==own.has(x.en));
  let h=`<small class="rqh">Carte su Scryfall · ${r.length}${RQ.more?'+':''}</small>`;
  if(RQ.err)h+=`<p class="no">${esc(RQ.err)}</p>`;
  else if(RQ.ai&&RQ.ai.nomi&&RQ.ai.raw==RQ.F.raw){const got=new Set(RQ.res.map(x=>key(x.en))),ko=RQ.ai.nomi.filter(n=>!got.has(key(n)));if(ko.length)h+=`<small class="rqhint">Scartat${ko.length==1?'a':'e'} perché non trovat${ko.length==1?'a':'e'} su Scryfall: ${esc(ko.join(', '))}</small>`}
  else if(!r.length)h+='<p class="no">Nessuna carta trovata</p>';
  h+=r.slice(0,RQ.lim).map(x=>{const o=own.get(x.en);
    return `<div class="item rqi${RQ.rc&&RQ.rc.n==x.en?' sel':''}" data-n="${esc(x.en)}">${x.img?`<img src="${esc(x.img)}" loading="lazy" width="40" alt="">`:''}<span class="n">${esc(x.it||x.en)} <span class="rqm">${mzMana(x.m)}</span><br><small>${x.it&&x.it!=x.en?esc(x.en)+' · ':''}${esc(x.tl||'')}</small><br><small class="${o?'ok':''}">${o?`Hai ×${o.q}`:'Non in collezione'}</small></span>${o?`<span class="loc">${[...o.l].sort(nat).map(x=>`<i>${esc(x)}</i>`).join(', ')||'?'}</span>`:''}</div>`}).join('');
  if(r.length>RQ.lim||RQ.next)h+='<button class="rqmore" data-ra="more">Mostra altri risultati</button>';
  el.innerHTML=h;
}
function ricerca(){rqOwned();rqList();rqFbtn()}

async function rqOnline(){
  const f=rqK($('#sq').value),fq=rqFq(),sig=f+'|'+fq,id=++RQ.n;
  const w=f.length>=3?f.split(/\s+/).filter(Boolean):[],nq=w.map(x=>'name:'+(/[^a-z0-9]/.test(x)?JSON.stringify(x):x)).join(' ');
  const q=[nq,fq].filter(Boolean).join(' ');if(!q)return;
  const F=RQ.F,ord=F.ord,dir=F.dir;
  const enc=s=>`/cards/search?unique=cards&order=${ord}&dir=${dir}&q=`+encodeURIComponent(s);
  const [a,b]=await Promise.all([sf(enc(q+' lang:it')),sf(enc(q))]);
  if(id!=RQ.n)return;
  const has=s=>{const k=rqK(s);return w.every(x=>k.includes(x))},map=new Map();
  const row=(c,it)=>({en:c.name,it:it||'',img:rqImg(c),m:c.mana_cost||(c.card_faces&&c.card_faces[0].mana_cost)||'',tl:c.type_line||''});
  const its=new Map();((a&&a.data)||[]).forEach(c=>{const p=mzPn(c);if(p)its.set(c.name,p);if(w.length&&(has(p)||has(c.name)))map.set(c.name,row(c,p))});
  ((b&&b.data)||[]).forEach(c=>{if(!map.has(c.name)&&(!w.length||has(c.name)))map.set(c.name,row(c,its.get(c.name)))});
  let r=[...map.values()];
  if(ord=='name'){const st=x=>w.length&&rqK(x.it||x.en).startsWith(w[0])?0:1;r.sort((x,y)=>st(x)-st(y)||rqK(x.it||x.en).localeCompare(rqK(y.it||y.en)))}
  RQ.err=!a&&!b?'Scryfall non risponde o la ricerca non è valida: controlla i filtri.':'';
  RQ.res=r;RQ.q=sig;RQ.lim=60;RQ.next=b&&b.has_more&&b.next_page?b.next_page.replace('https://api.scryfall.com',''):null;RQ.more=!!RQ.next||!!(a&&a.has_more);
  RQ.on=new Set(r.map(x=>x.en));
  ricerca();
}
async function rqMore(){
  if(RQ.res.length>RQ.lim){RQ.lim+=60;rqList();return}
  if(!RQ.next)return;
  const p=RQ.next,id=RQ.n;RQ.next=null;
  const b=await sf(p);if(id!=RQ.n||!b)return;
  (b.data||[]).forEach(c=>{if(!RQ.on.has(c.name)){RQ.on.add(c.name);RQ.res.push({en:c.name,it:'',img:rqImg(c),m:c.mana_cost||(c.card_faces&&c.card_faces[0].mana_cost)||'',tl:c.type_line||''})}});
  RQ.next=b.has_more&&b.next_page?b.next_page.replace('https://api.scryfall.com',''):null;RQ.more=!!RQ.next;RQ.lim+=60;ricerca();
}
function rqGo(){
  const f=rqK($('#sq').value),sig=f+'|'+rqFq();
  if(RQ.q!=sig){RQ.on=null;RQ.res=[];RQ.next=null}
  ricerca();
  clearTimeout(RQ.t);if((f.length>=3||rqFq())&&RQ.q!=sig)RQ.t=setTimeout(rqOnline,450);
}

/* Pannello filtri */
function rqFbtn(){const n=rqNf(),b=$('#rqfb');if(b){b.innerHTML=`Filtri${n?` <b class="rqn">${n}</b>`:''}`;b.classList.toggle('p',$('#rqf').classList.contains('on'))}}
function rqFdraw(){
  const F=RQ.F,tg=(arr,S,a)=>arr.map(([v,l])=>`<button data-${a}="${v}" class="${S.has(v)?'on':''}">${l}</button>`).join('');
  $('#rqf').innerHTML=`
  <div class="rqfg"><div class="mzlbl">Colori</div><div class="rqbt">${tg(RQCOL,F.c,'rfc')}</div>
    ${mzSeg([['eq','Esattamente'],['ge','Almeno'],['le','Al massimo'],['id','Identità (Commander)']],F.cm,'rfm')}</div>
  <div class="rqfg"><div class="mzlbl">Rarità</div><div class="rqbt">${tg(RQRAR,F.r,'rfr')}</div></div>
  <div class="rqfg rqfr"><label>Tipo<select data-rf="t">${RQTYP.map(([v,l])=>`<option value="${v}"${v==F.t?' selected':''}>${l}</option>`).join('')}</select></label>
    <label>Sottotipo<input data-rf="st" value="${esc(F.st)}" placeholder="Goblin, Elf"></label></div>
  <div class="rqfg rqfr"><label>Costo di mana<span class="rqop"><select data-rf="mvo">${rqOps(F.mvo)}</select><input data-rf="mv" value="${esc(F.mv)}" inputmode="numeric" size="3"></span></label>
    <label>Forza<span class="rqop"><select data-rf="pwo">${rqOps(F.pwo)}</select><input data-rf="pw" value="${esc(F.pw)}" inputmode="numeric" size="3"></span></label>
    <label>Costituzione<span class="rqop"><select data-rf="tgo">${rqOps(F.tgo)}</select><input data-rf="tg" value="${esc(F.tg)}" inputmode="numeric" size="3"></span></label></div>
  <div class="rqfg rqfr"><label>Formato<select data-rf="fmt">${RQFMT.map(([v,l])=>`<option value="${v}"${v==F.fmt?' selected':''}>${l}</option>`).join('')}</select></label>
    <label class="rqck"><input type="checkbox" data-rf="cmd"${F.cmd?' checked':''}> Può essere comandante</label></div>
  <div class="rqfg rqfr"><label>Testo delle regole<input data-rf="o" value="${esc(F.o)}" placeholder="in inglese: draw a card"></label>
    <label>Parola chiave<input data-rf="kw" value="${esc(F.kw)}" placeholder="Flying, Haste"></label>
    <label>Artista<input data-rf="a" value="${esc(F.a)}" placeholder="Rebecca Guay"></label></div>
  <div class="rqfg"><div class="mzlbl">Possesso</div>${mzSeg([['all','Tutte'],['own','Possedute'],['miss','Mancanti']],F.own,'rfo')}
    <div class="rqfr"><label>Posizione<input data-rf="loc" value="${esc(F.loc)}" placeholder="C2 o 2-3"></label></div></div>
  <div class="rqfg rqfr"><label>Ordina per<select data-rf="ord">${RQORD.map(([v,l])=>`<option value="${v}"${v==F.ord?' selected':''}>${l}</option>`).join('')}</select></label>
    <label>Verso<select data-rf="dir"><option value="auto"${F.dir=='auto'?' selected':''}>Automatico</option><option value="asc"${F.dir=='asc'?' selected':''}>Crescente</option><option value="desc"${F.dir=='desc'?' selected':''}>Decrescente</option></select></label></div>
  <div class="rqfg"><label>Sintassi Scryfall libera<input data-rf="raw" value="${esc(F.raw)}" placeholder="es. is:fullart o:&quot;+1/+1 counter&quot;"></label></div>
  <div class="row"><button data-ra="fx">Azzera filtri</button><button class="p" data-ra="fclose">Chiudi</button></div>`;
}

/* Terza colonna: scheda completa della carta */
function rqSetW(){const w=$('#rqw');w.classList.toggle('dt',!!RQ.rc)}
async function rqOpen(n,want,fromPop){
  if(!fromPop&&H){const s=H.state||{};s.rc?H.replaceState({t:'ric',rc:n},''):H.pushState({t:'ric',rc:n},'')}
  RQ.rc={n,want:want||null};RQ.cd=null;RQ.pr=[];RQ.it=null;RQ.ru=[];RQ.sel=null;RQ.face=0;const tk=++RQ.tok;
  rqSetW();ricerca();$('#sd').innerHTML='<small>Carico la scheda…</small>';
  if(innerWidth<900&&window.scrollTo)scrollTo(0,0);
  const c=await sf('/cards/named?exact='+encodeURIComponent(n))||await sf('/cards/named?fuzzy='+encodeURIComponent(n));
  if(tk!=RQ.tok)return;
  if(!c){$('#sd').innerHTML=`${rqHd(n)}<p class="no">Scryfall non trova questa carta.</p>`;return}
  RQ.cd=c;rqDetail();
  const oid=c.oracle_id||(c.card_faces&&c.card_faces[0].oracle_id);
  const q=oid?'oracleid:'+oid:'!'+JSON.stringify(c.name);
  const [it,ru]=await Promise.all([sf('/cards/search?unique=prints&order=released&q='+encodeURIComponent(q+' lang:it')),c.rulings_uri?sf(c.rulings_uri.replace('https://api.scryfall.com','')):null]);
  if(tk!=RQ.tok)return;
  RQ.it=it&&it.data&&it.data[0]||null;RQ.ru=(ru&&ru.data)||[];
  let p='/cards/search?unique=prints&order=released&dir=desc&include_extras=true&include_variations=true&q='+encodeURIComponent(q),pr=[];
  for(let i=0;p&&i<4;i++){const r=await sf(p);if(tk!=RQ.tok)return;if(!r)break;pr=pr.concat(r.data||[]);p=r.has_more&&r.next_page?r.next_page.replace('https://api.scryfall.com',''):null}
  RQ.pr=pr;
  const w=RQ.rc.want,mine=x=>db.cards.some(r=>r.sid==x.id||((r.set||'').toUpperCase()==x.set.toUpperCase()&&String(r.num||'')==x.collector_number&&key(r.name)==key(x.name)));
  RQ.sel=(w&&pr.find(x=>(w.sid&&x.id==w.sid)||(x.set.toUpperCase()==w.set&&(!w.num||x.collector_number==w.num))))||pr.find(mine)||null;
  rqDetail();
}
const rqHd=n=>`<div class="rqdh"><button class="ib" data-ra="close" aria-label="Chiudi la scheda">${MZSVG.back}</button><h3>${esc(n)}</h3></div>`;
function rqOwnOf(x){return db.cards.filter(r=>r.sid==x.id||((r.set||'').toUpperCase()==x.set.toUpperCase()&&String(r.num||'')==x.collector_number&&key(r.name)==key(x.name)))}
function rqDetail(){
  const c=RQ.cd;if(!c)return;
  const p=RQ.sel||c,it=RQ.it,faces=p.card_faces&&p.card_faces[0].image_uris?p.card_faces:null;
  const img=faces?faces[RQ.face%faces.length].image_uris.normal:rqImg(p,'normal');
  const itn=it?mzPn(it):'',nm=itn&&itn!=c.name?itn:c.name;
  const fc=c.card_faces&&!c.image_uris?c.card_faces:c.card_faces||[c];
  const itf=it&&it.card_faces?it.card_faces:[it];
  const txt=(fc.length>1?fc:[c]).map((f,i)=>{const fi=itf&&itf[i]||null;
    return `<div class="rqtx">${fc.length>1?`<b>${esc((fi&&fi.printed_name)||f.name)}</b> `:''}<span class="rqm">${mzMana(f.mana_cost)}</span><div class="rqtl">${esc((fi&&fi.printed_type_line)||f.type_line||'')}</div>
      <div class="rqot">${esc((fi&&fi.printed_text)||f.oracle_text||'').replace(/\n/g,'<br>')}</div>
      ${f.power!=null?`<div class="rqpt">${esc(f.power)}/${esc(f.toughness)}</div>`:''}${f.loyalty!=null?`<div class="rqpt">Fedeltà ${esc(f.loyalty)}</div>`:''}
      ${fi&&fi.printed_text?`<details><summary>Testo inglese ufficiale</summary><div class="rqot">${esc(f.oracle_text||'').replace(/\n/g,'<br>')}</div></details>`:''}</div>`}).join('');
  const lg=c.legalities||{},LN={legal:'ok',banned:'ban',restricted:'res'};
  const leg=RQLEG.map(([k,l])=>`<span class="rqlg ${LN[lg[k]]||'na'}" title="${esc(lg[k]||'')}">${l}${lg[k]=='banned'?' · bandita':lg[k]=='restricted'?' · ristretta':''}</span>`).join('');
  const grp=new Map();RQ.pr.forEach(x=>{const g=x.parent_set_code||x.set;if(!grp.has(g))grp.set(g,[]);grp.get(g).push(x)});
  const pname=g=>{const a=grp.get(g),m=a.find(x=>x.set==g);return m?m.set_name:((db.sn||{})[g.toUpperCase()]||a[0].set_name)};
  const prints=RQ.pr.length?[...grp.keys()].map(g=>`<div class="rqpg"><div class="rqpgh">${ssi(g)} ${esc(pname(g))}</div>${grp.get(g).map(x=>{const o=rqOwnOf(x),q=o.reduce((s,r)=>s+(r.qty||0),0);
      return `<button class="rqpr${RQ.sel&&RQ.sel.id==x.id?' on':''}" data-rp="${x.id}">${x.set!=g?`<span class="rqsub">${esc(x.set_name)}</span>`:''}<span>${ssi(x.set)} #${esc(x.collector_number)} · ${RQRN[x.rarity]||'?'}${x.full_art?' · full art':''}${x.promo?' · promo':''}</span>${q?`<span class="loc">${esc([...new Set(o.map(r=>r.loc||'?'))].join(', '))} ×${q}</span>`:''}</button>`}).join('')}</div>`).join('')
    :'<small>Carico le stampe…</small>';
  const parts=(c.all_parts||[]).filter(x=>x.name!=c.name);
  const decks=Object.values(mzD()).filter(d=>d.k=='b'||d.k=='m').sort((a,b)=>(b.up||0)-(a.up||0));
  let last='';try{last=localStorage.getItem('librqdk')||''}catch(e){}
  const dopts=[...decks.flatMap(d=>mzZones(d).map(z=>[d.id+'|'+z,`${KN[d.k]} ${d.n} · ${ZN[z]}`])),['W|w','Wishlist generale']];
  const sp=RQ.sel?`${esc(RQ.sel.set_name)} #${esc(RQ.sel.collector_number)}`:'scegli una stampa qui sotto';
  $('#sd').innerHTML=`${rqHd(nm)}${nm!=c.name?`<small class="rqen">${esc(c.name)}</small>`:''}
  <div class="rqdw"><div class="rqim">${img?`<img class="card" src="${esc(img)}" alt="">`:''}${faces?'<button data-ra="flip">Gira la carta</button>':''}</div>
  <div class="rqinfo">${txt}<div class="mzlbl">Legalità</div><div class="rqlgs">${leg}</div><button class="mzia" data-ra="spg">✦ Spiegami</button><div id="rqsp">${RQ.spx&&RQ.spx.n==c.name?RQ.spx.h:''}</div></div></div>
  <div class="rqact"><div class="mzlbl">Aggiungi · ${sp}</div>
    <div class="row"><input id="rqloc" placeholder="Posizione" size="7" value="${esc(ES.loc||'')}"><label class="rqck"><input type="checkbox" id="rqfoil"> Foil</label><button class="p" data-ra="col">+ Collezione</button></div>
    <div class="row"><select id="rqdk">${dopts.map(([v,l])=>`<option value="${esc(v)}"${v==last?' selected':''}>${esc(l)}</option>`).join('')}</select><button data-ra="deck">+ Mazzo</button></div>
    <small id="rqmsg"></small></div>
  <div class="mzlbl rqprh">Stampe · ${RQ.pr.length||'…'}<span class="seg"><button data-ra="lst" class="${RQ.art?'':'on'}">Elenco</button><button data-ra="art" class="${RQ.art=='a'?'on':''}">Art.</button><button data-ra="val" class="${RQ.art=='v'?'on':''}">Valore</button></span></div>
  ${RQ.art=='v'&&RQ.pr.length?rqValList():RQ.art&&RQ.pr.length?`<div class="mzart">${RQ.pr.filter(x=>rqImg(x)).map(x=>`<button class="${RQ.sel&&RQ.sel.id==x.id?'on':''}" data-rp="${x.id}" title="${esc(x.set_name+' #'+x.collector_number)}"><img src="${esc(rqImg(x,'small'))}" loading="lazy" alt=""><small>${esc(x.set.toUpperCase())} #${esc(x.collector_number)}</small></button>`).join('')}</div>`:`<div class="rqprs">${prints}</div>`}
  ${parts.length?`<div class="mzlbl">Carte collegate</div><div class="rqbt">${parts.map(x=>`<button data-rn="${esc(x.name)}">${esc(x.name)}${x.component=='token'?' · pedina':''}</button>`).join('')}</div>`:''}
  <details class="rqru"${RQ.ru.length?'':' hidden'}><summary>Rulings (${RQ.ru.length})</summary>${RQ.ru.map(r=>`<p><small>${esc(r.published_at)}</small><br>${esc(r.comment)}</p>`).join('')}</details>`;
}
/* v3.24.0: Valore = prezzo attuale di ogni stampa (Cardmarket via Scryfall), dalla più economica */
function rqValList(){
  const v=x=>+(x.prices||{}).eur||+(x.prices||{}).eur_foil||1e9,L=RQ.pr.slice().sort((a,b)=>v(a)-v(b));
  return `<div class="rqprs">${L.map(x=>{const p=x.prices||{},u=(x.purchase_uris||{}).cardmarket;
    return `<div class="pzr${RQ.sel&&RQ.sel.id==x.id?' pzbest':''}"><button class="lnk pzn" data-rp="${x.id}"><b>${esc(x.set_name)}</b><small>${esc(x.set.toUpperCase())} #${esc(x.collector_number)}</small></button>
      <div class="pzv"><b>${pzE(+p.eur||null)}</b><small>foil ${pzE(+p.eur_foil||null)}</small>${u?`<a class="pzcm" href="${esc(u)}" target="_blank" rel="noopener">Cardmarket</a>`:''}</div></div>`}).join('')}</div>`;
}
function rqMsg(t){const m=$('#rqmsg');if(m)m.textContent=t}
function rqAddCol(){
  const x=RQ.sel;if(!x){rqMsg('Prima scegli la stampa dall\'elenco qui sotto.');return}
  const l=posNorm($('#rqloc').value),foil=$('#rqfoil').checked,S=x.set.toUpperCase();
  if(l!==ES.loc){ES.loc=l;try{localStorage.setItem('libesloc',l)}catch(_){}}
  let r=db.cards.find(c=>(c.sid==x.id||((c.set||'').toUpperCase()==S&&String(c.num||'')==x.collector_number&&key(c.name)==key(x.name)))&&(c.loc||'')==l);
  if(!r){r={sid:x.id,name:x.name,set:S,num:x.collector_number,qty:0,foil:0,loc:l};db.cards.push(r)}
  r.qty+=1;if(foil)r.foil=(r.foil||0)+1;
  db.info=db.info||{};db.info[ik(r)]={t:cat(x.type_line),i:rqImg(x)};db.sn=db.sn||{};db.sn[S]=x.set_name;
  save();rqDetail();rqOwned();rqList();rqMsg(`Aggiunta in collezione${l?' in '+posName(l):''}.`);
}
async function rqAddDeck(){
  const v=$('#rqdk').value;if(!v)return;
  const [id,z]=v.split('|'),d=id=='W'?mzWish():mzD()[id];if(!d)return;
  try{localStorage.setItem('librqdk',v)}catch(_){}
  const x=RQ.sel||RQ.cd,n0=mzQ(d.cards),z0=MZ.zone[d.id];
  rqMsg('Aggiungo…');MZ.zone[d.id]=z;
  await mzAdd(d,x.id);
  if(z0===undefined)delete MZ.zone[d.id];else MZ.zone[d.id]=z0;
  rqMsg(mzQ(d.cards)>n0?`Aggiunta a ${d.n} · ${ZN[z]}.`:'Non sono riuscito ad aggiungerla.');
}
function rqClose(fromPop){RQ.rc=null;RQ.cd=null;RQ.tok++;rqSetW();ricerca();if(!fromPop&&H&&H.state&&H.state.rc)H.back()}

/* Chiedi alla libreria: l'IA (Workers AI tramite il Worker) traduce la richiesta in filtri o nomi,
   poi tutto viene verificato su Scryfall e sulla collezione come una ricerca normale. */
const RQAIEX=['rimozioni bianche per commander che non ho','terre che producono due colori del blocco Tempest','creature verdi sotto i 3 mana con travolgere che ho','combo con Thassa\'s Oracle','sostituti economici di Rhystic Study','cosa c\'è nel cassetto 2'];
const rqAiW=()=>((typeof SP!='undefined'&&SP.w)||'https://libreria-combo.wolve666.workers.dev').replace(/\/+$/,'');
function rqAiC(){try{return JSON.parse(localStorage.getItem('libai')||'{}')}catch(e){return{}}}
function rqAiSave(k,v){try{const c=rqAiC();c[k]=v;const ks=Object.keys(c);if(ks.length>150)delete c[ks[0]];localStorage.setItem('libai',JSON.stringify(c))}catch(e){}}
function rqAiDraw(){
  const el=$('#rqai'),A=RQ.ai;if(!el)return;
  if(!A){el.innerHTML=`<div class="rqaex">${RQAIEX.map(x=>`<button data-qx="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;return}
  if(A.busy){el.innerHTML='<small class="rqhint">Ci penso…</small>';return}
  if(A.err){el.innerHTML=`<p class="no">${esc(A.err)}</p>`;return}
  const r=A.r,ch=[];
  if(r.modo=='elenco')ch.push(`Elenco di ${A.nomi.length} carte`);
  if(r.modo=='combo')ch.push(`Pezzi di combo con ${r.carta}`+(A.nc?` · ${A.nc} combo`:''));
  if(RQ.F.own=='own'||RQ.F.loc)ch.push('Solo possedute');if(RQ.F.own=='miss')ch.push('Solo mancanti');
  if(RQ.F.loc)ch.push(/^C\d+$/.test(posNorm(RQ.F.loc))?'Cassetto '+posNorm(RQ.F.loc).slice(1):posName(posNorm(RQ.F.loc)));
  const ON={edhrec:'Più giocate',cmc:'Per costo di mana',released:'Più recenti',rarity:'Per rarità'};if(ON[RQ.F.ord])ch.push(ON[RQ.F.ord]);
  el.innerHTML=`<small class="rqhint">Ho capito: ${esc(r.spiega||'')}</small><div class="rqach">${ch.map(x=>`<span>${esc(x)}</span>`).join('')}<button class="lnk" data-qa="edit">Modifica nei Filtri</button><button class="lnk" data-qa="clr">Cancella</button></div>${r.modo=='filtri'&&r.q?`<code class="rqaq">${esc(r.q)}</code>`:''}`;
}
async function rqAsk(txt){
  const q=String(txt||$('#rqa').value).trim();if(q.length<3)return;$('#rqa').value=q;
  const k=rqK(q),id=++RQ.atok;RQ.ai={busy:true};rqAiDraw();
  let r=rqAiC()[k];
  if(!r){
    try{const x=await fetch(rqAiW()+'/chiedi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q})});r=await x.json();if(!x.ok||r.errore)throw new Error(r.errore||'http '+x.status)}
    catch(e){if(id==RQ.atok){RQ.ai={err:'L\'IA non risponde: '+String(e.message||e)+'. Controlla il Worker (vedi worker/LEGGIMI.md).'};rqAiDraw()}return}
    rqAiSave(k,r);
  }
  if(id!=RQ.atok)return;
  const F=RQ.F,A={r,nomi:null};
  Object.assign(F,{c:new Set(),cm:'eq',r:new Set(),t:'',st:'',mv:'',pw:'',tg:'',fmt:'',cmd:false,o:'',kw:'',a:'',own:r.possesso||'all',loc:posNorm(r.scatola||''),ord:RQORD.some(([v])=>v==r.ordine)?r.ordine:'name',dir:'auto',raw:''});
  let nomi=null;
  if(r.modo=='combo'&&r.carta){
    try{const cb=await spCombos(r.carta);A.nc=cb.length;const s=new Set();cb.forEach(v=>v.pcs.forEach(p=>{if(key(p.n)!=key(r.carta))s.add(p.n)}));nomi=[r.carta,...[...s].slice(0,30)]}
    catch(e){RQ.ai={err:'Commander Spellbook non risponde, riprova tra poco.'};rqAiDraw();return}
    if(!A.nc){RQ.ai={err:`Nessuna combo trovata con ${r.carta}.`};rqAiDraw();return}
  }else if(r.modo=='elenco')nomi=r.carte||[];
  if(nomi){
    nomi=[...new Set(nomi.map(n=>String(n).replace(/["()]/g,'').trim()).filter(Boolean))];
    if(!nomi.length){RQ.ai={err:'L\'IA non ha proposto carte: prova a riformulare.'};rqAiDraw();return}
    A.nomi=nomi;F.raw='('+nomi.map(n=>'!"'+n+'"').join(' or ')+')';
  }else F.raw=String(r.q||'').trim();
  A.raw=F.raw;RQ.ai=A;
  ['#sq','#ss','#sn'].forEach(x=>$(x).value='');
  if($('#rqf').classList.contains('on'))rqFdraw();
  rqAiDraw();rqGo();
}
$('#rqag').onclick=()=>rqAsk();
$('#rqa').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();rqAsk()}};
$('#rqai').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.qx){rqAsk(b.dataset.qx);return}
  if(b.dataset.qa=='edit'){const p=$('#rqf');rqFdraw();p.classList.add('on');rqFbtn();p.scrollIntoView({block:'nearest'})}
  else if(b.dataset.qa=='clr'){RQ.ai=null;RQ.atok++;$('#rqa').value='';Object.assign(RQ.F,{c:new Set(),cm:'eq',r:new Set(),t:'',st:'',mv:'',pw:'',tg:'',fmt:'',cmd:false,o:'',kw:'',a:'',own:'all',loc:'',ord:'name',dir:'auto',raw:''});if($('#rqf').classList.contains('on'))rqFdraw();rqAiDraw();rqGo()}
});
rqAiDraw();

/* Eventi */
['#sq','#ss','#sn'].forEach(x=>$(x).oninput=rqGo);
$('#sq').onchange=e=>{
  const v=e.target.value.trim();if(!v)return;
  const S=$('#ss').value.trim().toUpperCase();
  if(S){rqOpen(v,{set:S,num:$('#sn').value.trim()});return}
  const r=RQ.res.find(x=>rqK(x.it)==rqK(v)||rqK(x.en)==rqK(v));
  if(r)rqOpen(r.en);
};
$('#rqfb').onclick=()=>{const p=$('#rqf');if(!p.classList.contains('on'))rqFdraw();p.classList.toggle('on');rqFbtn()};
$('#rqf').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const F=RQ.F;
  if(b.dataset.rfc){const v=b.dataset.rfc;F.c.has(v)?F.c.delete(v):F.c.add(v)}
  else if(b.dataset.rfr){const v=b.dataset.rfr;F.r.has(v)?F.r.delete(v):F.r.add(v)}
  else if(b.dataset.rfm)F.cm=b.dataset.rfm;
  else if(b.dataset.rfo){F.own=b.dataset.rfo;rqFdraw();rqList();rqFbtn();return}
  else if(b.dataset.ra=='fx'){Object.assign(F,{c:new Set(),cm:'eq',r:new Set(),t:'',st:'',mv:'',pw:'',tg:'',fmt:'',cmd:false,o:'',kw:'',a:'',own:'all',loc:'',ord:'name',dir:'auto',raw:''})}
  else if(b.dataset.ra=='fclose'){$('#rqf').classList.remove('on');rqFbtn();return}
  else return;
  rqFdraw();rqGo();
});
const rqFin=e=>{const t=e.target,k=t.dataset&&t.dataset.rf;if(!k)return;RQ.F[k]=t.type=='checkbox'?t.checked:(k=='loc'?posNorm(t.value):t.value);rqGo()};
$('#rqf').addEventListener('change',rqFin);
$('#rqf').addEventListener('input',e=>{if(e.target.tagName=='INPUT'&&e.target.type!='checkbox')rqFin(e)});
$('#sr').onclick=e=>{
  if(e.target.closest('[data-ra=more]')){rqMore();return}
  const it=e.target.closest('.item');if(it&&it.dataset.n)rqOpen(it.dataset.n);
};
$('#sl').onclick=e=>{
  const it=e.target.closest('.item');if(!it)return;
  const c=db.cards[+it.dataset.i];if(!c)return;
  rqOpen(c.name,{sid:c.sid,set:(c.set||'').toUpperCase(),num:c.num||''});
};
$('#sd').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.rp){RQ.sel=RQ.pr.find(x=>x.id==b.dataset.rp)||null;RQ.face=0;rqDetail();return}
  if(b.dataset.rn){rqOpen(b.dataset.rn);return}
  const a=b.dataset.ra;
  if(a=='close')rqClose();
  else if(a=='flip'){RQ.face++;rqDetail()}
  else if(a=='art'||a=='lst'||a=='val'){RQ.art=a=='art'?'a':a=='val'?'v':'';rqDetail()}
  else if(a=='spg')iaSpiegaRq(false);
  else if(a=='col')rqAddCol();
  else if(a=='deck')rqAddDeck();
});
if(typeof addEventListener=='function')addEventListener('popstate',e=>{
  const s=e.state||{};if(s.sh)return;
  const rc=s.t=='ric'&&s.rc||null;
  if(rc&&(!RQ.rc||RQ.rc.n!=rc))rqOpen(rc,null,true);
  else if(!rc&&RQ.rc)rqClose(true);
});
ricerca();

