"""Build the distributed mono PCM bank from the CC0 downloads listed in LICENSES/foley.md."""
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

root = Path('work/hybrid/raw')
dest = Path('projects/studio-demo/content/audio')
sr = 48000
sources = {
    'impact-sounds.zip': '029d734af1582474', 'rpg-audio.zip': '6dbeaf8544da958d',
    'swishes.zip': '7980215241b739a7', 'weapons-apparel.zip': '81cc6317f21b68f8',
    'IceShatters_0.zip': 'b84ea396fac1af18', 'machete_vs_spatula_4.wav': 'c9c7c0faa46ac03a',
    'machete_vs_spatula_9.wav': 'cf3a423aaa47e034', 'machete_vs_spatula_14.wav': '03a13079a6d90cf6',
}
for name, digest in sources.items():
    assert hashlib.sha256((root/name).read_bytes()).hexdigest().startswith(digest), name

def read(pack, file):
    if pack:
        with zipfile.ZipFile(root/pack) as z:
            data = z.read(file)
    else:
        data = (root/file).read_bytes()
    raw = subprocess.check_output(['ffmpeg','-v','error','-i','pipe:0','-ac','1','-ar',str(sr),
                                   '-f','f32le','pipe:1'],input=data)
    return np.frombuffer(raw,'<f4').astype(float)

bank = []
regions = {}
offset = 0

def add(name, pack, file, duration, wind=False):
    global offset
    x = read(pack, file)
    x = signal.sosfilt(signal.butter(2, 58 if wind else 40, fs=sr, btype='highpass', output='sos'), x)
    def env(a, n):
        return np.sqrt(np.maximum(0,signal.fftconvolve(a*a,np.ones(n)/n,mode='same')))
    level = env(x,144)
    start = max(0,int(np.flatnonzero(level>level.max()*(.045 if wind else .10))[0])-(480 if wind else 96))
    x = x[start:start+round(duration*sr)]
    assert len(x)>1500 and np.isfinite(x).all(), name
    x[:64] *= np.linspace(0,1,64)
    tail = min(len(x)//4,1920)
    x[-tail:] *= np.cos(np.linspace(0,np.pi/2,tail))**2
    rms = env(x,1920)
    x *= min(.16/rms.max(),.92/np.max(abs(x)))
    # The wind apex aligns with the blade. Other sounds use the trimmed leading edge.
    regions[name] = [offset,len(x),int(rms.argmax()) if wind else 0]
    print(name, 'length, apex (ms)', round(len(x)/48),round(rms.argmax()/48),
          'level (dB)',round(20*np.log10(env(x,1920).max()),1))
    bank.append(x)
    offset += len(x)

for i in range(1,14):
    add(f'wind{i}', 'swishes.zip', f'swishes/swish-{i}.wav', .48, True)
for j,i in enumerate([1,5,12,21]):
    add(f'blade{j}', 'weapons-apparel.zip', f'sfx/sword-knife-clash-{i:02d}.wav', 1.14)
for j,i in enumerate([4,9,14]):
    add(f'edge{j}', None, f'machete_vs_spatula_{i}.wav', .72)
for j,i in enumerate(['','2','33','4','5']):
    add(f'ice{j}','IceShatters_0.zip', f'IceShatters/LedasLuzta{i}.ogg',1.05)
for j in range(4):
    add(f'boot{j}','weapons-apparel.zip', f'sfx/boots-leather-step-{j+1:02d}.wav',.34)
    for key,source,d in [('foot','footstep_concrete',.28), ('punch','impactPunch_heavy',.4),
                         ('tap','impactPunch_medium',.29), ('rock','impactMining',.64)]:
        add(key+str(j),'impact-sounds.zip',f'Audio/{source}_{j:03d}.ogg',d)
for i in range(1,4):
    for key,source,d in [('cloth','cloth',.41),('draw','drawKnife',.57)]:
        add(key+str(i-1),'rpg-audio.zip',f'Audio/{source}{i}.ogg',d)
add('jump','weapons-apparel.zip','sfx/boots-leather-jump-02.wav',.43)
add('buckle','weapons-apparel.zip','sfx/belt-buckle-02.wav',.37)
wavfile.write(dest/'foley-bank.wav',sr,np.round(np.concatenate(bank)*32767).astype('<i2'))
(dest/'foley-index.json').write_text(json.dumps(regions,separators=(',',':'))+'\n',encoding='utf8')
print(len(regions),'samples,',offset/sr,'seconds')
