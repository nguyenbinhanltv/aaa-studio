"""Private A/B. One changed material per scene. No web requests or game writes."""
import hashlib
import json
import subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile
from pathlib import Path
from pack import root, pack

sr = 48000
raw = root/'private/katana'
out = root/'render/katana'
out.mkdir(exist_ok=True)
rate, bank = wavfile.read('projects/studio-demo/content/audio/foley-bank.wav')
index = json.loads(Path('projects/studio-demo/content/audio/foley-index.json').read_text())
assert rate == sr and len(index) == 53
manifest = json.loads((raw/'manifest.json').read_text(encoding='utf-8-sig'))
clips = {}
for item in manifest:
    key = item['name']
    path = raw/(key+'.mp3')
    assert hashlib.sha256(path.read_bytes()).hexdigest().upper() == item['sha256']
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path),
                                    '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'])
    # Decoded MP3 peaks exceed unity. Keep float through trimming and normalization.
    clips[key] = np.frombuffer(data, '<f4').astype(float)
assert set(clips) == {'draw', 'swing', 'clash', 'wood'}

# User-supplied Explore files. Assign by exact name, never directory order.
explore = root/'private/explore'
roles = {
    'WEAPSwrd-Fast_single_katana_s-Elevenlabs.wav': 'draw',
    'WHSH-Fast_samurai_dash_sl-Elevenlabs.wav': 'swing',
    'WEAPSwrd-A_single_perfect_swo-Elevenlabs.wav': 'clash',
    'FGHTImpt-Sword_stab_hitting_a-Elevenlabs.wav': 'wood',
}
user = {}
for row in json.loads((explore/'manifest.json').read_text(encoding='utf-8-sig')):
    name = row['name']
    role = roles[name]
    path = explore/name
    assert hashlib.sha256(path.read_bytes()).hexdigest().upper() == row['sha256']
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path),
                                    '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'])
    user[role] = np.frombuffer(data, '<f4').astype(float)
assert set(user) == set(clips)


def cc(key):
    start, size, _ = index[key]
    return bank[start:start+size].astype(float)/32768


def prepare(x, limit, hz):
    y = signal.sosfilt(signal.butter(2, hz, 'highpass', fs=sr, output='sos'), x[:round(limit*sr)])
    env = signal.fftconvolve(y*y, np.ones(96)/96, mode='same')
    y = y[max(0, np.flatnonzero(env > .008*env.max())[0]-72):]
    y[:48] *= np.linspace(0, 1, 48)
    fade = min(len(y)//3, 2304)
    y[-fade:] *= np.linspace(1, 0, fade)**2
    level = np.sqrt(signal.fftconvolve(y*y, np.ones(960)/960, mode='same').max())
    return y*min(.19/level, .74/max(abs(y)))


# The third-party clash contains three blows. Separate them before scheduling.
steel = [clips['clash'][start*48:end*48] for start, end in [(0, 640), (881, 1550), (1860, 2550)]]
layers = {
    'draw': ([cc('draw0'), cc('draw1')], [clips['draw']], .52, 170),
    'swing': ([cc('wind7'), cc('wind11')], [clips['swing']], .31, 145),
    'clash': ([cc('blade0'), cc('blade1'), cc('blade2')], steel, .54, 140),
    'wood': ([cc('punch0'), cc('punch1')], [clips['wood']], .38, 55),
}
for key, (control, trial, length, hz) in layers.items():
    layers[key] = [[prepare(x, length, hz) for x in group] for group in (control, trial)]
    duration = dict(draw=.49, swing=.5, clash=1.18, wood=.57)[key]
    layers[key].append([prepare(user[key], duration, hz)])

# Each pair has one short test and one contextual test. All non-target cues stay CC0.
specs = [
    ('draw', 'Nhát mở', 'Bật chốt và rút', 'So tiếng lưỡi rời vỏ với nhát chém nhanh sau chốt mở.', [.10, .87],
     [('draw', .18), ('draw', 1.12)]),
    ('draw', 'Nhát mở', 'Rút rồi chém', 'Nghe ranh giới giữa rút kiếm và vung.', [.08, 1.04],
     [('draw', .17), ('swing', .80), ('wood', .85), ('swing', 1.32), ('clash', 1.37)]),
    ('swing', 'Lướt kiếm', 'Hai hướng vung', 'Hai nhát đổi phía. Có nghe nhầm thành trúng đích?', [.09, .84],
     [('swing', .38), ('swing', 1.09)]),
    ('swing', 'Lướt kiếm', 'Nhịp cắt liên tiếp', 'Chỉ nhát cuối có thêm tiếng chạm.', [.35, 1.32],
     [('swing', .29), ('swing', .64), ('swing', 1.03), ('wood', 1.08)]),
    ('clash', 'Va thép', 'Ba lần đỡ', 'So đầu va và độ tắt của từng lưỡi.', [.13, 1.18],
     [('clash', .22), ('clash', .79), ('clash', 1.38)]),
    ('clash', 'Va thép', 'Gạt kiếm phản công', 'Nghe khoảng trống sau cú gạt thứ nhất.', [.23, 1.28],
     [('swing', .29), ('clash', .34), ('swing', .81), ('clash', .86), ('swing', 1.33), ('wood', 1.38)]),
    ('wood', 'Chạm đích', 'Lực chém', 'So tiếng thân đích với lớp cạnh thép giữ nguyên.', [.11, .82],
     [('wood', .23), ('wood', 1.15)]),
    ('wood', 'Chạm đích', 'Đòn kết', 'Cú chém vào đích sau khi gạt kiếm.', [.85, 1.82],
     [('draw', .11), ('swing', .64), ('clash', .69), ('swing', 1.14), ('wood', 1.19)]),
    ('all', 'Liên kích', 'Bốn nhịp katana', 'Mở kiếm, lướt, gạt thép rồi đâm. Đổi cả bốn lớp.', [.05, 2.58],
     [('draw', .16), ('swing', .75), ('clash', 1.16), ('wood', 1.83)]),
    ('all', 'Liên kích', 'Cắt và phản đòn', 'Liên kích nhanh. Kiểm đuôi thép có che đòn kết.', [.42, 1.86],
     [('draw', .14), ('clash', .50), ('swing', .85), ('wood', 1.02), ('clash', 1.32), ('wood', 1.68)]),
]
scenes = []
for i, (target, group, label, hint, bounds, events) in enumerate(specs):
    scene = 'katana'+str(i+1)
    scenes.append([scene, group, label, hint, 3, events])
    for v, version in enumerate(['cc0', 'samurai', 'explore']):
        mix = np.zeros((3*sr, 2))
        counts = dict.fromkeys(layers, 0)

        def put(wave, at, gain, pan=0, travel=0, anchor=0):
            start = round(at*sr)-anchor
            assert start >= 0 and start+len(wave) <= len(mix)
            pos = pan + travel*np.linspace(-.58, .58, len(wave))
            mix[start:start+len(wave)] += wave[:, None]*gain*np.sqrt(np.stack([1-pos, 1+pos], axis=1))

        for event, t in events:
            j = counts[event]
            counts[event] += 1
            changing = event == target or target == 'all'
            choices = layers[event][v if changing else 0]
            x = signal.resample_poly(choices[j % len(choices)], 100, [100, 114, 93][j % 3])
            side = 1 if j % 2 == 0 else -1
            if event == 'draw':
                put(prepare(cc('buckle'), .09, 550), t-.052, .24, -.25)
                put(x, t, .73, -.06, .32)
            elif event == 'swing':
                peak = np.argmax(signal.fftconvolve(x*x, np.ones(1440), mode='same'))
                put(prepare(cc('cloth0'), .24, 140), t-.12, .19, -.2*side)
                put(x, t, .65, 0, side, peak)
            elif event == 'clash':
                # The ringing Explore stroke crests about 90 ms into the cut.
                put(x, t, .72, side*.18, anchor=round(.075*sr) if changing and v==2 else 0)
                put(prepare(cc('tap1'), .12, 60), t+.004, .28)
            else:
                put(prepare(cc('edge1'), .18, 600), t, .21)
                put(x, t+.004, .78, side*.12, anchor=round(.064*sr) if changing and v==2 else 0)
        assert (all(counts.values()) if target=='all' else counts[target]) and np.isfinite(mix).all()
        (out/f'{scene}-{version}.pcm').write_bytes((mix*.62).astype('<f4').tobytes())

meta = dict(scenes=scenes, versions=['cc0', 'samurai', 'explore'], deck=dict(
    title='Katana · Nghe mù A/B', titles=['Kho CC0', 'Samurai', 'Explore của bạn'], pairs=[[1, 2], [0, 2], [0, 1]],
    baseline='CC0 Foley · katana study 02', codes=['draw', 'swing', 'clash', 'wood', 'all'],
    storage='studio-katana-explore-v2', exportName='katana-explore.json', section='other',
    credit='Thử riêng trên máy · Kho CC0, bộ Samurai và 4 WAV Explore của bạn từ elevenlabs.io · Cảnh 09 và 10 phối cả bộ.',
    excerpts=[row[4] for row in specs]))
(out/'scenes.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding='utf8')
pack(out, meta, root/'katana.html')
