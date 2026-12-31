/* Libreria Carte - ui.js */
/* Installazione dell'app (Android e Chrome su PC) */
let instEv=null;
if(typeof addEventListener=='function'){
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;$('#inst').style.display='inline-block'});
  addEventListener('appinstalled',()=>{instEv=null;$('#inst').style.display='none'});
}
$('#inst').onclick=async()=>{if(!instEv)return;instEv.prompt();try{await instEv.userChoice}catch(e){}instEv=null;$('#inst').style.display='none'};
/* Aspetto: tema chiaro/scuro e vista a griglia */
function applyTheme(m){
  try{localStorage.setItem('libtheme',m)}catch(e){}
  const r=document.documentElement;if(r){m=='auto'?r.removeAttribute('data-theme'):r.setAttribute('data-theme',m)}
  $('#thm').textContent={auto:'Auto',light:'Chiaro',dark:'Scuro'}[m];
}
let thm='auto';try{thm=localStorage.getItem('libtheme')||'auto'}catch(e){}
applyTheme(thm);
$('#thm').onclick=()=>{thm={auto:'light',light:'dark',dark:'auto'}[thm];applyTheme(thm)};
function setCw(v){v=Math.min(300,Math.max(80,+v||104));document.documentElement.style.setProperty('--cw',v+'px');document.querySelectorAll('.cwr').forEach(r=>{if(+r.value!==v)r.value=v});try{localStorage.setItem('libcw',v)}catch(e){}}
setCw(cwv());
document.addEventListener('input',e=>{if(e.target.classList&&e.target.classList.contains('cwr'))setCw(e.target.value)});
document.querySelectorAll('nav button[data-t]').forEach(b=>{b.title=b.textContent.trim()});
/* Barra laterale: stretta, si apre a tendina sopra la sezione. Tocco su un'altra sezione = la apre; tocco sulla sezione già scelta = apre il menu */
const navOpen=()=>document.body.classList.contains('navw');
function setNav(w,byTap){
  if(w==navOpen()||w&&typeof lkOn=='function'&&lkOn())return;
  document.body.classList.toggle('navw',w);
  const b=$('#navx');b.setAttribute('aria-label',w?'Chiudi il menu':'Apri il menu');b.title=w?'Chiudi':'Menu';
  if(w){if(H)H.pushState({...(H.state||{t:curTab}),sh:'nav'},'')}
  else if(byTap&&H&&H.state&&H.state.sh=='nav')H.back();
}
function navAnim(b){if(!b)return;b.classList.remove('anim');void b.offsetWidth;b.classList.add('anim');setTimeout(()=>b.classList.remove('anim'),900)}
$('#navx').onclick=()=>{navAnim($('#navx'));setNav(!navOpen(),true)};
$('#navbg').onclick=()=>setNav(false,true);
document.querySelectorAll('nav button[data-t]').forEach(b=>b.onclick=()=>{
  const t=b.dataset.t;navAnim(b);
  if(t==curTab&&t!='col'){setNav(!navOpen(),true);return}
  if(navOpen()){document.body.classList.remove('navw');if(H&&H.state&&H.state.sh=='nav'){H.replaceState({t},'');go(t,true);return}}
  go(t);
});
if(typeof addEventListener=='function')addEventListener('popstate',e=>{if(navOpen()&&!(e.state&&e.state.sh=='nav'))document.body.classList.remove('navw')});
['g','l'].forEach(v=>$('#v'+v).onclick=()=>{colView=v;try{localStorage.setItem('libview',v)}catch(e){}renderCol()});
function setTop(){const t=$('#bar');if(t&&t.offsetHeight&&document.documentElement)document.documentElement.style.setProperty('--topH',t.offsetHeight+'px')}
setTimeout(()=>{const sp=$('#splash');if(sp&&sp.remove)sp.remove()},1600);
setTop();if(typeof addEventListener=='function')addEventListener('resize',setTop);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(setTop);

if(H)H.replaceState({t:'home'},'');
dbReady.then(()=>{renderHome();renderCol()});
if(typeof navigator!=='undefined'&&'serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
