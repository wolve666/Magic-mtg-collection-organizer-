/* Libreria Carte - visione.js */
/* Riconoscimento della carta dall'immagine, tutto sul telefono e senza IA:
   1. trova i bordi della carta vicino alla sagoma; 2. la raddrizza; 3. ne ricava un'impronta (direzione dei contorni, zona per zona);
   4. la confronta con le impronte delle immagini di Scryfall. Usato dalla prova in prova-scan.html, la scansione dell'app non lo usa ancora. */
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

  /* Bordi della carta: per ogni lato cerca, vicino alla sagoma, le rette con il salto di luce più forte e più continuo */
  function lati(g,q){
    const{d,w,h}=g,out=[],cx=(q[0][0]+q[2][0])/2,cy=(q[0][1]+q[2][1])/2,lato=q[1][0]-q[0][0];
    const px=(x,y)=>d[Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x)))];
    for(let s=0;s<4;s++){
      const[ax,ay]=q[s],[bx,by]=q[(s+1)%4],L=Math.hypot(bx-ax,by-ay);
      let nx=(by-ay)/L,ny=-(bx-ax)/L;if(nx*(ax-cx)+ny*(ay-cy)<0){nx=-nx;ny=-ny}   /* verso l'esterno */
      const R=Math.round(lato*.13),N=28,G=new Float32Array(N*(2*R+1));
      for(let i=0;i<N;i++){
        const t=.07+.86*i/(N-1),x=ax+(bx-ax)*t,y=ay+(by-ay)*t;
        for(let r=-R;r<=R;r++)G[i*(2*R+1)+r+R]=Math.min(40,Math.abs(px(x+nx*(r+1.5),y+ny*(r+1.5))-px(x+nx*(r-1.5),y+ny*(r-1.5))));
      }
      const c=[],st=Math.round(R*.75);
      for(let a=-R;a<=R;a++)for(let b=Math.max(-R,a-st);b<=Math.min(R,a+st);b++){
        let v=0,k=0;for(let i=0;i<N;i++){const e=G[i*(2*R+1)+Math.round(a+(b-a)*i/(N-1))+R];v+=e;if(e>7)k++}
        c.push([v/N*(.3+k/N),a,b]);
      }
      c.sort((x,y)=>y[0]-x[0]);
      const top=[];
      for(const e of c){if(top.length>=3||e[0]<c[0][0]*.45)break;if(top.every(f=>Math.abs(f[1]-e[1])+Math.abs(f[2]-e[2])>6))top.push(e)}
      out.push(top.map(([v,a,b])=>{   /* a e b valgono al 7% e al 93% del lato */
        const k=(b-a)/.86,a0=a-k*.07,b0=a0+k;return{v,p:[ax+nx*a0,ay+ny*a0],r:[bx+nx*b0,by+ny*b0]}}));
    }
    return out;
  }
  function incrocio(a,b){
    const[x1,y1]=a.p,[x2,y2]=a.r,[x3,y3]=b.p,[x4,y4]=b.r,k=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4);if(Math.abs(k)<1e-6)return null;
    const m=x1*y2-y1*x2,n=x3*y4-y3*x4;return[(m*(x3-x4)-(x1-x2)*n)/k,(m*(y3-y4)-(y1-y2)*n)/k];
  }
  /* Quadrilateri plausibili come carta, dal più probabile; in coda la sagoma così com'è */
  function quadri(g,q,max){
    const l=lati(g,q),o=[],best=l.map(x=>x[0]?x[0].v:1);
    for(const a of l[0])for(const b of l[1])for(const c of l[2])for(const d of l[3]){
      const k=[incrocio(d,a),incrocio(a,b),incrocio(b,c),incrocio(c,d)];if(k.some(p=>!p))continue;
      const L=(i,j)=>Math.hypot(k[i][0]-k[j][0],k[i][1]-k[j][1]),w=(L(0,1)+L(2,3))/2,h=(L(1,2)+L(3,0))/2,r=w/h;
      if(r<.64||r>.8)continue;
      const esterno=(w*h)/((q[1][0]-q[0][0])*(q[3][1]-q[0][1]));   /* a parità di forza vince il bordo più esterno */
      o.push({q:k,v:a.v/best[0]+b.v/best[1]+c.v/best[2]+d.v/best[3]+1.2*esterno-9*Math.abs(r-.716)});
    }
    o.sort((x,y)=>y.v-x.v);
    return o.slice(0,max||8).map(x=>x.q).concat([q]);
  }

  /* Archivio di impronte: si toglie la media (la cornice uguale per tutte) e si tiene un byte per valore */
  const SC=700;
  function archivio(meta,raw){   /* raw: Int8Array n×D delle impronte grezze (valore×SC) */
    const n=meta.length,med=new Float32Array(D),m=new Int8Array(n*D);
    for(let i=0;i<n;i++)for(let j=0;j<D;j++)med[j]+=raw[i*D+j]/n;
    const v=new Float32Array(D);
    for(let i=0;i<n;i++){let s=0;for(let j=0;j<D;j++){v[j]=raw[i*D+j]-(n>=20?med[j]:0);s+=v[j]*v[j]}s=SC/Math.sqrt(s||1);for(let j=0;j<D;j++)m[i*D+j]=Math.max(-127,Math.min(127,Math.round(v[j]*s)))}
    return{n,meta,m,med:n>=20?med:null};
  }
  const compatta=f=>{const o=new Int8Array(D);for(let i=0;i<D;i++)o[i]=Math.min(127,Math.round(f[i]*SC));return o};
  function cerca(A,f){
    const q=new Float32Array(D);let s=0;for(let j=0;j<D;j++){q[j]=f[j]*SC-(A.med?A.med[j]:0);s+=q[j]*q[j]}s=1/Math.sqrt(s||1)/SC;for(let j=0;j<D;j++)q[j]*=s;
    const r=new Float32Array(A.n),m=A.m;
    for(let i=0,p=0;i<A.n;i++){let t=0;for(let j=0;j<D;j+=4,p+=4)t+=q[j]*m[p]+q[j+1]*m[p+1]+q[j+2]*m[p+2]+q[j+3]*m[p+3];r[i]=t}
    return r;
  }
  /* Poca luce: allarga i grigi tra il 2% più scuro e il 2% più chiaro */
  function schiarisci(g){
    const h=new Uint32Array(256),n=g.d.length;for(let i=0;i<n;i++)h[g.d[i]|0]++;
    let a=0,b=255,s=0;while((s+=h[a])<n*.02)a++;s=0;while((s+=h[b])<n*.02)b--;
    const k=255/Math.max(30,b-a);if(k<1.15)return g;
    const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=Math.max(0,Math.min(255,(g.d[i]-a)*k));return{d:o,w:g.w,h:g.h};
  }
  /* Dal fotogramma alla carta. Ritorna la migliore, il distacco dalla prima con illustrazione diversa e le stampe con la stessa illustrazione */
  function riconosci(A,g,sagoma){
    let R=null;g=schiarisci(g);
    for(const q of quadri(g,sagoma,8)){
      const p=cerca(A,impronta(raddrizza(g,q)));let b=0;for(let i=1;i<A.n;i++)if(p[i]>p[b])b=i;
      if(!R||p[b]>R.s)R={i:b,s:p[b],p,q};
    }
    if(!R)return null;
    const ill=A.meta[R.i].ill;let d=-1;const eg=[];
    for(let i=0;i<A.n;i++){if(ill&&A.meta[i].ill==ill){if(i!=R.i)eg.push(i)}else if(i!=R.i&&R.p[i]>d)d=R.p[i]}
    eg.sort((a,b)=>R.p[b]-R.p[a]);
    return{i:R.i,s:R.s,dist:R.s-d,eg,q:R.q};
  }
  const intero=(w,h)=>[[0,0],[w,0],[w,h],[0,h]];
  return{VER,W,H,D,grigi,raddrizza,impronta,compatta,archivio,cerca,quadri,riconosci,intero};
})();
if(typeof module!='undefined')module.exports=VS;
