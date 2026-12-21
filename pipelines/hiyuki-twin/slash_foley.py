"""Local synthesis studies for the supplied references. No sampled audio."""
from pathlib import Path
import numpy as np,json
from scipy import signal
from scipy.io import wavfile
d=Path('work/hiyuki-slash-study')
d.mkdir(exist_ok=True,parents=True)
sr=48000
rng=np.random.default_rng(271)
def time(n):return np.arange(int(n*sr))/sr
def air(t,lo,hi):
 x=signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=sr,output='sos'),rng.normal(size=len(t)))
 return x/np.std(x)
def pitch(t,f,end,decay):
 return np.sin(np.pi*2*(end*t+(f-end)*decay*(1-np.exp(-t/decay))))
def add(pos,x,p=0):
 i=int(round(pos*sr));l=max(0,-i);r=min(len(x),len(mix)-i)
 if l>=r:return
 pan=np.broadcast_to(p,len(x))[l:r]
 mix[i+l:i+r]+=x[l:r,None]*np.sqrt(np.stack([1-pan,1+pan],axis=1)/2)
def cue(f,kind,amp=1,p=0):
 pos=f/fps
 cues.append(dict(frame=f,sample=int(f*sr/fps),type=kind,gain=amp,pan=p))
 if kind in ('slash','rush','lift','spin'):
  length={'slash':.245,'rush':.32,'lift':.46,'spin':.55}[kind]
  t=time(length);u=t/length;v=1.5*u
  env=np.exp(-np.abs((u-.43)*6)**1.45)*np.sin(u*np.pi)**.4
  if kind=='spin':env*=.25+.75*np.sin(3*np.pi*u)**2
  tone=pitch(t,960 if kind=='rush' else 475,116,length*.38)
  x=.12*tone+.24*air(t,135,650)*(1.4-u)+.14*air(t,1080,4100)*u+.068*air(t,6000,13700)
  add(pos-.43*length,x*env*amp,np.clip(p+(u-.5)*(-1 if f%2 else 1),-.9,.9))
  if kind=='spin':add(pos-.22,.045*air(t,4200,11200)*np.sin(u*np.pi)*amp,-p)
 elif kind in ('steel','gem','chime'):
  t=time(1.02); attack=1-np.exp(-t*1000)
  hz={'steel':1330,'gem':924,'chime':704}[kind]
  x=sum(np.sin(2*np.pi*t*(a*hz+2*np.sin(30*t)))*np.exp(-t*(6+3*j))/(1+j*.25) for j,a in enumerate([1,1.504,2.773,3.147,5.5]))
  if kind=='steel':
   x=x*.45*np.exp(-t*7)+1.35*air(t,3900+f%4*400,10200)*np.exp(-t*22)
  add(pos,amp*attack*(.07*x+.42*air(t,2000,12000)*np.exp(-75*t)),p)
 elif kind in ('thud','break','snap'):
  t=time(.74);heavy=kind=='break'
  tail=.176 if heavy else .092
  env=np.exp(-t/tail)*(1-np.exp(-t*1540))
  x=.51*pitch(t,173 if heavy else 234,39 if heavy else 62,.025)+.18*air(t,48,210)+.125*air(t,420,1650)*np.exp(-t*12)
  x+=.4*air(t,3800,12200)*np.exp(-78*t)
  add(pos,amp*env*x,p*.55)
 elif kind=='rubble':
  for j in range(102):
   z=rng.uniform(0,1)**1.7;t=time(.08)
   x=.16*air(t,1000,8700)+.19*pitch(t,rng.uniform(900,4100),490,.018)
   add(pos+z*1.22,x*np.exp(-t*rng.uniform(66,260))*amp*(1-z)**1.5,rng.uniform(-.8,.8))
 elif kind=='draw':
  t=time(.62);u=t/.62
  x=.12*air(t,1300,5700)+.045*air(t,350,970)+.04*np.sin(2*np.pi*(365*t+1580*t*t))
  add(pos-.57,x*np.sin(np.pi*u)**1.2*u*amp,p)
for k,(n,fps) in enumerate([(994,60),(360,60),(913,30)]):
 mix=np.zeros((int(n*sr/fps),2));cues=[]
 if k==0:
  for off in [0,379]:
   for f,who,pan in [(22,'gem',-.34),(29,'rush',.2),(36,'thud',.38),(40,'chime',.28),(51,'spin',.4),(69,'rush',.6),(74,'steel',.62),(78,'slash',-.5),(85,'gem',-.34),(92,'slash',-.37),(99,'thud',-.46)]:
    cue(off+f,who,.95,pan)
   cue(153+off if off==0 else 525,'draw',1.55,-.2)
   cue(157+off if off==0 else 525,'snap',.64)
   for f,pan in ([(170,.38),(179,.42),(187,-.3),(194,.54),(198,-.41)] if off==0 else [(541,.1),(550,.31),(557,-.26),(562,.38),(568,-.4)]):
    cue(f,'gem',.74,pan);cue(f,'slash',.52,pan)
   end=204 if off==0 else 575
   cue(end-4,'spin',.87);cue(end,'break',1.55);cue(end,'rubble',.66)
 elif k==1:
  for f,p in [(61,.2),(101,-.35),(121,.22),(156,-.19)]:
   cue(f,'slash',1.25,p);cue(f,'steel',1.09,p);cue(f+2,'thud',.81 if f==61 else .99,p)
  cue(56,'rush',.38,-.17);cue(151,'draw',.6,.18);cue(176,'chime',.39);cue(188,'spin',1);cue(196,'thud',.86);cue(206,'snap',.91);cue(210,'break',1.81);cue(209,'rubble',.97,.28);cue(244,'rubble',.36)
 else:
  for a,b,c,e in [(21,46,65,110),(147,172,190,235),(284,308,327,370),(438,463,481,524),(622,647,665,708),(775,800,818,864)]:
   for f,typ,g,p in [(a-5,'slash',.78,-.4),(a,'gem',.76,.22),(a+5,'thud',.8,.4),(b-7,'lift',.9,-.34),(b,'steel',.81,.3),(b+4,'thud',1,.42),(c-4,'slash',1.13,-.35),(c,'break',1.35,.4),(c+5,'chime',.8,.38),(e,'slash',.33,-.43)]:
    cue(f,typ,g,p)
 for channel in range(2):
  t=time(.77);ir=rng.normal(size=len(t))*np.exp(-t*8);ir[:1700]=0
  mix[:,channel]+=signal.fftconvolve(mix[:,channel],ir)[:len(mix)]*.14/np.linalg.norm(ir)
 mix=np.tanh(.83*mix);mix*=.73/abs(mix).max()
 peak=20*np.log10(np.max(abs(signal.resample_poly(mix,4,1,axis=0))))
 print(k,len(cues),round(peak,2),len(mix))
 wavfile.write(d/f'{k}-SFX.wav',sr,np.int16(mix*32767))
 (d/f'{k}-cues.json').write_text(json.dumps(sorted(cues,key=lambda x:x['frame']),indent=1))
