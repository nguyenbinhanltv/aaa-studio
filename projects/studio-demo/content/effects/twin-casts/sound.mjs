export const rate=48000
export function synth(k){
 const N=rate*8,L=new Float32Array(N),R=new Float32Array(N)
 let seed=447
 const rnd=()=> (seed=seed*16807%2147483647)/2147483647,noise=()=>rnd()*2-1
 const {sin,PI,exp,min,max,tanh}=Math,tau=2*PI
 function put(frame,len,pan,fn){
   let j=Math.round(frame*2000),end=min(N-j,Math.floor(len*rate))
   for(let i=0;i<end;i++){
    const v=fn(i/rate)*min(1,i/27,(end-i)/401)
    L[j+i]+=v*(1-pan);R[j+i]+=v*(1+pan)
   }
 }
 function hit(frame,power,low){
  let z=0,r=0
  put(frame,2,0,t=>{
   z+=tau/rate*(low+179*exp(-t*23))
   r+=.23*(noise()-r)
   return power*(.49*sin(z)*exp(-t*(k?3.1:7.5))+.38*r*exp(-t*7)+.19*noise()*exp(-t*43))
  })
 }
 function gust(frame,len,power,pan){
  let a=0,b=0
  put(frame,len,pan,t=>{
   let u=t/len,x=noise(),w=sin(PI*u)
   a+=(.022+.44*w)*(x-a);b+=.035*(x-b)
   return power*w**2*(.64*(a-b)+b)
  })
 }
 if(!k){
  for(let [f,g,pan] of [[21,.65,-.32],[40,.44,.28],[53,.65,-.21],[61,.4,.45],[77,1,.26],[82,.54,.38],[113,.91,0],[117,.74,.22],[151,.56,-.19],[155,.95,.04],[162,.48,-.35]]){
   gust(f-7,.48,.37*g,pan);hit(f,g,77)
   for(let i=0;i<13;i++){
    const hz=[993,1248,1487,1987,2457,3001,3878,5284][i%8]*(1+noise()*.011),a=.084*g*(.34+rnd()),fall=3.8+rnd()*11
    put(f+2.5*rnd(),1.68,noise()*.71,t=>a*exp(-t*fall)*sin(tau*(hz*t+.76*sin(t*15))))
   }
   for(let i=0;i<24;i++){
    let h=1800+rnd()*6200
    put(f+11*rnd(),.21,noise()*.8,t=>g*.083*exp(-t*65)*(noise()+sin(tau*h*t)))
   }
  }
  for(let f of [15,43,73,109,153,159]){
   put(f,.43,noise()*.53,t=>.108*sin(tau*(167*t+1294*t*t))*sin(t*PI/.43)**3)
  }
 }else{
  for(let pan of [-.55,.55]){
   let a=0,b=0,z=0
   put(0,8,pan,t=>{
    let v=noise();a+=.014*(v-a);b+=.14*(v-b)
    z+=tau/rate*(34+5*t+sin(6*t+pan))
    return (.87*a+.18*b+.058*sin(z))*min(t,1,(8-t)*.86)*(.62+.81*sin(t*PI/8))
   })
  }
  gust(20,2.25,.26,-.22);gust(39,1.05,.38,.35);hit(52,.89,43)
  for(let i=0;i<5;i++)put(42,2.09,noise()*.63,t=>.04*sin(tau*(1+i*.51)*(64*t+31*t**3))*sin(t*PI/2.1))
  gust(78,1,.45,.25);hit(92.6,1.25,34);hit(96.4,1,46);hit(108,.56,33)
  for(let i=0;i<27;i++)gust(94+i,1.15,.133,noise()*.77)
  for(let i=0;i<9;i++){
   const h=[196,293,392,588,786,1180,1570,2374,3140][i]
   put(93+rnd()*2,3.25,noise()*.51,t=>.081*sin(tau*h*t+.5*sin(8*t))*exp(-t*1.55))
  }
  for(let i=0;i<490;i++){
   const h=550+4400*rnd()
   put(92+rnd()**2*90,.28,noise()*.88,t=>.072*exp(-t*62)*(noise()+sin(tau*h*t)))
  }
 }
 for(let i=0;i<N;i++){
  let a=L[i],b=R[i]
  if(i>7920){a+=.28*R[i-7920];b+=.25*L[i-6193]}
  let fade=(k ? .56 : .85)*min(1,(N-i)/6600)
  L[i]=fade*tanh(1.55*a);R[i]=fade*tanh(1.55*b)
 }
 return [L,R]
}
