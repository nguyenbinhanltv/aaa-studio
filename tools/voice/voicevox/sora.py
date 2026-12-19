"""Rebuild the six Studio battle lines with VOICEVOX:九州そら (ノーマル, 16)."""
from pathlib import Path
import json
import urllib.parse
import urllib.request
import numpy as np
from scipy import signal
from scipy.io import wavfile

out = Path('work/voice/hiyuki/sora')
out.mkdir(parents=True, exist_ok=True)
rate = 48000
takes = []
log = []

def post(route, query, data=None):
    url = 'http://127.0.0.1:50021/' + route + '?' + urllib.parse.urlencode(query)
    request = urllib.request.Request(url, json.dumps(data).encode() if data else b'',
                                     headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=120) as r:
        return r.read()

def trim_take(mono,first,last):
    mono[:first] = 0
    mono[last:] = 0
    mono[first:first+72] *= np.linspace(0,1,72)
    mono[last-160:last] *= np.linspace(1,0,160)
    mono = np.tanh(mono * (.26/np.std(mono[first:last])))
    mono = mono/np.max(np.abs(mono))
    return mono

def cached_take(meta):
    """Reuse the reviewed take without requesting a new voice or changing its timing."""
    r, raw = wavfile.read(out/(meta['name']+'.wav'))
    assert r == 24000 and raw.ndim == 1
    mono = signal.sosfilt(signal.butter(2, 85, 'highpass', fs=r, output='sos'), raw.astype(float)/32768)
    a, b = meta['first'], meta['last']
    return signal.resample_poly(trim_take(mono,a,b)[a:b], 2, 1)

def take(name, text, frame, through, fps):
    query = json.loads(post('audio_query', dict(speaker=16, text=text)))
    query.update(speedScale=1.19, pitchScale=-.042, intonationScale=.87,
                 prePhonemeLength=.09, postPhonemeLength=.16)
    for phrase in query['accent_phrases']:
        if phrase.get('pause_mora'):
            phrase['pause_mora']['vowel_length'] = .18
    path = out/(name+'.wav')
    path.write_bytes(post('synthesis', dict(speaker=16), query))
    r, y = wavfile.read(path)
    assert r == 24000 and y.ndim == 1
    mono = signal.sosfilt(signal.butter(2, 85, 'highpass', fs=r, output='sos'), y.astype(float)/32768)
    # Ignore the quiet model noise at either end, keeping the consonant onset.
    rms = np.sqrt(np.convolve(mono**2, np.ones(120)/120, mode='same'))
    voiced = np.flatnonzero(rms > .006)
    first, last = max(0, voiced[0]-120), min(len(y), voiced[-1]+240)
    assert (last-first)/r <= (through+1-frame)/fps, name
    mono = trim_take(mono,first,last)
    meta = dict(name=name, text=text, speaker=16, attribution='VOICEVOX:九州そら',
                fps=fps, frame=frame, through=through, first=int(first), last=int(last), query=query)
    log.append(meta)
    print(name, first, last, len(y), 'end frame', round(frame+(last-first)/r*fps,2),flush=True)
    if name=='freeze':
        wavfile.write(out/'sora-freeze.wav',r,np.round(.96*mono*32767).astype(np.int16))
    clean = signal.resample_poly(mono[first:last],2,1)
    takes.extend([clean*.72,np.zeros(18000)])
    return clean

def save(name,data):
    assert np.max(abs(data))<1 and np.isfinite(data).all()
    wavfile.write(out/name,rate,np.round(data*32767).astype(np.int16))

if __name__ == "__main__":
    take('freeze','凍れ。',128,154,30)
    for kit in ['unity','jade']:
        folder=Path('work/hiyuki-twin')/kit
        r, bed=wavfile.read(folder/'audio/sfx.wav')
        assert r==rate and len(bed)%800==0
        frames=len(bed)//800
        voice=np.zeros(bed.shape)
        for line in json.loads((folder/'voice.json').read_text(encoding='utf8'))['takes']:
            mono=.52*take(line['line'],line['text'],line['frame'],line['through'],60)
            for delay,gain in [(0,1),(.054,.083),(.098,.06),(.151,.046),(.216,.029)]:
                i=line['frame']*800+int(rate*delay)
                voice[i:i+len(mono)]+=mono[:len(bed)-i,None]*gain
        env=np.sqrt(np.mean(voice.reshape(frames,800,2)**2,axis=(1,2)))
        env=np.convolve(np.clip(env*3.9,0,.82),[.12,.2,.36,.2,.12],mode='same')
        (out/(kit+'-mouth.json')).write_text(json.dumps(env.tolist()))
        duck=1-np.interp(np.arange(len(bed))/800,np.arange(frames),np.clip(env*1.3,0,.55))
        mixed=voice+bed.astype(float)/32767*duck[:,None]
        save(kit+'.wav',mixed*min(1,.82/np.max(abs(mixed))))
    save('HIYUKI-Sora.wav',np.concatenate(takes))
    (out/'cues.json').write_text(json.dumps(log,indent=2,ensure_ascii=False),encoding='utf8')
