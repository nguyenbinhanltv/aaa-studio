"""Pose-space controls, in seconds. IK targets live in stage space until baking."""
from math import sin, pi

# Strike centres, yaw impulse (signed), lead time, stop in milliseconds.
HITS = {
    'Combo_1': ([.133], .16, .066, 50),
    'Combo_2': ([.217], -.22, .085, 56),
    'Combo_3': ([.117,.267], .19, .063, 52),
    'Combo_4': ([.333], .12, .093, 84),
    'Skill_Resonance': ([.17], .21, .065, 58),
    'Skill_Forte': ([.165,.31,.45,.58,.875], .17, .062, 50),
    'Ultimate_Liberation': ([1.667], .29, .135, 98),
    'Clash_Finisher': ([.967], .22, .09, 90),
    'Dodge_Counter': ([.105], .13, .06, 64),
}
# Apex controls split the ascent, supernatural suspension and gravity-driven fall.
FLIGHTS = {
    'Combo_3': [(.12,.248,.38,.355)],
    'Combo_4': [(.194,.282,.365,.54)],
    'Skill_Forte': [(.20,.638,.80,.685),(.80,.808,.87,.64)],
    'Ultimate_Liberation': [(.55,.87,1.50,1.32),(1.98,2.004,2.28,1.0)],
}
# foot, contact, release, pose to pin to. Blend out before the swing leg lifts.
PLANTS = {
    'Combo_1': [('fl',0,.09,0), ('fr',0,.09,0), ('fl',.167,.34,.165)],
    'Combo_2': [('fr',0,.06,0), ('fl',.31,.41,.31)],
    'Combo_3': [('fl',0,.06,0), ('fl',.39,.46,.39),('fr',.39,.46,.39)],
    'Combo_4': [('fl',0,.13,0), ('fr',0,.11,0), ('fl',.365,.568,.365), ('fr',.365,.55,.365)],
    'Skill_Resonance': [('fl',0,.09,0),('fr',0,.08,0),('fl',.245,.37,.245)],
    'Skill_Forte': [('fr',0,.067,0), ('fl',.875,1.06,.88),('fr',.875,1.04,.88)],
    'Ultimate_Liberation': [('fl',0,.48,0),('fr',0,.48,0),('fl',2.28,2.62,2.42),('fr',2.28,2.62,2.42)],
    'Dodge_Counter': [('fl',0,.044,0),('fl',.202,.31,.21)],
    'Clash_Finisher': [('fl',1.05,1.20,1.05)]
}

def shape(c,t,p,ease):
    if c.name not in HITS: return p
    hits,twist,lead,_ = HITS[c.name]
    i=min(range(len(hits)),key=lambda j:abs(hits[j]-t))
    d=t-hits[i]
    if c.name=='Combo_3' and i: twist=-twist
    if -lead<d<.069:
        # Remap pose time on each side of the strike, preserving contact.
        u=1+d/lead if d<0 else d/.069
        warp = lead*(ease((.62+abs(twist)*.45,.04,.91,.47),u)-u) if d<0 else .069*(ease((.22,.68,.39,1),u)-u)
        for k in ('sw','hr','er','hl','el','chest','hrot'):
            weight={'chest':.38,'hrot':.12,'sw':.94}.get(k,.79)
            p[k]=c.value(k,t+warp*weight)
        wind=sin(pi*u)**2
        impulse=twist*wind*(1 if d<0 else -.42)
        for key,gain in [('hrot',1),('chest',-1.36)]:
            yaw,pitch,roll=p[key]
            p[key]=(yaw+gain*impulse,pitch,roll-impulse*.23)
        x,y,z=p['hips']
        p['hips']=(x-impulse*.16,y,z-wind*.034)
    for a,peak,b,height in FLIGHTS.get(c.name,[]):
        if a<t<b:
            x,y,z=p['hips']
            edge=a if t<peak else b
            altitude=height+(c.value('hips',edge)[2]-height)*((t-peak)/(edge-peak))**2
            p['hips']=(x,y,altitude)
            for k in ('fl','fr'):
                fx,fy,fz,r,s=p[k]
                p[k]=(fx,fy,max(0,fz+altitude-z),r,s)
    for foot,a,b,sample in PLANTS.get(c.name,[]):
        w=ease('inout',min(1,(t-a+.035)/.035,(b+.055-t)/.055))
        if w>0:
            x,y,_,yaw,_=c.value(foot,sample)
            p[foot]=tuple(u+(v-u)*w for u,v in zip(p[foot],(x,y,0,yaw,0)))
    return p

def timeline(c,info):
    S=c.samples
    dt=c.dur/c.frames
    norm=lambda t:round(max(0,min(1,t/c.dur)),6)
    curve=[]
    for i in range(c.frames):
        m=(S[i+1]['root']-S[i]['root'])/dt
        curve.append([norm(i*dt),round(m.y,5),round(-m.x,5)])
    curve.append([1,0,0])
    events=[]
    for e in info['events']:
        at=e['t']
        if e['name']=='hit':
            f=round(at*c.frames)
            axis=lambda j:(S[j]['tip']-S[j]['hilt']).normalized()
            peak=max(range(max(1,f-2),min(c.frames,f+2)+1),key=lambda j:axis(j).angle(axis(j-1)))
            start=norm((peak-1)*dt)
            events.append(dict(hitboxActive=[at,norm(at*c.dur+.032)],hitstopMs=92 if e.get('final') else HITS[c.name][3],
                smearStart=start,smearEnd=norm((peak+1)*dt),vfxSpawn=e.get('arc',{}).get('t0',start),distortionPulse=at,sfxTrigger=at))
    extras={'Skill_Echo':[(.54,77)],'Parry_Deflect':[(0,95)],'Skill_Resonance':[(.29,74)],'Ultimate_Liberation':[(.5,60),(1.867,65)]}
    for t,ms in extras.get(c.name,[]):
        events.append(dict(hitboxActive=[norm(t),norm(t+.03)],hitstopMs=ms,smearStart=None,smearEnd=None,
                           vfxSpawn=norm(t),distortionPulse=norm(t),sfxTrigger=norm(t)))
    return dict(duration=c.dur,lungeVelocityCurve=curve,strikes=events,
                footLocks=[[k,norm(a),norm(b)] for k,a,b,_ in PLANTS.get(c.name,[])],
                cues=[dict(name=e['name'],vfxSpawn=e['t'],sfxTrigger=e['t']) for e in info['events'] if e['name'] in ('swing','step','land','sheathe','leap','cast')])
