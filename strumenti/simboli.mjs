/* Sagome dei simboli di tutte le espansioni per la scansione (visione.js, simbolo): le icone ufficiali di Scryfall ridotte a 32 punti
   di altezza, scure su bianco. File unico simboli.json: {set:{SIGLA:indice}, img:[[larghezza,altezza,punti in base64]]}. */
import fs from 'node:fs';
import sharp from 'sharp';
export async function sagoma(svg){
  const{data,info}=await sharp(svg,{density:300}).flatten({background:'#fff'}).trim().resize({width:56,height:32,fit:'inside'}).greyscale().raw().toBuffer({resolveWithObject:true});
  const o=Buffer.alloc(info.width*info.height);for(let i=0;i<o.length;i++)o[i]=data[i*info.channels];return[info.width,info.height,o.toString('base64')];
}
export async function simboli(file,H){
  const r=await fetch('https://api.scryfall.com/sets',{headers:H});if(!r.ok)throw new Error('Espansioni: http '+r.status);
  const S=(await r.json()).data.filter(s=>!s.digital&&s.icon_svg_uri),U=[...new Set(S.map(s=>s.icon_svg_uri.split('?')[0]))],img=[],pos=new Map();
  for(const u of U)for(let t=0;t<3&&!pos.has(u);t++)try{
    const x=await fetch(u,{headers:H});if(!x.ok)throw new Error('http '+x.status);
    const g=await sagoma(Buffer.from(await x.arrayBuffer()));pos.set(u,img.length);img.push(g);
  }catch(e){await new Promise(z=>setTimeout(z,800*(t+1)))}
  if(img.length<U.length*.9)throw new Error(`Simboli: solo ${img.length} su ${U.length}`);
  const set={};for(const s of S){const j=pos.get(s.icon_svg_uri.split('?')[0]);if(j!=null)set[s.code.toUpperCase()]=j}
  fs.writeFileSync(file,JSON.stringify({set,img}));console.log(`${img.length} simboli, ${Object.keys(set).length} espansioni`);
}
