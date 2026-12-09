/* Libreria Carte - terre.js (v3.15.0) */
/* Base di mana nell'Analisi mazzo: quante terre, quante fonti per colore e terre non base adatte.
   Calcolo nostro: probabilità ipergeometrica di avere le fonti colorate al turno giusto,
   contando solo le partite in cui hai fatto le giocate di terra (metodo alla Frank Karsten),
   con soglia (89 + costo)%. Numero di terre dalle regressioni pubblicate da Karsten. */
const TR={f:'all',own:false,cache:new Map(),busy:new Set()};
const TRC={W:'bianche',U:'blu',B:'nere',R:'rosse',G:'verdi'};
const TRLF=[0];for(let i=1;i<=260;i++)TRLF[i]=TRLF[i-1]+Math.log(i);
const trLc=(n,k)=>k<0||k>n?-Infinity:TRLF[n]-TRLF[k]-TRLF[n-k];
/* P(almeno k fonti | almeno t terre) con N carte, L terre di cui S fonti del colore, n carte viste */
function trP(N,L,S,n,k,t){
  let num=0,den=0;
  for(let a=0;a<=Math.min(S,n);a++)for(let b=0;b<=Math.min(L-S,n-a);b++){
    if(a+b<t)continue;
    const w=Math.exp(trLc(S,a)+trLc(L-S,b)+trLc(N-L,n-a-b));
    den+=w;if(a>=k)num+=w;
  }
  return den?num/den:0;
}
const TRN=new Map();
function trNeed(N,L,t,k){
  t=Math.max(1,Math.min(7,t));const id=[N,L,t,k].join(',');if(TRN.has(id))return TRN.get(id);
  const n=7+t-1,thr=(89+t)/100;let r=L;
  for(let S=k;S<=L;S++)if(trP(N,L,S,n,k,t)>=thr){r=S;break}
  TRN.set(id,r);return r;
}
/* Terre consigliate (Karsten): 60 carte 19,59 + 1,90×costo medio − 0,28×pescate/accelerazioni economiche;
   Commander 31,42 + 3,13×costo medio − 0,28×le stesse; Limited in proporzione */
function trLands(N,avg,cheap){
  if(N>=90)return Math.round(31.42+3.13*avg-0.28*cheap);
  if(N<=45)return Math.round((19.59+1.90*avg-0.28*cheap)*N/60);
  return Math.round((19.59+1.90*avg-0.28*cheap)*N/60);
}
function trCalc(d){
  const pool=spPool(d),R=AN.res;if(!pool.length)return null;
  if(!pool.every(c=>FM.c.has(fmK(c.n))))return{wait:1};
  const N0=mzQ(pool),f=fmCur(d),cmd=FMCMD.has(f),N=cmd?Math.max(N0,(FMS.find(x=>x[0]==f)||[0,0,100])[2])-1:Math.max(N0,40);
  const lands=pool.filter(c=>c.t=='Terra'),sp=pool.filter(c=>c.t!='Terra'),nsp=mzQ(sp),L=mzQ(lands);
  const avg=nsp?sp.reduce((s,c)=>s+(c.c||0)*(c.q||1),0)/nsp:0;
  const lim=cmd?3:2,roles=R&&R.roles,cheap=roles?mzQ(sp.filter(c=>(c.c||0)<=lim&&(roles.ramp.includes(c.n)||roles.draw.includes(c.n)))):0;
  const rec=trLands(N+(cmd?1:0),avg,cheap);
  /* Fonti per colore: terre (anche fetch) e, a parte, altre carte che producono mana */
  const cols=new Set();sp.forEach(c=>(String(c.m||'').match(/\{[^}]+\}/g)||[]).forEach(s=>{if(!s.includes('/'))'WUBRG'.split('').forEach(k=>{if(s.includes(k))cols.add(k)})}));
  const src={},oth={};'WUBRG'.split('').forEach(k=>{src[k]=0;oth[k]=0});
  pool.forEach(c=>{const pm=(fmInf(c.n)||{}).pm||'',q=c.q||1;
    'WUBRG'.split('').forEach(k=>{if(pm=='*'?cols.has(k):pm.includes(k)){if(c.t=='Terra')src[k]+=q;else if((c.c||0)<=3)oth[k]+=q}})});
  /* Fonti necessarie: la magia più esigente per ogni colore */
  const Lc=Math.max(L,Math.min(rec,N)),need={};
  sp.forEach(c=>{const pips={};(String(c.m||'').match(/\{[^}]+\}/g)||[]).forEach(s=>{if(s.includes('/'))return;'WUBRG'.split('').forEach(k=>{if(s=='{'+k+'}')pips[k]=(pips[k]||0)+1})});
    Object.keys(pips).forEach(k=>{const t=Math.max(Math.round(c.c||0),pips[k]),v=trNeed(N,Lc,t,Math.min(pips[k],t));
      if(!need[k]||v>need[k].v)need[k]={v,c,t,k:pips[k]}})});
  return{N,L,rec,avg,cheap,cols:[...cols].filter(k=>'WUBRG'.includes(k)),src,oth,need,f,cmd,roles:!!roles};
}
/* Terre non base per i colori del mazzo, legali nel formato, da Scryfall (ordinate per popolarità su EDHREC) */
function trSpeed(t){if(/enters( the battlefield)? tapped/i.test(t)){return /unless|if you (control|don't)|you may (pay|reveal)|as .* enters/i.test(t)?'c':'t'}return 'u'}
async function trLoad(cols,f){
  const id=f+'|'+cols.join('');if(TR.cache.has(id)||TR.busy.has(id))return;TR.busy.add(id);
  const pr=[];for(let i=0;i<cols.length;i++)for(let j=i+1;j<cols.length;j++)pr.push('produces:'+cols[i]+cols[j]);
  const q=`t:land -t:basic id<=${cols.join('')} legal:${f} (${pr.join(' or ')})`;
  const j=await sf('/cards/search?unique=cards&order=edhrec&q='+encodeURIComponent(q));
  TR.busy.delete(id);
  TR.cache.set(id,j&&j.data?j.data.map(x=>{const t=[x.oracle_text,...(x.card_faces||[]).map(f=>f.oracle_text)].filter(Boolean).join('\n');
    return{n:x.name,i:x.id,s:trSpeed(t),pm:(x.produced_mana||[]).filter(c=>'WUBRG'.includes(c)).join('')}}):[]);
  if(AN.d&&openSh=='shAn')anDraw();
}
const TRSP={u:'stappata',c:'condizionata',t:'tappata'};
function trHtml(d){
  const X=trCalc(d);if(!X)return '';
  if(X.wait)return '<small class="spw">Aspetto i dati delle carte da Scryfall…</small>';
  let h=`<div class="trtop"><div class="antile"><b>${X.L}</b><small>terre nel mazzo</small></div><div class="antile${Math.abs(X.L-X.rec)>=2?' trw':''}"><b>${X.rec}</b><small>terre consigliate</small></div></div>`;
  h+=`<small class="spw">Costo medio ${X.avg.toFixed(2).replace('.',',')}${X.roles?`, ${X.cheap} pescate o accelerazioni economiche`:''}${X.L<X.rec-1?`: mancano circa ${X.rec-X.L} terre`:X.L>X.rec+1?`: potresti togliere circa ${X.L-X.rec} terre`:': il numero di terre va bene'}.</small>`;
  if(X.cols.length){
    h+=`<div class="mzlbl">Fonti per colore</div>`+X.cols.map(k=>{const n=X.need[k],s=X.src[k],o=X.oth[k],ok=!n||s+Math.floor(o/2)>=n.v;
      return `<div class="trrow"><i class="ms ms-${k.toLowerCase()}"></i><span class="spbar${ok?'':' w'}"><i style="width:${n?Math.min(100,Math.round(s/n.v*100)):100}%"></i></span><b class="${ok?'ok':'no'}">${s}${n?` / ${n.v}`:''}</b>
        <small>${n?`per ${esc(mzName(d,n.c))} al turno ${n.t}${o?` · +${o} altre fonti di mana`:''}`:''}</small></div>`}).join('')+
      `<small class="spw">Fonti necessarie per lanciare in curva la magia più esigente di ogni colore, nel (89 + costo)% delle partite in cui fai le giocate di terra. Le altre fonti di mana (artefatti, creature) contano mezze.</small>`;
  }
  if(X.cols.length>=2){
    const id=X.f+'|'+X.cols.join(''),L=TR.cache.get(id);
    if(!L){trLoad(X.cols,X.f);h+='<div class="mzlbl">Terre doppie adatte</div><small class="spw">Cerco le terre su Scryfall…</small>'}
    else{
      const dk=spDeckKeys(d),wk=spWishKeys(d);
      let a=L.filter(x=>!spIn(dk,x.n)&&(TR.f=='all'||x.s==TR.f)).map(x=>({...x,o:mzOwn({n:x.n}).q}));
      if(TR.own)a=a.filter(x=>x.o);
      a.sort((x,y)=>(y.o?1:0)-(x.o?1:0));
      const nOwn=L.filter(x=>!spIn(dk,x.n)&&mzOwn({n:x.n}).q).length;
      h+=`<div class="mzlbl">Terre doppie adatte <small>${esc(FMN[X.f]||X.f)} · ${X.cols.map(k=>`<i class="ms ms-${k.toLowerCase()}"></i>`).join('')}</small></div>
      <div class="trf">${mzSeg([['all','Tutte'],['u','Stappate'],['c','Condizionate'],['t','Tappate']],TR.f,'tf')}<button class="${TR.own?'p':''}" data-to="1">Solo possedute (${nOwn})</button></div>`;
      h+=a.length?a.slice(0,30).map(x=>spRow(x,dk,wk,`<span class="trsp trs-${x.s}">${TRSP[x.s]}</span>${x.pm?' · '+x.pm.split('').map(k=>`<i class="ms ms-${k.toLowerCase()}"></i>`).join(''):''}`)).join('')+(a.length>30?`<small class="spw">… e altre ${a.length-30}</small>`:''):'<small class="spw">Nessuna terra con questo filtro.</small>';
    }
  }
  return h;
}
$('#shAn').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tf){TR.f=b.dataset.tf;anDraw()}
  else if(b.dataset.to){TR.own=!TR.own;anDraw()}
});
