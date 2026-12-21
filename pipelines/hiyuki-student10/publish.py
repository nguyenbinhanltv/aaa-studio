"""Package the offline player, study, frame data and both movies."""
import base64
import csv
import io
import json
from pathlib import Path
import shutil
import wave
import zipfile

import numpy as np
from PIL import Image, ImageDraw

out = Path('work/vfx-ref/hiyuki/student10')
here = Path(__file__).parent
clips = json.loads((here/'chapters.json').read_text('utf8'))
assert [i for c in clips for i in range(c['first'],c['last']+1)] == list(range(2873))
assert all(c['beats'][0][0]==c['first'] and c['beats'][-1][0]<=c['last'] and
           c['beats']==sorted(c['beats']) for c in clips)
with wave.open(str(out/'Student10.wav')) as wav:
    assert wav.getparams()[:4] == (2,2,48000,2873*800)
    samples = np.frombuffer(wav.readframes(wav.getnframes()),'<i2').astype(float).reshape(-1,800,2)/32768
rms = 10*np.log10(np.maximum(1e-12,(samples**2).mean(axis=(1,2))))
with (out/'frames.csv').open() as fp:
    data = [[round(float(row['light_pct']),3),round(float(row['white_pct']),3),round(rms[i],2)]
            for i,row in enumerate(csv.DictReader(fp))]
assert len(data)==2873
rgb = np.memmap(out/'frames.rgb','u1','r').reshape(-1,216,384,3)
thumbs = []
strip = Image.new('RGB',(384*4,240*8),'#10131b')
pen = ImageDraw.Draw(strip)
marks = [[87,144,195,290],[514,558,684,697],[879,882,988,1047],[1188,1225,1320,1378],
         [1545,1574,1605,1616],[1790,1819,1850,1861],[2135,2205,2249,2282],[2546,2668,2727,2749]]
for i,frames in enumerate(marks):
    for j,f in enumerate(frames):
        strip.paste(Image.fromarray(rgb[f]),(j*384,i*240))
        pen.text((j*384+8,i*240+217),f'{i+1:02}    /    F{f:04}    /    {f/60:.3f} s',
                 fill='#'+clips[i]['color'],font_size=15)
    b = io.BytesIO()
    Image.fromarray(rgb[[195,685,988,1378,1574,1861,2249,2668][i]]).resize((256,144)).save(b,'JPEG',quality=88)
    thumbs.append(base64.b64encode(b.getvalue()).decode())
strip.save(out/'keyframes.jpg',quality=94)
points = {}
if (out/'pose.json').exists():
    rows = json.loads((out/'pose.json').read_text())
    for f,p in enumerate(rows):
        if not p:
            continue
        valid = {i:[round(x*1280),round(y*720)] for i,(x,y,v) in enumerate(p) if 11<=i<=28 and
                 0<x<1 and 0<y<1 and v>=(.55 if i in (11,12,23,24) else .6)}
        if all(i in valid for i in (11,12,15,16,23,24,27,28)):
            points[f] = valid
html = (here/'viewer.html').read_text('utf8')
payload = dict(chapters=clips,data=data,points=points,thumbs=thumbs)
(out/'Student10.html').write_text(html.replace('/*DATA*/{}', json.dumps(payload,separators=(',',':'))),'utf8')
shutil.copyfile(here/'chapters.json',out/'chapters.json')
shutil.copyfile('docs/production/character/hiyuki/student10-study.md',out/'study.md')
files = ['Student10.html','Student10-SFX.mp4','reference.mp4','Student10.wav','cues.json',
         'frames.csv','chapters.json','study.md','keyframes.jpg']
with zipfile.ZipFile(out/'Student10.zip','w',zipfile.ZIP_DEFLATED,compresslevel=1) as z:
    for file in files:
        z.write(out/file,file)
with zipfile.ZipFile(out/'Student10.zip') as z:
    assert z.testzip() is None
print(len(points),'estimated poses,',sum(len(c['beats']) for c in clips),'markers')
