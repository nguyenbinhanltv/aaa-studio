"""Optional local diagnostic. Run in the existing mocap environment, with the original MP4."""
from pathlib import Path
import cv2 as cv
import mediapipe as mp
from mediapipe.tasks.python import vision
import json
import numpy as np
import sys

cv.setNumThreads(2)
out = Path('work/vfx-ref/hiyuki/student10')
opts = vision.PoseLandmarkerOptions(
    base_options=mp.tasks.BaseOptions(model_asset_path=sys.argv[2]),
    running_mode=vision.RunningMode.VIDEO, min_pose_detection_confidence=.24,
    min_pose_presence_confidence=.30, min_tracking_confidence=.5)
lut = (255*(np.arange(256)/255)**.57).astype('uint8')
# Use separate subject tracks across camera changes. No skeleton for the quadruped.
regions = [
 (0,450,.22,[(0,.44,.61),(174,.44,.61),(188,.48,.58),(247,.5,.58),(261,.52,.24),(284,.52,.24),(295,.5,.56),(450,.46,.61)]),
 (1537,1787,.245,[(1537,.43,.56),(1554,.31,.46),(1574,.34,.43),(1605,.57,.55),(1632,.63,.56),(1787,.63,.55)]),
 (2044,2459,.215,[(2044,.316,.53),(2132,.32,.53),(2141,.39,.52),(2195,.38,.53),(2220,.45,.51),(2257,.5,.34),(2266,.52,.41),(2280,.49,.54),(2312,.44,.58),(2459,.47,.55)]),
 (2460,2872,.172,[(2460,.5,.45),(2520,.5,.45),(2575,.5,.48),(2690,.5,.46),(2740,.5,.49),(2872,.5,.47)])]
cap = cv.VideoCapture(sys.argv[1])
rows = [None]*2873
for a,b,r,keys in regions:
    times,xs,ys = zip(*keys)
    cap.set(cv.CAP_PROP_POS_FRAMES,a)
    with vision.PoseLandmarker.create_from_options(opts) as detector:
        for f in range(a,b+1):
            ok,frame = cap.read()
            assert ok and round(cap.get(cv.CAP_PROP_POS_FRAMES)) == f+1
            h,w = frame.shape[:2]
            l = int(r*h)
            x = int(np.clip(w*np.interp(f,times,xs)-l,0,w-2*l))
            y = int(np.clip(h*np.interp(f,times,ys)-l,0,h-2*l))
            crop = cv.resize(frame[y:y+2*l,x:x+2*l],(448,448))
            im = cv.cvtColor(cv.LUT(crop,lut),cv.COLOR_BGR2RGB)
            result = detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=im),round(f*1000/60))
            rows[f] = [[round((x+v.x*2*l)/w,5),round((y+v.y*2*l)/h,5),round(v.visibility,3)]
                       for v in result.pose_landmarks[0]] if result.pose_landmarks else []
    def ok(p,ids,threshold):
        return bool(p) and all(p[i][2]>=threshold and 0<p[i][0]<1 and 0<p[i][1]<1 for i in ids)
    checks = [[ok(p,[11,12,23,24],.55),ok(p,[15,16],.60),ok(p,[27,28],.60)] for p in rows[a:b+1]]
    print(a,b,np.sum(checks,0),sum(map(all,checks)),flush=True)
    (out/'pose.json').write_text(json.dumps(rows,separators=(',',':')))
cap.release()
