(()=>{
'use strict'
const BANK=JSON.parse($('quiz-data').textContent)
const page=location.pathname.split('/').pop().split('.')[0]
const modules=[['All modules','Tất cả học phần'],['Single-phase AC','AC một pha'],['Generators','Máy phát'],['A320 distribution','Phân phối A320'],['Panel & ECAM','Panel và ECAM'],['Three-phase & TRU','Ba pha và TRU'],['Batteries & protection','Ắc quy và bảo vệ']]
const kinds={concept:['Concepts','Khái niệm'],calc:['Calculations','Tính toán'],case:['Scenarios','Tình huống'],diagram:['Diagrams','Đọc hình']}
const tr=a=>a[0]===a[1]?a[0]:bi(...a)
const letter=i=>'ABCD'[i]
const byId=Object.fromEntries(BANK.map(q=>[q.id,q]))
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('pl24:'+k))??d}catch{return d}}
const save=(k,d)=>{try{localStorage.setItem('pl24:'+k,JSON.stringify(d))}catch{if(!$('storage'))app.insertAdjacentHTML('beforebegin','<div id="storage" class="warn">'+bi('Cannot save on this device','Không thể lưu trên thiết bị')+'</div>')}}
let stats=read('stats',{}),run,clock
const score=q=>stats[q.id]?.ok
function record(q,ok){stats=read('stats',{});stats[q.id]={n:(stats[q.id]?.n||0)+1,ok};save('stats',stats)}
function figure(q){
 if(!q.fig)return ''
 const [n,x,y,w,h]=q.fig,box=n===17?'331 48 109 124':'136 119 281 103'
 return '<svg role="img" aria-label="L04 · '+n+'" class="fig f'+n+'" viewBox="'+box+'"><image width="620" height="349" preserveAspectRatio="none" href="slides/DIST/0'+n+'.webp"/><rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="2" fill="#c62236" stroke="white" stroke-width=".7"/><text x="'+x+'" y="'+y+'" dominant-baseline="central" text-anchor="middle" fill="white" style="font:bold '+(n===17?10:15)+'px sans-serif">?</text></svg>'
}
function stem(q){return '<div class="question">'+tr(q.q)+'</div>'+figure(q)}
function solution(q){
 const src=q.slide?'<a href="lectures/L0'+q.module+'.html#s'+q.slide+'">'+q.src+' ↗</a>':q.src
 return '<div class="explain step"><b>'+bi('Answer','Đáp án')+' · '+letter(q.correct)+' · '+tr(q.opts[q.correct])+'</b><br>'+tr(q.explain)+'<p class="muted">'+src+' · '+(q.origin==='src'?bi('Adapted exercise','Bài tập diễn đạt lại'):bi('New question','Câu tự soạn'))+'</p></div>'
}
const help=bi('M5–M6 extend the lecture slides. TW = Tooley & Wyatt. TTM = training manual. Pages count from the start of each PDF.','M5–M6 là phần bổ sung ngoài slide. TW là sách Tooley & Wyatt. TTM là tài liệu huấn luyện. Số trang tính từ đầu PDF.')
const model=bi('Lab defaults apply to transfer questions. Both GENs, TRs, batteries and INV available, tie AUTO, EXT, APU and emergency generator off. OFF means no feed. Training only.','Câu chuyển nguồn dùng mặc định Lab. Hai GEN, các TR, hai pin và INV khả dụng, BUS TIE tự động, EXT, APU và máy phát khẩn cấp tắt. OFF nghĩa là mất nguồn. Chỉ dùng để học.')
const label=(id,t,o)=>'<label>'+bi(...t)+'<select id="'+id+'">'+o+'</select></label>'
const all=opt('','All','Tất cả')
function shuffle(arr,random=Math.random){const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d')
function moduleIndex(){
 const titles=[['Module','Học phần'],['Questions','Số câu'],['Adapted','Từ tài liệu'],['Written','Tự luận']]
 return group(bi('Practice by module','Luyện tập theo module'),'<p>'+bi('Choose a module for instant grading. Written practice uses the same prompts without options.','Chọn một học phần để làm bài và được chấm ngay. Chế độ tự luận dùng lại đề bài và ẩn các lựa chọn.')+'</p><table class="modules"><thead><tr>'+titles.map(t=>'<th>'+tr(t)+'</th>').join('')+'</tr></thead><tbody>'+modules.slice(1).map((t,i)=>{
 const rows=BANK.filter(q=>q.module===i+1),url='bank.html?m='+(i+1)
 return '<tr><td><a href="'+url+'">M0'+(i+1)+' · '+tr(t)+' →</a></td><td>'+rows.length+'</td><td>'+rows.filter(q=>q.origin==='src').length+'</td><td><a href="'+url+'&write=1">'+rows.filter(writable).length+' ↗</a></td></tr>'
 }).join('')+'</tbody></table><div class="flex"><a href="bank.html">'+bi('All questions','Tất cả câu hỏi')+' →</a><a href="bank.html#wrong">'+bi('Mistake log','Sổ lỗi')+' →</a><a href="#filters">'+bi('Quick quiz','Luyện nhanh')+' ↓</a></div>')
}
function writable(q){return q.val!=null||q.state||q.fig}
function practice(){
 const query=new URLSearchParams(location.search)
 if(/^[1-6]$/.test(query.get('m')))$('mod').value=query.get('m')
 let writing=query.get('write')==='1',answers=read('practice',{}),order=BANK.slice(),rows=[],offset=0
 const key=q=>(writing?'w':'m')+q.id
 const get=q=>answers[key(q)]
 const panel=$('filters').parentNode
 panel.querySelector('h2').innerHTML='<a href="quiz.html">'+bi('Modules','Học phần')+'</a> › <span id="topic"></span>'
 panel.insertAdjacentHTML('beforeend','<div class="tools">'+btn('mix',bi('Shuffle','Xáo trộn'))+btn('originalOrder',bi('Original order','Thứ tự gốc'))+btn('clearSet',bi('Reset filtered set','Làm lại nhóm đã lọc'))+'</div><div class="flex">'+btn('mcTab','')+btn('writeTab','')+'</div><p id="guide"></p><div id="tally" aria-live="polite"></div>')
 const more=document.createElement('details')
 more.id='controlPanel'
 more.open=innerWidth>760||!query.has('m')
 more.innerHTML='<summary>'+bi('Filters and order','Bộ lọc và thứ tự câu')+'</summary>'
 panel.querySelector('h2').after(more)
 more.append($('filters'),panel.querySelector('.tools'))
 $('list').insertAdjacentHTML('afterend','<p class="scope">'+help+'</p>')
 const val=id=>$(id).value
 function tally(){
 const done=rows.filter(get),right=done.filter(q=>get(q).ok).length
 $('tally').innerHTML=bi('Answered','Đã làm')+' <b>'+done.length+'/'+rows.length+'</b> · '+bi('Correct','Đúng')+' <b>'+right+'</b> · '+bi('Missed','Sai')+' <b>'+(done.length-right)+'</b><progress value="'+done.length+'" max="'+(rows.length||1)+'"></progress>'
 }
 function drawCard(q){
 const el=$(q.id),a=get(q)
 let body=''
 if(!writing){
 body='<div class="answers">'+q.opts.map((o,j)=>'<button type="button" class="answer'+(a&&j===q.correct?' right':a&&a.pick===j?' selected':'')+'" data-pick="'+j+'" '+(a?'disabled':'')+'>'+(a&&j===q.correct?'✓ ':a&&a.pick===j?'✕ ':'')+letter(j)+'. '+tr(o)+'</button>').join('')+'</div>'
 }else if(q.val!=null){
 body='<form class="flex"><label>'+bi('Decimal places','Số chữ số thập phân')+' · '+q.digits+' <input required aria-label="'+q.id+'" placeholder="…" '+(a?'disabled':'')+'> '+q.unit+'</label><button class="primary" '+(a?'disabled':'')+'>'+bi('Check','Kiểm tra')+'</button></form>'
 }else{
 body='<textarea rows="3" aria-label="'+q.id+'" '+(a?'readonly':'')+'></textarea>'+(a?'':btn('reveal'+q.id,bi('Compare with solution','Đối chiếu lời giải'))+'<div hidden class="compare">'+solution(q)+btn('yes'+q.id,bi('I got it','Tự chấm đúng'))+btn('no'+q.id,bi('Review','Cần ôn'))+'</div>')
 }
 el.innerHTML='<div class="muted"><b>'+q.id+'</b> · '+tr(kinds[q.kind])+' · '+q.level+'/4 · '+q.src+' · '+(q.origin==='src'?bi('Adapted','Từ tài liệu'):bi('New','Tự soạn'))+'</div>'+stem(q)+(q.state?'<p class="scope">'+model+'</p>':'')+body+(a?'<div role="status" class="'+(a.ok?'good':'warn')+'">'+(a.ok?bi('Correct','Chính xác'):bi('Incorrect','Chưa đúng'))+'</div>'+solution(q)+btn('retry'+q.id,bi('Retry this question','Làm lại câu này')):'')
 const input=el.querySelector('input,textarea')
 if(input)input.value=a?.pick??sessionStorageDraft(q)
 function commit(pick,ok){
 if(get(q))return
 answers[key(q)]={pick,ok};save('practice',answers);record(q,ok);if(writing)draft(q,'');drawCard(q);tally()
 const feedback=el.querySelector('[role=status]')
 if(feedback.getBoundingClientRect().bottom>innerHeight)feedback.scrollIntoView({block:'center'})
 }
 if(a){
 $('retry'+q.id).onclick=()=>{delete answers[key(q)];save('practice',answers);drawCard(q);tally();el.scrollIntoView()}
 return
 }
 el.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>commit(+b.dataset.pick,+b.dataset.pick===q.correct))
 if(!input)return
 input.oninput=()=>{input.setCustomValidity('');draft(q,input.value)}
 if(q.val!=null){
 el.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const s=input.value.trim().replace(',','.').replace('−','-')
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(+s)){input.setCustomValidity('Enter a number / Nhập một số');input.reportValidity();return}
 commit(s,Math.abs(+s-q.val)<=.50000001*10**-q.digits)
 }
 }else{
 $('reveal'+q.id).onclick=()=>{input.readOnly=true;el.querySelector('.compare').hidden=false;$('reveal'+q.id).hidden=true}
 $('yes'+q.id).onclick=()=>commit(input.value,true)
 $('no'+q.id).onclick=()=>commit(input.value,false)
 }
 }
 function sessionStorageDraft(q){try{return sessionStorage.getItem('pl24:draft:'+q.id)||''}catch{return ''}}
 function draft(q,v){try{sessionStorage.setItem('pl24:draft:'+q.id,v)}catch{}}
 function render(){
 const page=rows.slice(offset,offset+10)
 $('list').innerHTML=page.map(q=>'<section class="box practiceCard" id="'+q.id+'"></section>').join('')+(page.length?'<div class="flex">'+btn('prev','← '+bi('Previous','Trước'))+(offset+1)+'–'+(offset+page.length)+' / '+rows.length+btn('next',bi('Next','Tiếp')+' →')+'</div>':'')
 page.forEach(drawCard);tally()
 if(!page.length)return
 for(const [id,d] of [['prev',-10],['next',10]]){$(id).disabled=offset+d<0||offset+d>=rows.length;$(id).onclick=()=>{offset+=d;render();$('list').scrollIntoView()}}
 }
 function filter(){
 const m=+val('mod'),s=val('source'),needle=norm(val('search')).trim()
 const pool=order.filter(q=>(!m||q.module===m)&&(!val('kind')||q.kind===val('kind'))&&(!val('level')||q.level==val('level'))&&(!s||q.src.startsWith(s)||q.origin===s)&&(!val('status')||(val('status')==='wrong'?score(q)===false:score(q)==null))&&norm([q.id,...q.q,q.src,...q.opts.flat()].join(' ')).includes(needle))
 const written=pool.filter(writable)
 rows=writing?written:pool
 $('topic').innerHTML=(m?'M0'+m+' · ':'')+tr(modules[m])
 $('mcTab').innerHTML=bi('Multiple choice','Trắc nghiệm')+' ('+pool.length+')'
 $('writeTab').innerHTML=bi('Written','Tự luận')+' ('+written.length+')'
 for(const id of ['mcTab','writeTab']){$(id).classList.toggle('primary',(id==='writeTab')===writing);$(id).setAttribute('aria-pressed',(id==='writeTab')===writing)}
 $('guide').innerHTML=writing?bi('Numbers are graded automatically. For diagrams and network paths, compare then rate your answer.','Máy chấm câu nhập số. Với sơ đồ và đường cấp điện, viết câu trả lời rồi đối chiếu và tự chấm.'):bi('Pick A–D to check immediately. Your answers are saved here.','Bấm A–D để chấm ngay. Kết quả lưu trên trình duyệt này.')
 $('count').innerHTML=rows.length?'':bi('No matches. Try other filters or switch tabs.','Không có câu phù hợp. Hãy đổi bộ lọc hoặc chuyển dạng bài.')
 $('clearSet').disabled=!rows.length
 offset=0;render()
 }
 $('filters').oninput=filter
 function syncUrl(){
 const params=new URLSearchParams()
 if(+val('mod'))params.set('m',val('mod'))
 if(writing)params.set('write','1')
 if(location.protocol!=='file:')history.replaceState(null,'',location.pathname+'?'+params+(val('status')==='wrong'?'#wrong':''))
 }
 $('mod').onchange=syncUrl
 $('status').onchange=syncUrl
 $('mix').onclick=()=>{order=shuffle(order);filter()}
 $('originalOrder').onclick=()=>{order=BANK.slice();filter()}
 $('clearSet').onclick=()=>{if(!confirm('Reset these answers? Progress history stays. / Làm lại nhóm này và giữ lịch sử tiến độ?'))return
 for(const q of rows){delete answers[key(q)];if(writing)draft(q,'')}
 save('practice',answers);render()}
 $('mcTab').onclick=()=>{writing=false;syncUrl();filter()}
 $('writeTab').onclick=()=>{writing=true;syncUrl();filter()}
 filter()
}
function setup(bank){
 const form=label('mod',['Module','Chủ đề'],modules.map(([a,b],i)=>opt(i,i?'M'+i+' · '+a:a,i?'M'+i+' · '+b:b)).join(''))+
 label('kind',['Type','Dạng câu'],all+Object.entries(kinds).map(([k,t])=>opt(k,...t)).join(''))+
 label('level',['Level','Độ khó'],all+[1,2,3,4].map(i=>'<option>'+i+'</option>').join(''))+
 label('source',['Source','Nguồn'],all+opt('TW','Textbook','Sách TW')+opt('L0','Slides','Slide')+opt('TTM','Airbus TTM','TTM Airbus')+opt('IAE','IAE V2500','IAE V2500')+opt('src','Adapted exercises','Bài tập từ tài liệu')+opt('gen','New questions','Câu tự soạn'))+
 label('status',['Review','Ôn tập'],all+opt('wrong','Last missed','Lần cuối sai')+opt('new','Unseen','Chưa làm'))
 const extra=bank?'<label>'+bi('Search','Tìm kiếm')+'<input type="search" id="search" placeholder="IDG, M1-001…"></label>':
 label('mode',['Format','Cách làm'],opt('mc','Multiple choice','Trắc nghiệm')+opt('tf','True or false','Đúng hoặc sai')+opt('num','Enter a number','Nhập số')+opt('card','Flashcards','Thẻ ghi nhớ'))+label('limit',['Questions','Số câu'],[10,5,20,30,50].map(n=>'<option>'+n+'</option>').join('')+opt(999,'All','Tất cả'))
 app.innerHTML=(bank?'<h1 class="bankHeading">'+bi('Question bank','Kho câu hỏi')+'</h1>':hero('Practice quiz','Luyện tập',help))+(bank?'':moduleIndex())+group(BANK.length+' · '+bi('questions','câu hỏi'),'<div id="filters" class="fields">'+form+extra+'</div><p id="count" aria-live="polite"></p>'+(bank?'':btn('start',bi('Start','Bắt đầu'),'primary'))+(bank?'':'<p class="scope">'+model+'</p>'))+'<div id="list"></div>'
 language()
 if(location.hash==='#wrong')$('status').value='wrong'
 if(bank)return practice()
 let rows
 function update(){
 const v=id=>$(id).value,s=v('source')
 rows=BANK.filter(q=>(!+v('mod')||q.module==v('mod'))&&(!v('kind')||q.kind===v('kind'))&&(!v('level')||q.level==v('level'))&&(!s||q.src.startsWith(s)||q.origin===s)&&(!v('status')||(v('status')==='wrong'?score(q)===false:score(q)==null))&&(v('mode')!=='num'||q.val!=null))
 $('count').innerHTML=rows.length+' '+bi('matches','câu phù hợp')+(rows.length?'':' · '+bi('Try other filters','Thử đổi bộ lọc'))
 $('start').disabled=!rows.length
 }
 $('filters').oninput=update
 $('start').onclick=()=>start(shuffle(rows).slice(0,+$('limit').value),$('mode').value)
 update()
}
function start(rows,mode,minutes,title){
 run={ids:rows.map(q=>q.id),mode,i:0,a:{},flags:{},end:minutes?Date.now()+minutes*60000:0,title}
 if(mode==='tf'){const parity=Math.random()<.5?0:1;run.choice=shuffle(rows.map((_,i)=>i%2===parity)).map((t,i)=>t?rows[i].correct:shuffle([0,1,2,3].filter(j=>j!==rows[i].correct))[0])}
 draw();scrollTo(0,0)
}
const timed=()=>!!run.end
function draw(){
 clearInterval(clock)
 const {ids,i,mode,a,flags}=run,q=byId[ids[i]],ans=a[i],exam=timed()
 if(exam){save('exam',run);if(run.end<=Date.now())return finish()}
 const check=ans&&!exam
 const nav=exam?'<div class="navq">'+ids.map((_,j)=>btn('q'+j,(flags[j]?'⚑ ':'')+(j+1),(a[j]?'done ':'')+(i===j?'current':''))).join('')+'</div>':''
 const choices=mode==='tf'?[['True','Đúng'],['False','Sai']]:q.opts
 let content=stem(q)
 if(mode==='tf')content+='<p class="step">'+bi('Proposed answer','Đáp án đề xuất')+' · '+tr(q.opts[run.choice[i]])+'</p>'
 if(mode==='card')content+=check?'':btn('flip',bi('Reveal','Lật thẻ'),'primary')+'<div id="back" hidden>'+solution(q)+btn('yes',bi('Knew it','Đã nhớ'))+btn('no',bi('Review','Cần ôn'))+'</div>'
 else if(mode==='num')content+='<form id="entry" class="flex"><label>'+bi('Decimal places','Chữ số sau dấu phẩy')+' · '+q.digits+' <input id="number" required inputmode="text" autocomplete="off" value="'+(ans?.value??'')+'"> '+q.unit+'</label>'+btn('verify',bi('Check','Kiểm tra'),'primary')+'</form>'
 else content+='<div class="answers">'+choices.map((o,j)=>btn('o'+j,letter(j)+'. '+tr(o),'answer '+(ans?.value===j?'selected ':'' )+(check&&j===(mode==='tf'?+(run.choice[i]!==q.correct):q.correct)?'right':''))).join('')+'</div>'
 if(check)content+='<p role="status" class="'+(ans.ok?'good':'warn')+'">'+(ans.ok?bi('Correct','Đúng'):bi('Review this one','Cần ôn lại'))+'</p>'+solution(q)
 const last=i===ids.length-1
 app.innerHTML=group((i+1)+' / '+ids.length+' · '+q.id+' · '+q.level+'/4 <span id="timer"></span>',(q.state?'<p class="scope">'+model+'</p>':'')+content+'<div class="flex">'+(exam?btn('prev','←')+btn('flag','⚑ '+(flags[i]?bi('Unflag','Bỏ cờ'):bi('Flag','Gắn cờ'))):'')+(!last||!exam?btn('next',last?bi('Results','Kết quả'):bi('Next →','Tiếp →'),'primary'):'')+'</div>')+(exam?group(run.title+' · '+Object.keys(a).length+'/'+ids.length,nav+'<p>'+bi('Auto-submit at zero. Answers saved on this device.','Tự nộp khi hết giờ. Bài lưu trên thiết bị này.')+'</p>'+btn('submit',bi('Submit','Nộp bài'),'primary')):'')
 function answer(value,ok){
  if(exam&&Date.now()>=run.end)return finish()
  a[i]={value,ok};if(!exam)record(q,ok);draw()
 }
 if(check)app.querySelectorAll('.answer,#number,#verify').forEach(b=>b.disabled=true)
 else if(mode==='num'){
 $('verify').type='submit'
 $('entry').onsubmit=e=>{e.preventDefault();const input=$('number'),s=input.value.trim().replace(',','.').replace('−','-')
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(+s)){input.setCustomValidity('Enter a number / Nhập một số');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return}
 answer(+s,Math.abs(+s-q.val)<=.50000001*10**-q.digits)}
 }else if(mode==='card'){
 $('flip').onclick=()=>{$('flip').hidden=true;$('back').hidden=false}
 $('yes').onclick=()=>answer(true,true);$('no').onclick=()=>answer(false,false)
 }else choices.forEach((_,j)=>$('o'+j).onclick=()=>answer(j,mode==='tf'?j===+(run.choice[i]!==q.correct):j===q.correct))
 function go(j){run.i=j;draw();window.scrollTo(0,0)}
 if($('next')){$('next').disabled=!exam&&!ans;$('next').onclick=()=>last?finish():go(i+1)}
 if(exam){
 $('prev').disabled=i===0;$('prev').onclick=()=>go(i-1)
 $('flag').onclick=()=>{flags[i]=!flags[i];draw()}
 ids.forEach((_,j)=>$('q'+j).onclick=()=>go(j))
 $('submit').onclick=()=>{const left=ids.length-Object.keys(a).length;if(confirm('Submit? / Nộp bài? · Unanswered / Chưa trả lời · '+left))finish()}
 function tick(){const t=Math.ceil((run.end-Date.now())/1000);if(t<=0)return finish();$('timer').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
 clock=setInterval(tick,500);tick()
 }
}

function finish(replay=false){
 clearInterval(clock)
 const rows=run.ids.map(id=>byId[id]),wrong=rows.filter((q,i)=>!run.a[i]?.ok)
 const n=rows.length,correct=n-wrong.length
 if(!replay&&timed()){
 rows.forEach((q,i)=>record(q,!!run.a[i]?.ok))
 save('result',run);save('exam',null)
 save('history',[{date:new Date().toLocaleString('vi-VN'),name:run.title,correct,n},...read('history',[])].slice(0,30))
 }
 const summary=modules.slice(1).map((m,j)=>{const f=q=>q.module===j+1,c=rows.filter(f).length;return c?'<div><small>M'+(j+1)+' · '+tr(m)+'</small>'+(c-wrong.filter(f).length)+' / '+c+'</div>':''}).join('')
 app.innerHTML=group((run.title||bi('Practice','Luyện tập'))+' · '+correct+'/'+n+' · '+Math.round(correct/n*100)+'%','<div class="stats">'+summary+'</div><div class="flex">'+(wrong.length?btn('redo',bi('Retry mistakes','Làm lại câu sai'),'primary'):'')+btn('reset',bi('New session','Làm bài mới'))+'</div>')+rows.map((q,i)=>{
 const a=run.a[i],v=a?.value
 let chosen=!a?bi('Blank','Bỏ trống'):run.mode==='mc'?letter(v)+'. '+tr(q.opts[v]):run.mode==='tf'?tr(q.opts[run.choice[i]])+' → '+(v?bi('False','Sai'):bi('True','Đúng')):run.mode==='num'?v+' '+q.unit:bi('Self-rated','Tự đánh giá')
 return '<details class="box"><summary class="'+(a?.ok?'good':'warn')+'">'+(a?.ok?'✓':'×')+' '+(i+1)+' · '+q.id+' · '+tr(q.q)+'</summary>'+figure(q)+'<p>'+bi('Your answer','Bạn chọn')+' · '+chosen+'</p>'+solution(q)+'</details>'
 }).join('')
 if($('redo'))$('redo').onclick=()=>{start(wrong,'mc');scrollTo(0,0)}
 $('reset').onclick=()=>location.reload()
 scrollTo(0,0)
}
function exams(){
 run=read('exam',null)
 if(run)return draw()
 app.innerHTML=hero('Mock exams','Thi thử',bi('Unofficial practice. Durations and question counts are assumptions. Each correct answer earns one point. Blank answers earn zero.','Đề tự luyện. Thời lượng và số câu là giả định. Mỗi câu đúng được một điểm. Bỏ trống tính 0 điểm.'))+
 group(bi('Choose a paper','Chọn đề'),'<div class="fields">'+label('paper',['Scope','Phạm vi'],opt('3','Midterm · M1–3 · 30 Q · 45 min','Giữa kỳ · M1–3 · 30 câu · 45 phút')+opt('6','Final · M1–6 · 60 Q · 90 min','Cuối kỳ · M1–6 · 60 câu · 90 phút'))+label('variant',['Version','Mã đề'],opt('A','A','A')+opt('B','B','B')+opt('R','Random','Ngẫu nhiên'))+'</div><p>'+bi('10 questions per module. The clock keeps running if you leave. Reopen this page to resume or receive the score after expiry.','10 câu mỗi module. Đồng hồ vẫn chạy khi rời trang. Mở lại để làm tiếp hoặc nhận kết quả nếu đã hết giờ.')+'</p><div class="flex">'+btn('start',bi('Begin exam','Bắt đầu thi'),'primary')+(read('result')?btn('last',bi('Last paper','Xem bài gần nhất')):'')+'</div><p class="scope">'+help+'</p><p class="scope">'+model+'</p>')
 language()
 if($('last'))$('last').onclick=()=>{run=read('result');finish(true)}
 $('start').onclick=()=>{
 const count=+$('paper').value,v=$('variant').value
 let seed=2400+count
 const rand=v==='R'?Math.random:()=>((seed=seed*16807%2147483647)/2147483647)
 let qs=[]
 for(let m=1;m<=count;m++){
 const pool=shuffle(BANK.filter(q=>q.module===m),rand)
 const buckets=Object.keys(kinds).map(k=>pool.filter(q=>q.kind===k))
 const ordered=[]
 while(ordered.length<20)for(const b of buckets)if(b.length)ordered.push(b.pop())
 qs.push(...ordered.slice(v==='B'?10:0,v==='B'?20:10))
 }
 start(shuffle(qs,rand),'mc',count*15,(count===3?'M1–3':'M1–6')+' · '+v);scrollTo(0,0)
 }
}
function progress(){
 app.innerHTML=hero('Progress','Tiến độ',bi('Latest response per question on this browser, including self-rated cards and submitted exams.','Tính theo lần trả lời gần nhất trên trình duyệt này, gồm thẻ tự đánh giá và bài thi đã nộp.'))+
 group(bi('Correct / attempted / total','Đúng / đã làm / tổng'),modules.slice(1).map((m,i)=>{
 const list=BANK.filter(q=>q.module===i+1),n=list.filter(q=>score(q)!=null).length,c=list.filter(score).length
 return '<p>M'+(i+1)+' · '+tr(m)+' <b>'+c+' / '+n+' / '+list.length+'</b><br><progress value="'+c+'" max="'+list.length+'"></progress></p>'
 }).join('')+'<a href="quiz.html#wrong">'+bi('Practice missed questions','Ôn câu sai')+' →</a>')+
 group(bi('Last 30 exams','30 bài thi gần đây'),read('history',[]).map(h=>'<p>'+h.date+' · '+h.name+' · '+h.correct+'/'+h.n+'</p>').join('')+'<a href="exam.html">'+bi('Mock exams','Thi thử')+' →</a>')
}
if(page==='exam')exams()
else if(page==='progress')progress()
else setup(page==='bank')
})()
