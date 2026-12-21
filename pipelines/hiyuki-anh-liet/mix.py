"""Keep the approved Student 10 timing, layer quiet recorded transients from the project CC0 bank."""
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

root = Path('work/vfx-ref/hiyuki')
out = root/'anh-liet'
rate, score = wavfile.read(root/'student10/Student10.wav')
sr, bank = wavfile.read('projects/studio-demo/content/audio/foley-bank.wav')
index = json.loads(Path('projects/studio-demo/content/audio/foley-index.json').read_text())
assert sr == rate == 48000 and score.shape[1] == 2 and bank.ndim == 1
mix = score[:451*800].astype(float)/32768
assert mix.shape == (451*800, 2)
events = []
for cue in json.loads((root/'student10/cues.json').read_text()):
    if cue['frame'] < 451:
        events.append(cue)

def add(f, key, gain, speed=100, pan=0):
    start, size, lead = index[key]
    p = f*800-round(lead*100/speed)
    x = resample_poly(bank[start:start+size].astype(float),100,speed)
    x *= gain / max(1,np.max(np.abs(x)))
    x[-480:] *= np.linspace(1,0,480)
    mix[p:p+len(x)] += x[:,None]*np.sqrt([.5-pan*.5,.5+pan*.5])
    events.append(dict(frame=f,sample=p,type=key,gain=gain,pan=pan,speed=speed/100))

add(17,'cloth1',.041,79,-.14)
add(68,'cloth2',.124,87,-.14)
add(81,'boot0',.14,93,-.15)
add(87,'edge2',.096,66,-.17)
add(96,'wind3',.16,58,-.13)
add(110,'blade2',.137,127,-.11)
add(126,'cloth0',.116,88,-.14)
add(135,'wind7',.29,112,-.13)
add(137,'edge0',.19,133,-.03)
add(144,'punch1',.26,107,.51)
add(146,'blade0',.16,123,.53)
add(165,'draw1',.18,89,-.16)
add(174,'buckle',.085,96,-.13)
add(180,'jump',.21,153,-.19)
add(184,'wind6',.29,64,.17)
add(189,'wind1',.19,78,.32)
for i,f in enumerate([195,204,212,221,231,240]):
    pan=[-.19,.22,.38,-.32,.43,-.29][i]
    add(f-1,'wind'+str([9,3,1,12,13,7][i]),.19,116+i,pan)
    add(f,'edge'+str(i%3),.226,[128,113,136,102,142,93][i],pan)
    add(f,'punch'+str(i%4),.12+i*.017,132-i*4,.07)
add(248,'blade3',.213,121)
add(254,'wind4',.125,91)
add(257,'edge1',.103,80)
add(283,'wind8',.23,102)
add(288,'boot3',.31,81)
add(288,'punch0',.42,72)
add(289,'edge0',.29,58)
add(290,'rock1',.45,59,.12)
add(295,'ice3',.23,68,-.26)
add(301,'rock0',.24,113,.35)
add(320,'ice1',.14,123,.61)
add(330,'rock3',.16,127,-.62)
add(339,'cloth1',.114,87)
add(342,'boot0',.105,105)
add(354,'boot1',.129,88)
add(377,'foot2',.084,91)
add(383,'boot3',.1,100)
add(388,'buckle',.06,85)
mix *= .814 / abs(mix).max()
wavfile.write(out/'Anh-Liet.wav',48000,np.rint(mix*32767).astype('<i2'))
(out/'cues.json').write_text(json.dumps(sorted(events,key=lambda c:c['sample']),indent=2))
print(len(events),'layers')
