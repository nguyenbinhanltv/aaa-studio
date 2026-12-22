"""Keep the approved Student 10 timing, layer quiet recorded transients from the project CC0 bank."""
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

root = Path('work/vfx-ref/hiyuki')
out = root/'loi-giang'
rate, score = wavfile.read(root/'student10/Student10.wav')
sr, bank = wavfile.read('projects/studio-demo/content/audio/foley-bank.wav')
index = json.loads(Path('projects/studio-demo/content/audio/foley-index.json').read_text())
assert sr == rate == 48000 and score.shape[1] == 2 and bank.ndim == 1
mix = score[2044*800:2460*800].astype(float)/32768
assert mix.shape == (416*800, 2)
events = []
for cue in json.loads((root/'student10/cues.json').read_text()):
    if 2044 <= cue['frame'] < 2460:
        events.append(dict(cue, frame=cue['frame']-2044, sample=cue['sample']-2044*800))

def add(f, key, gain, speed=100, pan=0):
    start, size, lead = index[key]
    p = f*800-round(lead*100/speed)
    x = resample_poly(bank[start:start+size].astype(float),100,speed)
    x *= gain / max(1,np.max(np.abs(x)))
    x[-480:] *= np.linspace(1,0,480)
    mix[p:p+len(x)] += x[:,None]*np.sqrt([.5-pan*.5,.5+pan*.5])
    events.append(dict(frame=f,sample=p,type=key,gain=gain,pan=pan,speed=speed/100))

add(14,'cloth0',.096,84,-.3)
add(28,'blade2',.135,114,-.3)
add(40,'boot2',.23,98,-.3)
add(45,'edge2',.22,94,-.28)
add(64,'cloth1',.11,78,-.28)
for i,f in enumerate([91,105,119,154,162]):
    add(f-1,'wind'+str([3,7,12,9,2][i]),.23,86+i*3,-.16+i*.08)
    add(f,'edge'+str(i%3),.17,108-i*5,-.12+i*.08)
add(94,'foot2',.18)
add(139,'foot1',.21,96)
add(162,'rock0',.24,93,.2)
add(183,'jump',.18,93)
add(193,'cloth2',.14,74)
add(215,'blade1',.17,135)
add(229,'wind8',.29,76,.13)
add(231,'edge1',.27,76,.15)
add(231,'boot3',.25,80)
add(238,'rock2',.39,65,.23)
add(244,'rock1',.19,94,-.21)
add(258,'rock3',.15,131,.45)
add(278,'wind5',.15,78)
add(281,'boot1',.12,102)
add(294,'boot2',.16,94)
add(302,'cloth0',.13,80)
add(318,'boot0',.14,106)
add(333,'buckle',.054,92)
mix *= .805 / abs(mix).max()
wavfile.write(out/'Loi-Giang.wav',48000,np.rint(mix*32767).astype('<i2'))
(out/'cues.json').write_text(json.dumps(sorted(events,key=lambda c:c['sample']),indent=2))
print(len(events),'sound layers')
