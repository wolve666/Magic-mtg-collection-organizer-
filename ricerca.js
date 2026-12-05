/* Libreria Carte - ricerca.js */
/* 3. Ricerca: parte del nome in italiano o in inglese. Sopra le stampe che possiedi, sotto tutte le carte
   trovate su Scryfall, con il nome italiano quando esiste. */
const RQ={t:0,n:0,on:null,res:[]};
const rqK=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
function ricerca(){
  const raw=$('#sq').value,f=rqK(raw),S=$('#ss').value.trim().toUpperCase(),N=$('#sn').value.trim().toLowerCase();
  const inf=c=>(db.info||{})[ik(c)]||{};
  let m=[];
  if(f.length>=2||S||N)m=db.cards.filter(c=>(!f||rqK(c.name).includes(f)||(RQ.on&&RQ.on.has(c.name)))&&(!S||(c.set||'').toUpperCase()==S)&&(!N||String(c.num||'').toLowerCase()==N));
  m.sort((a,b)=>key(a.name).localeCompare(key(b.name))||String(a.set||'').localeCompare(String(b.set||''))||nat(a.num||'',b.num||''));
  const it=n=>{const r=RQ.res.find(x=>x.en==n);return r&&r.it&&r.it!=n?r.it:''};
  let h=m.length?`<small class="rqh">In collezione · ${m.length} stamp${m.length==1?'a':'e'}</small>`:'';
  h+=m.slice(0,40).map(c=>`<div class="item" data-i="${db.cards.indexOf(c)}">${inf(c).i?`<img src="${esc(inf(c).i)}" loading="lazy" width="34" alt="" style="border-radius:3px">`:''}<span class="n">${it(c.name)?`${esc(it(c.name))}<br><small>${esc(c.name)} · `:`${esc(c.name)}<br><small>`}${ssi(c.set)} ${esc(c.set)}${c.num?' #'+esc(c.num):''}${c.foil?' ✦':''} · ${c.qty}×</small></span><span class="loc">${esc(c.loc||'?')}</span></div>`).join('');
  if(m.length>40)h+=`<small>…altre ${m.length-40} stampe: restringi la ricerca</small>`;
  if(f.length>=3&&!S&&!N){
    const own=new Map();db.cards.forEach(c=>{const o=own.get(c.name)||{q:0,l:new Set()};o.q+=c.qty||0;if(c.loc)o.l.add(c.loc);own.set(c.name,o)});
    h+=`<small class="rqh">Tutte le carte${RQ.q==f?` · ${RQ.res.length}${RQ.more?'+':''}`:''}</small>`;
    if(RQ.q!=f)h+='<small>Cerco su Scryfall…</small>';
    else if(!RQ.res.length)h+='<p class="no">Nessuna carta con questo nome</p>';
    else h+=RQ.res.slice(0,60).map(r=>{const o=own.get(r.en);
      return `<div class="item rqi" data-n="${esc(r.en)}">${r.img?`<img src="${esc(r.img)}" loading="lazy" width="34" alt="" style="border-radius:3px">`:''}<span class="n">${esc(r.it||r.en)}<br><small>${r.it&&r.it!=r.en?esc(r.en)+' · ':''}${o?`Hai ×${o.q}`:'Non in collezione'}</small></span>${o?`<span class="loc">${esc([...o.l].join(', ')||'?')}</span>`:''}</div>`}).join('')+(RQ.res.length>60?'<small>…restringi la ricerca per vederne altre</small>':'');
  }else if(!m.length&&(f.length>1||S||N))h='<p class="no">Nessuna corrispondenza in collezione</p>';
  $('#sl').innerHTML=h;
}
/* Ricerca online: nomi italiani (lang:it) e inglesi insieme, tenendo solo chi contiene davvero la parola nel nome */
async function rqOnline(f){
  const id=++RQ.n,w=f.split(/\s+/).filter(Boolean),qq=w.map(x=>'name:'+(/[^a-z0-9]/.test(x)?JSON.stringify(x):x)).join(' ');
  const enc=s=>'/cards/search?unique=cards&order=name&q='+encodeURIComponent(s);
  const [a,b]=await Promise.all([sf(enc(qq+' lang:it')),sf(enc(qq))]);
  if(id!=RQ.n)return;
  const has=s=>{const k=rqK(s);return w.every(x=>k.includes(x))},map=new Map();
  const img=c=>{const u=c.image_uris||(c.card_faces&&c.card_faces[0].image_uris);return u?u.small:''};
  ((a&&a.data)||[]).forEach(c=>{const p=mzPn(c);if(has(p)||has(c.name))map.set(c.name,{en:c.name,it:p||'',img:img(c)})});
  ((b&&b.data)||[]).forEach(c=>{if(has(c.name)&&!map.has(c.name))map.set(c.name,{en:c.name,it:'',img:img(c)})});
  const r=[...map.values()],st=x=>rqK(x.it||x.en).startsWith(w[0])?0:1;
  r.sort((x,y)=>st(x)-st(y)||rqK(x.it||x.en).localeCompare(rqK(y.it||y.en)));
  RQ.res=r;RQ.q=f;RQ.more=!!((a&&a.has_more)||(b&&b.has_more));RQ.on=new Set(r.map(x=>x.en));
  ricerca();
}
['#sq','#ss','#sn'].forEach(x=>$(x).oninput=()=>{
  const f=rqK($('#sq').value);
  if(RQ.q!=f){RQ.on=null;RQ.res=[]}
  ricerca();
  clearTimeout(RQ.t);if(f.length>=3&&RQ.q!=f)RQ.t=setTimeout(()=>rqOnline(f),450);
});
$('#sq').onchange=e=>{
  const v=e.target.value.trim();if(!v)return;
  const S=$('#ss').value.trim().toUpperCase();
  if(S){show(v,$('#sd'),{set:S,num:$('#sn').value.trim()});return}
  const r=RQ.res.find(x=>rqK(x.it)==rqK(v)||rqK(x.en)==rqK(v));
  if(r||!RQ.res.length)show(r?r.en:v,$('#sd'));
};
$('#sl').onclick=e=>{
  const it=e.target.closest('.item');if(!it)return;
  if(it.dataset.n){show(it.dataset.n,$('#sd'));return}
  const c=db.cards[+it.dataset.i];
  show(c.name,$('#sd'),{set:(c.set||'').toUpperCase(),num:c.num||''});
};
