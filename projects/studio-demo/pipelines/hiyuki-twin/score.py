"""Align the local VOICEVOX:九州そら takes, authored Foley and measured MediaPipe motion on a 60 Hz clock."""
import json,sys
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.ndimage import gaussian_filter1d
from scipy.io import wavfile
sys.path.insert(0,str(Path(__file__).resolve().parents[4]/'pipelines/voice/voicevox'))
import sora

name=sys.argv[1]
index,n,dialog={
 'violet':(1,360,[(6,51,'逃がさない。'),(151,195,'沈め。'),(269,323,'そこまで。')]),
 'moon':(2,250,[(1,33,'舞え。'),(78,119,'三日月。'),(178,224,'さらば。')]),
 'star':(0,340,[(1,32,'行け。'),(103,153,'輝け。'),(251,322,'終わりよ。')]),
}[name]
d=Path('work/hiyuki-twin')/name
src=Path('work/hiyuki-slash-study')
out=d/'audio'
out.mkdir(parents=True,exist_ok=True)
def dump(p,items):p.write_text(json.dumps(items,ensure_ascii=False),encoding='utf8')
poses=json.loads((src/f'pose{index}.json').read_text())[:n//2 if index==2 else n]
# Shoulder and pelvis motion only. Unreliable wrist tracks are left to the sword keys.
sig=[]
for f,p in enumerate(poses):
 row=[np.nan]*4
 if p and min(p[j][2] for j in (11,12,23,24))>.55:
  a,b,c,e=[np.array(p[j][:2])*[1.6 if index==2 else 16/9,1.] for j in (11,12,23,24)]
  v=(a+b-c-e)/2
  h=np.linalg.norm(v)
  if h>.022 and v[1]<-.012 and not(index==0 and 101<=f<170):
   row[:3]=[np.arctan2(v[0],-v[1]),abs(a[0]-b[0])/h,(a[1]-b[1])*np.sign(a[0]-b[0])/h]
   if min(p[j][2] for j in (27,28))>.6:row[3]=(max(p[27][1],p[28][1])-(c[1]+e[1])/2)/h
 sig.append(row)
a=np.array(sig);print('valid tracks',np.isfinite(a).sum(axis=0))
motion=gaussian_filter1d(np.nan_to_num((a-np.nanmedian(a,axis=0))/[.45,.33,.26,.48]).clip(-1,1),1.6,axis=0)
dump(d/'motion.json',np.array([np.interp(np.arange(n)*len(a)/n,np.arange(len(a)),x) for x in motion.T]).T.tolist())
rate,x=wavfile.read(src/f'{index}-SFX.wav')
assert rate==48000
bed=x[:n*800].astype(float)/32768
bed[-960:]*=np.linspace(1,0,960)[:,None]
sora.out=out
v=np.zeros_like(bed)
for i,(f,last,text) in enumerate(dialog):
 y=sora.take('line-'+str(i+1),text,f,last,60)
 sora.log[-1]['last']=f+len(y)/800
 for delay,gain in [(0,.56),(.049,.051),(.085,.037),(.147,.028),(.21,.018)]:
  j=f*800+int(delay*rate)
  v[j:j+len(y)]+=gain*y[:len(v)-j,None]
env=np.sqrt((v.reshape(n,800,2)**2).mean(axis=(1,2)))
mouth=np.convolve(np.clip(env*4.3,0,.9),[.09,.2,.42,.2,.09],'same')
mix=v+bed*(1-np.interp(np.arange(n*800)/800,np.arange(n),np.minimum(.54,mouth*1.25)))[:,None]
mix*=.8/np.max(abs(signal.resample_poly(mix,4,1,axis=0)))
for file,y in [('sfx',bed),('voice',v),('mix',mix)]:sora.save(file+'.wav',y)
dump(d/'mouth.json',mouth.tolist())
cues=[dict(c,frame=c['sample']//800) for c in json.loads((src/f'{index}-cues.json').read_text()) if c['sample']<n*800]
dump(out/'cues.json',dict(style=dict(id=16,credit='VOICEVOX:九州そら'),takes=sora.log,fx=cues))
print(name,n,len(cues),round(float(20*np.log10(abs(mix).max())),2))
