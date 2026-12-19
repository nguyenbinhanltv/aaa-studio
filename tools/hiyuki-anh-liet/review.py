"""Compare the two 60 fps takes without changing either choreography or camera clock."""
import json
from pathlib import Path
import subprocess as sp
import numpy as np
from scipy.io import wavfile

out = Path('work/vfx-ref/hiyuki/anh-liet')
ref = out.parent/'student10/reference.mp4'
ff = ['ffmpeg','-v','error','-y']
codec = ['-c:v','libx264','-crf','15','-threads','6','-preset','fast','-pix_fmt','yuv420p',
         '-movflags','+faststart']
sp.run(ff+['-i',ref,'-i',out/'wide.mp4','-filter_complex',
    '[0:v]trim=start_frame=0:end_frame=451,setpts=PTS-STARTPTS[left];'
    '[left][1:v]hstack=inputs=2:shortest=1[pair]',
    '-map','[pair]','-map','1:a','-c:a','copy',*codec,out/'compare.mp4'],check=True)
# Each 60 Hz sample is shown once at 30 Hz. Rate conversion keeps sample alignment.
sp.run(ff+['-i',out/'film.mp4','-i',out/'Anh-Liet.wav',
    '-map','0:v','-map','1:a','-vf','setpts=2*PTS','-r','30',*codec,
    '-af','asetrate=24000,aresample=48000','-c:a','aac','-b:a','256k',
    out/'half.mp4'],check=True)

m = json.loads((out/'metrics.json').read_text())
assert len(m)==452 and min(row[3] for row in m)>0
assert m[288][3]<.02 and min(row[6] for row in m)>.22
assert max(row[5] for row in m)<.0001 and max(row[7] for row in m)<.0001
for joint,a,b in [(8,0,67),(8,81,128),(8,138,179),(9,86,133),(9,144,161),(9,172,178),
                  (8,288,338),(9,292,327),(8,383,450),(9,377,450)]:
    assert np.max(np.ptp([row[joint] for row in m[a:b+1]],axis=0))<.0001
cuts=[195,204,212,221,231,240]
path=json.loads((out/'arc.json').read_text())
for f in cuts:
    x,y,z=path[f][1]
    assert np.hypot(x,z-10.5)<.13 and .60<y<1.4, f
rate,samples=wavfile.read(out/'Anh-Liet.wav')
assert rate==48000 and samples.shape==(451*800,2)
for name in ['film','wide','clean','compare','half']:
    path=out/(name+'.mp4')
    streams = json.loads(sp.check_output(['ffprobe','-v','error','-show_streams','-of','json',path]))['streams']
    v,a=streams
    print(name,v['width'],v['height'],v['nb_frames'],v['avg_frame_rate'],v['duration'],a['duration'])
    assert int(v['nb_frames'])==451 and int(a['sample_rate'])==48000 and a['channels']==2
    assert float(v['start_time'])==float(a['start_time'])==0
    secs=451/(30 if name=='half' else 60)
    assert max(abs(float(track['duration'])-secs) for track in streams)<.001
    sp.run(ff+['-xerror','-i',path,'-f','null','-'],check=True)

for name in ('film','wide'):
    arr = np.frombuffer(sp.check_output(ff+['-i',out/(name+'.mp4'),'-vf','scale=384:216',
              '-pix_fmt','rgb24','-an','-f','rawvideo','-']),dtype=np.uint8).reshape(451,216,384,3)
    bright=(arr.max(-1)>175).mean((1,2))*100
    white=(arr.min(-1)>=208).mean((1,2))*100
    assert np.argmax(bright[287:293])+287==290
    for f in cuts:
        assert white[f]>white[f-3] and white[f]>white[f+3], f
    print(name, [(f,round(float(bright[f]),2),round(float(white[f]),2)) for f in [87,*cuts,248,288,290,299]])
    assert (np.abs(np.diff(arr.astype('i2'),axis=0)).sum((1,2,3))>0).all()

aac=np.frombuffer(sp.check_output(ff+['-i',out/'film.mp4','-vn','-f','f32le','-']),'<f4').reshape(-1,2)
assert len(aac)>=len(samples)
for f in [135,144,*cuts,248,288,290]:
    region=slice((f-1)*800,(f+3)*800)
    orig=samples[region,0].astype(float)/32768
    encoded=aac[region,0]
    correlation=np.corrcoef(orig,encoded)[0,1]
    lag=np.correlate(encoded,orig,'full').argmax()-len(orig)+1
    print(f,'sample lag',lag,'correlation',round(correlation,4))
    assert abs(lag)<=1 and correlation>.93
sp.run(ff+['-i',out/'compare.mp4','-vf',
   "select='eq(n,87)+eq(n,144)+eq(n,195)+eq(n,212)+eq(n,240)+eq(n,263)+eq(n,290)+eq(n,318)',scale=960:270,tile=1x8:padding=2",
   '-frames:v','1','-q:v','1',out/'compare.jpg'],check=True)
