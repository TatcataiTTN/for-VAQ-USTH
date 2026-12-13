const app=document.getElementById('app'),$=id=>document.getElementById(id)
const bi=(en,vi)=>'<span lang="en">'+en+'</span> <span lang="vi">'+vi+'</span>'
const opt=(value,en,vi)=>'<option value="'+value+'" data-en="'+en+'" data-vi="'+vi+'">'+en+' · '+vi+'</option>'
function language(){document.querySelectorAll('option[data-en]').forEach(o=>{const l=document.documentElement.dataset.lang;o.textContent=l==='both'?o.dataset.en+' · '+o.dataset.vi:o.dataset[l]})}
new MutationObserver(language).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']})
const hero=(en,vi,help)=>'<section class="hero"><small>Aircraft Electrical Power · AE2.020 · USTH</small><h1>'+bi(en,vi)+'</h1><div class="intro">'+help+'</div></section>'
const fmtN=(v,d=3)=>Number(v.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d,useGrouping:false})
const group=(title,content)=>'<section class="box"><h2>'+title+'</h2>'+content+'</section>'
const btn=(id,label,cls='')=>'<button type="button" id="'+id+'" class="'+cls+'">'+label+'</button>'
