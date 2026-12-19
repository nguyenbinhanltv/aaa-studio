from pathlib import Path
import os, subprocess
import cv2 as cv,numpy as np,mediapipe as mp, json
from mediapipe.tasks.python import vision
cv.setNumThreads(2)
d=Path('work/hiyuki-slash-study')
d.mkdir(exist_ok=True,parents=True)
sources=['aMqSlPjJdoM','MMSEi_SnSlQ','nYz4OSqgwFs']
for k in [1,2,0]:
 src=next((Path.home()/'Downloads').glob('*'+sources[k]+'*.mp4'))
 fps=[60,60,30][k]
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(src),'-an','-vf',f'scale={864 if k==2 else 960}:540','-c:v','libx264','-crf','16',str(d/f'{k}.mp4')],check=True)
 cap=cv.VideoCapture(str(src)); w,h=[int(cap.get(i)) for i in (3,4)]
 opts=vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=os.environ.get('POSE_TASK','D:/METAGRIT/.venvs/pose_landmarker_heavy.task')), running_mode=vision.RunningMode.VIDEO,min_pose_detection_confidence=.22,min_pose_presence_confidence=.30,min_tracking_confidence=.5)
 out=[];lut=(255*(np.arange(256)/255)**.59).astype('uint8')
 with vision.PoseLandmarker.create_from_options(opts) as detector:
  for i in range([654,360,913][k]):
   success,im=cap.read();assert success
   if k==1:
    x=np.interp(i,[0,52,61,145,160,178,198,224,260,359],[.166,.166,.232,.256,.318,.348,.405,.46,.48,.48]); y=.424;r=.195
   elif k==2: x,y,r=.349,.545,.296
   elif i>=340:x,y,r=.5,.55,.43
   elif 101<=i<170:x,y,r=.50,.50,.50
   else:x,y,r=np.interp(i,[0,25,36,62,72,90,100,170,339],[.32,.32,.697,.697,.67,.255,.255,.247,.247]),.528,.37
   r=int(r*h);x0=np.clip(int(x*w)-r,0,w-2*r);y0=np.clip(int(y*h)-r,0,h-2*r)
   crop=cv.resize(im[y0:y0+2*r,x0:x0+2*r],(420,420),interpolation=cv.INTER_AREA)
   frame=mp.Image(image_format=mp.ImageFormat.SRGB,data=cv.cvtColor(cv.LUT(crop,lut),cv.COLOR_BGR2RGB))
   p=detector.detect_for_video(frame,round(1000*i/fps)).pose_landmarks
   out.append([[round((x0+a.x*2*r)/w,5),round((y0+a.y*2*r)/h,5),round(a.visibility,3)] for a in p[0]] if p else [])
 cap.release()
 (d/f'pose{k}.json').write_text(json.dumps(out))
 print(k,len(out),sum(bool(a) for a in out),flush=True)
