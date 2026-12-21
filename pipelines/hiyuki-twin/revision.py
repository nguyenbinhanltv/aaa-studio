"""Compare the archived profile, source and new take in lockstep. Local review only."""
import csv
import hashlib
import json
from pathlib import Path
import subprocess

import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont

cv.setNumThreads(2)
root = Path('work/hiyuki-twin')
archive = root/'refine'
sources = Path('work/hiyuki-slash-study')
font = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 28)
label = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 22)
sets = [
    ('violet',1,1,360,'Tử Đoạn','#D29AFF'),
    ('moon',2,2,250,'Hồng Nguyệt','#FF9AC6'),
    ('star',0,1,340,'Tinh Liên','#8DE6FF'),
]


def rows(p):
    with p.open() as f:
        return list(csv.DictReader(f))


def crop(name, frame):
    if name == 'violet':
        x = np.interp(frame,[0,51,68,142,160,180,197,208,221,270],
                            [.2,.2,.24,.26,.325,.36,.44,.58,.52,.53])
        return x,.454,np.interp(frame,[140,164,186,204,236],[.45,.67,.71,.78,.77])
    if name == 'moon':
        return .471,.51,.756
    if 101 <= frame < 170:
        return .52,.5,.73
    x = np.interp(frame,[0,22,37,66,75,82,100,170,199,220],[.341,.341,.688,.688,.71,.39,.294,.658,.52,.352])
    return x,.478,.706 if frame<170 else .816


def panel(name,index,title,color,step,n,out):
    folder,old=root/name,archive/name
    for item in json.loads((old/'sora.json').read_text(encoding='utf-8-sig')):
        p=Path(item['Path'])
        if p.suffix=='.wav':
            saved=folder/'audio'/p.name
            assert hashlib.sha256(saved.read_bytes()).hexdigest().upper()==item['Hash'], saved
    a,b=rows(old/'frames.csv'),rows(folder/'frames.csv')
    assert len(a)==len(b)==n
    err=[abs(int(x['delta60'])) for x in rows(old/'peaks.csv')]
    now=[abs(int(x['delta60'])) for x in rows(folder/'peaks.csv')]
    print(name,'peaks before / after',err,now,flush=True)
    with (folder/'revision.csv').open('w',newline='') as file:
        w=csv.writer(file)
        w.writerow(['source','local','reference_area','previous_area','new_area','reference_motion','previous_motion',
                    'new_motion','previous_tip_x','previous_tip_y','previous_tip_z','new_tip_x','new_tip_y','new_tip_z'])
        for f,(prev,current) in enumerate(zip(a,b)):
            assert prev['source']==current['source']==str(f//step)
            assert prev['local']==current['local']==str(f)
            assert all(prev['ref_'+k]==current['ref_'+k] for k in ['motion','bright','color','cx','cy'])
            w.writerow([f//step,f]+[r[k+'_'+s] for s in ['bright','motion'] for r,k in
                      [(prev,'ref'),(prev,'render'),(current,'render')]]+
                      [r['tip_'+t] for r in (prev,current) for t in 'xyz'])
    # Retain the same crop in all columns. Never recenter independently on the brightest pixel.
    template=Image.new('RGB',(1920,900),'#10131D')
    text=ImageDraw.Draw(template)
    for i,s in enumerate(['Tham chiếu','Bản trước','Bản mới']):
        text.text((640*i+24,13),s,fill=color if i==2 else '#F0F3F9',font=font)
    text.text((23,842),title,fill=color,font=font)
    text.text((663,847),'Chi tiết phóng to cùng vị trí',fill='#BDC3D1',font=label)
    text.text((1304,847),'VOICEVOX:九州そら',fill='#BDC3D1',font=ImageFont.truetype('C:/Windows/Fonts/YuGothM.ttc',21) if Path('C:/Windows/Fonts/YuGothM.ttc').exists() else label)
    base=cv.cvtColor(np.array(template),cv.COLOR_RGB2BGR)
    caps=[cv.VideoCapture(str(p)) for p in [sources/f'{index}.mp4',old/'profile.mp4',folder/'profile.mp4']]
    assert all(c.isOpened() for c in caps)
    for f in range(n):
        img=base.copy()
        x,y,zoom=crop(name,f)
        for i,c in enumerate(caps):
            if i==0 and f%step:
                im=source
            else:
                ok,im=c.read()
                assert ok and round(c.get(1))==1+(f if i else f//step)
                if not i:
                    if step==2:
                        im=cv.copyMakeBorder(im,0,0,48,48,cv.BORDER_CONSTANT)
                    source=im
            left=i*640+4
            img[65:421,left:left+632]=cv.resize(im,(632,356),interpolation=cv.INTER_AREA)
            h,w=im.shape[:2]
            cw,ch=round(h*zoom*632/396),round(h*zoom)
            u=max(0,min(w-cw,round(w*x-cw/2)))
            v=max(0,min(h-ch,round(h*y-ch/2)))
            img[432:828,left:left+632]=cv.resize(im[v:v+ch,u:u+cw],(632,396))
            cv.putText(img,'F%03d'%(f if i else f//step),(left+530,41),cv.FONT_HERSHEY_DUPLEX,.72,(215,210,209),1,cv.LINE_AA)
        img[-5:,:int(1920*(f+1)/n)]=(245,215,150)
        if f in (181,92,125):
            cv.imwrite(str(archive/f'{name}-{f}.jpg'),img)
        out.write(img.tobytes())
    for cap in caps:
        cap.release()


if __name__=='__main__':
    args=['ffmpeg','-v','error','-y','-f','rawvideo','-s','1920x900','-pix_fmt','bgr24','-r','60','-i','-']
    for name,*_ in sets:
        args.extend(['-i',str(root/name/'audio/mix.wav')])
    args.extend(['-filter_complex','[1:a][2:a][3:a]concat=n=3:v=0:a=1[a]','-map','0:v','-map','[a]',
                 '-c:v','h264_nvenc','-cq','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k',
                 '-metadata','artist=VOICEVOX:九州そら','-movflags','+faststart',str(root/'Doi-chieu.mp4')])
    with subprocess.Popen(args,stdin=subprocess.PIPE) as proc:
        for name,index,step,n,title,color in sets:
            panel(name,index,title,color,step,n,proc.stdin)
        proc.stdin.close()
        assert proc.wait()==0
