"""The dressed body from the kit's body, the pictures and a recipe. No number of a character is in this file.

  Blender --background base-body.blend --python-exit-code 1 --python pipelines/avatar/scripted/body.py -- RECIPE.json PICTURES MEASURES.json OUT.blend

base-body.blend: a form mesh (vertex groups named after the bones) and an armature, T-pose, metres, facing -Y, her left = +X,
soles at z=0. PICTURES: body-{front,back,left,right}.png. MEASURES.json: what body_measure.py wrote.
Recipe (metres and degrees; "angle" is counted from the front, + toward her left; every section is described with examples in
.agents/skills/agent-built-character/references/recipe-body.md):
  body.warp                fits the form AND the armature: legs, foot, arm (x table, drop, back, hand scale), neck (z table, scales, y shift)
  body.outline_inset       the drawn outline lies this far outside the surface
  body.tubes[]             garments made of rings. axis trunk | leg | arm; z or x = ring positions; measured:true reads the pictures' measures (offset = outwards);
                           profile = rows that overrule them (null = keep measured): trunk [z,half,front,back] leg [z,in,out,front,back] arm [x,top,bottom,y,half depth];
                           sides, power (corner roundness [[z,n]]), form ([[z,share of the form's own section]]), bridge (cloth spans hollows 0..1), smooth (passes over the form's sections), tilt ([[z,rise from front to back,rise at the sides]]),
                           arms {z,rows,columns,back (hole moved this many columns to the back),soft,relax (reach in metres and passes of the smoothing round the hole),front_top,back_top,sleeve{x}|absent=open hole}, neck {half,front,back,z_front,z_side,z_back,rows,rise}, legs {bridge,sag,z,blend},
                           opening [[z,from,to]], folds {count,depth,from,to,turn}, close lip|wall|solid (lip = edge turned in and capped inside; wall = full inner skin, for bands, open fronts and skirts that legs pass through), thickness, lip (depth of the turned-in edge), pair (makes _L and _R),
                           under [names] + under_gap (.004): lies under those garments: wherever it comes closer than the gap it is pushed in
  body.feet[]              boots and shoes: a leg tube that ends in a foot: z, foot_from, width [[y,half]], centre [[y,dx]], sole {top [[y,z]], bottom [[y,z]], welt, breast}
  body.skin[]              pieces cut from the form: axis, from, to, max_radius [[z,r]], pair
  body.parts[]             name + pieces[] of kind box | plate | disc | ring: size, points, bevel, dome, bar, corner, bend; place {on,z,angle|x,gap,facing,lean} or {at,facing,lean}; move [u,v,w]; turn; picture {view,quad} or colour
  body.paint{}             per object: size, shade, inside, colour | gradient [[z,colour]] | views{front,back,left,right:{area,skip,mirror,use}}, erode, side [deg,deg], side_z; stripes[{view,polygon|line,width,colour}]
Prints WARNING lines for whatever later steps would trip over and one BODY line with the totals."""
import bpy,bmesh,json,sys,math
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
WARN=[]
def warn(t):WARN.append(t);print('WARNING',t)
def tab(t,x):
    """Table [[x,a,...],...] read at x, linear, held at its ends; a null cell takes no part."""
    n=len(t[0]);out=[]
    for i in range(1,n):
        r=[(q[0],q[i]) for q in t if q[i] is not None];out.append(np.interp(x,*zip(*sorted(r))))
    return out[0] if n==2 else out
def sm(a,b,x):t=np.clip((np.asarray(x,float)-a)/(b-a),0,1);return t*t*(3-2*t)
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def spow(v,n):return np.sign(v)*np.abs(v)**(2/n)
MIRROR=np.array([-1.,1,1])

# ---------------------------------------------------------------- the one warp of form and armature
def make_warp(w):
    def warp(P):
        P=np.array(P,float).reshape(-1,3);x,y,z=P.T.copy();s=np.sign(x);a=np.abs(x);L,F,A,N=w['legs'],w['foot'],w['arm'],w['neck']
        k=(1-sm(*F['z'],z));front=np.minimum(y-F['y'],0);y=y-front*(1-F['front_scale'])*k;z=z+F['raise']*k*sm(0,-.05,front)
        a=a+tab(L['x'],z);y=y+tab(L['y'],z)
        k=sm(*A['from_x'],a)*sm(*A['from_z'],z);wx,wy,wz=A['wrist'];h=k*sm(wx-.05,wx,a)*(A['hand_scale']-1)
        y=y+h*(y-wy)+k*A['back'];z=z+h*(z-wz)-k*A['drop'];a=a+k*(tab(A['x'],a)-a)
        k=sm(*N['from_z'],z)*(1-sm(*N['to_x'],a));y=y+k*((N['y_scale']-1)*(y-N['y'])+tab(N['y_shift'],z));a=a*(1+k*(N['x_scale']-1));z=z+k*(tab(N['z'],z)-z)
        return np.stack([s*a,y,z],1)
    return warp

# ---------------------------------------------------------------- a mesh made of grids
class Shell:
    def __init__(s,name):s.name=name;s.fit=None;s.P=np.zeros((0,3));s.loc=np.zeros((0,3));s.g=[];s.isl=[];s.src=[None]
    def add(s,p,loc=None):
        p=np.asarray(p,float);n=len(s.P);q=p.reshape(-1,3);s.P=np.r_[s.P,q];s.loc=np.r_[s.loc,np.zeros_like(q) if loc is None else np.asarray(loc,float).reshape(-1,3)];return np.arange(n,n+len(q)).reshape(p.shape[:-1])
    def grid(s,G,src=0,scale=1.,skip=()):s.isl.append(scale);s.g.append((np.asarray(G),src,len(s.isl)-1,set(skip)))
    def faces(s):
        F=[]
        for G,src,i,skip in s.g:
            d=lambda a,b:np.linalg.norm(s.P[a]-s.P[b],axis=-1)
            u=np.r_[0,np.cumsum(np.maximum(d(G[:,1:],G[:,:-1]).mean(0),1e-4))];v=np.r_[0,np.cumsum(np.maximum(d(G[1:],G[:-1]).mean(1),1e-4))]
            for r in range(G.shape[0]-1):
                for c in range(G.shape[1]-1):
                    if (r,c) in skip:continue
                    q=[(G[r,c],u[c],v[r]),(G[r,c+1],u[c+1],v[r]),(G[r+1,c+1],u[c+1],v[r+1]),(G[r+1,c],u[c],v[r+1])];o=[]
                    for e in q:
                        if e[0] not in [t[0] for t in o]:o.append(e)
                    if len(o)>2:F.append(([int(t[0]) for t in o],[(t[1],t[2]) for t in o],i,src))
        return F
    def normals(s,F=None):
        n=np.zeros_like(s.P)
        for f,*_ in F or s.faces():
            p=s.P[f];c=np.cross(p[2]-p[0],p[-1]-p[1] if len(f)>3 else p[2]-p[1])
            n[f]+=c
        return unit(n)
    def relax(s,mask,times,amount=.5):
        if not len(mask):return
        A={}
        for f,*_ in s.faces():
            for a,b in zip(f,f[1:]+f[:1]):A.setdefault(a,set()).add(b);A.setdefault(b,set()).add(a)
        ids=[i for i in mask if i in A]
        for _ in range(times):
            new=np.array([s.P[list(A[i])].mean(0) for i in ids]);s.P[ids]+=(new-s.P[ids])*amount
wrap=lambda r:np.concatenate([r,r[...,:1]],-1)
def close(s,ends,mode,t,scale=.3):
    """lip: the edge is turned in by t, runs `lip` deep inside and is capped there. wall: a full inner skin. solid: the end is only capped."""
    if s.fit:s.fit(s)
    F=s.faces();N=s.normals(F);edge={}
    for f,*_ in F:
        for a,b in zip(f,f[1:]+f[:1]):edge[(a,b)]=1
    if mode=='wall':
        n0=len(s.P);q=s.P;out=(N*(q-q.mean(0))).sum();sg=1 if out>0 else -1;inner=s.add(q-sg*N*t)
        for G,src,i,skip in list(s.g):s.grid(inner[G],-1,scale,skip)
        nxt={a:b for a,b in edge if (b,a) not in edge};nb={}
        for a,b in edge:nb.setdefault(a,set()).add(b);nb.setdefault(b,set()).add(a)
        while nxt:
            a=next(iter(nxt));loop=[a]
            while (b:=nxt.pop(loop[-1]))!=a:loop.append(b)
            L=np.array(loop);e=[]
            for v in loop:
                k=[w for w in nb[v] if w not in loop] or [v];e.append(q[v]-q[k].mean(0))
            mid=s.add((s.P[L]+s.P[inner[L]])/2+unit(np.array(e))*t*.3);s.grid(np.stack([wrap(L),wrap(mid),wrap(inner[L])]),0,.6)
        return
    for rings,lip in ends:
        R=[np.asarray(r) for r in rings];p=s.P[R[0]];q=s.P[R[1]]
        if mode=='solid':c=R[0]
        else:
            sg=1 if (N[R[0]]*(p-p.mean(0))).sum()>0 else -1;used=[R[0]];run=0
            for a,b in zip(R,R[1:]):
                if run>=lip:break
                used.append(b);run+=np.linalg.norm(s.P[a]-s.P[b],axis=1).mean()
            I=[s.add(s.P[r]-sg*N[r]*t) for r in used];mid=s.add((p+s.P[I[0]])/2+unit(p-q)*t*.3)
            s.grid(np.stack([wrap(R[0]),wrap(mid),wrap(I[0])]),0,.6);s.grid(np.stack([wrap(i) for i in I]),-1,scale);c=I[-1]
        h=len(c)//2;s.grid(np.stack([c[:h],c[::-1][:h]],1),-1 if mode!='solid' else 0,scale)

def tuck(trees,gap,reach=.012,deep=.004):
    """Fitting of a garment that lies under others: along its own normal it keeps `gap` metres from their inner side. The push fades out softly.
    A surface met at a slant (the rim of a hole that a sleeve comes out of) does not push, nor one that already lies more than `deep` further in: that is a sleeve outside the hole, or a fault for the profile."""
    def fit(s):
        F=s.faces();ids=sorted({i for f,*_ in F for i in f});nb={i:set() for i in ids};most=0
        for f,*_ in F:
            for a,b in zip(f,f[1:]+f[:1]):nb[a].add(b);nb[b].add(a)
        for _ in range(5):
            N=s.normals(F);N=N*(1 if (N[ids]*(s.P[ids]-s.P[ids].mean(0))).sum()>0 else -1);need=np.zeros(len(s.P))
            for i in ids:
                for t in trees:
                    h=t.ray_cast(Vector(s.P[i]-N[i]*reach),Vector(N[i]),reach+gap)
                    if h[0] is not None and abs(h[1].dot(Vector(N[i])))>.7 and h[3]>reach-deep:need[i]=max(need[i],reach+gap-h[3])
                    q,_,_,far=t.find_nearest(Vector(s.P[i]),gap)
                    if q is not None and (q-Vector(s.P[i])).dot(Vector(N[i]))>-.3*far:need[i]=max(need[i],gap-far)
            if need.max()<2e-4:break
            d=need.copy()
            for _ in range(2):d=np.array([max(d[i],.8*max(d[j] for j in nb[i])) if i in nb and nb[i] else d[i] for i in range(len(d))])
            for _ in range(4):d=np.array([max(need[i],np.mean([d[j] for j in nb[i]])) if i in nb and nb[i] else d[i] for i in range(len(d))])
            most=max(most,need.max());s.P-=N*d[:,None]
        if most:print(f'under: {s.name} pushed in by up to {1000*most:.1f} mm')
    return fit

# ---------------------------------------------------------------- sections
def hull_radius(X,Y):
    p=np.c_[X,Y];o=sorted(map(tuple,p));H=[]
    for part in(o,o[::-1]):
        h=[]
        for q in part:
            while len(h)>1 and (h[-1][0]-h[-2][0])*(q[1]-h[-2][1])-(h[-1][1]-h[-2][1])*(q[0]-h[-2][0])<=0:h.pop()
            h.append(q)
        H+=h[:-1]
    H=np.array(H);K=np.roll(H,-1,0);out=[]
    for d in unit(p):
        e=K-H;den=d[0]*e[:,1]-d[1]*e[:,0];ok=np.abs(den)>1e-12;den=np.where(ok,den,1);t=(H[:,0]*e[:,1]-H[:,1]*e[:,0])/den;u=(H[:,0]*d[1]-H[:,1]*d[0])/den
        g=ok&(t>0)&(u>=-1e-6)&(u<=1+1e-6);out.append(t[g].max() if g.any() else 0)
    return np.array(out)
class Trunk:
    """Normalised cross-sections of the trunk per height: the form's own section (smoothed, hollows spanned) mixed with a superellipse."""
    M=96
    def __init__(s,form,g,prof,z0,z1):
        s.z=np.arange(z0-.02,z1+.02,.008);s.phi=np.arange(s.M)*2*np.pi/s.M;X=[];Y=[];br=g.get('bridge',.6);raw=[]
        h,f,b=prof(s.z);sn,cs=np.sin(s.phi),np.cos(s.phi)
        for z,hh,ff,bb in zip(s.z,h,f,b):
            m,d=(ff+bb)/2,(bb-ff)/2;r=np.ones(s.M)*np.nan
            for i in range(s.M):
                v=Vector((hh*sn[i],d*cs[i],0));hit=form.ray_cast(Vector((0,m,z))+v*3,-v,v.length*3)
                if hit[0] is not None:r[i]=3-hit[3]/v.length
            ok=~np.isnan(r)&(r>.2);r=np.interp(np.arange(s.M),np.where(ok)[0],r[ok],period=s.M) if ok.sum()>s.M//2 else np.ones(s.M);r=(r+np.roll(r[::-1],1))/2;raw.append(r)
        raw=np.array(raw)
        for _ in range(g.get('smooth',10)):raw=np.apply_along_axis(lambda q:np.convolve(np.pad(q,1,'edge'),[.25,.5,.25],'valid'),0,raw)
        for z,r in zip(s.z,raw):
            n=float(tab(g.get('power',[[0,2.2]]),z));w=float(tab(g.get('form',[[0,0]]),z));r=r*(1-br)+br*hull_radius(r*sn,r*cs)
            for _ in range(2):r=(np.roll(r,1)+2*r+np.roll(r,-1))/4
            x,y=r*sn,r*cs;x=x/np.abs(x).max();y=2*(y-y.min())/(y.max()-y.min())-1
            x,y=w*x+(1-w)*spow(sn,n),w*y+(1-w)*spow(cs,n);X.append(x/np.abs(x).max());Y.append(2*(y-y.min())/(y.max()-y.min())-1)
        s.X,s.Y,s.prof=np.array(X),np.array(Y),prof
    def at(s,phi,z):
        phi,z=np.broadcast_arrays(np.asarray(phi,float),np.asarray(z,float));i=np.clip((z-s.z[0])/.008,0,len(s.z)-1.001);j=(phi%(2*np.pi))/(2*np.pi)*s.M;a,b=i.astype(int),j.astype(int);u,v=i-a,j-b;c=(b+1)%s.M;b=b%s.M
        q=lambda T:(T[a,b]*(1-v)+T[a,c]*v)*(1-u)+(T[a+1,b]*(1-v)+T[a+1,c]*v)*u
        h,f,k=s.prof(z);return np.stack([h*q(s.X),(f+k)/2+(k-f)/2*q(s.Y),z],-1)
def profile(M,g,axis,inset):
    """Function position -> measured half widths and depths plus the offset, overruled by the garment's own profile rows."""
    o=g.get('offset',0.)-inset;sg={'trunk':(1,-1,1),'leg':(-1,1,-1,1),'arm':(1,-1,0,1)}[axis];key={'trunk':('z','half','front','back'),'leg':('z','inner','outer','front','back'),'arm':('x','top','bottom')}[axis];own=g.get('profile',[])
    def f(z):
        z=np.asarray(z,float);out=[]
        for i,s in enumerate(sg):
            v=np.interp(z,M[axis][key[0]],M[axis][key[i+1]])+s*o if g.get('measured') and i+1<len(key) else None
            r=sorted((q[0],q[i+1]) for q in own if v is not None or q[i+1] is not None)
            if r and v is None:v=np.interp(z,*zip(*r))
            elif r:
                for (z0,a0),(z1,a1) in zip(r,r[1:]):
                    if a0 is not None and a1 is not None:v=np.where((z>=z0-1e-9)&(z<=z1+1e-9),a0+(a1-a0)*(z-z0)/(z1-z0),v)
            if v is None:raise SystemExit(f"{g['name']}: no values for '{key[i+1] if i+1<len(key) else ('y','half depth')[i-2]}'")
            out.append(v)
        return out
    return f

# ---------------------------------------------------------------- garments
def trunk_tube(s,g,M,form,inset):
    C=g.get('sides',48);z=np.array(g['z'],float);prof=profile(M,g,'trunk',inset);arms,neck,legs=g.get('arms'),g.get('neck'),g.get('legs')
    top=arms['z'][1] if arms else z.max();T=Trunk(form,g,prof,min(z.min(),top),max(z.max(),top));op=g.get('opening');base=np.arange(C+1)*2*np.pi/C
    def phis(h):
        if not op:return np.broadcast_to(base,(len(h),C+1))
        a,b=tab(op,h);a,b=np.radians(a),np.radians(b);t=np.linspace(0,1,C+1)[None];return (np.pi-a)[:,None]+(2*np.pi-(b-a))[:,None]*t       # from her right edge round the back to her left edge
    ph=phis(z);Z=np.repeat(z[:,None],C+1,1);rows=[T.at(ph,Z)];allphi=[ph]
    if arms:
        n=arms['rows'];t=np.arange(1,n+1)/n;zs=arms['z'][0]+t*(arms['z'][1]-arms['z'][0]);zf=arms['z'][0]+t*(arms['front_top']-arms['z'][0]);zb=arms['z'][0]+t*(arms['back_top']-arms['z'][0]);ph=phis(zs)
        k=sm(0,math.pi/2,np.abs(ph%np.pi-np.pi/2))          # 0 at the top of the shoulder, 1 at the middle of front and back
        front=np.cos(ph)<0;Z=zs[:,None]*(1-k)+k*np.where(front,zf[:,None],zb[:,None]);rows.append(T.at(ph,Z));allphi.append(ph)
    if neck:
        last=rows[-1][-1];n=neck['rows'];pz=neck['z_side'];ph=phis(np.array([pz]))[0];c=np.cos(ph);sn=np.sin(ph);m=(neck['front']+neck['back'])/2;d=(neck['back']-neck['front'])/2;oval=np.stack([neck['half']*sn,m+d*c,pz+np.where(c<0,(neck['z_front']-pz)*c*c,(neck['z_back']-pz)*c*c)],1)
        R=[]
        for k in range(1,n+1):
            t=k/n;q=last*(1-t)+oval*t;q[:,2]=last[:,2]+(oval[:,2]-last[:,2])*t**(1+neck.get('hollow',2)*sn**2);R.append(q)
        for k in range(1,1+(2 if neck.get('rise') else 0)):q=oval.copy();q[:,2]+=neck['rise']*k/2;R.append(q)
        rows.append(np.array(R));allphi.append(np.repeat(ph[None],len(R),0))
    Q=np.concatenate(rows);ph=np.concatenate(allphi)
    if g.get('tilt'):a,b=tab(g['tilt'],Q[...,2]);Q[...,2]+=a*np.cos(ph)/2+b*np.sin(ph)**2
    if (f:=g.get('folds')):
        d=f['depth']*sm(f['from'],f['to'],Q[...,2])*np.cos(f['count']*ph+math.radians(f.get('turn',0)));Q[...,:2]+=np.stack([np.sin(ph),np.cos(ph)],-1)*d[...,None]
    if op:G=s.add(Q)
    else:G=s.add(Q[:,:-1]);G=wrap(G)
    skip=set();ends=[];R0=len(z)-1;lip=g.get('lip',.03)
    if arms:
        n,c=arms['rows'],arms['columns'];mid=np.sin(ph[R0+n//2]);loops=[]
        for side in(1,-1):
            m=int(np.argmax(mid*side))-side*arms.get('back',0);cs=[m+side*j for j in range(-(c//2),c//2+1)]          # from the back edge of the hole to its front edge
            if op is None:cs=[q%C for q in cs]
            skip|={(r,min(a,b) if abs(a-b)==1 else max(a,b)) for r in range(R0,R0+n) for a,b in zip(cs,cs[1:])}
            loops.append((side,[(R0,q) for q in cs]+[(R0+k,cs[-1]) for k in range(1,n)]+[(R0+n,q) for q in cs[::-1]]+[(R0+k,cs[0]) for k in range(n-1,0,-1)]))
    s.grid(G,0,1.,skip)
    if arms:
        near=set()
        for side,l in loops:
            loop=np.array([G[a] for a in l]);near|=set(np.where(np.min(np.linalg.norm(s.P[:,None]-s.P[loop][None],axis=2),1)<arms.get('soft',.03))[0])
            if not (sl:=arms.get('sleeve')):continue
            x=np.array(sl['x'],float);tp,bt,yc,hd=profile(M,{**sl,'name':g['name']+' sleeve'},'arm',inset)(x);N=len(loop);a=-np.pi/2+np.pi*2*(arms['columns']/2-np.arange(N))/N;n=sl.get('power',2.15)
            ring=np.stack([np.repeat(x[:,None]*side,N,1),yc[:,None]+hd[:,None]*spow(np.cos(a),n)[None],((tp+bt)/2)[:,None]+((tp-bt)/2)[:,None]*spow(np.sin(a),n)[None]],-1)
            S=s.add(ring);full=np.concatenate([loop[None],S]);s.grid(wrap(full));near|=set(S[:2].ravel());ends.append((list(S[::-1]),sl.get('lip',lip)))
        if neck:r=R0+arms['rows'];near|=set(G[r-1:r+2].ravel())
        s.relax(near,arms.get('relax',6))
    if legs:
        B,H=legs['bridge'],C//2;lp=profile(M,{**legs,'name':g['name']+' legs'},'leg',inset);lz=np.array(legs['z'],float);p,q=s.P[G[-1,H]],s.P[G[-1,0]];t=np.arange(1,B)/B
        br=p*(1-t)[:,None]+q*t[:,None];br[:,2]-=legs['sag']*np.sin(np.pi*t)**.7;br[:,0]=0;bi=s.add(br);N=H+B;near=set(bi)
        for side in(1,-1):
            loop=np.r_[G[-1,np.arange(H+1) if side>0 else (C-np.arange(H+1))],bi];a=2*np.pi*(np.arange(N)-B/2)/N;xi,xo,f,b=lp(lz);n=tab(legs.get('power',[[0,2.2]]),lz)[:,None]
            ring=np.stack([side*((xi+xo)/2)[:,None]+side*((xo-xi)/2)[:,None]*spow(np.sin(a)[None],n),((f+b)/2)[:,None]+((b-f)/2)[:,None]*spow(np.cos(a)[None],n),np.repeat(lz[:,None],N,1)],-1)
            k=legs.get('blend',2);start=s.P[loop]
            for i in range(k):
                w=(i+1)/(k+1);m=start.copy();m[:,2]=lz[i];ring[i]=m*(1-w)+ring[i]*w
            S=s.add(ring);s.grid(wrap(np.concatenate([loop[None],S])));ends.append((list(S[::-1]),legs.get('lip',lip)))
            near|={int(v) for v in np.r_[S[:k+2].ravel(),G[-3:].ravel()] if abs(s.P[v,0])<legs.get('soft',.06)}
        s.relax(near,legs.get('relax',6));s.P[bi,0]=0
        ends.append(([r[:-1] for r in G],lip))
    elif op is None:
        ends+=[([r[:-1] for r in G],lip),([r[:-1] for r in G[::-1]],neck.get('lip',lip) if neck else lip)]
    close(s,ends,g.get('close','lip'),g['thickness'])
def limb_tube(s,g,M,inset,axis):
    p=np.array(g['x' if axis=='arm' else 'z'],float);C=g.get('sides',28);a=np.arange(C)*2*np.pi/C;v=profile(M,g,axis,inset)(p);n=tab(g.get('power',[[0,2.2]]),p)[:,None];sn,cs=spow(np.sin(a)[None],n),spow(np.cos(a)[None],n)
    if axis=='arm':t,b,y,d=[q[:,None] for q in v];R=np.stack([np.repeat(p[:,None],C,1),y+d*cs,(t+b)/2+(t-b)/2*sn],-1)
    else:i,o,f,b=[q[:,None] for q in v];R=np.stack([(i+o)/2+(o-i)/2*sn,(f+b)/2+(b-f)/2*cs,np.repeat(p[:,None],C,1)],-1)
    G=s.add(R);s.grid(wrap(G));l=g.get('lip',.03);close(s,[(list(G),l),(list(G[::-1]),l)],g.get('close','lip'),g['thickness'])
def foot_tube(s,g,M,inset):
    z=np.array(g['z'],float);C=g.get('sides',28);a=np.arange(C)*2*np.pi/C;prof=profile(M,g,'leg',inset);S=g['sole'];zf,z0=g['foot_from'],z.min()
    def ring(h):
        q=np.repeat(h,C).astype(float)
        for _ in range(8):
            i,o,f,b=prof(q);n=tab(g.get('power',[[0,2.2]]),q);y=(f+b)/2+(b-f)/2*spow(np.cos(a),n);t=tab(S['top'],y);q=np.where(h<zf,t+(h-z0)*(zf-t)/(zf-z0),h)
        k=1-sm(zf,zf+.05,q);t=tab(g['width'],y);t=t/np.repeat(t.reshape(-1,C).max(1),C);sx=spow(np.sin(a),n)*(1-k*(1-t));sx/=np.abs(sx).max();return np.stack([(i+o)/2+k*tab(g.get('centre',[[0,0]]),y)+(o-i)/2*sx,y,q],1)
    R=np.array([ring(h) for h in z]);A=R[-1];t=np.roll(A,-1,0)-np.roll(A,1,0);n=unit(np.stack([-t[:,1],t[:,0],0*t[:,0]],1));n*=np.sign((n*(A-A.mean(0))).sum());B=A+n*S['welt'];y0=S.get('breast')
    if y0 is not None:
        for c in range(C):
            d=(c+1)%C
            if (B[c,1]-y0)*(B[d,1]-y0)<0:
                hi,lo=(c,d) if B[c,1]>y0 else (d,c);B[hi,1],B[lo,1]=y0+.0015,y0-.0015
    B[:,2]=tab(S['top'],B[:,1]);D=B.copy();D[:,2]=tab(S['bottom'],B[:,1]);E=(B+D)/2;G=s.add(np.concatenate([R,B[None],E[None],D[None]]));s.grid(wrap(G));h=C//2
    c=G[-1];s.grid(np.array([[c[i],c[-i%C]] for i in range(0,h+1)]),0,.4)
    close(s,[(list(G),g.get('lip',.05))],'lip',g['thickness'])

# ---------------------------------------------------------------- small hard parts
def part(s,g,built):
    """Small closed pieces, made in local axes (u right as seen from outside, v up, w outwards) and set on a garment or at a point."""
    s.raw=[]
    for pc in g['pieces']:
        pl={**g.get('place',{}),**pc.get('place',{})};off=np.array(pc.get('move',[0,0,0]),float);w,h,d=(list(pc.get('size',[0,0,0]))+[0,0])[:3];d=pc.get('depth',d);a=math.radians(pl.get('angle',0))
        if 'on' in pl:
            z=pl['z'];o=np.array([math.sin(a),-math.cos(a),0]);tree,yc=built[pl['on']];st=np.array([0,yc,z])+o
            if 'x' in pl:st=np.array([pl['x'],-1.,z]);o=np.array([0,-1.,0])
            hit=tree.ray_cast(Vector(st),Vector(-o))
            if hit[0] is None:raise SystemExit(f"{g['name']}: nothing of {pl['on']} at z {z}")
            org=np.array(hit[0]);n=hit[1]*(1 if hit[1].dot(Vector(o))>0 else -1);surface=math.degrees(math.atan2(n.x,-n.y))
        else:surface=None;org=np.array(pl['at'],float)
        f=math.radians(pl.get('facing',surface if surface is not None and 'x' not in pl else pl.get('angle',0)));e=math.radians(pl.get('lean',0));out=np.array([math.sin(f),-math.cos(f),0]);u=np.array([math.cos(f),math.sin(f),0]);v=np.array([0,0,1.]);v,out=v*math.cos(e)-out*math.sin(e),out*math.cos(e)+v*math.sin(e)
        r=math.radians(pc.get('turn',0));u,v=u*math.cos(r)+v*math.sin(r),v*math.cos(r)-u*math.sin(r);A=np.stack([u,v,out]);org=org+out*pl.get('gap',0)
        s.src.append(pc);src=len(s.src)-1;pc['_out']=out;kind=pc['kind']
        def world(V):
            V=np.asarray(V,float)+off;lo,hi=V.reshape(-1,3).min(0),V.reshape(-1,3).max(0);W=V.copy()
            if pc.get('bend'):W[...,2]-=V[...,0]**2/(2*pc['bend'])
            return s.add(org+W@A,(V-lo)/np.maximum(hi-lo,1e-9))
        if kind in('box','plate'):
            pts=pc.get('points') or [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];bm=bmesh.new();lo=[bm.verts.new((*q,0)) for q in pts];hi=[bm.verts.new((*q,d)) for q in pts];m=len(pts);bm.faces.new(lo[::-1]);bm.faces.new(hi)
            for i in range(m):bm.faces.new((lo[i],lo[(i+1)%m],hi[(i+1)%m],hi[i]))
            if pc.get('bevel'):bmesh.ops.bevel(bm,geom=list(bm.edges),offset=pc['bevel'],segments=2,profile=.6,affect='EDGES',clamp_overlap=True)
            bm.normal_update();bm.verts.index_update();V=np.array([q.co for q in bm.verts]);ids=world(V)
            for q in bm.faces:
                i=[p.index for p in q.verts];n=np.array(q.normal);k=2 if abs(n[2])>.5 else int(np.argmax(np.abs(n[:2])));ax=[(1,2),(0,2),(0,1)][k];s.raw.append(([int(ids[j]) for j in i],[tuple(V[j][list(ax)]) for j in i],(src,k,bool(n[k]>0),0 if k==2 else tuple(np.round(n,2))),src))
            bm.free()
        elif kind=='disc':
            n=pc.get('sides',16);t=np.arange(n)*2*np.pi/n;q=pc.get('dome',0);V=np.array([[(w/2*k*math.cos(i),w/2*k*math.sin(i),z) for i in t] for k,z in((.9,0),(1,d*.15),(1,d*.6),(.85,d),(.5,d+q*.75))]);G=world(V);s.grid(wrap(G),src)
            for c in(G[0],G[-1]):s.grid(np.stack([c[:n//2],c[::-1][:n//2]],1),src)
        elif kind=='ring':
            n=pc.get('sides',32)//4;cr=min(pc.get('corner',w/2),w/2,h/2)-1e-5;bar=pc['bar'];V=[]
            for sx,sy,t0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
                for i in range(n):t=math.radians(t0+90*i/max(1,n-1));x,y=math.cos(t),math.sin(t);V.append([(sx*(w/2-cr)+(cr-bar*p)*x,sy*(h/2-cr)+(cr-bar*p)*y,d*q) for p,q in((0,.2),(0,.7),(.25,1),(.75,1),(1,.7),(1,.2),(.8,0),(.2,0))])
            G=world(V);G=np.concatenate([G,G[:1]]);s.grid(wrap(G),src)
        else:raise SystemExit('unknown kind '+kind)

# ---------------------------------------------------------------- pictures and paint
class Pictures:
    def __init__(s,folder,meta):s.f,s.meta,s.c=Path(folder),meta,{}
    def raw(s,v):
        if v not in s.c:
            im=bpy.data.images.load(str(s.f/f'body-{v}.png'));w,h=im.size;a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(h,w,4)[::-1,:,:3]*255.;bpy.data.images.remove(im)
            e=np.concatenate([a[:6].reshape(-1,3),a[:,:6].reshape(-1,3),a[:,-6:].reshape(-1,3)]);s.c[v]=(a,np.abs(a-np.median(e,0)).max(2)>16)
        return s.c[v]
    def px(s,v,h,z):
        m=s.meta[v];return m['zero_column']+(h if v in('front','left') else -np.asarray(h))/m['metres_per_pixel']-.5,m['row0']-np.asarray(z)/m['metres_per_pixel']
    def box(s,v,b,shape):
        if isinstance(b[0],(list,tuple)):          # a polygon [[h,z],...] instead of a box [h0,z0,h1,z1]
            q=np.array(b,float);c,r=s.px(v,q[:,0],q[:,1]);J,I=np.meshgrid(np.arange(shape[1])+.5,np.arange(shape[0])+.5);return in_poly(J,I,np.stack([c,r],1))
        c,r=s.px(v,np.array([b[0],b[2]]),np.array([b[1],b[3]]));M=np.zeros(shape,bool);c0,c1=sorted(c);r0,r1=sorted(r);M[max(0,round(r0)):max(0,round(r1)),max(0,round(c0)):max(0,round(c1))]=1;return M
    def plate(s,v,q,erode):
        a,m=s.raw(v);m=m.copy();a=a.copy()
        for d in(1,-1):          # close pin holes where the cloth has the colour of the background, then keep off the drawn outline
            for _ in range(4):
                e=m if d>0 else ~m;t=e.copy();t[1:]|=e[:-1];t[:-1]|=e[1:];t[:,1:]|=e[:,:-1];t[:,:-1]|=e[:,1:];m=t if d>0 else ~t
        for _ in range(erode):m[1:-1,1:-1]=m[1:-1,1:-1]&m[:-2,1:-1]&m[2:,1:-1]&m[1:-1,:-2]&m[1:-1,2:]
        for b in q.get('skip',[]):m&=~s.box(v,b,m.shape)
        if q.get('mirror'):
            i=np.clip(np.round(2*s.meta[v]['zero_column']-1-np.arange(m.shape[1])).astype(int),0,m.shape[1]-1);am,mm=a[:,i],m[:,i]
            for b in q['mirror']:B=s.box(v,b,m.shape);a[B],m[B]=am[B],mm[B]
        A=np.zeros_like(m)
        for b in q['area']:A|=s.box(v,b,m.shape)
        return fill(a,m&A)
def fill(a,m):
    """Colours outside the mask come from the nearest masked pixels, softly (pull-push)."""
    h,w=m.shape;n=int(2**math.ceil(math.log2(max(h,w))));A=np.zeros((n,n,3));W=np.zeros((n,n,1));A[:h,:w]=a*m[...,None];W[:h,:w,0]=m;L=[(A,W)]
    while L[-1][0].shape[0]>1:
        p,q=L[-1];sh=lambda t:t[::2,::2]+t[1::2,::2]+t[::2,1::2]+t[1::2,1::2];p,q=sh(p),sh(q);k=np.maximum(q,1e-9);L.append((p/k*(q>0),(q>0)*1.))
    up=L[-1][0]
    for p,q in L[-2::-1]:
        up=up.repeat(2,0).repeat(2,1);b=np.pad(up,((1,1),(1,1),(0,0)),'edge');up=(b[:-2,1:-1]+b[2:,1:-1]+b[1:-1,:-2]+b[1:-1,2:]+4*b[1:-1,1:-1])/8;up=np.where(q>0,p,up)
    return up[:h,:w]
def sample(a,c,r):
    h,w=a.shape[:2];c=np.clip(c,0,w-1.001);r=np.clip(r,0,h-1.001);i,j=r.astype(int),c.astype(int);u,v=(r-i)[:,None],(c-j)[:,None];return (a[i,j]*(1-v)+a[i,j+1]*v)*(1-u)+(a[i+1,j]*(1-v)+a[i+1,j+1]*v)*u
def in_poly(h,z,P):
    k=np.zeros(h.shape,bool);P=np.array(P,float)
    for (x0,y0),(x1,y1) in zip(P,np.roll(P,-1,0)):
        if y0!=y1:k^=((y0>z)!=(y1>z))&(h<(x1-x0)*(z-y0)/(y1-y0)+x0)
    return k
def stripe_mask(st,h,z):
    if 'polygon' in st:return in_poly(h,z,st['polygon'])
    k=np.zeros(h.shape,bool);L=np.array(st['line'],float)
    for a,b in zip(L,L[1:]):d=b-a;t=np.clip(((h-a[0])*d[0]+(z-a[1])*d[1])/max(d@d,1e-12),0,1);k|=np.hypot(h-a[0]-t*d[0],z-a[1]-t*d[1])<st['width']/2
    return k
def colour_of(s,spec,pics,pos,nrm,loc,src):
    out=np.zeros((len(pos),3));plates={}
    def surface(sp,i):
        p,n=pos[i],nrm[i]
        if 'picture' in sp:
            q=sp['picture'];c,r=pics.px(q['view'],*np.array(q['quad'],float).T);u,v=loc[i,0],loc[i,1];w=[(1-u)*v,u*v,u*(1-v),(1-u)*(1-v)];col=sample(pics.raw(q['view'])[0],sum(a*b for a,b in zip(w,c)),sum(a*b for a,b in zip(w,r)));edge=np.array(q.get('edge',col.mean(0)),float);return np.where((n@sp['_out']>q.get('facing',.55))[:,None],col,edge)
        if 'views' not in sp:
            if 'gradient' in sp:return np.stack(tab([[g[0],*g[1]] for g in sp['gradient']],p[:,2]),1)
            return np.repeat(np.array(sp['colour'],float)[None],len(p),0)
        V=sp['views']
        def view(v,h):
            use=V[v].get('use',v);key=(id(sp),use)
            if key not in plates:plates[key]=pics.plate(use,V[use],sp.get('erode',5))
            return sample(plates[key],*pics.px(use,h,p[:,2]))
        horizontal=np.hypot(n[:,0],n[:,1]);b=sm(-.3,.3,n[:,1])[:,None];col=view('front',p[:,0])*(1-b)+view('back',p[:,0])*b if 'front' in V else 0
        if 'left' in V:
            k=sm(*sp.get('side',[52,72]),np.degrees(np.arctan2(np.abs(n[:,0]),np.abs(n[:,1]))))*horizontal
            for z0,z1 in sp.get('side_z',[[-9,9]]):k=k*sm(z0,z0+.03,p[:,2])*(1-sm(z1-.03,z1,p[:,2]))
            side=np.where((p[:,0]>0)[:,None],view('left',p[:,1]),view('right' if 'right' in V else 'left',p[:,1]));col=side if 'front' not in V else col*(1-k[:,None])+side*k[:,None]
        return col
    for k in np.unique(src):
        i=np.where(src==k)[0]
        if k==-1:out[i]=spec.get('inside',[60,50,48])
        else:
            sp=spec if k==0 else s.src[k];out[i]=surface(sp,i)
            if k==0:
                for st in spec.get('stripes',[]):
                    v=st['view'];p,n=pos[i],nrm[i];h=p[:,0] if v in('front','back') else p[:,1];see={'front':-n[:,1],'back':n[:,1],'left':n[:,0],'right':-n[:,0]}[v]>st.get('facing',.05);m=see&stripe_mask(st,h,p[:,2]);out[i[m]]=st['colour']
    return out
def pack(sizes,gap=.012):
    """Shelf packing into the unit square: returns the scale and the corner of every island."""
    o=sorted(range(len(sizes)),key=lambda i:-sizes[i][1]);lo,hi=0,100.
    def put(k):
        x=y=gap;row=0;pos={}
        for i in o:
            w,h=sizes[i][0]*k,sizes[i][1]*k
            if x+w+gap>1:x=gap;y+=row+gap;row=0
            if w+2*gap>1 or y+h+gap>1:return None
            pos[i]=(x,y);x+=w+gap;row=max(row,h)
        return pos
    for _ in range(40):
        m=(lo+hi)/2
        if put(m):lo=m
        else:hi=m
    return lo,put(lo)
def finish(s,spec,pics,F=None,mesh=None,group=None):
    """Shell -> Blender object with outward faces, packed UV map and a painted texture."""
    if mesh is None:
        F=F or s.faces();isl={};keys=[]
        for f in F:keys.append(isl.setdefault(f[2],len(isl)))
        lo=np.full((len(isl),2),9e9);hi=-lo;sc=[s.isl[k] if isinstance(k,int) else 1. for k in isl]
        for f,k in zip(F,keys):q=np.array(f[1])*sc[k];lo[k]=np.minimum(lo[k],q.min(0));hi[k]=np.maximum(hi[k],q.max(0))
        K,pos=pack([tuple(q) for q in hi-lo],spec.get('gap',.008));me=bpy.data.meshes.new(s.name);me.from_pydata([tuple(p) for p in s.P],[],[f[0] for f in F]);uv=me.uv_layers.new(name='UVMap').data;l=0
        for f,k in zip(F,keys):
            for q in f[1]:uv[l].uv=(np.array(q)*sc[k]-lo[k])*K+pos[k];l+=1
        a=me.attributes.new('src','INT','FACE');a.data.foreach_set('value',[f[3] for f in F]);a=me.attributes.new('loc','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',s.loc.ravel())
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        for isle in islands(bm):
            if sum(f.calc_area()*f.normal.dot(f.calc_center_median()-isle[0].calc_center_median()) for f in isle)<0:bmesh.ops.reverse_faces(bm,faces=isle)
        bm.to_mesh(me);bm.free()
    else:me=mesh
    for p in me.polygons:p.use_smooth=True
    me.set_sharp_from_angle(angle=math.radians(spec.get('sharp',50)));ob=bpy.data.objects.new(s.name,me);bpy.context.scene.collection.objects.link(ob)
    if group:ob['group']=group
    n=spec.get('size',1024);w,h=n if isinstance(n,list) else (n,n);me.calc_loop_triangles();T=len(me.loop_triangles);get=lambda c,k,t,z:(lambda a:(c.foreach_get(k,a),a.reshape(-1,z) if z>1 else a)[1])(np.empty(len(c)*z,t))
    tl=get(me.loop_triangles,'loops',np.int32,3);tv=get(me.loop_triangles,'vertices',np.int32,3);tp=get(me.loop_triangles,'polygon_index',np.int32,1);UV=get(me.uv_layers.active.data,'uv',np.float32,2)[tl]*(w,h);P=get(me.vertices,'co',np.float32,3)[tv];N=get(me.vertices,'normal',np.float32,3)[tv]
    src=get(me.attributes['src'].data,'value',np.int32,1) if 'src' in me.attributes else np.zeros(len(me.polygons),int);L=get(me.attributes['loc'].data,'vector',np.float32,3)[tv] if 'loc' in me.attributes else P*0
    idx=[];bar=[];tri=[]
    for i in range(T):
        a,b,c=UV[i];x0,y0=np.floor(UV[i].min(0)).astype(int);x1,y1=np.ceil(UV[i].max(0)).astype(int);x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,w),min(y1,h);d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if x1<=x0 or y1<=y0 or abs(d)<1e-12:continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);X,Y=X.ravel(),Y.ravel();u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;k=(u>=0)&(v>=0)&(u+v<=1)
        if k.any():u,v=u[k],v[k];idx.append((Y[k].astype(int)*w+X[k].astype(int)));bar.append(np.stack([u,v,1-u-v],1));tri.append(np.full(k.sum(),i))
    idx,bar,tri=np.concatenate(idx),np.concatenate(bar),np.concatenate(tri);o=uv_overlap(me)
    if o:warn(f'{s.name}: UV faces overlap in {o} texels of 2048 x 2048')
    mix=lambda A:np.einsum('ij,ijk->ik',bar,A[tri]);col=colour_of(s,spec,pics,mix(P),unit(mix(N)),mix(L),src[tp[tri]]);a=np.zeros((h*w,3));m=np.zeros(h*w,bool);a[idx]=col;m[idx]=1;a=fill(a.reshape(h,w,3),m.reshape(h,w))
    im=bpy.data.images.new(s.name+'_Colour',w,h,alpha=False);im.pixels.foreach_set(np.concatenate([(a/255).clip(0,1),np.ones((h,w,1))],2).astype(np.float32).ravel());im.update();im.pack()
    mt=bpy.data.materials.new(spec.get('material',s.name));mt.use_nodes=True;t=mt.node_tree;b=next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Roughness'].default_value=spec.get('roughness',.8);x=t.nodes.new('ShaderNodeTexImage');x.image=im;x.location=(-320,300);t.links.new(x.outputs['Color'],b.inputs['Base Color'])
    if 'shade' in spec:mt['shade']=spec['shade']
    if 'outline' in spec:mt['outline']=spec['outline']
    me.materials.append(mt)
    for k in('src','loc'):
        if k in me.attributes:me.attributes.remove(me.attributes[k])
    return ob
def islands(bm):
    seen=set();out=[]
    for f in bm.faces:
        if f in seen:continue
        st=[f];seen.add(f);isle=[]
        while st:
            q=st.pop();isle.append(q)
            for e in q.edges:
                for o in e.link_faces:
                    if o not in seen:seen.add(o);st.append(o)
        out.append(isle)
    return out
def uv_overlap(me,S=2048):
    me.calc_loop_triangles();C=np.zeros((S,S),np.int16);U=me.uv_layers.active.data
    for t in me.loop_triangles:
        a,b,c=[np.array(U[l].uv)*S for l in t.loops];lo=np.floor(np.minimum(np.minimum(a,b),c)).astype(int);hi=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int);X,Y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5);d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if X.size and abs(d)>1e-9:u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;C[lo[1]:hi[1],lo[0]:hi[0]]+=((u>.01)&(v>.01)&(u+v<.99)).astype(np.int16)
    return int((C>1).sum())
def skin_piece(name,g,form_mesh,warp,sign):
    """Cuts one piece out of the warped form, keeps its largest shell and caps the cuts."""
    bm=bmesh.new();bm.from_mesh(form_mesh)
    for v,p in zip(bm.verts,warp([v.co for v in bm.verts])):v.co=p
    ax=np.array([sign,0,0] if g['axis']=='x' else [0,0,1.])
    for lim,s in((g.get('from'),-1),(g.get('to'),1)):
        if lim is not None:bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=ax*lim,plane_no=ax*s,clear_outer=True)
    if g.get('within'):bmesh.ops.delete(bm,geom=[v for v in bm.verts if abs(v.co.x)>g['within']],context='VERTS')
    isl=islands(bm);big=set(max(isl,key=len));bmesh.ops.delete(bm,geom=[f for f in bm.faces if f not in big],context='FACES')
    if g.get('max_radius'):
        for v in bm.verts:
            r,yc=tab(g['max_radius'],v.co.z);d=math.hypot(v.co.x,v.co.y-yc)
            if d>r:v.co.x*=r/d;v.co.y=yc+(v.co.y-yc)*r/d
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-5);e=[e for e in bm.edges if len(e.link_faces)==1];r=bmesh.ops.holes_fill(bm,edges=e,sides=0)['faces'];bmesh.ops.triangulate(bm,faces=[f for f in r if len(f.verts)>4]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();me.materials.clear()
    for n in [a.name for a in me.attributes if not a.is_internal and not a.is_required]:me.attributes.remove(me.attributes[n])
    ob=bpy.data.objects.new(name+'_tmp',me);bpy.context.scene.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob;ob.select_set(True);me.uv_layers.new(name='UVMap');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');
    for a in(66,55,45,35,25,15):          # the first flattening angle whose islands do not fold over themselves
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.uv.smart_project(angle_limit=math.radians(a),island_margin=.01);bpy.ops.object.mode_set(mode='OBJECT')
        if not uv_overlap(me):break
    bpy.data.objects.remove(ob);me.name=name;return me

# ---------------------------------------------------------------- run
def bvh(ob):me=ob.data;return BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices[:] for p in me.polygons])
def inside(t,p):
    v=0
    for d in((.31,.92,.24),(-.83,.2,.52),(.1,-.35,.93)):
        o=Vector(p);n=0;d=Vector(d).normalized()
        while (h:=t.ray_cast(o,d))[0] is not None and n<60:n+=1;o=h[0]+d*1e-5
        v+=n%2
    return v>=2
def run(recipe,folder,measures,out):
    R=json.loads(Path(recipe).read_text());B=R['body'];M=json.loads(Path(measures).read_text());pics=Pictures(folder,M['picture']);inset=B.get('outline_inset',0);warp=make_warp(B['warp']);paint=B['paint']
    rig=next(o for o in bpy.data.objects if o.type=='ARMATURE');fo=max((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:len(o.data.vertices));fm=fo.data;arm={g.index for g in fo.vertex_groups if g.name.split('.')[0] in('upper_arm','lower_arm','hand') or g.name.split('_')[0] in('thumb','index','middle','ring','little')}
    onarm=np.array([sum(q.weight for q in v.groups if q.group in arm)>.5 for v in fm.vertices]);FV=warp([v.co for v in fm.vertices]);form=BVHTree.FromPolygons([Vector(p) for p in FV],[p.vertices[:] for p in fm.polygons if not all(onarm[i] for i in p.vertices)])
    objs={};built={}
    def keep(s,spec,**k):
        ob=finish(s,spec,pics,**k);objs[s.name]=ob;built[s.name]=(bvh(ob),float(np.mean([v.co.y for v in ob.data.vertices])));print('built',s.name,len(ob.data.loop_triangles))
    def both(g,make):
        for sf,sg in((('_L',1),('_R',-1)) if g.get('pair') else (('',1),)):
            s=Shell(g['name']+sf);make(s)
            if sg<0:s.P=s.P*MIRROR
            keep(s,paint[s.name] if s.name in paint else paint[g['name']],group=g.get('group'))
    names=[g['name'] for g in B['tubes']];queue=list(B['tubes']);tubes=[]          # what lies under something is built after it
    for g in queue:
        for u in g.get('under',[]):
            if u not in names:raise SystemExit(f"{g['name']}: under '{u}': no such garment")
    while queue:
        ready=[g for g in queue if not any(q['name'] in g.get('under',[]) for q in queue)]
        if not ready:raise SystemExit('under: these garments lie under each other in a circle: '+', '.join(g['name'] for g in queue))
        tubes+=ready;queue=[g for g in queue if g not in ready]
    def fitted(s,g):
        if g.get('under'):s.fit=tuck([built[n][0] for n in built for u in g['under'] if n==u or n.startswith(u+'_')],g.get('under_gap',.004))
        return s
    for g in tubes:both(g,(lambda s:trunk_tube(fitted(s,g),g,M,form,inset)) if g['axis']=='trunk' else (lambda s:limb_tube(fitted(s,g),g,M,inset,g['axis'])))
    for g in B.get('feet',[]):both(g,lambda s:foot_tube(s,g,M,inset))
    for g in B.get('skin',[]):
        for sf,sg in((('_L',1),('_R',-1)) if g.get('pair') else (('',1),)):n=g['name']+sf;keep(Shell(n),paint.get(n,paint.get(g['name'])),mesh=skin_piece(n,g,fm,warp,sg),group=g.get('group'))
    for g in B.get('parts',[]):
        s=Shell(g['name']);part(s,g,built);keep(s,paint.get(g['name'],{}),F=s.faces()+s.raw,group=g.get('group'))
    # the armature: every joint through the same warp; names, parents and roll stay
    bpy.context.view_layer.objects.active=rig;rig.hide_set(False);bpy.ops.object.mode_set(mode='EDIT');E_=rig.data.edit_bones;J={b.name:(warp([b.head]),warp([b.tail]),b.roll) for b in E_}
    for b in E_:b.head,b.tail=[Vector(q[0]) for q in J[b.name][:2]]
    for b in E_:b.roll=J[b.name][2]
    bpy.ops.object.mode_set(mode='OBJECT')
    # checks
    total=0;joints_line(rig,M,R['pictures']['body'].get('legs_below',.8))
    for n,o in objs.items():
        bm=bmesh.new();bm.from_mesh(o.data);bad=sum(len(e.link_faces)!=2 for e in bm.edges);loose=sum(not v.link_faces for v in bm.verts);tiny=sum(f.calc_area()<1e-10 for f in bm.faces);neg=0
        for i in islands(bm):neg+=sum(f.calc_center_median().dot(f.normal)*f.calc_area() for f in i)<0
        bm.free();total+=len(o.data.loop_triangles)
        if bad or loose:warn(f'{n}: not a closed shell, {bad} edges, {loose} loose vertices')
        if neg:warn(f'{n}: {neg} shells face inwards')
        if tiny:warn(f'{n}: {tiny} faces without area')
    ks=list(objs)
    for i,a in enumerate(ks):
        for b in ks[i+1:]:
            h=built[a][0].overlap(built[b][0])
            if h:warn(f'{a} and {b} cut through each other in {len(h)} face pairs: '+places([objs[a].data.polygons[q[0]].center for q in h]))
    for b in rig.data.bones:
        if b.name.split('.')[0] in('upper_arm','lower_arm','hand','upper_leg','lower_leg','foot','hips','spine','chest','neck'):
            if not any(inside(t[0],b.head_local) for t in built.values()) and not near_axis(objs,b.head_local):warn(f'joint {b.name} lies outside the limbs')
    lim=R.get('limits',{}).get('triangles',35000)
    if total>lim:warn(f'{total} triangles, more than {lim}')
    fo.hide_render=True;bpy.data.objects.remove(fo);bpy.data.meshes.remove(fm);rig.hide_render=True;rig.hide_set(True)
    for d in(bpy.data.materials,bpy.data.images,bpy.data.meshes):
        for q in list(d):
            if not q.users:d.remove(q)
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(out).resolve()),compress=True)
    print(f"BODY {R.get('name','')} objects {len(objs)} triangles {total} warnings {len(WARN)} | "+' '.join(f'{n} {len(o.data.loop_triangles)}' for n,o in objs.items()))
def places(P,reach=.05,most=4):
    """Where a fault sits: points closer than `reach` count as one place, the largest places first."""
    out=[]
    for p in np.array(P):
        k=next((c for c in out if np.linalg.norm(np.mean(c,0)-p)<reach),None)
        if k is None:out.append([p])
        else:k.append(p)
    out.sort(key=len,reverse=True);return ', '.join(f'{len(c)} near {np.round(np.mean(c,0),3).tolist()}' for c in out[:most])+(f' and {len(out)-most} more places' if len(out)>most else '')
def joints_line(rig,M,hem):
    """How far each joint lies from the middle of the drawn limb, to correct `warp` by."""
    out=[];q=lambda t,k,x:float(np.interp(x,M[t][next(iter(M[t]))],M[t][k]));b=rig.data.bones
    for n,say in(('lower_leg.L','knee'),('foot.L','ankle')):
        if n in b and (p:=b[n].head_local).z<hem:out.append(f"{say} x {1000*(p.x-(q('leg','inner',p.z)+q('leg','outer',p.z))/2):+.0f} y {1000*(p.y-(q('leg','front',p.z)+q('leg','back',p.z))/2):+.0f}")
    for n,say in(('lower_arm.L','elbow'),('hand.L','wrist')):
        if n in b:p=b[n].head_local;out.append(f"{say} z {1000*(p.z-(q('arm','top',p.x)+q('arm','bottom',p.x))/2):+.0f}")
    print('JOINTS off the middle of the drawn limb (mm): '+' | '.join(out))
def near_axis(objs,p):
    """A joint in the hollow inside a garment also counts: surface on all four sides within reach."""
    n=0
    for d in((1,0,0),(-1,0,0),(0,1,0),(0,-1,0)) if abs(p[0])<.3 else ((0,1,0),(0,-1,0),(0,0,1),(0,0,-1)):n+=any(bvh_hit(o,p,d) for o in objs.values())
    return n==4
def bvh_hit(o,p,d):ok,h,*_=o.ray_cast(Vector(p),Vector(d),distance=.25);return ok
if __name__=='__main__':a=sys.argv[sys.argv.index('--')+1:];run(*a[:4])
