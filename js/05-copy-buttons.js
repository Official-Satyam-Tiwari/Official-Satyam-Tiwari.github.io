/* Copy-to-clipboard for .cp buttons (data-copy). */
document.querySelectorAll('.cp').forEach(b=>b.onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(b.dataset.copy).then(()=>{b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy',1600)})});
