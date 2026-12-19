"""Frame-aligned inspection only. Do not include any frame from the reference in the kit."""
from pathlib import Path
import base64
import csv
import json
import cv2 as cv
import numpy as np

folder=Path('work/hiyuki-water/r1')
src,render=[cv.VideoCapture(str(folder/name)) for name in ('original.mp4','profile.mp4')]
for stream in (src,render):
    assert stream.get(cv.CAP_PROP_FPS)==60
poses=json.loads((folder/'metrics.json').read_text())
thumbs=[]
prev=[None,None]
rows=[]
for f in range(1080):
    row=[f]
    for i,stream in enumerate((src,render)):
        ok,image=stream.read()
        assert ok and int(stream.get(cv.CAP_PROP_POS_FRAMES))==f+1
        small=cv.resize(image,(288,162),interpolation=cv.INTER_AREA).astype(np.float32)
        if not i:
            thumb=cv.resize(image,(832,468),interpolation=cv.INTER_AREA)
            thumbs.append(base64.b64encode(cv.imencode('.jpg',thumb,[cv.IMWRITE_JPEG_QUALITY,90])[1]).decode())
        delta=0 if prev[i] is None else np.abs(small-prev[i]).mean()
        prev[i]=small
        row.extend([round(float(delta),4),int((small[:,:,1]>173).sum())])
    assert poses[f][0]==f
    row.extend([round(poses[f][1],4),round(poses[f][3],4)])
    rows.append(row)
with (folder/'frames.csv').open('w',newline='') as output:
    writer=csv.writer(output)
    writer.writerow(['frame','source_delta','source_bright','render_delta','render_bright','hip_y','tip_y'])
    writer.writerows(rows)
(folder/'review.json').write_text(json.dumps(thumbs))
for a,b in [(94,170),(295,325),(336,381),(510,543),(546,570),(596,628),(653,715)]:
    print(a,b,'light peaks',*[a+np.argmax(np.array(rows[a:b])[:,k]) for k in (2,4)])
