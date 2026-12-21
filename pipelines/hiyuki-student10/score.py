"""Synthesize stereo Foley, elemental textures and impacts on the 60 Hz picture clock."""
import json
import subprocess as sp
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

out = Path('work/vfx-ref/hiyuki/student10')
hz, step, frames = 48000, 800, 2873
rng = np.random.default_rng(1010)
mix = np.zeros((frames * step, 2))
events = []


def noise(t, lo, hi):
    x = sosfilt(butter(2, [lo, hi], btype='bandpass', fs=hz, output='sos'), rng.normal(size=len(t)))
    return x / max(.001, x.std())


def tone(t, start, end, decay):
    return np.sin(2*np.pi*(end*t+(start-end)*decay*(-np.expm1(-t/decay))))


def layer(at, x, level, pan=0, tail=.024):
    p = round(at*step)
    assert p >= 0
    n = min(len(x), len(mix)-p)
    if n <= 0:
        return
    y = x[:n]*level
    k = min(n, round(hz*tail))
    y[-k:] *= np.linspace(1, 0, k)
    angle = (1+np.clip(pan, -1, 1))*np.pi/4
    mix[p:p+n, 0] += y*np.cos(angle)
    mix[p:p+n, 1] += y*np.sin(angle)


def cue(f, kind, amp=1., pan=0., length=.6, pitch=1.):
    events.append(dict(frame=f, sample=f*step, type=kind, gain=amp, pan=pan, seconds=length, pitch=pitch))
    t = np.arange(round(hz*length))/hz
    u = t/length
    def put(x, gain=1., position=pan):
        layer(f, x, gain*amp, position)
    def fall(speed):
        return -np.expm1(-t*1900)*np.exp(-u*speed)
    if kind in ('cut', 'wind', 'dive'):
        sign = np.sign(pan) or 1
        env = np.sin(np.pi*u)**1.5
        put(noise(t, 110, 640)*env, .27, pan-.25*sign)
        put(noise(t, 780, 4700)*env*u, .33, pan+.25*sign)
        put(tone(t, 520*pitch, 72*pitch, length*.42)*env, .17)
        if kind == 'cut':
            put(noise(t, 1800, 11500)*fall(14), .37)
            for ratio in (1, 1.51, 2.72):
                put(tone(t, 1950*ratio*pitch, 920*ratio*pitch, .038)*fall(5), .16/ratio)
    elif kind in ('hit', 'stone', 'thunder'):
        put(tone(t, 240*pitch, 46*pitch, .039)*fall(5), 1, 0)
        put(noise(t, 39, 162)*fall(3.9), .52)
        put(noise(t, 260, 1550)*fall(13), .49)
        put(noise(t, 1400, 10400)*fall(42), .43)
        if kind != 'hit':
            for i in range(round(38*length)):
                d = rng.random()**1.6
                s = t[:int(hz*rng.uniform(.014,.092))]
                chip = tone(s, rng.uniform(280,1800), 180, .018)*.46+noise(s,540,6100)
                layer(f+d*length*60, chip*np.exp(-s*80), .19*amp*(1-d)**.7, rng.uniform(-.96,.96), .003)
        if kind == 'thunder':
            for side in (-.8,.8):
                put(noise(t, 60, 480)*fall(3)*(.6+.4*np.sin(t*18+side)**2), .4, side)
    elif kind in ('arc', 'bolt'):
        flutter = (.12+.88*np.maximum(0, noise(t, 24, 85))**1.4)
        env = fall(6) if kind == 'bolt' else np.sin(np.pi*u)**.56
        put(np.tanh(noise(t, 1900, 12500)*flutter)*env, .25)
        put(np.tanh(3*tone(t, 226*pitch, 88*pitch, length*.48))*env, .14)
        put(noise(t, 260, 1700)*env, .16)
        if kind == 'bolt':
            put(noise(t, 1100, 6700)*fall(18), .65)
            put(tone(t, 1400*pitch, 71*pitch, .017)*fall(6), .56)
    elif kind in ('flame', 'rumble'):
        grow = np.sin(np.pi*u)**.66
        for side in (-.48,.48):
            wobble = .6+.4*np.sin(t*14*pitch+side+5*u*u)**2
            put(noise(t, 64, 540 if kind=='flame' else 205)*grow*wobble, .4, pan+side)
        if kind == 'flame':
            put(noise(t, 1350, 6000)*grow*np.maximum(0, noise(t, 33, 175))**2, .075)
    elif kind in ('chime','charge'):
        for j, ratio in enumerate((1, 1.501, 2.002, 2.755, 4.03)):
            freq = 392*pitch*ratio
            if kind == 'charge':
                x = tone(t,.42*freq,freq,length*.53)*np.sin(np.pi*u)**1.5
            else:
                x = np.sin(2*np.pi*freq*t)*fall(4+j/2)
            put(x, .39/ratio, pan+.23*(-1)**j)
        put(noise(t, 2400, 8500)*fall(6), .05)
    else:
        raise ValueError(kind)


cue(72,'charge',.46,-.22,1.02)
cue(83,'wind',.42,-.14,.48)
cue(110,'chime',.5,-.2,.6,1.5)
cue(130,'wind',.8,.4,.36)
cue(144,'bolt',.74,.58,.34,1.3)
cue(150,'chime',.48,.54,.6,2)
cue(165,'bolt',.42,-.26,.26)
cue(178,'dive',.78,0,.29)
for i,f in enumerate((195,204,212,221,231,240)):
    p = (-.36,.38,.62,-.65,.78,-.48)[i]
    cue(f-4,'wind',.57,p,.106)
    cue(f,'cut',.81+.045*i,p,.174,[1.2,.83,1.06,.74,1.41,.91][i])
cue(248,'cut',.62,.19,.29,1.35)
cue(256,'charge',.33,.1,.4,.68)
cue(281,'dive',1,0,.13)
cue(288,'stone',1.18,0,1.32)
cue(290,'bolt',.92,.1,.62)
cue(307,'arc',.32,0,.76)
cue(512,'arc',.7,-.3,.67)
cue(545,'wind',.68,-.3,.17)
cue(548,'bolt',.82,-.35,.38)
cue(558,'thunder',.92,-.34,1.02)
for i,f in enumerate((566,572,583)):
    cue(f,'bolt',.47,-.28+.14*i,.22,1.25-i*.19)
cue(623,'charge',.55,-.24,1.02,.56)
cue(633,'arc',.56,-.15,.8)
cue(684,'bolt',1.02,.15,.55)
cue(685,'arc',.97,.48,.54)
cue(697,'hit',.64,.58,.54,1.25)
cue(801,'arc',.47,0,.85)
cue(831,'rumble',.61,0,.8)
cue(856,'charge',.57,0,.42,.85)
cue(879,'hit',.85,0,.54)
cue(882,'thunder',1.,0,1.08,.9)
for i,p in enumerate((-.7,.67,-.15,.23,-.5,.48)):
    cue(881+i*.42,'arc',.37,p,2.59,1+i*.14)
cue(907,'rumble',.66,0,2.23)
cue(963,'bolt',.67,-.6,.48)
cue(988,'bolt',.65,.61,.39)
cue(1035,'stone',.61,0,1.02)
cue(1154,'charge',.47,.14,1.06,.7)
cue(1179,'arc',.54,.22,.66)
cue(1217,'bolt',.67,-.31,.25)
cue(1224,'thunder',1,.18,1.1)
cue(1242,'bolt',.62,.23,.39)
cue(1251,'charge',.57,.1,1.03,.49)
cue(1272,'rumble',.68,0,.73)
cue(1316,'bolt',.79,0,.45)
cue(1320,'stone',1.14,0,1.39,.82)
cue(1323,'stone',.58,-.65,.86,1.35)
cue(1326,'stone',.53,.65,.98,1.22)
cue(1361,'rumble',.46,0,1.45)
cue(1429,'stone',.48,0,1.38,.68)
for offset in (0,245):
    # A emphasizes airflow, B emphasizes low end. The second edit skips six frames.
    air, weight = (.69,1.21) if offset else (1.16,.82)
    cue(max(1538+offset,1788 if offset else 1537),'wind',.68*air,-.38,.34)
    cue(1544+offset,'cut',.73*air,-.36,.34,.58)
    cue(1546+offset,'flame',.93*air,-.35,1.02,1.65)
    cue(1571+offset,'rumble',.54*weight,-.32,.56)
    cue(1592+offset,'dive',1.04*air,.4,.29,.74)
    cue(1605+offset,'hit',.87*weight,.28,.57)
    cue(1609+offset,'stone',.79*weight,.39,.91,.92)
    cue(1610+offset,'flame',.87*weight,.36,1.37)
    cue(1616+offset,'rumble',.66*weight,.36,1.13)
cue(2071,'arc',.64,-.37,.31)
cue(2089,'bolt',.88,-.37,.54)
cue(2090,'hit',.62,-.36,.5,1.35)
cue(2112,'charge',.38,-.4,.36,1.18)
for i,(f,p) in enumerate([(2135,-.25),(2149,.19),(2163,-.24),(2198,-.14),(2206,.2)]):
    cue(f-6,'wind',.78,p,.16)
    cue(f,'cut',.78+.07*i,p,.23,[.86,1.1,.79,1.21,.74][i])
    cue(f+1,'bolt',.47,p,.24)
cue(2172,'arc',.58,-.2,.34)
cue(2208,'stone',.54,0,.65)
cue(2235,'wind',.77,-.08,.35)
cue(2249,'arc',.9,0,.27)
cue(2259,'chime',.74,.04,.24,2.02)
cue(2270,'dive',.97,0,.108)
cue(2275,'hit',.97,.16,.36,1.32)
cue(2282,'thunder',1.24,.13,1.45,.84)
cue(2282,'bolt',.81,.12,.59)
cue(2290,'arc',.56,.12,1.48)
cue(2328,'stone',.22,-.18,.57,1.75)
cue(2520,'wind',.32,0,.67)
cue(2546,'chime',.55,0,1.67)
cue(2554,'charge',.27,0,1.01,1.5)
for i,(f,p) in enumerate([(2571,-.15),(2590,.21),(2605,-.52),(2605,.52),(2620,0),(2655,-.1),(2668,.24)]):
    cue(f,'chime',.31,p,1.62,[1.25,1.5,1,2,1.875,2.5,3][i])
cue(2685,'charge',.41,0,.53,1.24)
cue(2703,'chime',.39,0,.59,1.5)
cue(2716,'wind',.49,.33,.29)
cue(2727,'chime',.58,0,1.79,.75)
for p in (-.6,.6):
    cue(2749,'chime',.46,p,1.98,1.25 if p<0 else 1.5)
    cue(2753,'wind',.28,p,1.38,1.65)
cue(2773,'chime',.22,0,1.6,2)

# Short early reflections, diffuse stereo tail, soft knee on loud transients.
dry = mix.copy()
for delay, gain in [(.033,.118),(.051,.087),(.095,.065),(.173,.045),(.256,.028),(.376,.015)]:
    n = int(delay*hz)
    mix[n:] += dry[:-n,::-1]*gain
mix = np.tanh(.82*mix)*.81
mix[-4800:] *= np.linspace(1,0,4800)[:,None]
with wave.open(str(out/'Student10.wav'),'wb') as wav:
    wav.setparams((2, 2, hz, len(mix), 'NONE', ''))
    wav.writeframes(np.rint(mix*32767).astype('<i2').tobytes())
events.sort(key=lambda x:x['frame'])
(out/'cues.json').write_text(json.dumps(events,indent=2))
print(len(events), 'layers, peaks', abs(mix).max(axis=0))
sp.run(['ffmpeg','-y','-v','error','-i',out/'reference.mp4','-i',out/'Student10.wav',
        '-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',
        out/'Student10-SFX.mp4'],check=True)
