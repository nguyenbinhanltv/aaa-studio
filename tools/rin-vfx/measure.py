"""Compare the on-screen center of the VFX to the measured combat cue center.
The reference signal is a heuristic, not a clean matte or a perceptual score.
"""
import csv
from pathlib import Path
import subprocess as sp
import sys
import numpy as np

folder=Path(sys.argv[1])
stats=np.genfromtxt(folder/'analysis.csv',delimiter=',',skip_header=1,usecols=(5,6,7))
assert len(stats)==5773
segments=[18.75,23,31.9,37,44.6,63,71.25,75,82.4,89.85]
selected=np.concatenate([np.arange(round(s*60),round(s*60)+90) for s in segments])

def centers(file):
    cmd=['ffmpeg','-v','error','-i',str(file),'-vf','scale=160:90:flags=area','-pix_fmt','gray','-f','rawvideo','-']
    video=sp.Popen(cmd,stdout=sp.PIPE)
    points=[]
    while True:
        raw=video.stdout.read(160*90)
        if not raw: break
        weight=np.frombuffer(raw,np.uint8).reshape(90,160).astype(float)
        weight=np.maximum(0,weight-16)
        mass=weight.sum()
        if mass:
            points.append([weight.sum(0)@(np.arange(160)*4+1.5)/mass,
                           weight.sum(1)@(np.arange(90)*4+1.5)/mass])
        else: points.append([np.nan,np.nan])
    assert video.wait()==0
    return np.array(points)

def summary(label,dist):
    print(label,'frames',len(dist),'median',round(float(np.median(dist)),2),
          'p90',round(float(np.percentile(dist,90)),2))

points=centers(folder/'full.mp4')
assert len(points)==5773
delta=np.linalg.norm(points-stats[:,1:],axis=1)
valid=stats[:,0]>=1000
summary('V2 active',delta[valid & np.isfinite(delta)])
print('no visible output in active frames',np.sum(valid & ~np.isfinite(delta)))
with (folder/'review.csv').open('w',newline='') as f:
    wr=csv.writer(f)
    wr.writerow(['frame','area','target_x','target_y','render_x','render_y','distance_px_640x360'])
    for i in range(len(delta)):
        wr.writerow([i,*stats[i],*np.round(points[i],2),round(delta[i],2) if valid[i] else ''])
if len(sys.argv)>2:
    old=centers(sys.argv[2])
    assert len(old)==len(selected)
    before=np.linalg.norm(old-stats[selected,1:],axis=1)
    after=delta[selected]
    use=valid[selected] & np.isfinite(before) & np.isfinite(after)
    summary('Matched V1',before[use])
    summary('Matched V2',after[use])
