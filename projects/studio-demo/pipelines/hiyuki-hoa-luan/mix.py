"""Keep the approved Student 10 timing, layer quiet recorded transients from the project CC0 bank."""
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

root = Path('work/vfx-ref/hiyuki')
out = root/'hoa-luan'
rate, score = wavfile.read(root/'student10/Student10.wav')
sr, bank = wavfile.read('projects/studio-demo/content/audio/foley-bank.wav')
index = json.loads(Path('projects/studio-demo/content/audio/foley-index.json').read_text())
assert sr == rate == 48000 and score.shape[1] == 2 and bank.ndim == 1
count = 251*800
out.mkdir(exist_ok=True,parents=True)
score = score.astype(float)/32768
timings = json.loads((root/'student10/cues.json').read_text())

def take(name, origin, heavy):
    mix = score[origin*800:origin*800+count].copy()
    events = []
    if heavy:
        # Replay cuts in six frames late. Splice the initial push into the replay.
        w = np.clip((np.arange(8*800)-4000)/2400,0,1)[:,None]
        mix[:len(w)] = score[1537*800:1545*800]*(1-w)+mix[:len(w)]*w
    for cue in timings:
        f = cue['frame']-origin
        if 0<=f<251 and (not heavy or f>=6):
            events.append(dict(cue,frame=f,sample=cue['sample']-origin*800))
    if heavy:
        events.append(dict(frame=1,sample=800,type='wind-splice'))

    def layer(p, x, pan):
        p0,p1 = max(0,p),min(count,p+len(x))
        mix[p0:p1] += x[p0-p:p1-p,None]*np.sqrt([.5-pan*.5,.5+pan*.5])

    def add(f, key, gain, speed=100, pan=0):
        start, size, lead = index[key]
        p = f*800-round(lead*100/speed)
        x = resample_poly(bank[start:start+size].astype(float),100,speed)
        x *= gain / max(1,np.max(np.abs(x)))
        x[-480:] *= np.linspace(1,0,480)
        layer(p,x,pan)
        events.append(dict(frame=f,sample=p,type=key,gain=gain,pan=pan,speed=speed/100))

    air = .65 if heavy else 1.45
    hit = 1.28 if heavy else .63
    add(1,'jump',.16,139,-.12)
    add(3,'blade2',.21,115,-.18)
    add(6,'wind6',.19*air,116,-.23)
    add(15,'cloth1',.093,105,-.34)
    add(21,'boot1',.18,78,-.33)
    add(30,'buckle',.089,111,-.31)
    add(32,'jump',.23,109,-.29)
    for i,(f,pan) in enumerate([(34,-.32),(43,-.14),(52,.03),(61,.18)]):
        add(f,'wind'+str([3,1,8,7][i]),air*(.17+.02*i),130-11*i,pan)
        add(f+1,'edge'+str(i%3),.117,137-i*13,pan)
    add(66,'blade1',.22,87,.28)
    add(68,'punch0',.39*hit,69,.16)
    add(68,'edge2',.24,71,.24)
    add(69,'boot0',.16,84,.14)
    add(72,'rock2',.39*hit,67,.21)
    add(78,'punch1',.24*hit,58,.07)
    for i,f in enumerate([86,94,102,119]):
        add(f,'rock'+str(i),(.18-i*.031)*hit,99+i*8,[-.34,.66,-.17,.46][i])
    add(114,'cloth2',.1,78,.13)
    add(128,'foot2',.097,91)
    add(134,'blade0',.078,69)
    add(143,'boot0',.094,96)
    add(157,'foot3',.08,103)
    add(164,'boot3',.087,95)
    add(171,'buckle',.051,90)

    # Random, short, spatially scattered coal pops. Time in samples, no live audio.
    rng = np.random.default_rng(68)
    for a,b,n,gain in [(2,31,38,.032),(35,67,54,.026),(74,215,310,.076)]:
        events.append(dict(frame=a,sample=a*800,type='crackle',end=b,grains=n))
        for _ in range(n):
            u = rng.random()
            p = round((a+(b-a)*u)*800)
            t = np.arange(1200)/sr
            x = rng.standard_normal(len(t))*.34+np.sin(t*2*np.pi*rng.uniform(900,3900))
            x *= np.exp(-t*rng.uniform(150,800))*np.minimum(1,t*17000)
            layer(p,x*gain*(1-u)**.86,rng.uniform(-.67,.81))
    mix[:180] *= np.linspace(0,1,180)[:,None]
    mix[-4800:] *= np.linspace(1,0,4800)[:,None]
    mix *= .124/np.sqrt(np.mean(mix**2))
    mix = .9*np.tanh(mix)
    wavfile.write(out/f'Hoa-Luan-{name}.wav',48000,np.rint(mix*32767).astype('<i2'))
    print(name,'peak/RMS dB',20*np.log10([abs(mix).max(),np.mean(mix**2)**.5]))
    return sorted(events,key=lambda c:c['sample'])

(out/'cues.json').write_text(json.dumps(dict(A=take('A',1537,False),B=take('B',1782,True)),indent=2))
