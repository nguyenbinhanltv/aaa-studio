"""Create a local frame-accurate review. Keep the user's footage out of the asset bundle."""
import base64
import csv
import json
from pathlib import Path
import subprocess
import sys

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.interpolate import PchipInterpolator

root = Path('work/hiyuki-lightning/r3')
reference = cv.VideoCapture(sys.argv[1])
assert reference.get(cv.CAP_PROP_FPS) == 60
assert reference.get(cv.CAP_PROP_FRAME_COUNT) == 652
# Hand-set centres follow the ground track, leaving the jump inside the crop.
knots = [0, 30, 45, 64, 78, 90, 101, 120, 130, 143, 153, 162, 200, 325]
cx = [[640, 626, 736, 785, 846, 902, 938, 1005, 1030, 1083, 1120, 1170, 1192, 1192],
      [540, 537, 647, 694, 760, 822, 852, 922, 956, 1008, 1050, 1109, 1132, 1132]]
cy = [[432, 432, 462, 488, 507, 530, 552, 576, 562, 487, 485, 553, 591, 591],
      [556, 556, 556, 556, 556, 556, 556, 556, 549, 501, 500, 548, 556, 556]]
frames, rows = [], []
poses = json.loads((root/'metrics.json').read_text())
font = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 26)
number = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 26)
video = subprocess.Popen([
    'ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','bgr24',
    '-s','1920x1040','-r','30','-i','-','-an','-c:v','libx264','-threads','6',
    '-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',str(root/'compare.mp4')
], stdin=subprocess.PIPE)
def measure(img, last):
    small = cv.resize(img, (144,144), interpolation=cv.INTER_AREA).astype(np.float32)
    b,g,r = cv.split(small)
    # High blue excess and bright cores are timing proxies only. Avoid relying on a pose detector inside flashes.
    pulse = np.mean(np.maximum(0,b-r-62)+np.maximum(0,g-138)*.8)
    change = 0 if last is None else np.abs(small-last).mean()
    return small,round(float(pulse),4),round(float(change),4)
for angle, name in enumerate(['oblique','profile']):
    clean = cv.VideoCapture(str(root/(name+'.mp4')))
    lit = cv.VideoCapture(str(root/(name+'FX.mp4')))
    for stream in [clean,lit]:
        assert stream.get(cv.CAP_PROP_FRAME_COUNT)==326 and stream.get(cv.CAP_PROP_FRAME_WIDTH)==1920
    center = PchipInterpolator(knots, np.stack([cx[angle], cy[angle]], axis=1))
    header=Image.new('RGB',(1920,80),'#0d1626')
    draw=ImageDraw.Draw(header)
    draw.text((36,20),'VIDEO GỐC    /    GÓC 0'+str(angle+1),fill='#e5eaf4',font=font)
    draw.text((993,20),'HIYUKI    /    R3     •     TẮT VFX',fill='#98e1ff',font=font)
    draw.text((808,22),'0,5×',fill='#bfd1e9',font=number)
    prev = raw = effect = None
    for f in range(326):
        ok, img=reference.read()
        c, frame=clean.read()
        v, glow=lit.read()
        assert ok and c and v and poses[f][0]==f
        assert round(reference.get(cv.CAP_PROP_POS_FRAMES))==angle*326+f+1
        x,y=np.rint(center(f)).astype(int)
        x+=54
        w=round(np.interp(f,[0,50,100,138,155,170,325],[230,245,276,317,317,305,305] if angle==0 else [240,244,247,267,267,250,250]))
        ref=img[y-w:y+w,x-w:x+w]
        test=frame[:,420:1500]
        lit_crop=glow[:,420:1500]
        prev,ref_blue,ref_motion=measure(ref,prev)
        raw,_,animation=measure(test,raw)
        effect,r3_blue,r3_motion=measure(lit_crop,effect)
        rows.append([angle+1,f,f+326*angle,ref_blue,r3_blue,ref_motion,r3_motion,animation,
                     round(poses[f][1],4),round(min(poses[f][8][1],poses[f][9][1])-.149,4)])
        ref=cv.LUT(ref,np.uint8(255*(np.arange(256)/255)**.76))
        frames.append(base64.b64encode(cv.imencode('.jpg',ref,[cv.IMWRITE_JPEG_QUALITY,94])[1]).decode())
        draw.rectangle((1700,0,1919,77),fill='#0d1626')
        draw.text((1716,22),f'F{f:03d}  /  325',fill='#ffffff',font=number)
        panel=np.empty((1040,1920,3),np.uint8)
        panel[:80]=np.asarray(header)[:,:,::-1]
        panel[77:80,:round(1920*(f+1)/326)]=(245,202,122)
        panel[80:,:960]=cv.resize(ref,(960,960),interpolation=cv.INTER_CUBIC)
        panel[80:,960:]=cv.resize(test,(960,960),interpolation=cv.INTER_AREA)
        panel[80:,958:962]=(38,22,13)
        video.stdin.write(panel.tobytes())
    clean.release()
    lit.release()
    print('compared',name,len(rows),flush=True)
video.stdin.close()
assert video.wait()==0 and len(frames)==652
with (root/'frames.csv').open('w',newline='') as output:
    writer=csv.writer(output)
    writer.writerow(['angle','frame','source_frame','source_light','render_light','source_change',
                     'render_change','clean_change','pelvis_m','lower_ankle_lift_m'])
    writer.writerows(rows)
(root/'review.json').write_text(json.dumps(frames))
