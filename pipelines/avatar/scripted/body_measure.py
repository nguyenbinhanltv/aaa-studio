"""The body pictures as tables for body.py: how wide, how deep, where the arms and legs are, at every height.

  PYTHON pipelines/avatar/scripted/body_measure.py PICTURES RECIPE.json OUT.json

Needs Pillow and NumPy. Metres; x = her left +, y = back +, z = up, soles at 0. Reads `pictures.body` of the recipe:
  row [pixel row of the soles in the front picture, 0], top_row (first row of the figure), metres_per_pixel
  neck {z, centre_y}      fixes the depth: at this height the middle of the neck lies at centre_y
  legs_below              height under which the figure is two legs
  arm [from, to]          stretch of x that is arm; arm_above: the arms lie above this height
  only [{z:[a,b], value: half|front, use: her_left|her_right|left|right}]   where a pouch or a buckle hides one side
OUT.json: trunk z half front back (half = widest point), leg z inner outer front back, arm x top bottom, shoulder x top, and
`picture` = how to turn metres into pixels. The side pictures may lean differently; the last line says by how much."""
import json,sys
from pathlib import Path
import numpy as np
from PIL import Image
pics,RECIPE,OUT=[Path(a) for a in sys.argv[1:4]];Q=json.loads(RECIPE.read_text())['pictures']['body'];TOP,SOLE,MM=Q['top_row'],Q['row'][0],Q['metres_per_pixel'];V={}
def figure(a):
    e=np.concatenate([a[:6].reshape(-1,3),a[:,:6].reshape(-1,3),a[:,-6:].reshape(-1,3)]);return np.abs(a-np.median(e,0)).max(2)>16
for v in('front','back','left','right'):
    m=figure(np.asarray(Image.open(pics/f'body-{v}.png').convert('RGB')).astype(float));w=m.sum(1);ys=np.where(w>22)[0];s=(SOLE-TOP)/(ys[-1]-ys[0]);xs=np.where(m.sum(0)>3)[0];V[v]=dict(m=m,r=int(ys[-1]),k=s*MM,c=float((xs[0]+xs[-1])/2+.5))
def runs(v,z,gap=3,least=5):
    r=np.where(V[v]['m'][int(round(V[v]['r']-z/V[v]['k']))])[0]
    if not len(r):return []
    c=np.where(np.diff(r)>gap)[0];return [(a,b+1) for a,b in zip([r[0],*r[c+1]],[*r[c],r[-1]]) if b-a>=least]
def side(v,z):
    r=runs(v,z);a,b=((q-V[v]['c'])*V[v]['k'] for q in(r[0][0],r[-1][1]));return (a,b) if v=='left' else (-b,-a)
def across(v,z):
    s=1 if v=='front' else -1;return sorted(tuple(sorted((s*(a-V[v]['c'])*V[v]['k'],s*(b-V[v]['c'])*V[v]['k']))) for a,b in runs(v,z))
only=lambda z,val:next((q['use'] for q in Q.get('only',[]) if q['value']==val and q['z'][0]<z<q['z'][1]),None)
V['left']['c']=V['right']['c']=0.;a,b=runs('left',Q['neck']['z'])[0][0],runs('left',Q['neck']['z'])[-1][1];V['left']['c']=(a+b)/2-Q['neck']['centre_y']/V['left']['k']
Z=[z for z in np.arange(.03,Q['neck']['z']-.05,.01) if not only(z,'front')];d=[np.subtract(side('right',z),side('left',z)) for z in Z];V['right']['c']=float(-np.median(d)/V['right']['k']);d=np.abs([np.subtract(side('right',z),side('left',z)) for z in Z])
smooth=lambda q:np.convolve(np.pad(q,1,'edge'),[.25,.5,.25],'valid');put=lambda T:{k:[round(float(q),4) for q in(w if k in('z','x') else smooth(np.array(w)))] for k,w in T.items()}
T={k:[] for k in('z','half','front','back')};G={k:[] for k in('z','inner','outer','front','back')};A={k:[] for k in('x','top','bottom')};S={'x':[],'top':[]}
def depth(z):
    l,r=side('left',z),side('right',z);u=only(z,'front');return {'left':l[0],'right':r[0]}.get(u,(l[0]+r[0])/2),(l[1]+r[1])/2
for z in np.arange(.003,Q['neck']['z']-.05,.005):
    f=[across(v,z) for v in('front','back')];u=only(z,'half');L=[q[-1][1] for q in f];r=[-q[0][0] for q in f];y=depth(z)
    for k,q in zip(T,(z,np.mean(L if u=='her_left' else r if u=='her_right' else L+r),*y)):T[k].append(q)
for z in np.concatenate([np.arange(.003,.16,.004),np.arange(.16,Q['legs_below'],.0065)]):
    f=[across(v,z) for v in('front','back')];i=[x for q in f if len(q)>1 for x in(q[-1][0],-q[0][1])];y=depth(z)
    for k,q in zip(G,(z,np.mean(i) if i else .001,np.mean([x for q in f for x in(q[-1][1],-q[0][0])]),*y)):G[k].append(q)
def columns(x,rows):
    out=[]
    for v in('front','back'):
        for s in(1,-1):
            r=np.where(V[v]['m'][:,int(round(V[v]['c']+s*x/V[v]['k']-.5))])[0];zz=(V[v]['r']-r)*V[v]['k'];zz=zz[zz>rows]
            if len(zz):out.append((zz[0],zz[-1]-V[v]['k']))
    return np.mean(out,0)
for x in np.arange(*Q['arm'],.007):
    for k,q in zip(A,(x,*columns(x,Q['arm_above']))):A[k].append(q)
for x in np.arange(.04,Q['arm'][0],.006):S['x'].append(x);S['top'].append(columns(x,Q['arm_above'])[0])
for i,z in enumerate(T['z']):          # above this height the outline holds the arms: the trunk keeps its last width there
    if z>Q['arm_above'] and i:T['half'][i]=T['half'][i-1]
out={'about':'outer edge of the drawn outline in metres, mean of the pictures that show it','trunk':put(T),'leg':put(G),'arm':put(A),'shoulder':put(S),'picture':{v:{'row0':q['r'],'metres_per_pixel':round(q['k'],8),'zero_column':round(q['c'],2)} for v,q in V.items()}}
OUT.write_text('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v) for k,v in out.items())+'\n}\n')
for n in('trunk','leg','arm','shoulder'):
    t=out[n];ks=list(t);print(n,*ks);m=len(t[ks[0]])
    for i in range(0,m,max(1,m//14)):print('  ',*['%.4f'%t[k][i] for k in ks])
print('left and right picture differ by',round(1000*float(np.median(d)),1),'mm (median)',round(1000*float(np.percentile(d,90)),1),'mm (90%)')
