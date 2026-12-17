"""Offline motion analysis. Save only geometry, palette classes and timing, never image data."""
import csv,json,sys
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import cv2 as cv
import numpy as np
import subprocess as sp
cv.setNumThreads(1)
W,H=640,360
lsd=cv.createLineSegmentDetector(cv.LSD_REFINE_NONE, .8, .6, 2, 28)
angles=np.arange(36)*np.pi/36
radius=np.array([-136,-98,-71,-50,-36,-25,-18,-12,-8,-5,-3,-2,-1,0,1,2,3,5,8,12,18,25,36,50,71,98,136])
dx=np.rint(np.cos(angles[:,None])*radius).astype(int)
dy=np.rint(np.sin(angles[:,None])*radius).astype(int)
def region(t):
 if t<13.75 or t>92.37: return 'slate'
 if 39.5<t<41.12 or 47.58<t<49.5 or 59.44<t<61.4 or 86.96<t<88.26: return 'closeup'
 return 'violet' if t<63 else 'gold'
def measure(arg):
 i,raw=arg
 t=i/60
 im=np.frombuffer(raw,np.uint8).reshape(H,W,3)
 zone=region(t)
 b,g,r=im.astype(np.float32).transpose(2,0,1)
 Y=.21*r+.72*g+.07*b
 base=[i,round(t,5),zone,round(float(Y.mean()),1),round(float(Y.std()),1)]
 if zone in ['slate','closeup']:return base+[0]*7,[]
 purple=zone=='violet'
 # Reject neutral skyline, floor and most clothing. Accept white cores next to chromatic strokes.
 hue=np.maximum(b-g-13,r-g-21) if purple else np.maximum(r-b-13,b-r-30)
 near=cv.dilate(cv.resize(hue,(160,90)),np.ones((7,7),np.uint8))
 near=cv.resize(near,(W,H))
 detail=Y-cv.GaussianBlur(cv.resize(cv.resize(Y,(80,45)),(W,H)),(11,11),3)
 hot=np.clip((Y-159)/81,0,1)
 signal=np.clip((hue-3)/36,0,1)*np.clip((Y-22)/138,0,1)*.74+hot*np.clip(near/24,0,1)*.83+np.clip((Y-225)/30,0,1)*.6
 signal+=np.clip(detail/78,0,1)*np.clip(near/32,0,1)*.38
 signal=np.minimum(signal,1)
 for x,y,X,Z in [(0,0,640,19),(0,318,640,360),(0,268,183,360),(460,255,640,360),(0,60,78,111),(245,292,495,360)]:
  signal[y:Z,x:X]=0
 signal[:,:3]=signal[:,-3:]=0
 sig=(signal*255).astype(np.uint8)
 mom=cv.moments(sig)
 area=mom['m00']/255
 cx,cy=[round(mom[k]/max(1,mom['m00']),1) for k in ['m10','m01']]
 def palette(x,y):
  if purple:return 1 if r[y,x]>b[y,x]+5 else 0
  return 3 if b[y,x]>r[y,x]+9 else 2
 # Fit broad regions as oriented bursts. Small components become sparks.
 knots=[]
 tiny=[]
 sm=cv.GaussianBlur(cv.resize(sig,(320,180)),(9,9),2)
 for th in [51,165]:
  contours,_=cv.findContours((sm>th).astype(np.uint8),cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
  for c in sorted(contours,key=cv.contourArea,reverse=True)[:16]:
   ar=cv.contourArea(c)
   if ar<2:break
   m=cv.moments(c)
   x,y=round(2*m['m10']/ar),round(2*m['m01']/ar)
   if ar<13:
    if th==51:tiny.append([x,y,round(ar),palette(x,y)])
    continue
   cov=np.array([[m['mu20'],m['mu11']],[m['mu11'],m['mu02']]])/ar
   vals,vec=np.linalg.eigh(cov)
   a=round(np.degrees(np.arctan2(*vec[::-1,1])))
   h,w=np.sqrt(np.maximum(1,vals))*4
   density=ar*4/(w*h*np.pi)
   if density<.28:continue
   knots.append([x,y,round(w),round(h),a,palette(x,y),round(100*density),int(th>100)])
 # Ridge following with a local cross-section and direction search. Store analytic strokes.
 lines=[]
 score=cv.GaussianBlur(sig,(3,3),.7)
 peaks=cv.dilate(score,np.ones((9,9),np.uint8))
 py,px=np.where((score>=peaks)&(score>68))
 if len(px):
  strength=score[py,px].astype(float)+np.clip(detail[py,px],0,100)*.72
  blocked=np.zeros_like(sig)
  for idx in np.argsort(-strength)[:240]:
   x,y=int(px[idx]),int(py[idx])
   if blocked[y,x]:continue
   threshold=max(38,int(score[y,x])*.58)
   rays=score[np.clip(y+dy,0,H-1),np.clip(x+dx,0,W-1)]>=threshold
   ext=np.cumprod(rays[:,14:],axis=1).sum(1)
   back=np.cumprod(rays[:,12::-1],axis=1).sum(1)
   lengths=radius[13+ext]+radius[13+back]
   axis=int(np.argmax(lengths))
   left,right=radius[13+back[axis]],radius[13+ext[axis]]
   wide=max(1,lengths[(axis+18)%36]/2)
   if left+right<max(9,wide*2.3):
    cv.circle(blocked,(x,y),max(5,int(wide)),255,-1)
    if wide>3:tiny.append([x,y,min(34,int(wide)),palette(x,y)])
    continue
   a=angles[axis]
   tx,ty=np.cos(a),np.sin(a)
   u,v=round(x+(right-left)*tx/2),round(y+(right-left)*ty/2)
   length=int(left+right)
   lines.append([u,v,length,round(wide),axis*5,palette(x,y),round(float(score[y,x])*100/255)])
   cv.line(blocked,(round(x-left*tx),round(y-left*ty)),(round(x+right*tx),round(y+right*ty)),255,max(8,round(wide*1.8)))
   if len(lines)>=24:break
 # Long sharp segments keep the pen lines across a bright field.
 edges=[]
 if area>80:
  segments=lsd.detect(cv.cvtColor(im,cv.COLOR_BGR2GRAY))[0]
  if segments is not None:
   p=segments.reshape(-1,4)
   X,Y1,X2,Y2=p.T
   l=np.hypot(X-X2,Y1-Y2)
   for j in np.argsort(-l):
    if l[j]<21:break
    x,y=round((X[j]+X2[j])/2),round((Y1[j]+Y2[j])/2)
    if x<4 or x>635 or y<24 or y>304 or near[y,x]<10:continue
    power=int(sig[y-3:y+4,x-3:x+4].max())
    if power<60:continue
    ang=round(np.degrees(np.arctan2(Y2[j]-Y1[j],X2[j]-X[j])))
    edges.append([x,y,round(l[j]),ang,palette(x,y),int(power*100/255)])
    if len(edges)==30:break
 tiny=tiny[:12]
 arcs=[]
 # Robust quadratic centerline fit in either orientation. Ignore short traces.
 for grid,flip in [(signal,0),(signal.T,1)]:
  traces=[]
  for xx in range(9,grid.shape[1]-5,11):
   band=grid[:,xx-4:xx+5].mean(1)
   hits=np.flatnonzero(band>.44)
   used=set()
   for part in np.split(hits,np.where(np.diff(hits)>1)[0]+1):
    if not len(part) or len(part)>95:continue
    yy=int(part[band[part].argmax()])
    pick=min(((abs(z[-1][1]-yy),j) for j,z in enumerate(traces) if xx-z[-1][0]<=22 and j not in used),default=(99,0))
    if pick[0]>20:traces.append([]);pick=(0,len(traces)-1)
    traces[pick[1]].append((xx,yy,len(part)))
    used.add(pick[1])
  for trace in sorted(traces,key=len,reverse=True)[:6]:
   if len(trace)<6:continue
   xx,yy,width=np.array(trace).T
   s=(xx-xx[0])/(xx[-1]-xx[0])
   basis=np.array([(1-s)**2,2*s*(1-s),s*s]).T
   control=np.linalg.lstsq(basis,yy,rcond=None)[0]
   if np.mean(abs(basis@control-yy))>6:continue
   mid=trace[len(trace)//2][:2]
   arcs.append([flip,int(xx[0]),int(xx[-1]),*map(round,control),round(np.median(width)),palette(*(mid[::-1] if flip else mid))])
 return base+[round(area),cx,cy,len(knots),len(lines),len(edges),len(tiny)],[knots,lines,edges,tiny,arcs]
def main():
 src,out=Path(sys.argv[1]),Path(sys.argv[2])
 out.mkdir(parents=True,exist_ok=True)
 proc=sp.Popen(['ffmpeg','-v','error','-i',str(src),'-an','-vf','scale=640:360:flags=area','-pix_fmt','bgr24','-f','rawvideo','-'],stdout=sp.PIPE)
 frames=[]
 with ProcessPoolExecutor(7) as pool, (out/'analysis.csv').open('w',newline='') as f:
  report=csv.writer(f)
  report.writerow('frame,time,phase,meanY,sdY,weighted_area,cx,cy,bursts,ribbons,edges,stars'.split(','))
  for start in range(0,5773,112):
   batch=((i,proc.stdout.read(W*H*3)) for i in range(start,min(start+112,5773)))
   for stats,geom in pool.map(measure,batch,chunksize=4):
    frames.append(geom)
    report.writerow(stats)
 assert proc.wait()==0 and len(frames)==5773
 (out/'motion.json').write_text(json.dumps(frames,separators=(',',':')))
if __name__=='__main__':main()
