"""Deterministic 48 kHz Foley, katana accents and Kohaku dialogue on a 60 Hz clock."""
from pathlib import Path
import json
import numpy as np
from scipy import signal
from scipy.io import wavfile

import sys
kit=sys.argv[1]
assert kit in ('unity', 'jade')
studio = '--studio' in sys.argv
root = Path('work/hiyuki-twin')/kit
frames=425 if kit=='unity' else 992
audio = Path('work/audio-plan/studio')/kit if studio else root/'audio'
audio.mkdir(parents=True,exist_ok=True)
sr=48000
N=frames*800
rng=np.random.default_rng(1640)
mix=np.zeros((N,2))
voice=np.zeros_like(mix)
events=[]

def save(name,x):
    assert np.isfinite(x).all() and np.max(abs(x)) < 1
    wavfile.write(audio/(name+'.wav'),sr,np.round(x*32767).astype(np.int16))

def band(n,lo,hi):
    b=signal.butter(2,[lo,hi],btype='bandpass',fs=sr,output='sos')
    v=signal.sosfilt(b,rng.normal(size=n))
    return v/(v.std()+1e-8)

def tone(t,f,drop=0,rate=18):
    return np.sin(2*np.pi*(f*t+drop*(1-np.exp(-t*rate))/rate))

def cue(name,frame,duration,level,kind,pan=0):
    t=np.arange(round(sr*duration))/sr
    u=t/duration
    n=len(t)
    # Same pulse and geometry for both ears. Air and grit decorrelate independently.
    contact_ms = rng.uniform(.55, 1.05) if kind=='hit' else rng.uniform(.16,.29)
    point = rng.uniform(.19, .57)
    sound=[]
    for ch in [-1,1]:
        if kind=='steel':
            x=sum(tone(t,f*(1+.001*ch))*np.exp(-t*k)*a for f,k,a in
                [(1168,3.4,.6),(1742,5,.34),(3127,7,.23),(5171,12,.1)])
            x+=band(n,4000,9300)*np.exp(-65*t)*.27
            x+=band(n,1050,3200)*np.exp(-70*abs(t-.014))*.15
        elif kind=='air':
            speed=np.sin(np.pi*u)
            x=(.47*band(n,115,510)+.62*speed*band(n,590,2400)+.32*speed**3*band(n,2600,6500))*speed**2
            x+=.08*np.sin(np.cumsum(2*np.pi*(420+3100*speed)/sr))*speed**4
        elif kind=='hit':
            x=.63*tone(t,53,198,31)*np.exp(-t*7)+.16*band(n,32,160)*np.exp(-t*5)
            x+=band(n,2100,9800)*np.exp(-t*39)*.24
        elif kind=='rune':
            x=(tone(t,92,25,2)*.36+tone(t,185+ch*2,58,2)*.24+band(n,100,790)*.39+band(n,1800,4300)*.046)
            x*=np.sin(np.pi*u)**.48*(.75+.25*np.cos(t*(19+8*u)))
        elif kind=='snap':
            x=(band(n,1000,8300)*.5+tone(t,619,260,47)*.36+band(n,210,470))*np.exp(-44*t)
            x+=.42*band(n,2700,6000)*np.exp(-68*abs(t-.032))
        elif kind=='bell':
            f0=[554,740,831,1109,1397][frame%5]
            x=sum(tone(t,f0*m*(1+ch*.0008))*np.exp(-t*k)*a for m,k,a in [(1,2.5,.56),(2.01,3.4,.28),(3.78,7,.2),(5.83,8,.133)])
        elif kind=='dust':
            x=band(n,84,620)*np.exp(-u*5)+.13*band(n,1100,3700)*np.exp(-u*4)
        else:
            x=band(n,1600,9100)*np.exp(-u*7)*.17
            for _ in range(round(duration*86)):
                i=int(n*rng.random()**1.7)
                v=t[:min(n-i,10950)]
                f0=rng.choice([1244,1661,2217,2489,2959,3322])*rng.uniform(.97,1.04)
                x[i:i+len(v)]+=rng.uniform(.09,.52)*tone(v,f0,74,65)*np.exp(-v*22)*(1-np.exp(-v*1900))*(1-i/n)**1.4
        if kind in ('hit','steel'):
            modes = [(192,29,.65),(337,34,.9),(481,42,.73),(813,53,.4),(1540,77,.24)] if kind=='hit' else [
                (760,12,.45),(1193,9,.66),(2470,16,.51),(3963,24,.43),(6280,32,.26)]
            for j,(hz,decay,weight) in enumerate(modes):
                coupling=weight*np.sin(np.pi*(j+1)*point)/np.hypot(1,hz*contact_ms*.001)
                x+=.58*coupling*tone(t,hz)*np.exp(-t*decay)
        pos=np.clip(pan+(.95*(u-.5) if kind=='air' else 0),-.94,.94)
        sound.append(x*np.sqrt(1+ch*pos))
    data=np.column_stack(sound)*np.minimum(1,t[:,None]*740)*np.minimum(1,(duration-t[:,None])*10)
    data*=10**(level/20)/np.max(abs(data))
    start=frame*800
    mix[start:start+n]+=data
    save(name,data)
    events.append(dict(name=name,frame=frame,seconds=duration))

if kit=='unity':
    cue('cloth',28,.34,-25,'dust')
    cue('latch',62,.21,-15,'snap')
    cue('rose',64,.69,-21,'bell')
    for i,h in enumerate([87,112,125,134,150,165]):
        pan=[-.37,-.23,.15,-.16,.31,-.26][i]
        cue('edge'+str(i),h-6,.17+i*.005,-12+i*.4,'air',pan)
        cue('shard'+str(i),h,.27+i*.026,-16+i*.27,'glass',-pan)
        cue('cut'+str(i),h-1,.24,-12 if i in (0,3,5) else -15,'hit',pan)
    cues=[('brake',175,.35,-14,'dust'),('collapse',178,.43,-13,'rune'),('chime',196,.18,-16,'bell'),
          ('split',206,.23,-10,'snap'),('core',209,.95,-5,'hit'),('blast',209,.85,-9,'dust'),
          ('wall',212,1.7,-12,'glass'),('spikes',221,.68,-14,'steel'),('crystal',229,1.13,-17,'bell'),
          ('scatter',246,.64,-20,'glass'),('fade',263,.53,-23,'glass'),('metal',294,.59,-17,'air'),
          ('click',301,.24,-12,'snap'),('shine',301,1.29,-20,'steel'),('cloth2',338,.32,-28,'dust')]
else:
    cues=[('cloth',223,.38,-23,'dust'),('draw',237,.84,-17,'steel'),('turn',315,.45,-20,'dust')]
    for i,h in enumerate([339,385,424,471,500]):
        sign=(-1)**i
        cues.extend([('wind'+str(i),h-11,.35,-11,'air',.32*sign),('cut'+str(i),h,.58,-10,'hit',-.21*sign),
            ('steel'+str(i),h,.74,-18,'steel',.23*sign),('spark'+str(i),h+4,.42,-21,'glass')])
    cues.extend([('heel',374,.24,-16,'dust'),('needle',393,.25,-16,'snap'),('pierce',429,.47,-13,'snap'),
        ('orbit',502,.72,-12,'rune'),('wake',525,.49,-19,'dust'),('draw-in',608,1.88,-11,'rune'),
        ('leaves',628,1.38,-19,'glass'),('jade',652,1.12,-14,'bell'),('rupture',728,1.04,-6,'hit'),
        ('gust',729,.82,-10,'dust'),('chips',735,1.14,-12,'glass'),('ring1',754,.62,-13,'air',-.51),
        ('ring2',784,.45,-11,'air',.42),('ring3',807,.32,-12,'air',-.38),('break',826,.4,-8,'snap'),
        ('rift',828,1.54,-5,'hit'),('roar',828,1.52,-9,'dust'),('cracks',837,.82,-11,'glass',.54),
        ('cracks2',853,1.32,-14,'glass',-.57),('tail',886,1.81,-20,'rune'),('seal',934,.45,-24,'snap'),
        ('resolve',1004,1.57,-23,'bell')])
    cues=[(a,b-146,*rest) for a,b,*rest in cues]
for args in cues:cue(*args)
profile=json.loads((root/'voice.json').read_text(encoding='utf8'))
if studio:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'voice/voicevox'))
    import sora
    import subprocess
    takes={c['name']:c for c in json.loads((sora.out/'cues.json').read_text(encoding='utf8'))}
    for line in profile['takes']:
        meta=takes[line['line']]
        assert meta['frame']==line['frame'] and meta['text']==line['text']
        mono=.52*sora.cached_take(meta)
        for delay,gain in [(0,1),(.054,.083),(.098,.06),(.151,.046),(.216,.029)]:
            i=line['frame']*800+int(sr*delay)
            voice[i:i+len(mono)]+=mono[:N-i,None]*gain
    env=np.sqrt(np.mean(voice.reshape(frames,800,2)**2,axis=(1,2)))
    env=np.convolve(np.clip(env*3.9,0,.82),[.12,.2,.36,.2,.12],mode='same')
    np.testing.assert_allclose(env,json.loads((sora.out/(kit+'-mouth.json')).read_text()),atol=1e-7)
    duck=1-np.interp(np.arange(N)/800,np.arange(frames),np.clip(env*1.3,0,.55))
    bed=np.tanh(mix*1.35)*.87
    final=voice+bed*duck[:,None]
    final*=min(1,.8/np.max(abs(signal.resample_poly(final,4,1,axis=0))))
    save('voice',voice)
    save('sfx',bed)
    save('mix',final)
    dest=Path('src/studio/hiyuki-twin')/(kit+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(audio/'mix.wav'),'-metadata','artist=VOICEVOX:九州そら',
                    '-c:a','libmp3lame','-q:a','0',str(dest)],check=True)
    print(kit,frames,'frames, verified mouth envelope,',len(events),'effects')
    sys.exit()
audition=[]
for line in profile['takes']:
    meta=line.pop('source')
    r,raw=wavfile.read(meta['wav'])
    mono=raw.astype(float)/32768
    mono=signal.sosfilt(signal.butter(2,95,'highpass',fs=r,output='sos'),mono)
    mono=signal.resample_poly(mono,160,147) if r==44100 else signal.resample_poly(mono,sr,r)
    mono=np.tanh(mono*1.78)
    mono*=.52/max(abs(mono))
    start=800*line['frame']-round(meta['first_sample']*sr/r)
    if start<0:
        mono=mono[-start:]
        start=0
    assert 2*meta['end_frame_exclusive']<=line['through']+1
    line.update(sha256=meta['sha256'],last=round(2*meta['end_frame_exclusive'],2),offset=start)
    save('kohaku-'+line['line'],mono)
    if audition:
        audition.append(np.zeros(round(.43*sr)))
    audition.append(mono)
    for delay,gain in [(0,1),(.054,.083),(.098,.06),(.151,.046),(.216,.029)]:
        i=start+int(sr*delay)
        voice[i:i+len(mono)]+=mono[:N-i,None]*gain
wavfile.write(root/'Kohaku.wav',sr,np.round(np.concatenate(audition)*32767).astype(np.int16))
env=np.sqrt(np.mean(voice.reshape(frames,800,2)**2,axis=(1,2)))
env=np.convolve(np.clip(env*3.9,0,.82),[.12,.2,.36,.2,.12],mode='same')
(root/'mouth.json').write_text(json.dumps(env.tolist()))
duck=1-np.interp(np.arange(N)/800,np.arange(frames),np.clip(env*1.3,0,.55))
mix=np.tanh(mix*1.35)*.87
combined=voice+mix*duck[:,None]
combined*=min(1,.82/abs(combined).max())
save('mix',combined)
save('sfx',mix)
save('kohaku',voice)
(audio/'cues.json').write_text(json.dumps(dict(**profile,fx=events),ensure_ascii=False,indent=2),encoding='utf8')
print('Peak dBFS',20*np.log10(abs(combined).max()))
