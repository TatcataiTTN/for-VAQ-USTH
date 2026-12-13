(()=>{
'use strict'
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
function setup(bank){
 const form=label('mod',['Module','Chủ đề'],modules.map(([a,b],i)=>opt(i,i?'M'+i+' · '+a:a,i?'M'+i+' · '+b:b)).join(''))+
 label('kind',['Type','Dạng câu'],all+Object.entries(kinds).map(([k,t])=>opt(k,...t)).join(''))+
 label('level',['Level','Độ khó'],all+[1,2,3,4].map(i=>'<option>'+i+'</option>').join(''))+
 label('source',['Source','Nguồn'],all+opt('TW','Textbook','Sách TW')+opt('L0','Slides','Slide')+opt('TTM','Airbus TTM','TTM Airbus')+opt('IAE','IAE V2500','IAE V2500')+opt('src','Adapted exercises','Bài tập từ tài liệu')+opt('gen','New questions','Câu tự soạn'))+
 label('status',['Review','Ôn tập'],all+opt('wrong','Last missed','Lần cuối sai')+opt('new','Unseen','Chưa làm'))
 const extra=bank?'<label>'+bi('Search','Tìm kiếm')+'<input type="search" id="search" placeholder="IDG, M1-001…"></label>':
 label('mode',['Format','Cách làm'],opt('mc','Multiple choice','Trắc nghiệm')+opt('tf','True or false','Đúng hoặc sai')+opt('num','Enter a number','Nhập số')+opt('card','Flashcards','Thẻ ghi nhớ'))+label('limit',['Questions','Số câu'],[10,5,20,30,50].map(n=>'<option>'+n+'</option>').join('')+opt(999,'All','Tất cả'))
 app.innerHTML=hero(...(bank?['Question bank','Kho câu hỏi']:['Practice quiz','Luyện tập']),help)+group(BANK.length+' · '+bi('questions','câu hỏi'),'<div id="filters" class="fields">'+form+extra+'</div><p id="count" aria-live="polite"></p>'+(bank?'':btn('start',bi('Start','Bắt đầu'),'primary'))+'<p class="scope">'+model+'</p>')+'<div id="list"></div>'
 language()
 if(location.hash==='#wrong')$('status').value='wrong'
 let rows,offset=0
 function update(){
 const v=id=>$(id).value,s=v('source')
 rows=BANK.filter(q=>(!+v('mod')||q.module==v('mod'))&&(!v('kind')||q.kind===v('kind'))&&(!v('level')||q.level==v('level'))&&(!s||q.src.startsWith(s)||q.origin===s)&&(!v('status')||(v('status')==='wrong'?score(q)===false:score(q)==null))&&(bank?norm([q.id,...q.q,q.src,...q.opts.flat()].join(' ')).includes(norm(v('search')).trim()):v('mode')!=='num'||q.val!=null))
 $('count').innerHTML=rows.length+' '+bi('matches','câu phù hợp')+(rows.length?'':' · '+bi('Try other filters','Thử đổi bộ lọc'))
 if(bank){offset=0;show()}else $('start').disabled=!rows.length
 }
 function show(){
 $('list').innerHTML=rows.slice(offset,offset+10).map(q=>group(q.id+' · '+tr(kinds[q.kind])+' · '+q.level+'/4',stem(q)+q.opts.map((a,i)=>'<p>'+letter(i)+'. '+tr(a)+'</p>').join('')+'<details><summary>'+bi('Explain','Xem lời giải')+'</summary>'+solution(q)+'</details>')).join('')+(rows.length?'<div class="flex">'+btn('prev','←')+(offset+1)+'–'+Math.min(offset+10,rows.length)+' / '+rows.length+btn('next','→')+'</div>':'')
 if(!rows.length)return
 for(const [id,d] of [['prev',-10],['next',10]]){$(id).disabled=offset+d<0||offset+d>=rows.length;$(id).onclick=()=>{offset+=d;show();$('list').scrollIntoView()}}
 }
 $('filters').oninput=update
 if(!bank)$('start').onclick=()=>start(shuffle(rows).slice(0,+$('limit').value),$('mode').value)
 update()
}
function start(rows,mode,minutes,title){
 run={ids:rows.map(q=>q.id),mode,i:0,a:{},flags:{},end:minutes?Date.now()+minutes*60000:0,title}
 if(mode==='tf')run.choice=shuffle(rows.map((_,i)=>i%2===0)).map((t,i)=>t?rows[i].correct:shuffle([0,1,2,3].filter(j=>j!==rows[i].correct))[0])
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
