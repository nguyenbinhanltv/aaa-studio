"""Inspect every source/render pair on the source clock, keeping the reference out of the export."""
import sys, csv, base64, json
from pathlib import Path
import cv2 as cv
import numpy as np

cv.setNumThreads(2)
kit=sys.argv[1]
d=Path('work/hiyuki-twin')/kit
src=cv.VideoCapture(str(Path('work/hiyuki-katana-study')/(kit+'.mp4')))
out=cv.VideoCapture(str(d/'profile.mp4'))
cfg=json.loads((d/'clock.json').read_text(encoding='utf8'))
start,count=cfg['source'],cfg['length']
assert int(out.get(7))==count and src.get(5)==out.get(5)==60
src.set(1,start)
arc=np.array(json.loads((d/'arc.json').read_text()))
prev=[None,None]
pairs=[]
rows=[]
for f in range(count):
    row=[start+f,f]
    for i,cap in enumerate((src,out)):
        ok,image=cap.read()
        assert ok and round(cap.get(1))==1+f+(0 if i else start)
        if not i:
            pairs.append(base64.b64encode(cv.imencode('.jpg',image,[cv.IMWRITE_JPEG_QUALITY,88])[1]).decode())
        small=cv.resize(image,(240,135),interpolation=cv.INTER_AREA)
        b,g,r=cv.split(small.astype(np.int16))
        light=(g>190)|(r>205)|(b>205)
        y,x=np.nonzero(light)
        tint=((r>145)&(r>g+38)) if kit=='unity' else ((g>120)&(g>r+25))
        delta=round(float(cv.absdiff(small,prev[i]).mean()),3) if f else 0
        row += [int(light.sum()),int(tint.sum()),delta]+([round(x.mean(),2),round(y.mean(),2)] if len(x) else [-1,-1])
        prev[i]=small
    row.extend(arc[f].flatten().round(5))
    rows.append(row)
(d/'review.json').write_text(json.dumps(pairs),encoding='utf8')
with (d/'frames.csv').open('w',newline='') as file:
    w=csv.writer(file)
    w.writerow(['source','local']+[prefix+'_'+s for prefix in ['ref','render'] for s in ['bright','color','motion','cx','cy']]+[p+s for p in ['grip_','tip_'] for s in 'xyz'])
    w.writerows(rows)
res=[]
for a,b in cfg['windows']:
    run=rows[a-start:b-start]
    ref=max(run,key=lambda r:r[2])
    test=max(run,key=lambda r:r[7])
    res.append([a,b-1,ref[0],test[0],test[0]-ref[0],ref[2],test[7],int(test[10]-ref[5]),int(test[11]-ref[6])])
print('First, last, ref, render, delta, ref area, render area, dx, dy (240x135)')
for line in res:print(*line)
with (d/'peaks.csv').open('w',newline='') as file:
    w=csv.writer(file)
    w.writerow(['first','last','ref','render','delta','ref_pixels','render_pixels','dx','dy'])
    w.writerows(res)
