"""Prepare local one-shots and the Hồng Tinh A/B from already generated files."""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

root = Path('work/sfx-pilot')
raw = root / 'private'
out = root / 'render'
library = '--library' in sys.argv
if library:
    raw /= 'library'
    out /= 'library'
out.mkdir(exist_ok=True)
sr = 48000
# Window around the chosen attack, in ms. Exclude pre-roll and secondary hits.
regions = {
    'R1a': (156, 287), 'R1b': (278, 409),
    'X1a': (0, 45), 'X1b': (0, 43),
    'H1a': (325, 675), 'H1b': (431, 760),
    'P1a': (0, 278), 'P1b': (0, 255),
}
if library:
    regions = {
        'R1a': (784, 919), 'R1b': (306, 441),
        'X1a': (0, 45), 'X1b': (0, 45),
        'H1a': (0, 350), 'H1b': (0, 350),
        'P1a': (915, 1195), 'P1b': (134, 414),
    }


def ff(*args, data=None):
    return subprocess.check_output(['ffmpeg', '-v', 'error', *args], input=data)


def shape(x, hz):
    x = signal.sosfilt(signal.butter(2, hz, 'highpass', fs=sr, output='sos'), x)
    env = signal.fftconvolve(x*x, np.ones(96)/96, mode='same')
    start = max(0, np.flatnonzero(env > env.max() * .012)[0] - 72)
    x = x[start:]
    x[:32] *= np.linspace(0, 1, 32)
    fade = min(1440, len(x)//4)
    x[-fade:] *= np.linspace(1, 0, fade)**2
    level = np.sqrt(signal.fftconvolve(x*x, np.ones(960)/960, mode='same').max())
    x *= min(.21/level, .94/np.max(abs(x)))
    assert np.isfinite(x).all() and np.std(x) > .01
    return x, int(start)


cuts = {}
log = []
manifest = json.loads((raw/'manifest.json').read_text(encoding='utf-8-sig'))
assert {r['name'] for r in manifest} == set(regions)
for row in manifest:
    key = row['name']
    file = raw/(key+'.audio')
    if library:
        assert hashlib.sha256(file.read_bytes()).hexdigest().upper() == row['sha256']
    full = np.frombuffer(ff('-i', str(file), '-ar', '48000', '-ac', '1', '-f', 'f32le', '-'), '<f4')
    lo, hi = regions[key]
    assert hi*48 <= len(full)
    x, shift = shape(full[lo*48:hi*48].astype(float), {'R': 220, 'H': 85, 'P': 46, 'X': 1350}[key[0]])
    cuts[key] = x
    x.astype('<f4').tofile(out/(key+'.f32'))
    log.append(dict(key=key, start=lo*48+shift, samples=len(x), peak_ms=round(np.argmax(abs(x))/48, 2),
                    sha256=hashlib.sha256(file.read_bytes()).hexdigest()))
assert len({r['sha256'] for r in log}) == len(cuts)
(out/'cuts.json').write_text(json.dumps(log, indent=2))
print([(r['key'], r['peak_ms']) for r in log])

# The cached 48 kHz pre-encode mix has a speech-free window at the wall burst.
# Re-encode every version identically and check the control against the shipped MP3.
cache = Path('work/audio-plan/studio/unity')
rate, original = wavfile.read(cache/'mix.wav')
vr, voice = wavfile.read(cache/'voice.wav')
assert rate == vr == sr and original.shape == voice.shape == (425*800, 2)
t = 212*800
n = 16800
assert not voice[t:t+n].any()
idx = json.loads(Path('projects/studio-demo/content/audio/foley-index.json').read_text())
_, bank = wavfile.read('projects/studio-demo/content/audio/foley-bank.wav')
offset, size, _ = idx['ice0']
ice, _ = shape(bank[offset:offset+size].astype(float)/32768, 85)
for version in ('base', 'free', 'a', 'b'):
    mix = original.astype(float)/32768
    if version != 'base':
        layer = ice if version == 'free' else cuts['H1'+version]
        # Make room for one distinct split without changing the core strike or voice.
        u = np.arange(n)/sr
        mask = np.minimum(1, u/.003)*np.clip((.35-u)/.18, 0, 1)
        window = mix[t:t+n]
        window *= 1-.48*mask[:, None]
        window[:min(n, len(layer))] += layer[:n, None]*mask[:len(layer), None]*[.35, .30]
    assert np.max(abs(mix)) < 1
    mp3 = out/('unity-'+version+'.mp3')
    ff('-y', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', '-', '-c:a', 'libmp3lame',
       '-q:a', '0', str(mp3), data=np.rint(mix*32768).astype('<i2').tobytes())
    decoded = ff('-i', str(mp3), '-f', 'f32le', '-')
    assert len(decoded) == len(original)*8
    if version == 'base':
        assert decoded == ff('-i', 'projects/studio-demo/content/characters/hiyuki-twin/unity.mp3', '-f', 'f32le', '-'), 'Stale Studio cache'
    (out/('unity-'+version+'.pcm')).write_bytes(decoded)
