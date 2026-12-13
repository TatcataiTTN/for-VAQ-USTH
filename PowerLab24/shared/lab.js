const tabs=[['A320 network','Mạng A320'],['Impedance','Trở kháng'],['Power & compensation','Công suất và bù tụ'],['Speed','Tốc độ'],['Three phases','Ba pha']]
app.innerHTML=hero('Electrical lab','Phòng thực hành',bi('Change an input and trace its effect. Each example includes the assumptions and source pages.','Đổi thông số để theo dõi kết quả. Mỗi ví dụ có giả thiết và trang nguồn.'))+'<div class="tools">'+tabs.map((t,i)=>btn('tab'+i,bi(...t))).join('')+'</div><div id="lab"></div>'
const presets=[
 ['Normal','Bình thường',{}],['Loss of GEN 1','Mất GEN 1',{g1:false}],['APU + GEN 2','APU + GEN 2',{g1:false,apu:true}],
 ['Ground GPU','Điện ngoài',{g1:false,g2:false,ext:true,apu:true}],['Ties open','Tách liên kết',{g1:false,tie:false}],
 ['TR 1 loss','Mất TR 1',{t1:false}],['TR 2 loss','Mất TR 2',{t2:false}],['Emergency','Khẩn cấp',{g1:false,g2:false,rat:true}],['Batteries only','Chỉ ắc quy',{g1:false,g2:false}],['Total loss','Mất toàn bộ',{g1:false,g2:false,b1:false,b2:false}]]
const keys=['GEN 1','GEN 2','APU','EXT','BUS TIE · AUTO','TR 1','TR 2','ESS TR','RAT + CSM/G','BAT 1','BAT 2','STAT INV','AC ESS · ALTN']
let state={...Power.initial}
const stat=rows=>'<div class="stats">'+rows.map(([a,b])=>'<div><small>'+a+'</small>'+b+'</div>').join('')+'</div>'
function net(){
 $('lab').innerHTML=group(bi('Where does each bus get power?','Thanh cái đang nhận điện từ đâu?'),
 '<div class="row2"><div><select aria-label="Scenario" id="preset">'+presets.map(([e,v],i)=>opt(i,e,v)).join('')+opt(-1,'Custom','Tùy chỉnh')+'</select><p class="muted">'+bi('Checked means available and enabled. RAT means emergency output established. EXT represents selected ground power.','Dấu chọn là khả dụng và cho phép dùng. RAT biểu thị máy phát khẩn cấp đã vào mạng. EXT là nguồn ngoài đã chọn trên đất.')+'</p><div class="checks">'+Object.keys(state).map((k,i)=>'<label><input type="checkbox" id="'+k+'">'+keys[i]+'</label>').join('')+'</div>'+btn('reset',bi('Reset','Đặt lại'))+'</div><div id="diagram" aria-live="polite"></div></div>'+
 '<details><summary>'+bi('Model boundaries and source table','Giới hạn mô hình và bảng nguồn')+'</summary>'+[
 ['T1 · 8, 88–90','Local GEN → EXT → APU → opposite GEN. Ties OFF leave only local generators. No paralleling.','GEN cùng bên → EXT → APU → GEN đối diện. Tắt liên kết chỉ còn nguồn cùng bên. Không ghép song song.'],
 ['T2 · 70–75','One active TR carries both main DC buses via DC BAT. ESS TR takes over DC ESS.','Một TR hoạt động nuôi hai thanh cái DC chính qua DC BAT. ESS TR tiếp quản DC ESS.'],
 ['T2 · 4, 56','With both AC buses lost in flight, established emergency generation supplies AC ESS. Otherwise BAT 1 feeds the inverter and BAT 2 feeds DC ESS.','Khi mất cả hai AC trên không, máy phát khẩn cấp đã vào mạng cấp AC ESS. Nếu chưa có, BAT 1 cấp nghịch lưu, BAT 2 cấp DC ESS.'],
 ['AE2.020','Ideal steady paths for study. Assumes alternate ESS transfer when AC 1 is lost and adequate flight speed in emergency. No timing, overload, battery endurance, ground-service or low-speed logic. Unlit means no feed modeled. Multiple faults are illustrative.','Mô hình đường cấp ổn định để học. Giả định chuyển ESS khi mất AC 1 và đủ tốc độ bay khi khẩn cấp. Bỏ qua thời gian, quá tải, thời lượng bình, dịch vụ đất và tốc độ thấp. Ô tắt nghĩa là chưa có nguồn trong mô hình. Đa sự cố chỉ để minh họa.']
 ].map(([ref,e,v])=>'<p><b>'+ref+'</b> '+bi(e,v)+'</p>').join('')+'</details>')
 function refresh(i){
  if(i>=0)state={...Power.initial,...presets[i][2]}
  $('preset').value=i
  Object.keys(state).forEach(k=>{$(k).checked=state[k];$(k).onchange=()=>{state[k]=$(k).checked;refresh(-1)}})
  const result=Power.network(state)
  const pos={'GEN 1':[70,32],EXT:[225,32],APU:[380,32],'GEN 2':[535,32],'AC 1':[70,122],'AC 2':[535,122],'AC ESS':[302,159],'CSM/G':[222,93],'INV':[385,93],'BAT 1':[385,32],'TR 1':[70,221],'TR 2':[535,221],'ESS TR':[302,238],'DC 1':[70,322],'DC 2':[535,322],'DC BAT':[302,322],'DC ESS':[302,406],'BAT 2':[535,406]}
  if(!result.INV)delete pos['BAT 1'];else delete pos.APU
  const active=new Set(Object.values(result).filter(Boolean))
  let links='',nodes=''
  for(const [name,[x,y]] of Object.entries(pos)){
   const src=result[name],on=!!src||active.has(name)
   if(src){const [x0,y0]=pos[src];links+='<path d="M'+x0+' '+y0+'L'+x+' '+y+'" stroke="#00816d" stroke-width="4"/>'}
   nodes+='<g transform="translate('+x+' '+y+')"><rect x="-63" y="-25" width="126" height="50" rx="9" fill="'+(on?'#066859':'#e2e7ef')+'"/><text y="'+(src?-3:6)+'" fill="'+(on?'white':'#455872')+'">'+name+'</text>'+(src?'<text y="16" fill="white" font-size="14">← '+src+'</text>':'')+'</g>'
  }
  const trace=name=>result[name]?trace(result[name])+' → '+name:name
  $('diagram').innerHTML='<svg role="img" aria-label="A320" viewBox="0 0 605 440" text-anchor="middle" font-size="17" font-weight="600">'+links+nodes+'</svg><p class="muted">'+bi('Green = in use. Each second line identifies the upstream node.','Xanh = đang cấp điện. Dòng thứ hai ghi nút cấp trực tiếp.')+'</p><div class="step">'+['AC 1','AC 2','DC 1','DC 2','AC ESS','DC ESS'].map(n=>result[n]?trace(n):n+' · OFF').join('<br>')+'</div>'+((state.rat&&(result['AC 1']||result['AC 2']))?'<p class="warn">'+bi('Emergency source inactive while a main AC bus is live.','Nguồn khẩn cấp chưa tham gia khi còn thanh cái AC chính có điện.')+'</p>':'')
 }
 $('preset').onchange=e=>refresh(+e.target.value);$('reset').onclick=()=>refresh(0);refresh(0)
}
const configs=[null,
 [['V',220],['R · Ω',5],['X · Ω',8.660254]], [['V',220],['Hz',50],['P · W',4620],['Q · var',4191.562954],['C · µF',150]],
 [['Hz',400],['P · poles / cực',4]],[['U line · V',200],['I line · A',2],['cos φ',0.75]]]
const solutions=['','Z = R + jX · I = V / Z · S = VI*','Qc = 2πfCV² · Q′ = Q − Qc · I′ = √(P² + Q′²) / V','n = 120 f / P · f = Pn / 120','S = √3 Uₗ Iₗ · P = S cos φ · Q = S sin φ']
function vector(x,y,a,b){
 const m=120/Math.max(Math.abs(x),Math.abs(y),1e-10)
 return '<svg viewBox="0 0 380 320" style="max-height:240px"><path d="M30 160H345 M90 10V310" stroke="#9aaaca"/><path d="M90 160h'+x*m+'v'+(-y*m)+'Z" fill="#edf3ff" stroke="#273896" stroke-width="3"/><circle cx="'+(90+x*m)+'" cy="'+(160-y*m)+'" r="5" fill="#ed1c24"/><text x="315" y="182">'+a+'</text><text x="39" y="24">'+b+'</text></svg>'
}
function calc(i){
 const form=configs[i].map(([l,v],n)=>'<label>'+l+'<input type="number" step="any" id="n'+n+'" value="'+v+'"></label>').join('')
 const extra=i===4?'<label>'+bi('Connection','Đấu dây')+'<select id="delta">'+opt(0,'Y · star','Y · sao')+opt(1,'Δ · delta','Δ · tam giác')+'</select></label>':''
 const ref=['','L01 · 6–9','L01 · 11–14','L02 · 10–13','Tooley & Wyatt · §4.3'][i]
 $('lab').innerHTML=group(bi(...tabs[i]),'<small>'+ref+'</small><div class="fields">'+form+extra+'</div><div class="flex">'+btn('reset',bi('Example','Ví dụ'))+(i===2?[275.66,150,400].map((v,k)=>btn('cap'+k,v+' µF')).join(''):'')+'</div><p class="step">'+solutions[i]+'</p><div id="result" aria-live="polite"></div>')
 const f=fmtN
 function update(){
  const v=configs[i].map((_,n)=>$('n'+n).valueAsNumber),[a,b,c,d,e]=v
  let data='',valid=v.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e9)&&a>0
  if(i===1&&(valid=valid&&b>=0&&Math.hypot(b,c)>0)){
   const t=Power.phasor(...v);data=vector(b,c,'R','X')+stat([['|Z|',f(t.z)+' Ω'],['∠Z',f(t.angle)+'°'],['I',f(t.i)+' A ∠ '+f(-t.angle)+'°'],['P',f(t.p)+' W'],['Q',f(t.q)+' var'],['S',f(t.s)+' VA']])+bi('RMS voltage is the phase reference. Positive X is inductive.','Điện áp hiệu dụng làm mốc pha. X dương ứng với tải cảm.')
  }else if(i===2&&(valid=valid&&b>0&&c>0&&e>=0)){
   const t=Power.compensate(...v);data=vector(c,t.net,'P','Q′')+stat([['Qc',f(t.qc)+' var'],['Q′',f(t.net)+' var'],['S′',f(t.s)+' VA'],['I′',f(t.i)+' A'],['cos φ′',f(t.pf,5)],['C min I',f(t.opt,4)+' µF']])+
   bi('Ideal shunt capacitor. P stays fixed. ','Tụ song song lý tưởng. P giữ nguyên. ')+(Math.abs(t.net)<1e-7?bi('Unity PF','Hệ số bằng 1'):t.net>0?bi('Lagging','Trễ pha'):bi('Leading','Sớm pha'))
  }else if(i===3&&(valid=valid&&Number.isInteger(b)&&b>0&&b%2===0)){
   data=stat([['n',f(Power.speed(a,b))+' rpm'],['P / 2',b/2],['n / 60',f(2*a/b)+' r/s']])+bi('Count poles, not pole pairs. Each pair produces a cycle per revolution.','Nhập số cực. Mỗi cặp cực tạo một chu kỳ trong mỗi vòng.')
  }else if(i===4&&(valid=valid&&b>=0&&c>=0&&c<=1)){
   const t=Power.three(...v,+$('delta').value);data=stat([['Uφ',f(t.vp)+' V'],['Iφ',f(t.ip)+' A'],['S',f(t.s)+' VA'],['P',f(t.p)+' W'],['Q',f(t.q)+' var']])+bi('Balanced lagging load. Y divides line voltage by √3. Δ divides line current by √3.','Tải cân bằng trễ pha. Đấu sao chia áp dây cho √3. Đấu tam giác chia dòng dây cho √3.')
  }
  $('result').innerHTML=valid&&data?data:'<p class="warn">'+bi('Check inputs. Use positive voltage and frequency, even positive poles, PF from 0 to 1, nonnegative R and C, nonzero impedance and positive real power.','Kiểm tra đầu vào. Áp và tần số dương, số cực chẵn dương, hệ số từ 0 đến 1, R và C không âm, trở kháng khác 0 và công suất tác dụng dương.')+'</p>'
 }
 $('reset').onclick=()=>calc(i)
 if(i===2)[275.66,150,400].forEach((v,k)=>$('cap'+k).onclick=()=>{$('n4').value=v;update()})
 $('lab').querySelectorAll('input,select').forEach(el=>el.oninput=update);update()
}
function show(i){tabs.forEach((_,n)=>$('tab'+n).classList.toggle('selected',i===n));i?calc(i):net();language()}
tabs.forEach((_,i)=>$('tab'+i).onclick=()=>show(i));show(0)
