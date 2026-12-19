// Generate both channels from oscillators and filtered noise. No samples.
export const rate=48000
export function synth(){
 const N=13*rate,L=new Float32Array(N),R=new Float32Array(N)
 let seed=838,rand=()=> (seed=seed*16807%2147483647)/2147483647
 const noise=()=>2*rand()-1,{sin,cos,exp,PI,min,max,tanh}=Math,T=2*PI
 function sound(start,len,pan,fn){
   let j=Math.round(start*rate),end=min(N-j,Math.floor(len*rate))
   for(let i=0;i<end;i++){
    let v=fn(i/rate,i)*min(1,i/48,(end-i)/480)
    L[j+i]+=v*(1-pan);R[j+i]+=v*(1+pan)
   }
 }
 for(let p of [-.55,.55]){
  let low=0,mid=0,hi=0,z=0
  sound(0,13,p,t=>{
   let n=noise()
   low+=.012*(n-low);mid+=.079*(n-mid);hi+=.38*(n-hi)
   let stage=t<2.87?.52:t<4.9?.72:t<6.9?.85:t<9.25?1.03:1.2
   let k=stage*(.89+.11*sin(9*t+p*5))*min(1,t*3,(13-t)*2)*exp(-max(0,t-10)*.94)
   z+=T/rate*(34+stage*16+1.75*sin(5*t+p))
   return k*(1.13*low+.27*(mid-low)+.084*(hi-mid)+.056*sin(z)+.028*sin(z*2.014))
  })
 }
 for(let [frame,power,hz] of [[172,1,47],[294,1.07,53],[414,1.16,43],[555,1.55,32]]){
  let s=frame/60
  sound(s-.68,.68,0,t=>.086*t*t*2.16*sin(T*(111*t+257*t**3))+noise()*.116*t**4)
  let z=0,m=0
  sound(s,2.45,0,t=>{
   z+=T*(hz+137*exp(-t*23)+10*exp(-t*3))/rate
   m+=.15*(noise()-m)
   return power*(.43*sin(z)*exp(-t*4)+.34*m*exp(-t*2.19)+.22*noise()*exp(-t*36))
  })
  for(let i=0;i<9;i++){
   let pitch=hz*(6+rand()*31)
   sound(s+.02+rand()*.13,1.7,noise()*.74,t=>.029*sin(T*(pitch*t+3.7*sin(8*t)))*exp(-t*3))
  }
  for(let i=0;i<77;i++){
   let a=rand(),p=rand()*4300+830
   sound(s+.018+rand()**2*1.75,.21,noise()*.87,t=>.068*(noise()+sin(T*p*t))*exp(-t*(28+151*a)))
  }
 }
 for(let i=0;i<88;i++){
  let s=10+rand()*2.9,h=rand()*2000
  sound(s,.15,noise()*.65,t=>.042*(sin(T*h*t)+noise())*exp(-96*t))
 }
 sound(.07,2.8,0,t=>.062*sin(T*(51*t+7*t*t))*sin(t*PI/2.8))
 for(let i=0;i<N;i++){
  let l=L[i],r=R[i]
  if(i>7823){l+=R[i-7823]*.23;r+=L[i-6953]*.25}
  let fade=min(1,(N-i)/7800)
  L[i]=.86*tanh(l*1.27)*fade;R[i]=.86*tanh(r*1.27)*fade
 }
 return [L,R]
}
export function soundtrack(){
 let ac,buf,source,volume
 function stop(){source?.stop();source=null}
 return {stop,volume(v){if(volume)volume.gain.setTargetAtTime(v,ac.currentTime,.02)},
 play(t,speed,level){
  stop()
  if(!ac){
   ac=new AudioContext()
   buf=ac.createBuffer(2,rate*13,rate);synth().forEach((v,i)=>buf.copyToChannel(v,i))
   volume=ac.createGain();volume.connect(ac.destination)
  }
  ac.resume();volume.gain.value=level
  source=ac.createBufferSource();source.buffer=buf;source.playbackRate.value=speed
  source.connect(volume);source.start(0,t)
 }}
}
