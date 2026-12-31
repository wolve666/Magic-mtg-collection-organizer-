/* Libreria Carte - apk.js (v3.13.0)
   Intestazione con il nome della sezione aperta, versione con verifica aggiornamenti
   e ponte con l'APK Android (aggiornamento dentro l'app, stampa, esportazione, link esterni). */
const APPV=(document.querySelector('meta[name="app-version"]')||{}).content||'0.0.0';
const CAPP=window.Capacitor&&window.Capacitor.Plugins?window.Capacitor.Plugins:{};
const NAT=CAPP.Libreria||null;
const REPO='wolve666/Magic-mtg-collection-organizer-';
if(NAT)document.documentElement.classList.add('apk');

/* Intestazione: icona e nome della sezione */
const HDN={home:'La tua libreria',pre:'Prelievo',mz:'Mazzi',es:'Espansioni',ric:'Ricerca',scn:'Scansiona',prz:'Prezzi',cld:'Cloud e backup',lab:'Etichette'};
const HDLAB='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>';
function hdSet(t){
  const n=t=='es'&&typeof ES!='undefined'&&ES.st=='*'?'Collezione':(t=='home'&&typeof lkOn=='function'&&lkOn()?lkTitle():HDN[t]||'Libreria Carte'),h=$('#hsec'),ic=$('#hico');
  if(!h)return;
  if(h.textContent!==n){h.textContent=n;h.classList.remove('in');void h.offsetWidth;h.classList.add('in')}
  const b=document.querySelector(`nav button[data-t="${t}"] svg`);
  ic.innerHTML=t=='lab'?HDLAB:b?b.outerHTML:'';
  try{document.title=n+' · Libreria Carte'}catch(e){}
}
hdSet(typeof curTab!='undefined'?curTab:'home');

/* Versione: tocco = verifica aggiornamenti (contenuti dell'app e, nell'APK, l'APK stessa) */
const UPD={web:null,apk:null,url:null,note:'',nv:null};
const newer=(a,b)=>{a=String(a).split('.');b=String(b).split('.');for(let i=0;i<3;i++){const x=+a[i]||0,y=+b[i]||0;if(x!==y)return x>y}return false};
function verShow(){
  const v=$('#verb'),n=UPD.apk||UPD.web;
  v.classList.toggle('nuova',!!n);
  v.innerHTML=`Libreria Carte · v<span id="vern">${esc(APPV)}</span>${n?' · aggiorna':''}`;
}
async function verCheck(manual){
  if(manual)verMsg('Verifico gli aggiornamenti…');
  let ok=false;
  try{
    const r=await fetch('index.html?v='+Date.now(),{cache:'no-store'});
    if(r.ok){const m=/name="app-version" content="([\d.]+)"/.exec(await r.text());ok=true;UPD.web=m&&newer(m[1],APPV)?m[1]:null}
  }catch(e){}
  if(NAT){
    try{
      const i=await NAT.info(),r=await fetch('https://api.github.com/repos/'+REPO+'/releases/latest',{cache:'no-store'});
      UPD.nv=i.versione;
      if(r.ok){const j=await r.json(),v=String(j.tag_name||'').replace(/^apk-?v?|^v/,''),a=(j.assets||[]).find(x=>/\.apk$/i.test(x.name));ok=true;
        if(a&&newer(v,i.versione)){UPD.apk=v;UPD.url=a.browser_download_url;UPD.note=String(j.body||'').trim().slice(0,500)}else UPD.apk=null}
    }catch(e){}
  }
  verShow();
  if(UPD.apk){let seen='';try{seen=localStorage.getItem('libupdv')||''}catch(e){}if(manual||seen!==UPD.apk){try{localStorage.setItem('libupdv',UPD.apk)}catch(e){}updOpen()}}
  else if(UPD.web){if(manual)webReload();}
  else if(manual)verMsg(ok?'Hai già l\'ultima versione ('+APPV+(UPD.nv?' · APK '+UPD.nv:'')+').':'Verifica non riuscita: controlla la connessione.');
}
function verMsg(t){const b=$('#errb');if(!b)return;b.textContent=t;b.style.display='block';b.style.background='var(--surface)';b.style.color='var(--text)';clearTimeout(verMsg.t);verMsg.t=setTimeout(()=>{b.style.display='none';b.style.background='';b.style.color=''},3500)}
async function webReload(){
  verMsg('Carico la versione nuova…');
  try{if(window.caches)for(const k of await caches.keys())if(k.indexOf('libreria-')==0)await caches.delete(k)}catch(e){}
  location.reload();
}
$('#verb').onclick=()=>UPD.apk?updOpen():UPD.web?webReload():verCheck(true);

/* Finestra di aggiornamento dell'APK: download con barra di avanzamento nella memoria temporanea, poi installatore */
const UW={open:false};
function updOpen(){
  $('#updt').textContent='Nuova versione dell\'app '+UPD.apk;
  $('#updn').textContent=UPD.note||'È disponibile una versione nuova dell\'app per Android.';
  $('#updbar').hidden=true;$('#upds').textContent='';
  const d=$('#upddo');d.disabled=false;d.textContent='Aggiorna';d.onclick=updGo;
  $('#updw').classList.add('on');UW.open=true;
  if(H)H.pushState({...(H.state||{t:curTab}),upd:1},'');
}
function updClose(byTap){if(!UW.open)return;UW.open=false;$('#updw').classList.remove('on');if(byTap&&H&&H.state&&H.state.upd)H.back()}
$('#updno').onclick=()=>updClose(true);
$('#updw').onclick=e=>{if(e.target.id=='updw')updClose(true)};
addEventListener('popstate',()=>{if(UW.open)updClose(false)});
async function updInstall(){
  try{await NAT.installaApk()}
  catch(e){$('#upds').textContent=String(e.message||e).includes('permesso')?'Consenti a Libreria di installare aggiornamenti, poi torna qui e tocca Installa.':'Installazione non avviata: '+(e.message||e)}
}
async function updGo(){
  if(!NAT){window.open(UPD.url||('https://github.com/'+REPO+'/releases/latest'),'_blank');return}
  const d=$('#upddo');d.disabled=true;d.textContent='Scarico…';
  $('#updbar').hidden=false;$('#updp').style.width='0';$('#upds').textContent='';
  const ls=await NAT.addListener('progresso',e=>{if(e.p>=0){$('#updp').style.width=e.p+'%';$('#upds').textContent=e.p+'%'}});
  try{
    await NAT.scaricaApk({url:UPD.url});
    $('#updp').style.width='100%';$('#upds').textContent='Scaricato';
    d.disabled=false;d.textContent='Installa';d.onclick=updInstall;updInstall();
  }catch(e){$('#upds').textContent='Download non riuscito: controlla la connessione e riprova.';d.disabled=false;d.textContent='Riprova'}
  finally{try{ls.remove()}catch(_){}}
}

/* Solo nell'APK: i link esterni si aprono nel browser del telefono, colori delle barre di sistema */
if(NAT){
  document.addEventListener('click',e=>{
    const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;
    const u=a.href;if(!/^https?:/.test(u)||u.indexOf(location.origin+location.pathname.replace(/[^\/]*$/,''))===0)return;
    e.preventDefault();NAT.apriLink({url:u}).catch(()=>{});
  },true);
  const _open=window.open;
  window.open=(u,t,f)=>{if(u&&/^https?:/.test(String(u))){NAT.apriLink({url:String(u)}).catch(()=>{});return null}return _open.call(window,u,t,f)};
  const bars=()=>{const c=getComputedStyle(document.documentElement);NAT.barre({alto:(c.getPropertyValue('--bg')||'#2a211d').trim(),basso:(c.getPropertyValue('--side')||c.getPropertyValue('--bg')||'#1d1714').trim()}).catch(()=>{})};
  bars();new MutationObserver(bars).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener('change',bars);
  const ib=$('#inst');if(ib)ib.remove();
  /* tasto indietro del telefono: torna indietro nell'app (menu, fogli, finestre, sezioni); alla Home esce */
  /* si torna indietro solo dentro la pagina aperta: una voce di una copia precedente dell'app la ricaricherebbe mostrando il logo */
  const backIn=e=>{try{const N=window.navigation;if(!N||!N.currentEntry)return!!e.canGoBack;const i=N.currentEntry.index;return i>0&&N.entries()[i-1].sameDocument}catch(_){return false}};
  if(CAPP.App)CAPP.App.addListener('backButton',e=>{if(UW.open||(H&&H.state&&(H.state.sh||H.state.upd||H.state.pv))||backIn(e))history.back();else if(curTab!='home')go('home');else CAPP.App.exitApp()});
}
$('#apkdl').onclick=()=>window.open('https://github.com/'+REPO+'/releases/latest','_blank');
setTimeout(()=>verCheck(false),4000);
