"""Retain only projected joint controls, with the two camera takes independently tracked."""
import mediapipe as mp, numpy as np, cv2, sys, json
from mediapipe.tasks.python import vision
from scipy.ndimage import gaussian_filter1d
cap=cv2.VideoCapture(sys.argv[1])
opts=vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path='D:/METAGRIT/.venvs/pose_landmarker_heavy.task'),running_mode=vision.RunningMode.VIDEO,min_pose_detection_confidence=.25,min_pose_presence_confidence=.30,min_tracking_confidence=.5)
tracks=[]
for a in [0,1]:
 data=[]
 with vision.PoseLandmarker.create_from_options(opts) as detector:
  for i in range(326):
   ok,f=cap.read()
   assert ok
   x=round(np.interp(i,[0,32,50,80,110,132,154,170,320],[640,620,750,870,990,1020,1080,1190,1190] if not a else [530,530,620,745,885,940,1030,1100,1130]))
   y=round(np.interp(i,[0,60,104,130,150,162,320],[470,500,600,550,350,600,620] if not a else [560,570,580,560,395,595,595]))
   crop=f[y-270:y+270,x-270:x+270]
   im=cv2.LUT(crop,np.uint8(255*(np.arange(256)/255)**.55))
   r=detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=cv2.cvtColor(im,cv2.COLOR_BGR2RGB)),round(i*1000/60))
   row=[np.nan]*4
   if r.pose_landmarks:
    p=r.pose_landmarks[0]
    xy=lambda j:np.array([p[j].x,p[j].y])
    if min(p[j].visibility for j in (11,12,23,24))>.45:
     v=(xy(11)+xy(12)-xy(23)-xy(24))*.5
     if .039<np.linalg.norm(v)<.25 and v[1]<-.026:
      row[0]=np.arctan2(v[0],-v[1])*180/np.pi
      row[1]=abs(p[11].x-p[12].x)/np.linalg.norm(v)
      row[2]=(p[11].y-p[12].y)*np.sign(p[11].x-p[12].x)/np.linalg.norm(v)
      if min(p[j].visibility for j in (27,28))>.55:
       row[3]=(max(p[27].y,p[28].y)-(p[23].y+p[24].y)*.5)/np.linalg.norm(v)
   data.append(row)
 tracks.append(data)
X=np.array(tracks)
print(np.isfinite(X).sum(axis=1))
# Combine camera-normalised deviations. Decay unsupported values to the hand-keyed base.
output=[]
for j in range(4):
 v=X[:,:,j]
 sig=np.nanmedian(v,axis=1)[:,None]
 m=np.isfinite(v)
 z=np.clip((v-sig)/[24,.28,.22,.55][j],-1,1)
 num=gaussian_filter1d(np.nansum(z,axis=0),2.25)
 den=gaussian_filter1d(m.astype(float).sum(axis=0),2.25)
 output.append((num/np.maximum(.67,den)).round(5))
json.dump(np.array(output).T.tolist(),open('motion.json','w'))
np.save('raw.npy',X)
