"""Pair all source frames of the primary take with the rendered 60 Hz timeline."""
import cv2 as cv, numpy as np, sys,csv,json,base64,subprocess
from pathlib import Path
k=sys.argv[1]
d=Path('work/hiyuki-twin')/k
s=Path('work/hiyuki-slash-study')
idx,step={'violet':(1,1),'moon':(2,2),'star':(0,1)}[k]
score=json.loads((d/'clock.json').read_text(encoding='utf8'))
n=score['length']
arc=json.loads((d/'arc.json').read_text())
cv.setNumThreads(2)
src=cv.VideoCapture(str(s/f'{idx}.mp4'))
out=cv.VideoCapture(str(d/'profile.mp4'))
assert int(src.get(5))*step==60 and int(out.get(7))==n
rows=[];images=[];prev=[None,None];sheets=[]
for f in range(n):
 if f%step==0:
  ok,a=src.read()
  assert ok and round(src.get(1))==1+f//step
  if step==2:a=cv.copyMakeBorder(a,0,0,48,48,cv.BORDER_CONSTANT)
  jpg=base64.b64encode(cv.imencode('.jpg',a,[cv.IMWRITE_JPEG_QUALITY,88])[1]).decode()
 images.append(jpg)
 ok,b=out.read()
 assert ok and round(out.get(1))==1+f
 row=[f//step,f]
 for j,img in enumerate([a,b]):
  sm=cv.resize(img,(256,144),interpolation=cv.INTER_AREA)
  if step==2:sm=sm[24:120]
  if k=='violet':sm=sm[:,35:205]
  blue,green,red=cv.split(sm.astype(np.int16))
  high=sm.max(axis=2)>155
  tint=high & (sm.max(axis=2)-sm.min(axis=2)>40)
  yy,xx=np.nonzero(high)
  row+=[int(high.sum()),int(tint.sum()),round(cv.absdiff(sm,prev[j]).mean(),3) if f else 0]+([round(xx.mean(),1),round(yy.mean(),1)] if len(xx) else [-1,-1])
  prev[j]=sm
 rows.append(row+np.round(arc[f],5).flatten().tolist())
 if f in score['frames']:
  pair=np.hstack([cv.resize(m,(240,135),interpolation=cv.INTER_AREA) for m in [a,b]])
  cv.putText(pair,'F'+str(f//step),(8,16),0,.45,(90,225,255),1)
  sheets.append(pair)
if len(sheets)%2:sheets.append(np.zeros_like(sheets[0]))
cv.imwrite(str(d/'comparison.jpg'),np.vstack([np.hstack(sheets[i:i+2]) for i in range(0,len(sheets),2)]))
(d/'review.json').write_text(json.dumps(images))
with (d/'frames.csv').open('w',newline='') as file:
 w=csv.writer(file);w.writerow(['source','local']+[prefix+'_'+s for prefix in ['ref','render'] for s in ['bright','color','motion','cx','cy']]+[p+s for p in ['grip_','tip_'] for s in 'xyz']);w.writerows(rows)
with (d/'peaks.csv').open('w',newline='') as file:
 w=csv.writer(file);w.writerow(['ref','render','delta60','ref_area','render_area','dx','dy'])
 for lo,hi in score['windows']:
  a=max(rows[lo:hi],key=lambda r:r[2]);b=max(rows[lo:hi],key=lambda r:r[7])
  v=[a[0],b[1],b[1]-a[1],a[2],b[7],round(b[10]-a[5]),round(b[11]-a[6])]
  w.writerow(v);print(*v)
if '--video' in sys.argv:
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(s/f'{idx}.mp4'),'-i',str(d/'profile.mp4'),
 '-filter_complex',f'[0:v]trim=end_frame={n//step},setpts=PTS-STARTPTS,fps=60,pad=960:540:(ow-iw)/2:0[l];[1:v]scale=960:540[r];[l][r]hstack=shortest=1[v]',
 '-map','[v]','-map','1:a','-c:a','copy','-c:v','h264_nvenc','-cq','16','-pix_fmt','yuv420p','-movflags','+faststart',str(d/'compare.mp4')],check=True)
