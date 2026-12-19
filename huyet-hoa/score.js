// Frames in the supplied 60 Hz footage. Exclude idle holds between takes.
// The third value is the exclusive end, the final one a useful still.
export const presets=Object.freeze([
  ['crescent',32,265,164], ['lances',330,640,491],
  ['vortex',806,1070,1009], ['rose',1234,1447,1306],
  ['wings',1688,1818,1742], ['spiral',1945,2140,1993],
  ['rift',2335,2610,2524], ['eclipse',2810,3180,3059],
  ['arrival',3712,3900,3751], ['ember',4386,4944,4690]
].map(([id,start,end,peak])=>Object.freeze({id,start,end,peak,duration:(end-start)/60})))

export function score(id,f,fx){
  const {arc,ray,ring,star,rain,flower,veil,ink,moon}=fx
  function loops(at){
    for(const side of [-1,1]){
      arc(at-24,46,side*.54,.53,2.23,.81,side*1.34,1.25,side>0?-.59:3.72,0,1,0,1.4)
      arc(at-18,39,side*.54,.13,2.38,.91,side*1.32,1.26,side>0?-.61:3.75,0,1,0,1.48)
    }
    arc(at-15,32,.08,.34,2.48,1.12,1.42,1.08,-.59,0,1,0,.78)
    star(at-8,28,1.4,1.28)
    rain(at-17,78,3.3)
  }
  function jet(at){
    rain(at-52,46,2.24,true)
    star(at-49,44,1.08,1.12)
    arc(at-43,38,-.45,.13,1.36,.84,1.28,1.17,-1.29,0,.3)
    ray(at-12,29,[-4.8,1,0],[9.6,.27,0],.59)
    for(let i=0;i<5;i++) ray(at-9+i,24,[-4,1+i*.08,0],[7.6,.08*i,.1*i],.052)
    star(at-9,33,2.3)
    rain(at-8,58,3.6)
    arc(at+41,48,.11,.68,3.14,1.74,3.02,.53)
    arc(at+49,43,-.09,.12,3.52,1.73,2.38,.56)
    ring(at+50,52,4.5)
  }
  function whorl(at){
    arc(at-29,57,.36,.57,2.26,1.46,2.35,.43,-1.41,2.17,.49)
    arc(at-17,49,-.62,.34,1.92,1.63,-1.39,2.49,1.4,-1.64,.73)
    arc(at-21,54,.43,.108,2.64,1.6,2.37,.49,-1.57,2.26,.51)
    ring(at-22,64,3.64)
    rain(at-13,54,2.81,true)
  }
  function detonate(at){
    star(at-5,26,3.28,.32)
    veil(at-8,55,3.71,.18)
    ring(at-2,39,5.18)
    rain(at-4,74,4.64)
    rain(at,60,3.72,false,0,true)
    for(let i=-4;i<=4;i++){
      ray(at-4+Math.abs(i),28,[0,.13,0],[i*.96,3.61-Math.abs(i)*.73+.44*Math.sin(i*4),Math.cos(i*4)],.28+.14*Math.cos(i*3))
    }
  }
  switch(id){
    case 'crescent':
      star(36,24,1.18)
      arc(52,45,.32,.63,2.79,1.87,1.49,1.13,-1.34)
      arc(59,41,.36,.093,3.12,1.94,1.52,1.14,-1.41)
      rain(66,66,3.02)
      flower(106,39,1.26,0,.14)
      loops(164)
      star(188,22,3.4)
      flower(191,66,2.28,0,.51)
      ring(192,59,4.25)
      rain(193,69,3.38)
      break
    case 'lances':
      jet(385)
      arc(464,51,.32,.5,2.12,1.76,1.43,1.6,-1.18)
      for(let i=-5;i<=5;i++) ray(475+Math.abs(i),32,[i*.33,1.28+.29*Math.cos(i*5),.2*Math.sin(i)],[.19,2.74+.43*Math.sin(i),0],.39+.19*Math.cos(i))
      star(484,28,2.78,1.58)
      rain(484,70,3.44)
      ray(532,30,[-5,1.25,0],[10,0,0],.17)
      ray(549,24,[1.6,3,0],[-3,-3,0],.31)
      star(552,24,2.6)
      rain(555,82,3.19)
      break
    case 'vortex':
      jet(859)
      whorl(969)
      star(956,31,1.65,1.9)
      detonate(1003)
      break
    case 'rose':
      ray(1236,46,[0,0,0],[0,5.51,0],.34)
      star(1237,36,2.71,.21)
      ring(1236,53,3.44)
      rain(1235,55,3.61,true)
      star(1285,15,4.3,.47)
      ring(1287,68,5.1)
      star(1296,54,1.47,.86)
      flower(1288,102,3.02,0,.08)
      veil(1280,102,4.23,.71)
      rain(1288,100,4.32)
      rain(1320,127,3.11)
      arc(1290,69,.04,.083,3.32,1.99,1.74,.11)
      break
    case 'wings':
      arc(1696,46,-.14,.49,3.12,1.87,3,.61)
      flower(1731,25,2.75,1,1.16)
      star(1734,22,3.1,.53)
      ring(1731,46,4.93)
      rain(1733,79,3.37)
      for(const i of [-1,1]) ray(1754,23,[-i*2.62,.1,0],[i*5.24,2.36,0],.15,0,1)
      break
    case 'spiral':
      star(1953,26,1.8)
      ray(1959,23,[0,.1,0],[.1,3.9,0],.32)
      whorl(1993)
      detonate(2037)
      arc(2041,60,.09,.22,3.62,1.89,3.94,.29)
      rain(2068,71,2.9)
      break
    case 'rift':
      loops(2370)
      arc(2383,57,.57,.52,2.54,1.9,3.4,1.6)
      whorl(2435)
      ray(2464,28,[-5,.03,0],[10,3,0],.14)
      star(2484,18,5.32,1.36)
      rain(2485,91,4.52)
      veil(2485,96,4.1,1.47)
      for(let i=-2;i<=2;i++){
        ray(2489+Math.abs(i)*3,88,[-4.65,.07,0],[10.48,3.21+i*.76,-1.4],i===0?1.48:.09,i===0?1:0)
      }
      for(let i of [-1,1]) ray(2493,78,[-4.22,.21,.26],[9.7,3.23+i*1.36,0],.21,2)
      break
    case 'eclipse':
      moon(2804,221,3.45,2.09)
      for(let i=0;i<6;i++){
        const k=i%2?1:-1
        ray(2818+i*5,166-i*3,[-5.62,k*(i*.6-1.4)+1.38,-1],[11.24,k*(4.72-i*.53),.59],.39,2)
      }
      rain(2820,146,5.35,true)
      arc(2884,53,.67,.45,3.57,2.12,2.8,1.27)
      rain(2960,62,5.1,true)
      ink(3021,8,6.3,1.38)
      star(3032,84,3.23,1.34)
      veil(3037,129,5.83,1.41)
      for(let i=0;i<13;i++){
        const a=6.283*i/13+.13*Math.sin(i*5)
        const x=Math.cos(a)*6.58, y=Math.sin(a)*3.45
        ray(3037+i%4,85+i%5*4,[0,1.32,0],[x,y,1.1+Math.sin(i*9)*2.8],i%3===0?.85:.39,1)
        ray(3042+i%6,72,[0,1.32,.1],[x*1.1,y+.43,.46],.087)
      }
      ring(3044,92,6)
      rain(3042,127,5.93)
      break
    case 'arrival':
      rain(3712,34,4.1,true)
      loops(3751)
      star(3779,25,2.77)
      flower(3781,53,2.23,0,.71)
      ring(3785,44,4.3)
      star(3814,86,.86,1.41,1)
      break
    case 'ember':
      // Lightning is optional as ownership is ambiguous at the swap.
      if(fx.lightning){
        for(let i=0;i<6;i++){
          const a=i*1.047+.13
          ray(4429+i%3,24,[0,1.23,0],[5*Math.cos(a),4*Math.sin(a),.34],.26,3,1)
        }
        star(4431,20,3.63,1.26,1)
        rain(4430,55,3.65,false,1)
      }
      arc(4395,34,.35,.36,1.5,.86,2.56,1.2,0,0,1,1)
      ring(4470,66,2.38)
      star(4480,464,.97+.13*Math.sin(f*.09),1.52+.1*Math.sin(f*.06))
      arc(4480,464,.28,.079,.37,.27,1.41,1.51,f*.036)
      arc(4480,464,-.4,.051,.41,.24,1.31,1.56,-f*.041)
      break
  }
}
