/* Scroll progress bar, active nav link and reveal-on-scroll. */
(()=>{const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,$$=q=>[...document.querySelectorAll(q)],bar=document.getElementById('progress'),links=$$('nav ul a'),hero=document.querySelector('.hero .wrap');
function f(){const y=scrollY,h=document.documentElement.scrollHeight-innerHeight;bar.style.width=(h>0?y/h*100:0)+'%';
 if(!RM&&y<innerHeight){const k=y/innerHeight;hero.style.opacity=1-k*1.1;hero.style.transform=`translateY(${y*.25}px) scale(${1-k*.04})`}
 let c='';$$('section[id]').forEach(s=>{if(s.getBoundingClientRect().top<innerHeight*.4)c=s.id});links.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+c))}
addEventListener('scroll',f,{passive:true});f();
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const t=e.target;t.classList.add('in');io.unobserve(t);
 if(t.classList.contains('reveal'))t.querySelectorAll('.stat').forEach(el=>{const n=+el.textContent;if(!n||RM)return;let t0;const g=x=>{t0??=x;const k=Math.min(1,(x-t0)/1100);el.textContent=Math.round(n*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(g)};el.textContent=0;requestAnimationFrame(g)})}),{threshold:.1,rootMargin:'0px 0px -40px 0px'});
$$('section > .wrap').forEach(w=>{w.classList.add('reveal');io.observe(w)});
})();
;
/* Talks world map: edit the pin list P below. */
(()=>{const el=document.getElementById('worldmap');if(!el)return;
const P=[
[50.0647,19.9450,'h','Kraków, Poland','PhD at Jagiellonian University (J-PET)<br>JS2026 · J-PET General Meetings · MCSB 2026 · New Trends 2025'],
[38.5449,-121.7405,'c','Davis, USA','Total-Body PET 2026: poster + <b>Presentation Award</b>'],
[37.1773,-3.5986,'c','Granada, Spain','IEEE NSS/MIC/RTSD 2026: poster'],
[39.4699,-0.3763,'c','Valencia, Spain','FTMI-TBPET-PSMR 2026: talk'],
[46.0569,14.5058,'c','Ljubljana, Slovenia','EMIM 2026: poster'],
[51.8126,5.8372,'s','Nijmegen, Netherlands','AI in Medical Imaging Summer School 2025 (Radboud)'],
[19.1334,72.9133,'s','Mumbai, India','MSc Physics, IIT Bombay'],
[28.6139,77.2090,'s','Delhi, India','BSc (Hons.) Physics, University of Delhi']];
function init(){const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css);
 const sc=document.createElement('script');sc.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';sc.onload=()=>{
  const m=L.map(el,{scrollWheelZoom:false,worldCopyJump:true,zoomControl:true,attributionControl:true});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:12}).addTo(m);
  const home=[P[0][0],P[0][1]];
  P.forEach(([la,lo,k,t,d],i)=>{if(i)L.polyline([home,[la,lo]],{color:k==='c'?'#6ee7c8':'#8aa8ff',weight:1,opacity:.35,dashArray:'3 5'}).addTo(m);
   L.marker([la,lo],{icon:L.divIcon({className:'',html:`<div class="pin ${k==='c'?'':k}"></div>`,iconSize:[14,14]}),title:t,keyboard:true}).bindPopup(`<b>${t}</b><br>${d}`).addTo(m)});
  m.fitBounds(P.map(p=>[p[0],p[1]]),{padding:[30,30]})};document.body.appendChild(sc)}
const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){io.disconnect();init()}},{rootMargin:'300px'});io.observe(el)})();
;
/* Accent/background colour per section (keys = section ids). */
(()=>{const D={top:['#6ee7c8','rgba(110,231,200,.07)','#0a0a0b'],research:['#6ee7c8','rgba(110,231,200,.09)','#090c0d'],publications:['#a99bff','rgba(150,130,255,.09)','#0b0a10'],talks:['#7cc4ff','rgba(110,180,255,.09)','#090b10'],map:['#7cc4ff','rgba(110,180,255,.06)','#09090c'],background:['#ffb86b','rgba(255,170,90,.08)','#0f0b09'],skills:['#a99bff','rgba(150,130,255,.07)','#0b0a0f'],projects:['#ff8fb1','rgba(255,130,170,.08)','#0f090c'],contact:['#6ee7c8','rgba(110,231,200,.10)','#090d0c']};
const L={top:['#e4572e','rgba(255,170,120,.18)','#fbf7f1'],research:['#e4572e','rgba(110,210,190,.20)','#f6faf6'],publications:['#e4572e','rgba(170,150,255,.18)','#f8f6fc'],talks:['#e4572e','rgba(120,180,255,.18)','#f5f8fc'],map:['#e4572e','rgba(120,180,255,.12)','#f7f7f8'],background:['#e4572e','rgba(255,200,90,.22)','#fdf8ee'],skills:['#e4572e','rgba(170,150,255,.15)','#f8f6fc'],projects:['#e4572e','rgba(255,140,170,.18)','#fcf5f7'],contact:['#e4572e','rgba(255,170,120,.20)','#fbf6f0']};
const b=document.body,R=document.documentElement,btn=document.getElementById('theme')||document.createElement('button');let cur='top';window.__applyTheme=()=>apply();
function apply(){const P=R.dataset.theme==='light'?L:D,[a,g,c]=P[cur]||P.top;b.style.setProperty('--accent','#e4572e');b.style.setProperty('--glow',g);b.style.setProperty('--bgc','color-mix(in srgb,'+c+' 30%,var(--bg))');
 const lt=R.dataset.theme==='light';btn.textContent=lt?'☾':'☀';btn.setAttribute('aria-label',lt?'Switch to dark theme':'Switch to light theme');document.querySelector('meta[name=theme-color]').content=lt?'#fafaf9':'#0a0a0b'}
function f(){let id='top';document.querySelectorAll('section[id]').forEach(x=>{if(x.getBoundingClientRect().top<innerHeight*.55)id=x.id});if(id!==cur){cur=id;apply()}}
btn.onclick=()=>{R.dataset.theme=R.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('theme',R.dataset.theme)}catch(e){}apply()};
addEventListener('scroll',f,{passive:true});apply();f();})();
;
/* Keyboard shortcuts, obfuscated e-mail links and the toast helper. */
(()=>{const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,$=q=>document.querySelector(q),mail='satyam.tiwari@doctoral.uj.edu.pl';
const toast=$('#toast');function say(m){toast.textContent=m;toast.classList.add('show');clearTimeout(say.t);say.t=setTimeout(()=>toast.classList.remove('show'),2200)}
function copy(){(navigator.clipboard?navigator.clipboard.writeText(mail):Promise.reject()).then(()=>say('Email copied'),()=>say(mail))}
$('#copymail').onclick=copy;
/* K-40 counter: ~4400 Bq in a 70 kg adult; beta+ branch ~1e-5 */
const t0=performance.now(),k=$('#k40'),q=$('#pos');setInterval(()=>{const s=(performance.now()-t0)/1000,n=s*4400;k.textContent=Math.round(n).toLocaleString();q.textContent=(n*1e-5).toFixed(2)},250);
/* photon trail in header */
const cv=$('#trail'),hero=$('.hero');if(!RM&&matchMedia('(pointer:fine)').matches){const c=cv.getContext('2d');let W,H,pts=[],run=false,col='#6ee7c8';
 const upCol=()=>{col=getComputedStyle(document.body).getPropertyValue('--accent').trim()||col};upCol();setInterval(upCol,600);
 function size(){const d=Math.min(devicePixelRatio||1,2);W=hero.clientWidth;H=hero.clientHeight;cv.width=W*d;cv.height=H*d;c.setTransform(d,0,0,d,0,0)}size();addEventListener('resize',size);
 hero.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();pts.push({x:e.clientX-r.left,y:e.clientY-r.top,a:1});if(pts.length>18)pts.shift();if(!run){run=true;requestAnimationFrame(draw)}},{passive:true});
 function draw(){c.clearRect(0,0,W,H);c.strokeStyle=col;c.lineCap='round';c.lineWidth=1.6;
  for(let i=1;i<pts.length;i++){const p=pts[i],q=pts[i-1];c.globalAlpha=p.a*.6;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(p.x,p.y);c.stroke()}
  c.globalAlpha=1;pts.forEach(p=>p.a*=.8);pts=pts.filter(p=>p.a>.05);
  if(pts.length>1)requestAnimationFrame(draw);else{run=false;pts=[];c.clearRect(0,0,W,H)}}}
/* shortcuts */
const dlg=$('#keys'),ids=['research','publications','talks','background','skills','projects','contact'];
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||/input|textarea/i.test(e.target.tagName))return;
 if(e.key==='?'){dlg.open?dlg.close():dlg.showModal();return}if(dlg.open)return;
 if(/^[1-7]$/.test(e.key)){document.getElementById(ids[e.key-1]).scrollIntoView({behavior:RM?'auto':'smooth'})}
 else if(e.key==='t')$('#theme').click();else if(e.key==='e')copy();else if(e.key==='c')open('cv.pdf','_blank')});
/* console easter egg */
console.log('%cHello, curious one.','font:600 16px Inter,sans-serif;color:#6ee7c8');
console.log('%cLooking for a collaborator on PET imaging or detector instrumentation?\nWrite to '+mail+'  (or press ? on the page for shortcuts)','font:13px Inter,sans-serif');
})();
;
/* Copy-to-clipboard for .cp buttons (data-copy). */
document.querySelectorAll('.cp').forEach(b=>b.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(()=>{b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy',1600)})});
;
/* Citation / BibTeX dialogs. */
(()=>{const $=q=>document.querySelector(q),RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const say=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(say.t);say.t=setTimeout(()=>t.classList.remove('show'),2200)};
/* dialogs */

/* Built-in BibTeX for preprints whose DOI may not resolve yet */
const BIB={'10.48550/arxiv.2612.10156':`@misc{tiwari2026dsmlaa,
  title = {{DS-MLAA}: Resolving Crosstalk and Scale Ambiguity in Joint Activity-Attenuation {PET} Reconstruction},
  author = {Tiwari, Satyam and Sharma, Sushil and Czerwi{\\'n}ski, Eryk and Curceanu, Catalina and Das, Manish and Eliyan, Kavya Valsan and Jalali, Sharareh and Kacprzak, Krzysztof and Kaplanoglu, Tevfik and Kap{\\l}on, {\\L}ukasz and Kasperska, Kamila and Khreptak, Aleksander and Korcyl, Grzegorz and Kozik, Tomasz and Kubat, Karol and Kumar, Deepak and Kundu, Sumit Kumar and Lisowski, Edward and Lisowski, Filip and M{\\k{e}}drala-Sowa, Justyna and Mryka, Wiktor and Nied{\\'z}wiecki, Szymon and Pandey, Piyush and Pandey, Anand and Porcelli, Alessio and Rachwa{\\l}, Bart{\\l}omiej and R{\\"a}dler, Martin and Skurzok, Magdalena and Szumlak, Tomasz and Tanty, Pooja and Tayefi Ardebili, Keyvan and Kunimmal Venadan, Anoop and St{\\k{e}}pie{\\'n}, Ewa {\\L}ucja and Moskal, Pawe{\\l}},
  year = {2026},
  eprint = {2612.10156},
  archivePrefix = {arXiv},
  primaryClass = {physics.med-ph},
  doi = {10.48550/arXiv.2612.10156},
  note = {Submitted to IEEE Transactions on Medical Imaging}
}`};

/* DOIs: citations + cite buttons */
const items=[...document.querySelectorAll('#publications .pub, #publications .pub-list li')].map(el=>{const a=el.querySelector('a[href*="doi.org/"]');if(!a)return null;return{el,a,doi:a.href.split('doi.org/')[1].toLowerCase()}}).filter(Boolean);
items.forEach(it=>{const b=document.createElement('button');b.type='button';b.className='cite-btn';b.textContent='Cite';b.setAttribute('aria-label','Copy BibTeX');it.a.after(b);
 b.onclick=async()=>{b.textContent='…';let bib=BIB[it.doi]||'';
  if(!bib)
  try{const r=await fetch('https://api.crossref.org/works/'+encodeURIComponent(it.doi)+'/transform/application/x-bibtex');if(r.ok)bib=await r.text()}catch(e){}
  if(!bib){try{const r=await fetch('https://doi.org/'+it.doi,{headers:{Accept:'application/x-bibtex'}});if(r.ok)bib=await r.text()}catch(e){}}
  if(!bib)bib='@misc{'+it.doi.replace(/\W/g,'_')+',\n  doi = {'+it.doi+'},\n  url = {https://doi.org/'+it.doi+'}\n}';
  try{await navigator.clipboard.writeText(bib.trim());say('BibTeX copied')}catch(e){say('Could not copy')}b.textContent='Cite'}});
(async()=>{try{const d=items.map(i=>i.doi).filter(x=>!x.startsWith('10.48550')&&!x.startsWith('10.5281'));if(!d.length)return;
 const r=await fetch('https://api.openalex.org/works?filter=doi:'+d.join('|')+'&select=doi,cited_by_count&per-page=50&mailto=satyam.tiwari@doctoral.uj.edu.pl');const j=await r.json();
 const m={};j.results.forEach(w=>m[w.doi.replace('https://doi.org/','').toLowerCase()]=w.cited_by_count);
 items.forEach(it=>{const c=m[it.doi];if(c>0){const s=document.createElement('span');s.className='cites';s.textContent=c+(c===1?' citation':' citations');it.a.after(s)}})}catch(e){}})();

})();
;
/* Contact list filtering and "show more". */
(()=>{const L=document.getElementById('clist'),M=document.getElementById('cmore'),items=[...L.children];let f='all',open=false;
function draw(){let n=0;items.forEach(li=>{const ok=f==='all'||li.dataset.f===f;const show=ok&&(open||n<5);li.classList.toggle('hide',!show);if(ok)n++});
 const vis=items.filter(li=>!li.classList.contains('hide'));items.forEach(li=>li.classList.remove('last'));if(vis.length)vis[vis.length-1].classList.add('last');M.hidden=n<=5;M.textContent=open?'Show fewer':'Show all '+n}
document.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{document.querySelectorAll('.chip').forEach(x=>x.classList.toggle('on',x===c));f=c.dataset.f;draw()});
M.onclick=()=>{open=!open;draw();if(!open)L.scrollIntoView({block:'nearest'})};draw()})();
;
/* Pointer-following glow on cards. */
(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches||!matchMedia('(pointer:fine)').matches)return;
document.querySelectorAll('.card:not(.feature)').forEach(c=>{
 c.addEventListener('pointermove',e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  c.style.transform=`perspective(700px) rotateX(${(-y*6).toFixed(2)}deg) rotateY(${(x*6).toFixed(2)}deg) translateY(-3px)`});
 c.addEventListener('pointerleave',()=>{c.style.transform=''})})})();
;
/* Inline SVG social icons. */
(()=>{const mail='<svg class="mailico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
document.querySelectorAll('.flinks a, a.ext').forEach(a=>{
 if(a.querySelector('.fav,.mailico'))return;
 if(a.href.startsWith('mailto:')){a.insertAdjacentHTML('afterbegin',mail);return}
 let h;try{h=new URL(a.href).hostname}catch(e){return}
 const i=new Image();i.className='fav';i.alt='';i.width=16;i.height=16;i.loading='lazy';i.decoding='async';
 i.src='https://www.google.com/s2/favicons?domain='+h+'&sz=64';i.onerror=()=>i.remove();a.prepend(i)});})();
;
/* Draggable profile photo. */
(()=>{const a=document.querySelector('.avwrap');if(!a)return;const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
let sx,sy,ox=0,oy=0,x=0,y=0,drag=false,vx=0,vy=0,lt=0,lx=0,ly=0,raf=0;
const put=()=>{a.style.setProperty('--dx',x+'px');a.style.setProperty('--dy',y+'px')};
a.addEventListener('pointerdown',e=>{if(e.button)return;cancelAnimationFrame(raf);drag=true;a.setPointerCapture(e.pointerId);sx=e.clientX;sy=e.clientY;ox=x;oy=y;lx=e.clientX;ly=e.clientY;lt=performance.now();vx=vy=0;a.classList.remove('back');a.classList.add('dragging')});
a.addEventListener('pointermove',e=>{if(!drag)return;const t=performance.now(),dt=Math.max(1,t-lt);vx=.7*vx+.3*(e.clientX-lx)/dt*16;vy=.7*vy+.3*(e.clientY-ly)/dt*16;lx=e.clientX;ly=e.clientY;lt=t;
 x=ox+e.clientX-sx;y=oy+e.clientY-sy;put();a.style.rotate=(-3+Math.max(-15,Math.min(15,vx*1.2)))+'deg';if(Math.hypot(x,y)>8)a.classList.add('moved')});
function fly(){vx*=.95;vy*=.95;x+=vx;y+=vy;const r=a.getBoundingClientRect(),top=64;
 if(r.left<0&&vx<0){vx=-vx*.6;x-=r.left}if(r.right>innerWidth&&vx>0){vx=-vx*.6;x-=r.right-innerWidth}
 if(r.top<top&&vy<0){vy=-vy*.6;y+=top-r.top}if(r.bottom>innerHeight&&vy>0){vy=-vy*.6;y-=r.bottom-innerHeight}
 put();a.style.rotate=(-3+vx*.8)+'deg';if(Math.hypot(vx,vy)>.3)raf=requestAnimationFrame(fly);else a.style.rotate=''}
const end=()=>{if(!drag)return;drag=false;a.classList.remove('dragging');if(!RM&&performance.now()-lt<80&&Math.hypot(vx,vy)>2)raf=requestAnimationFrame(fly);else a.style.rotate=''};
a.addEventListener('pointerup',end);a.addEventListener('pointercancel',end);
a.addEventListener('dblclick',()=>{cancelAnimationFrame(raf);x=y=0;a.classList.add('back');put();a.style.rotate='';a.classList.remove('moved')});
/* 3D parallax tilt from header */
const hero=document.querySelector('.hero'),img=a.querySelector('.avatar');
if(!RM&&matchMedia('(pointer:fine)').matches)hero.addEventListener('pointermove',e=>{if(drag||a.classList.contains('moved'))return;const r=hero.getBoundingClientRect(),px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;
 img.style.transform=`perspective(800px) rotateY(${(px*14).toFixed(2)}deg) rotateX(${(-py*12).toFixed(2)}deg)`});
hero.addEventListener('pointerleave',()=>{img.style.transform=''});
})();
;
/* Wheel/pinch zoom on the profile photo. */
(()=>{const a=document.querySelector('.avwrap');if(!a)return;let z=1;const set=v=>{z=Math.min(3,Math.max(.6,v));a.style.setProperty('--z',z.toFixed(3));a.classList.toggle('moved',z!==1||a.classList.contains('moved'))};
a.addEventListener('wheel',e=>{e.preventDefault();a.classList.add('zooming');set(z*Math.exp(-e.deltaY*.0015));clearTimeout(a._zt);a._zt=setTimeout(()=>a.classList.remove('zooming'),150)},{passive:false});
const pts=new Map();let d0=0,z0=1;
a.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);if(pts.size===2){const[p,q]=[...pts.values()];d0=Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY);z0=z}});
a.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,e);if(pts.size===2&&d0){const[p,q]=[...pts.values()];set(z0*Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY)/d0)}});
const up=e=>{pts.delete(e.pointerId);if(pts.size<2)d0=0};a.addEventListener('pointerup',up);a.addEventListener('pointercancel',up);
a.addEventListener('dblclick',()=>{z=1;a.style.setProperty('--z','1')});})();
;
/* Magnetic hover effect on buttons. */
(()=>{const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* magnetic buttons */
if(!RM&&matchMedia('(pointer:fine)').matches){const bs=[...document.querySelectorAll('.btn')];
 addEventListener('pointermove',e=>{bs.forEach(b=>{const r=b.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,d=Math.hypot(dx,dy),R=Math.max(r.width,r.height)*.9;
  if(d<R){const k=(1-d/R)*.35;b.style.setProperty('--mx',(dx*k).toFixed(1)+'px');b.style.setProperty('--my',(dy*k).toFixed(1)+'px')}else if(b.style.getPropertyValue('--mx')){b.style.removeProperty('--mx');b.style.removeProperty('--my')}})},{passive:true})}
})();
;
/* Theme button + panel (light/dark + intensity). Also used by papers/*.html; calls window.__applyTheme if defined. */
(()=>{const R=document.documentElement,$=q=>document.querySelector(q),bt=$('#tbtn'),pn=$('#tpanel'),rg=$('#tk'),ov=$('#tkv');
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function sync(){const m=R.dataset.theme,k=parseInt(R.style.getPropertyValue('--k'))||0;rg.value=k;ov.textContent=k+'%';
 pn.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===m));
 $('#tlo').textContent=m==='dark'?'soft dim':'warm paper';$('#thi').textContent=m==='dark'?'pure black':'bright white';
 bt.innerHTML=m==='dark'?'&#9790;':'&#9728;';window.__applyTheme&&window.__applyTheme()}
bt.onclick=e=>{e.stopPropagation();const o=pn.classList.toggle('open');bt.setAttribute('aria-expanded',o)};
document.addEventListener('click',e=>{if(!pn.contains(e.target)&&e.target!==bt){pn.classList.remove('open');bt.setAttribute('aria-expanded',false)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')pn.classList.remove('open')});
pn.querySelectorAll('.seg button').forEach(x=>x.onclick=()=>{R.dataset.theme=x.dataset.m;save('theme',x.dataset.m);sync()});
rg.oninput=()=>{R.style.setProperty('--k',rg.value+'%');save('themeK',rg.value);sync()};
const t=document.createElement('button');t.id='theme';t.hidden=true;t.onclick=()=>{R.dataset.theme=R.dataset.theme==='dark'?'light':'dark';save('theme',R.dataset.theme);sync()};document.body.appendChild(t);
sync()})();
;
/* Background scene: a tree that grows bottom→top as you scroll, plus a PET detector ring
   firing back-to-back gamma pairs (lines of response). Colours come from CSS vars, so it follows the theme. */
(()=>{const RM=matchMedia('(prefers-reduced-motion: reduce)').matches,NS='http://www.w3.org/2000/svg';
const host=document.createElement('div');host.id='scene';host.setAttribute('aria-hidden','true');
const el=(t,a,p)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);p&&p.appendChild(e);return e};

/* ---------- tree ---------- */
const tree=el('svg',{class:'tree',viewBox:'0 0 600 1000',preserveAspectRatio:'xMidYMax meet'},host);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const parts=[];// {node, start, end} start/end in 0..1 of grow progress
function branch(x,y,ang,len,w,d,t0){
  const x2=x+Math.cos(ang)*len,y2=y-Math.sin(ang)*len,bx=(x+x2)/2+(rnd()-.5)*len*.25,by=(y+y2)/2;
  const t1=t0+.11;
  const p=el('path',{d:`M${x} ${y} Q${bx} ${by} ${x2} ${y2}`,'stroke-width':w,pathLength:1,class:'br'},tree);
  parts.push({n:p,s:t0,e:t1,type:'br'});
  if(d===0||len<14){
    const c=el('circle',{cx:x2,cy:y2,r:7+rnd()*9,class:rnd()<.3?'bud':'lf'},tree);
    parts.push({n:c,s:t1,e:t1+.06,type:'lf'});return}
  const n=d>4?2:2+(rnd()<.4);
  for(let i=0;i<n;i++){const spread=.35+rnd()*.35,a=ang+(i-(n-1)/2)*spread*1.4+(rnd()-.5)*.2;
    branch(x2,y2,a,len*(.68+rnd()*.12),w*.68,d-1,t1-.02)}
}
branch(300,1000,Math.PI/2,165,20,7,0);
const maxE=Math.max(...parts.map(p=>p.e));parts.forEach(p=>{p.s/=maxE;p.e/=maxE});

/* ---------- PET ring ---------- */
const ring=el('svg',{class:'pet',viewBox:'-110 -110 220 220'},host);
const rot=el('g',{class:'rot'},ring);
for(let i=0;i<48;i++){const a=i/48*360;el('rect',{x:-3.4,y:-96,width:6.8,height:14,rx:1.2,transform:`rotate(${a})`,class:'det'},rot)}
el('circle',{r:78,class:'bore'},ring);
const lors=el('g',{},ring);
function fire(){const a=Math.random()*Math.PI*2,o=(Math.random()-.5)*50,c=Math.cos(a),s=Math.sin(a),
  px=-s*o,py=c*o,L=Math.sqrt(89*89-o*o);
  const l=el('line',{x1:px-c*L,y1:py-s*L,x2:px+c*L,y2:py+s*L,class:'lor'},lors);
  el('circle',{cx:px,cy:py,r:2.2,class:'ann'},lors);
  setTimeout(()=>{lors.firstChild&&lors.removeChild(lors.firstChild);lors.firstChild&&lors.removeChild(lors.firstChild)},1600)}

document.body.prepend(host);

/* grow on scroll */
let raf=0;function grow(){raf=0;
  const max=document.documentElement.scrollHeight-innerHeight,p=RM?1:Math.min(1,.12+.95*scrollY/Math.max(1,max));
  for(const q of parts){const k=Math.max(0,Math.min(1,(p-q.s)/(q.e-q.s)));
    if(q.type==='br')q.n.style.strokeDashoffset=1-k;else q.n.style.transform=`scale(${k})`}}
addEventListener('scroll',()=>{raf||(raf=requestAnimationFrame(grow))},{passive:true});
addEventListener('resize',grow);grow();
if(!RM){fire();setInterval(()=>{if(!document.hidden)fire()},900)}else{for(let i=0;i<5;i++)fire()}
})();
;
