"""Deterministic 48 kHz Foley, water and Kohaku dialogue on a 60 Hz clock."""
from pathlib import Path
import json
import numpy as np
from scipy import signal
from scipy.io import wavfile

root = Path('work/hiyuki-water/r1')
audio = root/'audio'
audio.mkdir(exist_ok=True)
sr=48000
N=sr*18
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
    sound=[]
    for ch in [-1,1]:
        if kind=='steel':
            x=sum(tone(t,f*(1+.001*ch))*np.exp(-t*k)*a for f,k,a in
                [(1168,3.4,.6),(1742,5,.34),(3127,7,.23),(5171,12,.1)])
            x+=band(n,4000,9300)*np.exp(-65*t)*.32
        elif kind=='air':
            x=(band(n,95,370)*.7+band(n,820,5350)*.29+tone(t,230,550,9)*.13)*np.sin(np.pi*u)**2
        elif kind=='hit':
            x=tone(t,53,198,31)*np.exp(-t*6)+.23*band(n,32,160)*np.exp(-t*4)
            x+=band(n,2100,9800)*np.exp(-t*39)*.24
        else:
            # Many small, upward chirping bubble collapses above a turbulent wave bed.
            x=band(n,120,810)*.37+band(n,1300,7000)*.23+band(n,3800,11600)*.1
            swell=(1-np.exp(-t*(61 if kind=='burst' else 6)))*np.exp(-u*(5 if kind=='burst' else 2.5))
            x*=swell
            for _ in range(int(duration*140)):
                i=int(n*rng.random()**1.44)
                v=t[:min(n-i,4200)]
                f=240*8**rng.random()
                x[i:i+len(v)]+=rng.uniform(.025,.35)*tone(v,f*1.22,-f*.36,42)*np.exp(-v*55)*(1-np.exp(-v*900))*(1-i/n)**2
        pos=np.clip(pan+(.95*(u-.5) if kind=='air' else 0),-.94,.94)
        sound.append(x*np.sqrt(1+ch*pos))
    data=np.column_stack(sound)*np.minimum(1,t[:,None]*740)*np.minimum(1,(duration-t[:,None])*10)
    data*=10**(level/20)/np.max(abs(data))
    start=frame*800
    mix[start:start+n]+=data
    save(name,data)
    events.append(dict(name=name,frame=frame,seconds=duration))

for a in [
('draw',71,.54,-17,'air',-.2),('oath',100,2.6,-19,'steel'),('stream',113,3.45,-18,'flow'),
('raise',284,.45,-13,'air'),('light',310,1.1,-15,'steel'),('first-swing',326,.4,-10,'air',-.25),
('basin',341,1.14,-10,'hit'),('crown',344,1.8,-7,'burst',-.24),('current',365,2.2,-12,'flow',.14),
('fall',439,1.36,-15,'burst',.42),('surge',494,.44,-12,'air'),('wake',502,1.65,-10,'flow'),
('right-to-left',517,.4,-10,'air',-.51),('cut-one',529,.66,-12,'hit',-.28),('crest-one',528,.82,-12,'burst',-.34),
('left-to-right',542,.41,-10,'air',.45),('cut-two',555,.65,-11,'hit',.29),('crest-two',552,.97,-11,'burst',.34),
('jump',573,.42,-12,'air',.45),('gather',585,1.36,-18,'flow'),('glint',608,1.39,-17,'steel'),
('roll',631,.44,-10,'air'),('curl',644,1.31,-11,'burst',-.22),('breaker',655,1.7,-7,'hit'),
('plume',659,2.72,-6,'burst'),('surf',675,4.22,-12,'flow'),('lift',844,.75,-21,'air'),
('flourish',888,.46,-16,'air'),('settle',917,1.85,-23,'steel')]:
    cue(*a)

profile=json.loads((root/'voice.json').read_text(encoding='utf8'))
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
    assert 2*meta['end_frame_exclusive']<=line['through']+1
    line.update(sha256=meta['sha256'],last=round(2*meta['end_frame_exclusive'],2),offset=start)
    save('kohaku-'+line['line'],mono)
    if audition:
        audition.append(np.zeros(round(.43*sr)))
    audition.append(mono)
    for delay,gain in [(0,1),(.054,.083),(.098,.06),(.151,.046),(.216,.029)]:
        i=start+int(sr*delay)
        voice[i:i+len(mono)]+=mono[:,None]*gain
wavfile.write(root/'Kohaku.wav',sr,np.round(np.concatenate(audition)*32767).astype(np.int16))
env=np.sqrt(np.mean(voice.reshape(1080,800,2)**2,axis=(1,2)))
env=np.convolve(np.clip(env*3.9,0,.82),[.12,.2,.36,.2,.12],mode='same')
(root/'mouth.json').write_text(json.dumps(env.tolist()))
duck=1-np.interp(np.arange(N)/800,np.arange(1080),np.clip(env*1.3,0,.55))
mix=np.tanh(mix*1.35)*.87
combined=voice+mix*duck[:,None]
combined*=min(1,.82/abs(combined).max())
save('mix',combined)
save('sfx',mix)
save('kohaku',voice)
(audio/'cues.json').write_text(json.dumps(dict(**profile,fx=events),ensure_ascii=False,indent=2),encoding='utf8')
print('Peak dBFS',20*np.log10(abs(combined).max()))
