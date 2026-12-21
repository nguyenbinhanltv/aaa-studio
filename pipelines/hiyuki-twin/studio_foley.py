"""Offline Studio Foley. Keep the reviewed Sora voice and motion untouched."""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

audio = Path('packages/audio')
sr, bank = wavfile.read(audio/'foley-bank.wav')
assert sr == 48000
index = json.loads((audio/'foley-index.json').read_text())

def layer(bed, events):
    recorded = np.zeros_like(bed)
    mask = np.zeros(len(bed))
    def put(key, time, gain, rate=1, pan=0, travel=0):
        offset, size, apex = index[key]
        sample = bank[offset:offset+size].astype(float)/32768
        # Bandlimited transposition for the offline render.
        y = resample_poly(sample, 100, round(rate*100))
        start = round(time - apex/rate)
        if start < 0:
            y = y[-start:]
            start = 0
        y = y[:len(bed)-start]
        if not len(y): return
        p = np.clip(pan+travel*np.linspace(-.47,.47,len(y)), -.88,.88)
        recorded[start:start+len(y)] += np.column_stack([y*np.sqrt(1-p),y*np.sqrt(1+p)])*gain
        # Leave room only where a real strike or sweep replaces a synthetic accent.
        a,b = max(0,start-720),min(len(bed),start+min(len(y),11040)+2880)
        mask[a:b] = np.maximum(mask[a:b],np.interp(np.arange(a,b),[a,start,b-2880,b],[0,1,1,0]))

    for k,event in enumerate(events):
        t = event.get('sample',event['frame']*800)
        tag = event['type']
        p = event.get('pan',0)
        side = 1 if k%2 else -1
        gain = event.get('gain',.65)**.5
        if tag in ('air','rush','slash','spin','lift'):
            peak = t+int(.47*sr*event.get('seconds',0))
            put('wind'+str(1+k%9),peak,gain,.9,p,side)
            put('wind'+str(10+k%4),peak+290,gain*.7,1.09,p,side)
            put('cloth'+str(k%3),t,.21,.91,p)
        if tag in ('steel','slash','draw','snap'):
            put('blade'+str(k%3),t,gain*.59,.59+.07*(k%3),p)
            put('edge'+str(1+k%2),t+160,.33,.68,p)
            if tag=='draw': put('draw0',t,.57,.79,p)
        if tag in ('thud','hit','break','rubble'):
            put('punch'+str(k%4),t,gain,.94,p)
            put('tap'+str((k+1)%4),t+190,gain*.91,1.05,p)
        if tag in ('break','rubble','glass','gem'):
            put('ice'+str(k%3),t,gain*.72,.71+k%3*.09,p)
            if tag in ('break','rubble'): put('ice4',t+920,.46,.76,-.34)
        if tag=='dust':
            put('cloth'+str(k%3),t,.46,.88,p)
            if event.get('name') in ('heel','brake','turn'): put('boot2',t,.7)
    assert np.max(abs(recorded))>.1
    hybrid = bed*(1-.64*mask[:,None])+recorded
    # Match integrated effect energy before the existing speech ducking.
    return hybrid * min(1.45,np.sqrt(np.sum(bed**2)/np.sum(hybrid**2)))

def encode(kit, path):
    dest=Path('projects/studio-demo/content/characters/hiyuki-twin')/(kit+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(path),'-metadata','artist=VOICEVOX:九州そら',
                    '-c:a','libmp3lame','-q:a','0',str(dest)],check=True)

if __name__=='__main__':
    for kit in sys.argv[1:]:
        assert kit in ('star','violet','moon')
        root = Path('work/hiyuki-twin')/kit
        folder = root/'audio'
        target = Path('work/audio-plan/studio')/kit
        target.mkdir(parents=True,exist_ok=True)
        def read(name):
            rate, x = wavfile.read(folder/(name+'.wav'))
            assert rate==sr and x.shape[1]==2
            return x.astype(float)/32768
        events = json.loads((folder/'cues.json').read_text(encoding='utf8'))['fx']
        voice = read('voice')
        mouth = np.array(json.loads((root/'mouth.json').read_text()))
        assert len(mouth)*800==len(voice)
        duck = 1-np.interp(np.arange(len(voice))/800,np.arange(len(mouth)),np.minimum(.54,mouth*1.25))
        bed = layer(read('sfx'),events)
        mix = voice + bed*duck[:,None]
        mix *= .76/np.max(np.abs(resample_poly(mix,4,1,axis=0)))
        for name,x in [('sfx',bed),('mix',mix)]:
            assert np.isfinite(x).all()
            wavfile.write(target/(name+'.wav'),sr,(x/max(1,np.max(abs(x)))*32767).round().astype('<i2'))
        encode(kit,target/'mix.wav')
        print(kit,len(events),len(mouth))
