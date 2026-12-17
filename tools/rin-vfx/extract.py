"""Generate silent, screen-space light plate and per-frame energy track from the supplied recording."""
import sys,subprocess as sp,json
from pathlib import Path
import cv2 as cv
import numpy as np
src,out=Path(sys.argv[1]),Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
cv.setNumThreads(1)
w,h=960,540
decode=sp.Popen(['ffmpeg','-v','error','-i',str(src),'-an','-vf','scale=960:540','-pix_fmt','bgr24','-f','rawvideo','-'],stdout=sp.PIPE)
encode=sp.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','960x540','-r','60','-i','-','-an','-vcodec','libx264','-threads','6','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'light.mp4')],stdin=sp.PIPE)
mask=np.ones((135,240),np.float32)
for x,y,X,Y in [(0,0,240,9),(0,117,240,135),(0,99,68,135),(167,94,240,135),(0,19,30,42),(86,108,193,135)]:
 mask[y:Y,x:X]=0
mask=cv.GaussianBlur(mask,(31,31),5.0)
ys,xs=np.indices(mask.shape)
sat=lambda x:np.clip(x,0,1)
black=bytes(w*h*3)
track=[]
for i in range(5773):
 raw=decode.stdout.read(w*h*3)
 if len(raw)!=len(black):raise IOError(i)
 t=i/60
 if t<13.8 or 39.5<t<41.12 or 47.58<t<49.5 or 59.44<t<61.4 or 86.96<t<88.26 or t>92.3:
  track.append([128,128,0]);encode.stdin.write(black);continue
 frame=np.frombuffer(raw,np.uint8).reshape(h,w,3)
 b,g,r=cv.resize(frame,(240,135),interpolation=cv.INTER_AREA).astype(np.float32).transpose(2,0,1)
 chroma=np.maximum(b-g-11,r-g-16) if t<63 else np.maximum(r-b-12,b-r-26)
 tint=sat((chroma-3)/26)
 near=cv.GaussianBlur(cv.dilate(tint,np.ones((9,9),np.uint8)),(11,11),2.5)
 y=.6*g+.2*(r+b)
 lum=sat((y-162)/62)
 alpha=mask*sat(tint*.92+near*(.12+lum*.88)+lum*.09+sat((y-228)/24)*.52)
 power=alpha**2*sat(y/218)**2
 s=power.sum()
 track.append([round(float((power*xs).sum()/max(1,s)*255/240)),round(float((power*ys).sum()/max(1,s)*255/135)),round(float(min(255,s*.105)))])
 a=cv.resize(alpha,(w,h),interpolation=cv.INTER_LINEAR)
 plate=cv.multiply(cv.subtract(frame,(26,26,26,0)),cv.merge([a]*3),scale=1.13,dtype=cv.CV_8U)
 encode.stdin.write(plate.tobytes())
decode.stdout.close()
encode.stdin.close()
assert decode.wait()==0 and encode.wait()==0
(out/'track.json').write_text(json.dumps(track,separators=(',',':')))
