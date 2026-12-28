/* Libreria Carte - visione.js */
/* Riconoscimento della carta dall'immagine, tutto sul telefono e senza IA:
   1. una piccola rete neurale trova i quattro angoli; 2. la raddrizza; 3. ne ricava un'impronta (direzione dei contorni, zona per zona);
   4. la confronta con l'archivio delle immagini di Scryfall (strumenti/). Lo usano scanv.js e strumenti/archivio.mjs:
   se cambiano raddrizza o impronta va alzato VER, così l'archivio si ricalcola. */
const VS=(()=>{
  const VER=1,W=96,H=136,C=8,CX=W/C,CY=H/C,B=9,D=CX*CY*B;
  /* Peso delle zone: conta soprattutto l'illustrazione, poco il testo delle regole (cambia tra italiano e inglese) */
  const PESO=new Float32Array(CX*CY);
  for(let y=0;y<CY;y++)for(let x=0;x<CX;x++){const v=(y+.5)/CY;PESO[y*CX+x]=v<.11?.8:v<.56?1.5:v<.63?.7:v<.92?.45:.3}

  /* Grigi (0-255) da un ImageData */
  function grigi(im){
    const d=im.data,o=new Float32Array(im.width*im.height);
    for(let i=0,j=0;j<o.length;i+=4,j++)o[j]=.299*d[i]+.587*d[i+1]+.114*d[i+2];
    return{d:o,w:im.width,h:im.height};
  }
  /* Omografia che porta il rettangolo W×H sui quattro angoli q (alto sx, alto dx, basso dx, basso sx) */
  function omografia(q){
    const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,sx=x0-x1+x2-x3,sy=y0-y1+y2-y3,a1=x1-x2,a2=x3-x2,b1=y1-y2,b2=y3-y2,k=a1*b2-a2*b1;
    const g=(sx*b2-a2*sy)/k,h=(a1*sy-sx*b1)/k;
    return[(x1-x0+g*x1)/W,(x3-x0+h*x3)/H,x0,(y1-y0+g*y1)/W,(y3-y0+h*y3)/H,y0,g/W,h/H];
  }
  /* Carta raddrizzata a W×H */
  function raddrizza(g,q){
    const m=omografia(q),o=new Float32Array(W*H),{d,w,h}=g;
    for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
      const u=x+.5,v=y+.5,z=m[6]*u+m[7]*v+1;
      let X=(m[0]*u+m[1]*v+m[2])/z-.5,Y=(m[3]*u+m[4]*v+m[5])/z-.5;
      X=X<0?0:X>w-1.001?w-1.001:X;Y=Y<0?0:Y>h-1.001?h-1.001:Y;
      const a=X|0,b=Y|0,fx=X-a,fy=Y-b,p=b*w+a;
      o[i]=(d[p]*(1-fx)+d[p+1]*fx)*(1-fy)+(d[p+w]*(1-fx)+d[p+w+1]*fx)*fy;
    }
    return o;
  }
  /* Impronta: istogrammi delle direzioni dei contorni per cella, normalizzati sulle celle vicine (così luce e contrasto contano poco) */
  function impronta(t){
    const c=new Float32Array(D),en=new Float32Array(CX*CY),o=new Float32Array(D);
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x,gx=t[i+1]-t[i-1],gy=t[i+W]-t[i-W],m=Math.sqrt(gx*gx+gy*gy);if(m<1)continue;
      let a=Math.atan2(gy,gx);if(a<0)a+=Math.PI;
      const s=a/Math.PI*B,b0=Math.floor(s),fb=s-b0,ba=b0%B,bb=(b0+1)%B;
      const u=(x+.5)/C-.5,v=(y+.5)/C-.5,cx=Math.floor(u),cy=Math.floor(v),fu=u-cx,fv=v-cy;
      for(let j=0;j<2;j++)for(let k=0;k<2;k++){
        const X=cx+k,Y=cy+j;if(X<0||Y<0||X>=CX||Y>=CY)continue;
        const p=m*(k?fu:1-fu)*(j?fv:1-fv),q=(Y*CX+X)*B;c[q+ba]+=p*(1-fb);c[q+bb]+=p*fb;
      }
    }
    for(let i=0;i<en.length;i++){let s=0;for(let b=0;b<B;b++)s+=c[i*B+b]*c[i*B+b];en[i]=s}
    const E=(x,y)=>en[Math.min(CY-1,Math.max(0,y))*CX+Math.min(CX-1,Math.max(0,x))];
    let n=0;
    for(let y=0;y<CY;y++)for(let x=0;x<CX;x++){
      const i=y*CX+x;
      for(const dx of[-1,1])for(const dy of[-1,1]){
        const k=1/Math.sqrt(E(x,y)+E(x+dx,y)+E(x,y+dy)+E(x+dx,y+dy)+900);
        for(let b=0;b<B;b++)o[i*B+b]+=Math.min(.25,c[i*B+b]*k);
      }
      for(let b=0;b<B;b++){const v=o[i*B+b]*=PESO[i];n+=v*v}
    }
    n=1/Math.sqrt(n||1);for(let i=0;i<D;i++)o[i]*=n;
    return o;
  }

  /* Un byte per valore: formato con cui strumenti/archivio.mjs salva le impronte intere */
  const compatta=f=>{const o=new Int8Array(D);for(let i=0;i<D;i++)o[i]=Math.min(127,Math.round(f[i]*700));return o};
  /* Poca luce: allarga i grigi tra il 2% più scuro e il 2% più chiaro */
  function schiarisci(g){
    const h=new Uint32Array(256),n=g.d.length;for(let i=0;i<n;i++)h[g.d[i]|0]++;
    let a=0,b=255,s=0;while((s+=h[a])<n*.02)a++;s=0;while((s+=h[b])<n*.02)b--;
    const k=255/Math.max(30,b-a);if(k<1.15)return g;
    const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=Math.max(0,Math.min(255,(g.d[i]-a)*k));return{d:o,w:g.w,h:g.h};
  }

  /* Rete neurale nostra (rete.bin, addestrata su carte e foto generate al computer): dice se c'è una carta e dove sono i 4 angoli.
     Entra un'immagine RW×RH con la sagoma al centro e un margine attorno pari a MRG volte la larghezza della sagoma. */
  const RW=96,RH=128,MRG=.22;
  function rete(buf){   /* intestazione JSON (lunghezza in 4 byte), poi per ogni strato: scale e bias float32, pesi int8 */
    const n=new DataView(buf).getUint32(0,true),L=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),o={};let p=4+n;
    for(const[k,ci,co,ks,st]of L){
      const f=new Float32Array(buf.slice(p,p+co*8));p+=co*8;const q=new Int8Array(buf,p,ci*co*ks*ks),w=new Float32Array(q.length),m=ci*ks*ks;p+=q.length;
      for(let i=0;i<w.length;i++)w[i]=q[i]*f[(i/m)|0];
      o[k]={ci,co,ks,st,w,b:f.subarray(co)};
    }
    return o;
  }
  function conv(x,l,relu){   /* x: {d,c,h,w}, canali uno dopo l'altro */
    const{ci,co,ks,st,w,b}=l,H=x.h/st,W=x.w/st,o=new Float32Array(co*H*W),X=x.d,iw=x.w,ih=x.h,HW=H*W,IHW=iw*ih;
    for(let c=0;c<co;c++){
      const O=c*HW;for(let i=0;i<HW;i++)o[O+i]=b[c];
      for(let i=0;i<ci;i++){const I=i*IHW;
        if(ks==1){const v=w[c*ci+i];for(let j=0;j<HW;j++)o[O+j]+=v*X[I+j];continue}
        const k=(c*ci+i)*9,k0=w[k],k1=w[k+1],k2=w[k+2],k3=w[k+3],k4=w[k+4],k5=w[k+5],k6=w[k+6],k7=w[k+7],k8=w[k+8];
        for(let y=0;y<H;y++){
          const Y=y*st,r=I+Y*iw,u=Y>0,z=Y<ih-1,q=O+y*W;
          for(let t=0;t<W;t++){
            const T=t*st,a=r+T;let v=k4*X[a];const s=T>0,e=T<iw-1;
            if(s)v+=k3*X[a-1];if(e)v+=k5*X[a+1];
            if(u){v+=k1*X[a-iw];if(s)v+=k0*X[a-iw-1];if(e)v+=k2*X[a-iw+1]}
            if(z){v+=k7*X[a+iw];if(s)v+=k6*X[a+iw-1];if(e)v+=k8*X[a+iw+1]}
            o[q+t]+=v;
          }
        }
      }
      if(relu)for(let i=0;i<HW;i++)if(o[O+i]<0)o[O+i]=0;
    }
    return{d:o,c:co,h:H,w:W};
  }
  function piu2(a,b){   /* a + b ingrandita due volte */
    for(let c=0,i=0;c<a.c;c++)for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++,i++)a.d[i]+=b.d[(c*b.h+(y>>1))*b.w+(x>>1)];return a;
  }
  /* g: ritaglio di lato multiplo di RW×RH. Ritorna {p: probabilità che ci sia una carta, q: angoli nelle misure di g} */
  function trova(R,g){
    const f=g.w/RW,x=new Float32Array(RW*RH);let m=0,s=0;
    for(let y=0,i=0;y<RH;y++)for(let t=0;t<RW;t++,i++){let v=0;for(let a=0;a<f;a++)for(let b=0;b<f;b++)v+=g.d[(y*f+a)*g.w+t*f+b];x[i]=v/f/f;m+=x[i]}
    m/=x.length;for(const v of x)s+=(v-m)*(v-m);s=Math.sqrt(s/x.length)+8;for(let i=0;i<x.length;i++)x[i]=(x[i]-m)/s;
    const x1=conv({d:x,c:1,h:RH,w:RW},R.c1,1),x2=conv(conv(x1,R.c2,1),R.c2b,1),x3=conv(conv(x2,R.c3,1),R.c3b,1),x4=conv(conv(x3,R.c4,1),R.c4b,1);
    let p=R.p.b[0];for(let c=0,n=x4.h*x4.w;c<x4.c;c++){let v=-1e9;for(let i=0;i<n;i++)v=Math.max(v,x4.d[c*n+i]);p+=v*R.p.w[c]}
    const u=conv(piu2(conv(x3,R.l3),conv(x4,R.l4)),R.o3,1),h=conv(conv(piu2(conv(x2,R.l2),u),R.o2,1),R.h),n=h.h*h.w,q=[];
    for(let c=0;c<4;c++){
      let v=-1e9,X=0,Y=0,S=0;for(let i=0;i<n;i++)v=Math.max(v,h.d[c*n+i]);
      for(let i=0;i<n;i++){const e=Math.exp(h.d[c*n+i]-v);S+=e;X+=e*(i%h.w+.5);Y+=e*(((i/h.w)|0)+.5)}
      q.push([X/S*4*f,Y/S*4*f]);
    }
    return{p:1/(1+Math.exp(-p)),q};
  }
  /* Il quadrilatero ha proporzioni e angoli da carta? */
  function valido(q){
    const l=i=>Math.hypot(q[i][0]-q[(i+1)%4][0],q[i][1]-q[(i+1)%4][1]),r=(l(0)+l(2))/(l(1)+l(3));if(!(r>.58&&r<.86))return false;
    for(let i=0;i<4;i++){const a=q[(i+3)%4],b=q[i],c=q[(i+1)%4],u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]];if(Math.abs((u[0]*v[0]+u[1]*v[1])/(Math.hypot(...u)*Math.hypot(...v)))>.34)return false}
    return true;
  }
  /* Quadrilatero allargato o stretto attorno al centro */
  function scala(q,kx,ky){
    const P=(u,v)=>[0,1].map(i=>q[0][i]*(1-u)*(1-v)+q[1][i]*u*(1-v)+q[2][i]*u*v+q[3][i]*(1-u)*v),a=.5-kx/2,b=.5+kx/2,c=.5-ky/2,d=.5+ky/2;
    return[P(a,c),P(b,c),P(b,d),P(a,d)];
  }

  /* Archivio ridotto (strumenti/comprimi.py): media e base per ridurre l'impronta a K numeri, poi un byte per numero */
  function apri(info,base,imp){
    const{d,k,n}=info,med=new Float32Array(base,0,d),q=new Int16Array(base,d*4,d*k),B=new Float32Array(q.length);for(let i=0;i<q.length;i++)B[i]=q[i]/32767;
    return{k,n,med,B,m:new Int8Array(imp)};
  }
  function riduci(A,f){
    const{k,med,B}=A,x=new Float32Array(D),o=new Float32Array(k);for(let j=0;j<D;j++)x[j]=f[j]*700-med[j];
    let s=0;for(let i=0,p=0;i<k;i++){let t=0;for(let j=0;j<D;j++)t+=x[j]*B[p++];o[i]=t;s+=t*t}
    s=1/Math.sqrt(s||1);for(let i=0;i<k;i++)o[i]*=s;return o;
  }
  /* Somiglianza (0-1 circa) con ogni riga dell'archivio */
  function cerca(A,v,scala){
    const{k,n,m}=A,r=new Float32Array(n),z=1/scala;
    for(let i=0,p=0;i<n;i++){let t=0;for(let j=0;j<k;j+=4,p+=4)t+=v[j]*m[p]+v[j+1]*m[p+1]+v[j+2]*m[p+2]+v[j+3]*m[p+3];r[i]=t*z}
    return r;
  }
  /* Zona [x,y,w,h] (frazioni della carta) raddrizzata a larghezza L: serve a leggere numero e sigla */
  function zona(g,q,[x,y,w,h],L){
    const m=omografia(q),A=Math.round(L*h*88/(w*63)),o=new Float32Array(L*A),{d,w:gw,h:gh}=g;
    for(let r=0,i=0;r<A;r++)for(let c=0;c<L;c++,i++){
      const u=(x+w*(c+.5)/L)*W,v=(y+h*(r+.5)/A)*H,z=m[6]*u+m[7]*v+1,X=Math.max(0,Math.min(gw-1.001,(m[0]*u+m[1]*v+m[2])/z-.5)),Y=Math.max(0,Math.min(gh-1.001,(m[3]*u+m[4]*v+m[5])/z-.5)),a=X|0,b=Y|0,fx=X-a,fy=Y-b,p=b*gw+a;
      o[i]=(d[p]*(1-fx)+d[p+1]*fx)*(1-fy)+(d[p+gw]*(1-fx)+d[p+gw+1]*fx)*fy;
    }
    return{d:o,w:L,h:A};
  }
  /* Simbolo dell'espansione: si cerca la sagoma ufficiale (strumenti/, simboli.json) a destra della riga del tipo, provando misure e
     posizioni un po' diverse. Conta la direzione dei contorni, non il colore: nero, argento, oro e rosso valgono uguale. */
  const SPM=6,SNB=6,SZ=[.77,.55,.17,.085,Math.round(.17*63*SPM)],SMM=[3,3.4,3.8,4.2,4.6];
  function contorni(g,w,h){
    const o=Array.from({length:SNB},()=>new Float32Array(w*h));
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x,a=g[i+1]-g[i-1],b=g[i+w]-g[i-w],m=Math.hypot(a,b);if(m<4)continue;
      let t=Math.atan2(b,a);if(t<0)t+=Math.PI;const s=t/Math.PI*SNB,k=Math.floor(s),f=s-k;o[k%SNB][i]+=m*(1-f);o[(k+1)%SNB][i]+=m*f;
    }
    return o.map(c=>{const r=new Float32Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;
      r[i]=Math.min(60,(4*c[i]+2*(c[i-1]+c[i+1]+c[i-w]+c[i+w])+c[i-w-1]+c[i-w+1]+c[i+w-1]+c[i+w+1])/16)}return r});
  }
  /* s: {w,h,d} sagoma scura su bianco. Un modello per ogni misura: punti dei contorni con il loro peso, dal più forte */
  function modelli(s){
    return SMM.map(mm=>{
      const k=Math.min(mm*SPM/s.h,mm*SPM*1.45/s.w),W0=Math.max(3,Math.round(s.w*k)),H0=Math.max(3,Math.round(s.h*k)),w=W0+4,h=H0+4,g=new Float32Array(w*h).fill(89);
      for(let y=0;y<H0;y++)for(let x=0;x<W0;x++){const x0=x*s.w/W0,x1=(x+1)*s.w/W0,y0=y*s.h/H0,y1=(y+1)*s.h/H0;let v=0,n=0;
        for(let b=y0|0;b<y1&&b<s.h;b++)for(let a=x0|0;a<x1&&a<s.w;a++){const p=(Math.min(x1,a+1)-Math.max(x0,a))*(Math.min(y1,b+1)-Math.max(y0,b));v+=s.d[b*s.w+a]*p;n+=p}
        g[(y+2)*w+x+2]=v/n*.35}
      const c=contorni(g,w,h),T=[];let n=0;for(let b=0;b<SNB;b++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=c[b][y*w+x];n+=v*v;if(v>1)T.push([b,x,y,v])}
      n=Math.sqrt(n)||1;T.sort((a,b)=>b[3]-a[3]);for(const t of T)t[3]/=n;return{w,h,T};
    });
  }
  function fondo(z){   /* z: zona della foto; prepara contorni e somme per riga */
    const c=contorni(z.d,z.w,z.h),S=new Float64Array((z.w+1)*(z.h+1)),W1=z.w+1;
    for(let y=0;y<z.h;y++){let r=0;for(let x=0;x<z.w;x++){for(const k of c)r+=k[y*z.w+x]**2;S[(y+1)*W1+x+1]=S[y*W1+x+1]+r}}return{w:z.w,h:z.h,c,S};
  }
  /* Somiglianza (0-1) del simbolo: prima a passi di due con i contorni più forti, poi con precisione attorno al punto migliore */
  function simbolo(P,M){
    const W1=P.w+1;let B=0;
    const p=(m,dx,dy,n)=>{let s=0;for(let i=0;i<n;i++){const t=m.T[i];s+=t[3]*P.c[t[0]][(dy+t[2])*P.w+dx+t[1]]}
      const e=P.S[(dy+m.h)*W1+dx+m.w]-P.S[dy*W1+dx+m.w]-P.S[(dy+m.h)*W1+dx]+P.S[dy*W1+dx];return s/Math.sqrt(e+3000)};
    for(const m of M){
      const n=m.T.length>>2,mx=P.w-m.w,my=P.h-m.h,L=[];if(mx<0||my<0)continue;
      for(let y=0;y<=my;y+=2)for(let x=0;x<=mx;x+=2)L.push([p(m,x,y,n),x,y]);
      L.sort((a,b)=>b[0]-a[0]);
      for(const[,x,y]of L.slice(0,4))for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(x+i>=0&&y+j>=0&&x+i<=mx&&y+j<=my)B=Math.max(B,p(m,x+i,y+j,m.T.length));
    }
    return B;
  }
  const intero=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
  return{VER,W,H,D,RW,RH,MRG,grigi,schiarisci,raddrizza,impronta,compatta,rete,trova,valido,scala,apri,riduci,cerca,zona,intero,SZ,modelli,fondo,simbolo};
})();
if(typeof module!='undefined')module.exports=VS;
