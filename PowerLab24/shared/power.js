const Power=(()=>{
const initial={g1:true,g2:true,apu:false,ext:false,tie:true,t1:true,t2:true,et:true,rat:false,b1:true,b2:true,inv:true,alt:false}
function network(s){
 const common=s.tie&&(s.ext?'EXT':s.apu?'APU':null)
 const a=s.g1?'GEN 1':common||(s.tie&&s.g2?'GEN 2':null)
 const b=s.g2?'GEN 2':common||(s.tie&&s.g1?'GEN 1':null)
 const loss=!a&&!b,emg=loss&&s.rat,bat=loss&&!emg
 const ess=loss?(emg?'CSM/G':s.b1&&s.inv?'INV':null):s.alt&&b?'AC 2':a?'AC 1':'AC 2'
 const tr1=!!(a&&s.t1),tr2=!!(b&&s.t2),normal=tr1&&tr2
 const d=tr1?'TR 1':tr2?'TR 2':null
 const et=!!(!normal&&s.et&&ess&&ess!=='INV')
 return {'AC 1':a,'AC 2':b,'AC ESS':ess,'TR 1':tr1?'AC 1':null,'TR 2':tr2?'AC 2':null,'ESS TR':et?'AC ESS':null,
 'DC 1':tr1?'TR 1':tr2?'DC BAT':null,'DC 2':tr2?'TR 2':tr1?'DC BAT':null,
 'DC BAT':d?(tr1?'DC 1':'DC 2'):null,'DC ESS':normal?'DC BAT':et?'ESS TR':bat&&s.b2?'BAT 2':null,'INV':bat&&s.b1&&s.inv?'BAT 1':null}
}
const phasor=(v,r,x)=>{const z=Math.hypot(r,x),angle=Math.atan2(x,r)*180/Math.PI,i=v/z;return {z,angle,i,p:i*i*r,q:i*i*x,s:v*i}}
const compensate=(v,f,p,q,c)=>{const qc=2*Math.PI*f*c*1e-6*v*v,net=q-qc,s=Math.hypot(p,net);return {qc,net,s,i:s/v,pf:s?p/s:0,opt:Math.max(0,q/(2*Math.PI*f*v*v)*1e6)}}
const speed=(f,poles)=>120*f/poles
const three=(v,i,pf,delta)=>{const s=Math.sqrt(3)*v*i;return {s,p:s*pf,q:s*Math.sqrt(1-pf*pf),vp:delta?v:v/Math.sqrt(3),ip:delta?i/Math.sqrt(3):i}}
return {initial,network,phasor,compensate,speed,three}
})()
if(typeof module!=='undefined')module.exports=Power
