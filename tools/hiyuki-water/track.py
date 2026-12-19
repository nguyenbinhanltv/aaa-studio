"""Retain only projected joint controls, from the combat sequence before the technique breakdown."""
from scipy.interpolate import PchipInterpolator
import mediapipe as mp, numpy as np, cv2, sys, json
from mediapipe.tasks.python import vision
from scipy.ndimage import gaussian_filter1d
cap=cv2.VideoCapture(sys.argv[1])
opts=vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path='D:/METAGRIT/.venvs/pose_landmarker_heavy.task'),running_mode=vision.RunningMode.VIDEO,min_pose_detection_confidence=.25,min_pose_presence_confidence=.30,min_tracking_confidence=.5)
center=PchipInterpolator([0,295,330,366,490,506,515,525,533,544,552,565,578,590,616,638,650,656,719,864,1079],
 [[607,370],[590,365],[564,315],[534,328],[512,291],[537,242],[581,244],[507,306],[301,369],[301,369],[565,388],[674,370],[724,332],[696,172],[675,169],[655,212],[677,374],[763,450],[619,385],[661,365],[641,366]])
tracks=[]
for a in [0]:
 data=[]
 with vision.PoseLandmarker.create_from_options(opts) as detector:
  for i in range(1080):
   ok,f=cap.read()
   assert ok
   x,y=np.rint(center(i)).astype(int)
   x=np.clip(x,185,1095);y=np.clip(y,185,535)
   crop=f[y-185:y+185,x-185:x+185]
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
