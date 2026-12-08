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
