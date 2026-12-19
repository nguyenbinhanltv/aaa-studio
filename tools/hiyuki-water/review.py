"""Frame-aligned inspection only. Do not include any frame from the reference in the kit."""
from pathlib import Path
import base64
import csv
import json
import cv2 as cv
import numpy as np

folder=Path('work/hiyuki-water/r2')
src,render=[cv.VideoCapture(str(folder/name)) for name in ('original.mp4','profile.mp4')]
# R1 is optional. Both versions use their own profile camera, never the cinema angle.
prior_path = folder.parent/'r1/profile.mp4'
prior = cv.VideoCapture(str(prior_path)) if prior_path.exists() else None
for stream in (src,render):
    assert stream.get(cv.CAP_PROP_FPS)==60
poses=json.loads((folder/'metrics.json').read_text())
thumbs=[]
prev=[None,None]
rows=[]
for f in range(1080):
    row=[f]
    masks=[]
    for i,stream in enumerate([src,render]+([prior] if prior else [])):
        ok,image=stream.read()
        assert ok and int(stream.get(cv.CAP_PROP_POS_FRAMES))==f+1
        small=cv.resize(image,(288,162),interpolation=cv.INTER_AREA).astype(np.float32)
        if not i:
            thumb=cv.resize(image,(832,468),interpolation=cv.INTER_AREA)
            thumbs.append(base64.b64encode(cv.imencode('.jpg',thumb,[cv.IMWRITE_JPEG_QUALITY,90])[1]).decode())
        # Distance between bright silhouettes at a common resolution, in image space.
        # Includes costumes and speculars. This is not a pose or fluid validation score.
        masks.append(cv.GaussianBlur((small[:,:,1]>173).astype(np.float32),(11,11),2.4))
        if i==2:
            break
        delta=0 if prev[i] is None else np.abs(small-prev[i]).mean()
        prev[i]=small
        row.extend([round(float(delta),4),int((small[:,:,1]>173).sum())])
    assert poses[f][0]==f
    row.extend([round(poses[f][1],4),round(poses[f][3],4)])
    for other in masks[1:]:
        row.append(round(float(np.abs(other-masks[0]).sum()),3))
    rows.append(row)
with (folder/'frames.csv').open('w',newline='') as output:
    writer=csv.writer(output)
    writer.writerow(['frame','source_delta','source_bright','render_delta','render_bright','hip_y','tip_y','r2_bright_error']+(['r1_bright_error'] if prior else []))
    writer.writerows(rows)
(folder/'review.json').write_text(json.dumps(thumbs))
for a,b in [(94,170),(295,325),(336,381),(510,543),(546,570),(596,628),(653,715)]:
    print(a,b,'light peaks',*[a+np.argmax(np.array(rows[a:b])[:,k]) for k in (2,4)])

if prior:
    for a,b in [(0,1080),(295,495),(495,576),(576,636),(636,716),(716,836),(836,1080)]:
        r2,r1=np.array(rows[a:b])[:,-2:].sum(axis=0)
        print(f'F{a}–{b-1} bright mask L1 R1 {r1:.0f} R2 {r2:.0f} change {100*(r2/r1-1):.1f}%')
