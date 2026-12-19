"""Compare the two 60 fps takes without changing either choreography or camera clock."""
import json
from pathlib import Path
import subprocess as sp
import numpy as np
from scipy.io import wavfile

out = Path('work/vfx-ref/hiyuki/loi-giang')
ref = out.parent/'student10/reference.mp4'
ff = ['ffmpeg','-v','error','-y']
codec = ['-c:v','libx264','-crf','15','-threads','6','-preset','fast','-pix_fmt','yuv420p',
         '-movflags','+faststart']
sp.run(ff+['-ss','34','-i',ref,'-i',out/'wide.mp4','-filter_complex',
    '[0:v]trim=start_frame=4:end_frame=420,setpts=PTS-STARTPTS[left];'
    '[left][1:v]hstack=inputs=2:shortest=1[pair]',
    '-map','[pair]','-map','1:a','-c:a','copy',*codec,out/'compare.mp4'],check=True)
# Each 60 Hz sample is shown once at 30 Hz. Rate conversion keeps sample alignment.
sp.run(ff+['-i',out/'film.mp4','-i',out/'Loi-Giang.wav',
    '-map','0:v','-map','1:a','-vf','setpts=2*PTS','-r','30',*codec,
    '-af','asetrate=24000,aresample=48000','-c:a','aac','-b:a','256k',
    out/'half.mp4'],check=True)

m = json.loads((out/'metrics.json').read_text())
assert len(m)==417 and min(row[3] for row in m)>0
assert m[231][3]<.02 and min(row[6] for row in m)>.22
assert max(row[5] for row in m)<.0001 and max(row[7] for row in m)<.0001
for joint,a,b in [(8,40,86),(8,94,128),(8,161,188),(9,163,183),(8,231,280),(9,235,269),(9,308,415)]:
    assert np.max(np.ptp([row[joint] for row in m[a:b+1]],axis=0))<.0001
rate,samples=wavfile.read(out/'Loi-Giang.wav')
assert rate==48000 and samples.shape==(416*800,2)
for name in ['film','wide','clean','compare','half']:
    path=out/(name+'.mp4')
    streams = json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams']
    v,a=streams
    print(name,v['width'],v['height'],v['nb_frames'],v['avg_frame_rate'],v['duration'],a['duration'])
    assert int(v['nb_frames'])==416 and int(a['sample_rate'])==48000 and a['channels']==2
    assert float(v['start_time'])==float(a['start_time'])==0
    secs=416/(30 if name=='half' else 60)
    assert max(abs(float(track['duration'])-secs) for track in streams)<.001
    sp.run(ff+['-xerror','-i',path,'-f','null','-'],check=True)

for name in ('film','wide'):
    arr = np.frombuffer(sp.check_output(ff+['-i',out/(name+'.mp4'),'-vf','scale=384:216',
              '-pix_fmt','rgb24','-an','-f','rawvideo','-']),dtype=np.uint8).reshape(416,216,384,3)
    bright=(arr.max(-1)>175).mean((1,2))*100
    white=(arr.min(-1)>=208).mean((1,2))*100
    assert white.argmax()==238
    print(name, [(f,round(float(bright[f]),2),round(float(white[f]),2)) for f in (46,91,162,205,215,231,238,245)])
    assert (np.abs(np.diff(arr.astype('i2'),axis=0)).sum((1,2,3))>0).all()
