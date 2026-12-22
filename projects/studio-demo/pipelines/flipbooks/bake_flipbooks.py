"""python projects/studio-demo/pipelines/flipbooks/bake_flipbooks.py (NumPy + Pillow): Studio Demo's four flipbooks. Tile order top-left to bottom-right.
RGB = energy, silhouette, erosion. All sampling is periodic in X for wrapped meshes.
"""
import numpy as np
from PIL import Image
from pathlib import Path
from math import tau

out=Path(__file__).resolve().parents[4]/'assets/raw/vfx'  # sources; optimize-assets.mjs beside this file makes the WebP the game loads
out.mkdir(parents=True,exist_ok=True)
N=256
v,u=(np.indices((N,N),dtype='float32')+.5)/N
x,y=u*2-1,v*2-1
r=np.hypot(x,y)
a=np.arctan2(y,x)
rng=np.random.default_rng(701)
lut=rng.random((256,256)).astype('float32')
def noise(x,y,n):
    X,Y=x*n,y*n
    i,j=np.floor(X).astype(int)%n,np.floor(Y).astype(int)%n
    h,k=X%1,Y%1
    h,k=h*h*(3-2*h),k*k*(3-2*k)
    l=(i+1)%n
    m=(j+1)%n
    return (lut[j,i]*(1-h)+lut[j,l]*h)*(1-k)+(lut[m,i]*(1-h)+lut[m,l]*h)*k
def cloud(x,y):
    return sum(w*noise(x,y,n) for n,w in [(5,.43),(10,.29),(20,.16),(40,.08),(80,.04)])
def bell(d,w): return np.exp(-(d/w)**2)
def clamp(x): return np.clip(x,0,1)
def bolt(n,offset,scale):
    samples=rng.uniform(-scale,scale,n)
    return np.interp(u,np.arange(n+1)/n,np.r_[samples,samples[0]])+offset
sheets={name:Image.new('RGB',(4*N,4*N)) for name in ['havoc_ink','energy_slash','frequency_arcs','impact_burst']}
def paint(name,core,mask,erosion):
    rgb=np.dstack([core,mask,erosion])
    sheets[name].paste(Image.fromarray((clamp(rgb)*255+.5).astype('uint8')),((i%4)*N,(i//4)*N))
for i in range(16):
    t=i/15
    q=cloud(u-.3*t,v+.25*t)
    z=cloud(u+.24*q-.2*t,v+.36*q+.23*t)
    plume=cloud(u+.39*z,v+.45*q+.43*t)
    mass=clamp((.87-abs(y+.2*t)+.76*(z-.54))*(.91+plume))
    paint('havoc_ink',mass*(.12+.62*plume)+.31*bell(plume-.63,.033),mass*1.48,z)
    stroke=y+.113*np.sin(tau*(u-.56*t))+.16*(z-.5)
    line=bell(stroke,.054)+.43*bell(stroke,.19)
    brush=bell(stroke,.41)*(.68+q)
    for k in range(12):
        d=stroke+(.19+.043*k)*(-1)**k+.066*np.sin((u+.1*k)*tau*(1+k%3)+4*t)
        b=bell(d,.009+.006*(k%4))*clamp(4*(noise(u-.7*t,v*.07+k,7)-.4))
        line+=b*.86
        brush+=b
    paint('energy_slash',line,brush,z)
    path=sum(bolt(n,0,w) for n,w in [(5,.32),(14,.17),(32,.065),(96,.025)])
    d=abs(y-path)
    for sign in [-1,1]:
        fork=path+sign*(.19+.24*np.sin(tau*(u+t)))+bolt(25,0,.085)
        d=np.minimum(d,abs(y-fork)*2.2)
    paint('frequency_arcs',bell(d,.017)+.38*bell(d,.068),bell(d,.155),q)
    star=bell(np.minimum(abs(x),abs(y)),.011+.095*np.exp(-9*r))*bell(r,.68-.27*t)
    rays=clamp((np.cos(23*a+np.sin(11*a)*5)-.91)*11)*bell(r-.24-.46*t,.19)
    ring=bell(r-.12-.74*t,.014+.019*t)
    h=star+ring*.71+rays*.58+bell(r,.18-.12*t)
    paint('impact_burst',h*1.5,h+bell(r,.44)*.57,z)
for name,im in sheets.items(): im.save(out/('flipbook_'+name+'.png'))
# Tangent-space ripples for the distortion pass.
q=cloud(u,v)
dx,dy=[np.roll(q,-1,k)-np.roll(q,1,k) for k in [1,0]]
Image.fromarray((clamp(np.dstack([.5+dx*4,.5+dy*4,q]))*255).astype('uint8')).save(out/'ripple_normal.png')
