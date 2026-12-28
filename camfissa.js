/* Libreria Carte - camfissa.js */
/* Camera fissa, solo su PC: una webcam (o il telefono usato come webcam) montata su un supporto guarda sempre lo stesso punto.
   Si sceglie la camera, si gira l'immagine se è montata storta e "Trova la carta" mette la sagoma da sola: poi basta cambiare carta.
   Il video passa da un canvas già girato, che prende il posto del video per scan.js e scanv.js (scV). */
const FX={on:matchMedia('(pointer:fine)').matches&&!svTel(),k:null,g:null,R:null,rot:0,cam:'',suono:true,raf:0,t:0,prev:null,rif:null,mosso:true,cerca:false,ac:null};
const scV=()=>FX.on?FX.k:$('#scv');
const fxSalva=()=>{try{localStorage.setItem('libcamfx',JSON.stringify({R:FX.R,rot:FX.rot,cam:FX.cam,suono:FX.suono}))}catch(e){}};
const fxVincoli=()=>({...(FX.cam?{deviceId:{ideal:FX.cam}}:{}),width:{ideal:2592},height:{ideal:1944},frameRate:{ideal:30,max:30}});
/* Fotogramma intero girato di rot quarti di giro */
function fxGira(k,g,rot){
  const v=$('#scv'),a=v.videoWidth,b=v.videoHeight;if(!a)return false;const w=rot&1?b:a,h=rot&1?a:b;
  if(k.width!=w||k.height!=h){k.width=k.videoWidth=w;k.height=k.videoHeight=h}
  g.setTransform(1,0,0,1,w/2,h/2);g.rotate(rot*Math.PI/2);g.drawImage(v,-a/2,-b/2);g.setTransform(1,0,0,1,0,0);return true;
}
/* Posizione della sagoma (frazioni del fotogramma: centro e altezza) */
function fxSagoma(){
  const f=$('#scf'),w=FX.k.videoWidth,h=FX.k.videoHeight;if(!w)return;
  const R=FX.R||{x:.5,y:.5,h:Math.min(.7,.7*w/h*88/63)};$('#fxbox').style.setProperty('--ar',w/h);
  f.style.height=R.h*100+'%';f.style.width=R.h*h*63/88/w*100+'%';f.style.left=R.x*100+'%';f.style.top=R.y*100+'%';
}
function fxDisegna(t){
  if(!SC.on)return;FX.raf=requestAnimationFrame(fxDisegna);if(t-FX.t<40)return;FX.t=t;
  const w=FX.k.width,h=FX.k.height;if(fxGira(FX.k,FX.g,FX.rot)&&(w!=FX.k.width||h!=FX.k.height||!FX.mes)){FX.mes=true;fxSagoma()}
}
/* Dopo l'avvio: elenco delle camere (i nomi si vedono solo a permesso dato) */
async function fxAvvia(tr){
  FX.prev=FX.rif=null;FX.mosso=true;FX.mes=false;cancelAnimationFrame(FX.raf);fxGira(FX.k,FX.g,FX.rot);FX.raf=requestAnimationFrame(fxDisegna);
  const s=$('#fxcam'),id=tr.getSettings&&tr.getSettings().deviceId||'';
  try{const l=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind=='videoinput');
    s.innerHTML=l.map((d,i)=>`<option value="${esc(d.deviceId)}">${esc(d.label||'Camera '+(i+1))}</option>`).join('');s.value=id;if(s.selectedIndex<0)s.selectedIndex=0}catch(e){}
}
/* Ritaglio per la rete attorno a una sagoma qualsiasi del canvas dato */
function fxRitaglio(k,R){
  const m=VS.MRG*R.w,w=R.w+2*m,h=w*VS.RH/VS.RW,x=R.x-m,y=R.y+R.h/2-h/2,c=fxRitaglio.c||(fxRitaglio.c=document.createElement('canvas'));
  c.width=VS.RW*3;c.height=VS.RH*3;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);
  g.drawImage(k,x,y,w,h,0,0,c.width,c.height);const z=c.width/w;return{g:VS.grigi(g.getImageData(0,0,c.width,c.height)),vid:p=>[p[0]/z+x,p[1]/z+y]};
}
const fxAttesa=()=>new Promise(r=>setTimeout(r));
/* Cerca la carta in tutto il fotogramma, a più grandezze e girata nei quattro versi; decide il riconoscimento.
   vicino: ricerca breve attorno alla sagoma, quando la pila è salita o scesa di colpo (cassetto svuotato, camera spostata). */
async function fxTrova(vicino){
  vicino=vicino===true;
  if(FX.cerca||!SC.on)return;
  if(!SV.A){scMsg('Sto ancora preparando l’archivio…','warn');return}
  FX.cerca=true;const b=$('#fxtr');b.disabled=true;if(!vicino)scMsg('Cerco la carta…');svBordo(null);let best=null;
  try{
    const k=document.createElement('canvas'),g=k.getContext('2d',{willReadFrequently:true});
    esci:for(const r of vicino?[FX.rot]:[FX.rot,(FX.rot+1)%4]){
      if(!fxGira(k,g,r))break;const W=k.width,H=k.height,M=Math.min(H,W*88/63),fatti=[];
      for(const f of vicino?[1,1.3,.77,.6,.46,1.65,2.1].map(z=>Math.min(1,z*FX.R.h*H/M)):[.95,.72,.54,.4,.3]){
        const C=[],h=f*M,w=h*63/88,nx=vicino?3:Math.max(1,Math.ceil((W-w)/(w*.45))+1),ny=vicino?3:Math.max(1,Math.ceil((H-h)/(h*.4))+1);
        for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
          const x=vicino?FX.R.x*W-w/2+(i-1)*w*.35:nx>1?(W-w)*i/(nx-1):(W-w)/2,y=vicino?FX.R.y*H-h/2+(j-1)*h*.3:ny>1?(H-h)*j/(ny-1):(H-h)/2,F=fxRitaglio(k,{x,y,w,h}),n=VS.trova(SV.R,F.g);
          if(n.p>.5&&VS.valido(n.q))C.push({p:n.p,q:n.q.map(F.vid)});
          if(j==ny-1){await fxAttesa();if(!SC.on)return}
        }
      /* i riquadri migliori si guardano di nuovo, centrati, nei due versi */
      C.sort((a,b)=>b.p-a.p);let n0=0;
      for(const c of C){
        if(n0++>=20||fatti.length>=24)break;const Q=fxRett(c.q);
        if(fatti.some(o=>Math.hypot(o.x-Q.x,o.y-Q.y)<Q.w*.08&&Math.abs(o.w-Q.w)<Q.w*.1))continue;fatti.push(Q);
        const F=fxRitaglio(k,Q),n=VS.trova(SV.R,F.g);if(n.p<.5||!VS.valido(n.q))continue;const s=VS.schiarisci(F.g);
        for(const v of vicino?[0]:[0,2]){
          const e=svConfronta(VS.raddrizza(s,v?[n.q[2],n.q[3],n.q[0],n.q[1]]:n.q)),z=fxRett(n.q.map(F.vid)),u=v?{...z,x:W-z.x-z.w,y:H-z.y-z.h}:z;
          if(!best||e.s>best.e.s)best={e,rot:(r+v)%4,W,H,Q:u};
        }
        if(best&&svBuono(best.e))break esci;await fxAttesa();if(!SC.on)return;
      }
      }
    }
    if(vicino&&!(best&&svBuono(best.e)))return;
    if(!best||best.e.s<.33){scMsg('Non trovo la carta: mettine una dritta sotto la camera, con buona luce e sfondo semplice','warn');return}
    FX.rot=best.rot;const Q=best.Q;FX.R={x:(Q.x+Q.w/2)/best.W,y:(Q.y+Q.h/2)/best.H,h:Q.h/best.H};
    fxGira(FX.k,FX.g,FX.rot);fxSagoma();fxSalva();if(vicino)return;svReset();FX.prev=FX.rif=null;FX.mosso=true;
    const px=Math.round(Q.h);scMsg(px<500?'Carta trovata, ma è piccola nell’immagine: avvicina la camera per leggere meglio l’edizione':'Carta trovata. Ora cambia le carte una dopo l’altra',px<500?'warn':'good');
  }catch(e){scMsg('Errore: '+esc(e.message||e),'bad')}
  finally{FX.cerca=false;b.disabled=false}
}
/* Rettangolo da carta attorno a un quadrilatero */
function fxRett(q){
  const xs=q.map(p=>p[0]),ys=q.map(p=>p[1]),x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
  const d=(a,b)=>Math.hypot(q[a][0]-q[b][0],q[a][1]-q[b][1]),h=((d(0,3)+d(1,2))/2+(d(0,1)+d(3,2))/2*88/63)/2,w=h*63/88;return{x:x-w/2,y:y-h/2,w,h};
}
/* A ogni fotogramma: la scena è ferma? e dall'ultima carta letta è passato qualcosa (la mano, un'altra carta)?
   Senza movimento la stessa carta non si conta due volte, anche se per un attimo non viene riconosciuta. */
function fxMoto(s){
  const f=svDiv(s,FX.prev)<10;FX.prev=s;if(svDiv(s,FX.rif)>30)FX.mosso=true;if(!f)FX.cercato=false;return f;
}
const fxPresa=()=>{FX.rif=FX.prev;FX.mosso=false;FX.muto=0};
/* Il cassetto si riempie e la carta in cima si avvicina: a ogni carta letta la sagoma si sposta un po' verso quella vera */
function fxSegui(V){
  const Q=fxRett(V.q.map(V.F.vid)),w=FX.k.width,h=FX.k.height,R=FX.R,n={x:(Q.x+Q.w/2)/w,y:(Q.y+Q.h/2)/h,h:Q.h/h};
  FX.R=R?{x:(R.x+n.x)/2,y:(R.y+n.y)/2,h:(R.h+n.h)/2}:n;fxSagoma();fxSalva();
}
/* Scena ferma e cambiata, ma nessuna carta riconosciuta per un po': forse la distanza è molto diversa, si cerca lì attorno */
function fxPersa(ok,fermo){
  const t=performance.now();if(ok||!fermo||!FX.mosso||!FX.R||!SC.burst){FX.muto=0;return}
  if(!FX.muto)FX.muto=t;else if(t-FX.muto>900&&!FX.cercato){FX.cercato=true;fxTrova(true)}
}
/* Superficie liscia (fondo del cassetto, retro bianco, mano): non è una carta, anche se somiglia a una molto chiara */
function fxLiscia(V){
  const t=VS.raddrizza(V.F.g,V.q);let m=0,s=0;for(const v of t)m+=v;m/=t.length;for(const v of t)s+=(v-m)*(v-m);return Math.sqrt(s/t.length)<14;
}
/* Suono: un bip se la carta è sicura, due più bassi se è da guardare */
function fxBip(ok){
  if(!FX.on||!FX.suono)return;
  try{const a=FX.ac=FX.ac||new AudioContext();if(a.state=='suspended')a.resume();
    (ok?[[880,0]]:[[330,0],[330,.16]]).forEach(([f,t])=>{const o=a.createOscillator(),v=a.createGain(),q=a.currentTime+t;o.frequency.value=f;v.gain.setValueAtTime(.15,q);v.gain.exponentialRampToValueAtTime(.001,q+.12);o.connect(v).connect(a.destination);o.start(q);o.stop(q+.13)});
  }catch(e){}
}
/* Pagina: riquadro con canvas e sagoma, comandi sotto */
if(FX.on)(()=>{
  try{const o=JSON.parse(localStorage.getItem('libcamfx')||'{}');FX.R=o.R||null;FX.rot=o.rot||0;FX.cam=o.cam||'';FX.suono=o.suono!==false}catch(e){}
  const S=$('#scam'),b=document.createElement('div'),c=document.createElement('div');S.classList.add('fx');$('#scn').classList.add('fxs');b.id='fxbox';
  FX.k=document.createElement('canvas');FX.k.id='fxk';FX.g=FX.k.getContext('2d');S.prepend(b);
  b.append($('#scv'),FX.k,$('#scf'),$('#scam .scvb'),$('#scfl'),$('#scoff'));
  c.className='fxc';c.innerHTML='<select id="fxcam" aria-label="Camera"><option>Camera</option></select><button id="fxtr" class="p">Trova la carta</button><button id="fxgi" title="Gira l’immagine di un quarto di giro">Gira</button><button id="fxsu">Suono</button>';
  b.after(c);$('#fxsu').classList.toggle('on',FX.suono);
  const t=$('#scn .scttl small');if(t)t.textContent='Camera fissa: metti una carta sotto la camera e premi Trova la carta, poi cambia le carte una dopo l’altra';
  $('#fxtr').onclick=fxTrova;
  $('#fxgi').onclick=()=>{FX.rot=(FX.rot+1)%4;FX.R=null;FX.mes=false;svReset();fxSalva()};
  $('#fxsu').onclick=()=>{FX.suono=!FX.suono;$('#fxsu').classList.toggle('on',FX.suono);fxSalva();fxBip(true)};
  $('#fxcam').onchange=e=>{FX.cam=e.target.value;FX.R=null;fxSalva();scStop();scStart()};
  addEventListener('resize',()=>svBordo(null));
  /* Sagoma a mano: si trascina, la rotella la ingrandisce o rimpicciolisce */
  let g=null;const lim=v=>Math.max(0,Math.min(1,v)),pos=()=>FX.R=FX.R||{x:.5,y:.5,h:parseFloat($('#scf').style.height)/100||.7};
  b.onpointerdown=e=>{if(e.target.closest('button')||!SC.on)return;const R=pos();g={x:e.clientX,y:e.clientY,R:{...R}};b.setPointerCapture(e.pointerId)};
  b.onpointermove=e=>{if(!g)return;const r=b.getBoundingClientRect();FX.R={...g.R,x:lim(g.R.x+(e.clientX-g.x)/r.width),y:lim(g.R.y+(e.clientY-g.y)/r.height)};fxSagoma()};
  b.onpointerup=b.onpointercancel=()=>{if(g){g=null;svReset();fxSalva()}};
  b.addEventListener('wheel',e=>{if(!SC.on)return;e.preventDefault();const R=pos();R.h=Math.max(.15,Math.min(1,R.h*(e.deltaY<0?1.03:.97)));fxSagoma();clearTimeout(FX.tw);FX.tw=setTimeout(fxSalva,400)},{passive:false});
})();
