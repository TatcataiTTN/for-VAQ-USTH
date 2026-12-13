renderMathInElement(document.body,{delimiters:[{left:'$',right:'$',display:false}],throwOnError:true})
const labels={'.lbx':'Trình xem slide','.lbx-fs':'Toàn màn hình (F)','.lbx-new':'Mở ảnh ở thẻ mới','.lbx-x':'Đóng (Esc)','.lbx-prev':'Slide trước','.lbx-next':'Slide sau','.lpic':'Phóng to slide'}
function translate(){
 const lang=document.documentElement.dataset.lang
 for(const [key,vi] of Object.entries(labels))document.querySelectorAll(key).forEach(el=>{
 const en=el.dataset.label ||= el.title||el.getAttribute('aria-label')
 el.title=lang==='en'?en:lang==='vi'?vi:en+' · '+vi
 el.setAttribute('aria-label',el.title)
 })
}
new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']})
document.addEventListener('DOMContentLoaded',translate)
document.addEventListener('click',translate)
let previous
window.addEventListener('beforeprint',()=>{previous=document.documentElement.dataset.lang;document.documentElement.dataset.lang='both'})
window.addEventListener('afterprint',()=>{document.documentElement.dataset.lang=previous||'both'})
const toggle=document.querySelector('#deep')
if(toggle){
 function change(value){
  toggle.setAttribute('aria-pressed',String(value))
  document.body.classList.toggle('brief',!value)
  toggle.dataset.icon=value?'✓':'＋'
  try{localStorage.setItem('pl24:deep',String(value))}catch{}
 }
 let initial=true
 try{initial=localStorage.getItem('pl24:deep')!=='false'}catch{}
 change(initial)
 toggle.onclick=()=>{
  let current=Array.from(document.querySelectorAll('article')).find(a=>a.getBoundingClientRect().bottom>90)
  let delta=current?.getBoundingClientRect().top
  change(document.body.classList.contains('brief'))
  if(current&&delta<90)scrollBy(0,current.getBoundingClientRect().top-Math.max(delta,90-current.offsetHeight/2))
 }
 document.querySelector('#original').onclick=e=>{e.preventDefault();document.querySelector('.lpic').click()}
}
document.querySelectorAll('article').forEach(a=>a.querySelector('.deep').dataset.print=a.querySelector('img').alt+' · '+a.querySelector('h2 [lang=vi]').textContent)
