"""Level-match the lab scenes, verify the final bytes and build a private offline page."""
import base64
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import subprocess
import numpy as np
from scipy.io import wavfile

root = Path('work/sfx-pilot')


def meter(x):
    repeats = max(1, round(9*48000/len(x)))
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', '48000', '-ac', '2',
                        '-i', '-', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'],
                       input=x.astype('<f4').tobytes()*repeats, stderr=subprocess.PIPE, check=True)
    s = p.stderr.decode(errors='replace').split('Summary:')[-1]
    return [float(re.search(k+r':\s+(-?[\d.]+)', s)[1]) for k in ('I', 'Peak')]


def scene(info, out, versions):
    key, group, name, hint, seconds, events = info
    signals = [np.fromfile(out/f'{key}-{v}.pcm', '<f4').reshape(-1, 2).astype(float)
               if v not in ('pilot1', 'pilot2') else
               np.fromfile(out.parent/f"{key}-{'a' if v == 'pilot1' else 'b'}.pcm", '<f4').reshape(-1, 2).astype(float)
               for v in versions]
    assert all(len(x) == round(seconds*48000) and np.isfinite(x).all() for x in signals)
    levels = [meter(x) for x in signals]
    assert all(lu > -65 and pk <= -1 for lu, pk in levels), levels
    target = min(-20, min(lu-pk-1.5 for lu, pk in levels))
    rows = []
    audio = []
    matched = []
    for v, x, (lu, pk) in zip(versions, signals, levels):
        gain = target-lu
        y = x*10**(gain/20)
        assert np.max(abs(y)) < 1
        pcm = np.rint(y*32767).astype('<i2')
        matched.append(pcm.astype(float)/32768)
        true_lu, true_pk = meter(matched[-1])
        assert true_pk <= -1 and abs(true_lu-target) <= .3, (key, v, true_lu, target)
        rows.append(dict(version=v, raw_lufs=lu, raw_dbtp=pk, trim_db=round(gain, 2),
                         lufs=true_lu, dbtp=true_pk))
        buf = BytesIO()
        wavfile.write(buf, 48000, pcm)
        audio.append(base64.b64encode(buf.getvalue()).decode())
    assert np.ptp([row['lufs'] for row in rows]) <= .5
    for i, x in enumerate(matched):
        for y in matched[:i]:
            assert np.max(abs(y-x)) > .005, (key, i, 'indistinguishable PCM')
    print(key, target, max(r['dbtp'] for r in rows))
    return dict(key=key, group=group, name=name, hint=hint, seconds=seconds, audio=audio, target=target), rows


def pack(out, meta, destination):
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(lambda info: scene(info, out, meta['versions']), meta['scenes']))
    metrics = {s['key']: rows for s, rows in results}
    (out/'metrics.json').write_text(json.dumps(metrics, indent=2))
    template = Path(__file__).with_name('listening.html')
    html = template.read_text(encoding='utf8')
    assert html.count('/*SCENES*/[]') == 1
    data = json.dumps([s for s, _ in results], ensure_ascii=False, separators=(',', ':'))
    html = html.replace('/*DECK*/null', json.dumps(meta.get('deck'), ensure_ascii=False))
    destination.write_text(html.replace('/*SCENES*/[]', data), encoding='utf8')


if __name__ == '__main__':
    render = root/'render'
    original = json.loads((render/'scenes.json').read_text(encoding='utf8'))
    if '--library' in sys.argv:
        render /= 'library'
        meta = json.loads((render/'scenes.json').read_text(encoding='utf8'))
        assert meta == original, 'Scene or event mismatch'
        meta['versions'] += ['pilot1', 'pilot2']
        meta['deck'] = dict(
            section='library', title='Thư viện miễn phí · A/B',
            titles=['Hiện tại', 'CC0 chỉnh lại', 'Thư viện 1', 'Thư viện 2', 'Đã sinh 1', 'Đã sinh 2'],
            pairs=[[2, 3]]+[[v, lib] for v in (0, 1, 4, 5) for lib in (2, 3)],
            storage='studio-sfx-library-v1', exportName='studio-sfx-library.json',
            codes=['R1', 'X1', 'P1', 'H1'], baseline=meta['baseline'],
            credit='Thử riêng · Mẫu có sẵn từ elevenlabs.io và hai bản đã sinh vòng đầu · Thoại VOICEVOX:九州そら')
        pack(render, meta, root/'library.html')
    else:
        pack(render, original, root/'index.html')
