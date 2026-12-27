"""The head of a character out of its recipe: the kit's head bent to the measured face, eyes, brows, painted skin, and the
hair. Nothing here belongs to one character; every number comes from RECIPE.json (docs: the agent-built-character skill).

  Blender --background BASE/base-head.blend --python-exit-code 1 --python pipelines/avatar/scripted/head.py -- RECIPE.json OUT.blend [--no-hair]

Lengths in millimetres, x to her left, y to her back, z up. `Head` keeps the vertices and faces of the kit's head, so the
expressions keep working. Hair is made of closed locks:
  sheets  a surface given by guide curves side by side, cut into locks (fringe, bob, combed-back hair, side locks, a tail)
  braids, rings, bands, and one cap that covers the scalp under the locks.
Lines that start with WARNING name what has to be corrected in the recipe."""
import bpy,bmesh,sys,json,math
import numpy as np
from collections import Counter
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A=sys.argv[sys.argv.index('--')+1:];R=json.loads(Path(A[0]).read_text());OUT=Path(A[1]).resolve();BASE=Path(bpy.data.filepath).parent
MARKS=json.loads((BASE/'landmarks.json').read_text())   # vertex numbers of the nose, the mouth and the chin


# ---------- face: one smooth warp for everything, then the eye parts ----------
def rbf(pts,c):
    S=[];T=[]
    for a,b,*_ in pts:
        S.append(a);T.append(b)
        if a[0]>0:S.append([-a[0],a[1],a[2]]);T.append([-b[0],b[1],b[2]])
    S,T=np.array(S,float),np.array(T,float);D=T-S;n=len(S);o=S.mean(0)
    phi=lambda d2:np.sqrt(d2+c*c)
    K=phi(((S[:,None]-S[None])**2).sum(2));P=np.c_[np.ones(n),(S-o)/100]
    M=np.zeros((n+4,n+4));M[:n,:n]=K-np.eye(n)*.35;M[:n,n:]=P;M[n:,:n]=P.T
    w=np.linalg.solve(M,np.r_[D,np.zeros((4,3))])
    def f(X):
        out=np.empty_like(X)
        for i in range(0,len(X),2000):
            x=X[i:i+2000];out[i:i+2000]=x+phi(((x[:,None]-S[None])**2).sum(2))@w[:n]+np.c_[np.ones(len(x)),(x-o)/100]@w[n:]
        return out
    return f
def islands(me):
    p=list(range(len(me.vertices)))
    def f(i):
        while p[i]!=i:p[i]=p[p[i]];i=p[i]
        return i
    for e in me.edges:
        a,b=f(e.vertices[0]),f(e.vertices[1]);p[a]=b
    d={}
    for i in range(len(p)):d.setdefault(f(i),[]).append(i)
    return [np.array(v) for v in d.values()]
def face():
    F=R['face'];o=bpy.data.objects['Head'];me=o.data;warp=rbf(F['points'],F['rbf_c'])
    P=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',P);B=P.reshape(-1,3)*1000;P=warp(B)
    P[abs(B[:,0])<1e-4,0]=0
    mats=[s.material.name for s in o.material_slots];vm=np.array(['']*len(B),object)
    for p in me.polygons:
        for v in p.vertices:vm[v]=mats[p.material_index]
    I=islands(me);main=max(I,key=len)
    inmain=np.zeros(len(B),bool);inmain[main]=True
    sel=lambda m,s:[i for i in I if vm[i[0]]==m and np.sign(B[i,0].mean())==s and len(i)>0 and not inmain[i[0]]]
    tree=BVHTree.FromPolygons([Vector(p) for p in P],[tuple(p.vertices) for p in me.polygons if inmain[p.vertices[0]] and mats[p.material_index]=='Skin'])
    # lid rim: depth of the eye opening as a function of x
    c=Counter();[c.update([tuple(sorted(k)) for k in p.edge_keys]) for p in me.polygons]
    bv=np.array(sorted({v for k,n in c.items() if n==1 for v in k if inmain[v]}))
    loose=[v for k,n in c.items() if n==1 for v in k if not inmain[v]]
    rim=bv[(B[bv,2]>1565)&(B[bv,2]<1600)&(abs(B[bv,0])>20)&(abs(B[bv,0])<75)]
    for s in(1,-1):
        q=P[rim[np.sign(B[rim,0])==s]];q=q[(q[:,2]>1575)];co=np.polyfit(abs(q[:,0]),q[:,1],3);lid=lambda x:np.polyval(co,np.clip(abs(x),22,62))
        ic=F['iris'];ps=F['pupil'];turn=lambda x:math.tan(math.radians(ic.get('turn',0)))*np.clip(abs(x)-ic['centre'][0],-ic['r'][0],ic['r'][0])   # her outer edge further back: a wider iris from the side
        def disc(i,cx,cz,rx,rz,front):
            b=B[i];m=(b[:,[0,2]].max(0)+b[:,[0,2]].min(0))/2;h=(b[:,[0,2]].max(0)-b[:,[0,2]].min(0))/2
            u=(b[:,[0,2]]-m)/h;x=s*cx+u[:,0]*rx;z=cz+u[:,1]*rz;r2=(((x-s*ic['centre'][0])/ic['r'][0])**2+((z-ic['centre'][1])/ic['r'][1])**2)
            back=b[:,1]-np.polyval(np.polyfit(b[:,0],b[:,1],1),b[:,0])*1.0
            P[i,0]=x;P[i,2]=z;P[i,1]=lid(x)+turn(x)+ic['recess']+ic['dish']*(1-np.clip(r2,0,1))-front
        for i in sel('Iris',s):disc(i,*ic['centre'],*ic['r'],0)
        for i in sel('Pupil',s):disc(i,*ps['centre'],*ps['r'],ps['front'])
        for i in sel('EyeWhite',s):
            q=P[i];d=q[:,1]-lid(q[:,0]);D=F['white_depth'];d2=np.where(d>0,D*(1-np.exp(-d/D)),d)
            r=np.sqrt(((q[:,0]-s*ic['centre'][0])/ic['r'][0])**2+((q[:,2]-ic['centre'][1])/ic['r'][1])**2)
            need=turn(q[:,0])+ic['recess']+ic['dish']*(1-np.clip(r*r,0,1))+F['white_gap'];w=np.clip((1.22-r)/.12,0,1);y0=q[:,1].copy();edge=np.isin(i,loose)
            P[i,1]=lid(q[:,0])+np.maximum(d2,need*w+d2*(1-w))
            # its border: beside the iris it stays at the lids, above and below the iris it goes on behind them. Else one looks past it through the head.
            k=edge*np.clip((r-1.04)/.08,0,1);P[i,1]=P[i,1]*(1-k)+y0*k;t=(edge*(1-k)*F.get('white_tuck',2.5)/np.maximum(r,.2))[:,None];P[i[:,None],[0,2]]+=t*np.c_[(q[:,0]-s*ic['centre'][0])/ic['r'][0],(q[:,2]-ic['centre'][1])/ic['r'][1]]
        # brow: its own curve, laid on the forehead
        b_=F['brow'];xs,zs=zip(b_['inner'],b_['mid'],b_['outer']);qz=np.polyfit(xs,zs,2)
        for i in sel('Brow',s):
            b=B[i];t=(abs(b[:,0])-abs(b[:,0]).min())/np.ptp(abs(b[:,0]));base=np.polyval(np.polyfit(b[:,0],b[:,2],3),b[:,0]);x=xs[0]+t*(xs[2]-xs[0])
            z=np.polyval(qz,x)+(b[:,2]-base)*b_['thick'];y0=np.polyval(np.polyfit(b[:,0],b[:,1],3),b[:,0])
            for k,j in enumerate(i):
                hit=tree.ray_cast(Vector((s*x[k],-200,z[k])),Vector((0,1,0)))[0];P[j]=(s*x[k],hit.y-b_['off']+np.clip(b[k,1]-y0[k],-.8,.8),z[k])
    for i in I:
        if vm[i[0]]=='Lash' and B[i,2].max()<1575 and len(i)>100:   # finer lashes under the eye
            z0=np.polyval(np.polyfit(P[i,0],P[i,2],3),P[i,0]);P[i,2]=z0+.9+(P[i,2]-z0)*F['lower_lash'];hy=[(P[j,1]-h.y) for j in i if (h:=tree.ray_cast(Vector((P[j,0],P[j,1]-30,P[j,2]-.6)),Vector((0,1,0)))[0]) is not None and abs(h.y-P[j,1])<6];P[i,1]-=np.median(hy)+.35 if hy else 0
        if vm[i[0]]=='Lash' and len(i)==6 and 'specks' in F:   # the crumb of a lash below the inner corner: smaller, or 0 = hidden in the lashes under the eye
            q=P[i].mean(0);low=np.concatenate([g for g in I if vm[g[0]]=='Lash' and len(g)>100 and B[g,2].max()<1575 and B[g,0].mean()*B[i,0].mean()>0]);r=P[low[np.argmin(((P[low]-q)**2).sum(1))]];k=F['specks'];P[i]=(q if k else r)+(P[i]-q)*max(k,.05)
        if vm[i[0]]=='Lash' and len(i) in(71,89):P[i,2]-=F['strokes'].get(str(len(i)),[0,0])[0];P[i,1]+=F['strokes'].get(str(len(i)),[0,0])[1]
    if F.get('upper_lash'):   # a shorter inner end, thinner towards the outer end, and all of it laid on the skin, so nothing stands off the face
        U=F['upper_lash'];q=P[rim];zr=[];xb=np.arange(20,68,3.)
        for x in xb:
            k=q[(abs(abs(q[:,0])-x)<2.5)&(q[:,2]>1575)];zr.append(k[:,2].max() if len(k) else np.nan)
        ok=~np.isnan(zr);zr=np.array(zr);edge=lambda x:np.interp(abs(x),xb[ok],zr[ok])
        for i in I:
            m=vm[i[0]]
            if m not in('Lash','Crease') or inmain[i[0]]:continue
            low=B[i,2].max()<1575;ax=abs(P[i,0]);hair=len(i) in(19,22);skin=lambda p:tree.ray_cast(Vector((p[0],-200,p[2])),Vector((0,1,0)))[0];old=[skin(P[j]) for j in i];ahead=np.zeros(len(i))
            if not low:
                if hair:r=P[i[np.argmin(abs(P[i,2]-edge(P[i,0])))]].copy();P[i]=r+(P[i]-r)*max(U.get('hair',.5),.08)   # single hairs: shorter, about their root; 0 hides them in the lash
                e=edge(P[i,0]);u=P[i,2]>e;P[i,2]=np.where(u,e+(P[i,2]-e)*np.interp(ax,*zip(*U.get('thick',[[20,1]]))),P[i,2]);t=ax<U['from']
                if t.sum()>4 and not hair:
                    j=i[t];w=smooth01((U['from']-ax[t])/(U['from']-21));mid=np.polyval(np.polyfit(ax[t],P[j,2],2),ax[t]);at=mid[np.argmax(ax[t])];P[j,2]=mid+(at-mid)*U.get('level',0)*w+(P[j,2]-mid)*(1-(1-U.get('slim',.6))*w)+U['lift']*w;P[j,0]=np.sign(P[j,0])*(U['from']-(U['from']-ax[t])*U.get('short',.84));ahead[t]=U.get('ahead',0)*w
            for j,h0,more in zip(i,old,ahead):
                h=skin(P[j])
                if h is None or abs(h.y-P[j,1])>11:continue
                if hair or low or len(i)==86:near,far=[.6,1.1] if hair else [.5,1.2] if low else [.3,.6];P[j,1]=np.clip(P[j,1],h.y-far,h.y-near)
                elif h0 is not None and abs(h0.y-h.y)<6:P[j,1]+=h.y-h0.y-more   # the band keeps the distance to the skin it had; its inner end may come forward, or it is a lump from the side
    me.vertices.foreach_set('co',(P/1000).ravel());me.update()
    n=bpy.data.objects.get('NeckPreview')
    if n:   # follows the head down to the collarbones; it only shows where the head will sit
        q=np.array([v.co for v in n.data.vertices])*1000;k=smooth01((q[:,2]-1452)/34)[:,None];n.data.vertices.foreach_set('co',((warp(q)*k+q*(1-k))/1000).ravel());n.data.update()
    return o

# ---------- small helpers ----------
def interp(tab,x):
    t=np.array(tab,float);o=np.argsort(t[:,0]);return np.stack([np.interp(x,t[o,0],t[o,k]) for k in range(1,t.shape[1])],-1)
def smooth01(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def spline(P,n,sm=2):
    """Points resampled at equal arc length on a Catmull-Rom curve."""
    P=np.array(P,float);Q=np.r_[[2*P[0]-P[1]],P,[2*P[-1]-P[-2]]];out=[]
    for i in range(1,len(Q)-2):
        t=np.linspace(0,1,16,endpoint=False)[:,None];a,b,c,d=Q[i-1:i+3]
        out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    D=np.r_[np.concatenate(out),[P[-1]]];return resample(D,n)
def resample(D,n):
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(D[:,:3],axis=0),axis=1))];t=np.linspace(0,s[-1],n);return np.stack([np.interp(t,s,D[:,k]) for k in range(D.shape[1])],1)
def nodes(n):u=np.linspace(0,1,n);return u-.075*np.sin(2*np.pi*u)
def pick(D,n):
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(D[:,:3],axis=0),axis=1))];t=nodes(n)*s[-1];return np.stack([np.interp(t,s,D[:,k]) for k in range(D.shape[1])],1)
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)

# ---------- pictures painted for the materials ----------
def image(name,a):
    h,w=a.shape[:2];im=bpy.data.images.new(name,w,h,alpha=False);im.colorspace_settings.name='sRGB'
    px=np.ones((h,w,4),'f');px[...,:3]=np.clip(a/255,0,1);im.pixels.foreach_set(px.ravel());im.update();im.pack();return im
def material(name,rgb=None,img=None,shade=None,outline=None):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Roughness'].default_value=.55
    lin=lambda c:[(v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4) for v in c]
    for l in list(b.inputs['Base Color'].links):t.links.remove(l)
    if rgb:b.inputs['Base Color'].default_value=(*lin(rgb),1)
    if img:
        n=t.nodes.new('ShaderNodeTexImage');n.image=img;n.location=(-320,200);t.links.new(n.outputs['Color'],b.inputs['Base Color'])
    if shade:m['shade']=shade
    if outline is not None:m['outline']=outline
    return m
COLS=8   # columns of the hair picture: 0-5 locks, 6 dark inner hair, 7 braid
def hair_picture():
    H=R['colour']['hair'];rng=np.random.default_rng(H['seed']);W,h=2048,1024;c=W//COLS;out=np.zeros((h,W,3));mid,root,tip,line,soft,light,dark=[np.array(H[k],float) for k in('mid','root','tip','line','soft','light','dark')]
    v=(np.arange(h)+.5)/h
    for k in range(COLS):
        u=(np.arange(c)+.5)/c;a=np.zeros((h,c,3));u=np.clip((u-.02)/.96,0,1)
        t=smooth01(v/.22)[:,None];a[:]=(root*(1-t)+mid*t)[:,None]
        t=smooth01((v-.55)/.45)[:,None,None];a=a*(1-t)+tip*t
        # broad soft streaks
        for _ in range(6):
            x=rng.uniform(.1,.9);w=rng.uniform(.04,.10);d=(soft if rng.random()<.5 else root)
            m=np.exp(-((u-x)/w)**2)[None]*smooth01((v-.08)/.2)[:,None]*(1-.6*smooth01((v-.6)/.4)[:,None])*rng.uniform(.18,.36);a=a*(1-m[...,None])+d*m[...,None]
        # a few fine lines that run with the hair
        for _ in range(5 if k<7 else 9):
            x=rng.uniform(.12,.88);w=rng.uniform(.004,.010);s,e=rng.uniform(0,.35),rng.uniform(.6,1.05);amp=rng.uniform(.25,.6)
            xv=x+.012*np.sin(v*rng.uniform(2,5)+rng.uniform(0,6));m=np.exp(-((u[None]-xv[:,None])/w)**2)*(smooth01((v-s)/.12)*(1-smooth01((v-e+.12)/.12)))[:,None]*amp;a=a*(1-m[...,None])+line*m[...,None]
        if k<6:
            # light band: groups of upright strokes of unequal length, longest in the middle of a group
            E=np.zeros(c)
            for g_ in range(3):x=(g_+.5)/3+rng.uniform(-.06,.06);E=np.maximum(E,np.exp(-((u-x)/rng.uniform(.09,.14))**2)*rng.uniform(.65,1))
            up=np.full(c,.020);dn=np.full(c,.024)
            for _ in range(60):
                x=rng.uniform(.03,.97);w=rng.uniform(.010,.034);b=np.clip(1-abs(u-x)/w,0,1)**.8;q=E[min(c-1,int(x*c))];up=np.maximum(up,b*(.030+.080*q)*rng.uniform(.45,1));dn=np.maximum(dn,b*(.034+.115*q)*rng.uniform(.45,1))
            edge=smooth01(np.minimum(u,1-u)/.10);cen=.345+.018*np.cos((u-.5)*2*np.pi)*.8;y=v[:,None]-cen[None];r=np.where(y<0,-y/up[None],y/dn[None])
            wide=np.exp(-(y/.10)**2)*.42*edge[None];a=a*(1-wide[...,None])+soft*wide[...,None]
            m=(1-smooth01((r-.30)/.70))*(.70+.30*np.exp(-(y/.035)**2))*edge[None]*.92;a=a*(1-m[...,None])+light*m[...,None]
            y2=v[:,None]-.82;m=np.exp(-(y2/.06)**2)*.20*edge[None];a=a*(1-m[...,None])+soft*m[...,None]
        # the borders of a lock are dark: they read as gaps between locks
        q=np.minimum(u,1-u);e=np.maximum(np.exp(-(q/.060)**2)*.96,np.exp(-(q/.15)**2)*.45)[None]*(1-(1-H.get('line_tip',1))*smooth01((v-1+H.get('line_fade',.3))/max(H.get('line_fade',.3),.01)))[:,None];a=a*(1-e[...,None])+line*e[...,None]
        if k==6:a=a*.42+dark*.45
        if k==7:
            m=(np.exp(-((u-.45)/.16)**2)[None]*.34)*np.ones((h,1));a=a*(1-m[...,None])+soft*m[...,None]
        out[:,k*c:(k+1)*c]=a
    # inside each lock the first pixel columns repeat, so no neighbour colour leaks in
    return image('HairPaint',out[::-1])
def eye_pictures():
    C=R['colour']['iris'];n=512;y,x=np.mgrid[0:n,0:n];u=(x+.5)/n*2-1;w=1-(y+.5)/n*2;r=np.hypot(u,w)   # row 0 = top
    top,mid,low,ring,pup,light=[np.array(C[k],float) for k in('top','mid','low','ring','pupil','light')]
    t=smooth01((.55-w)/1.25)[...,None];a=np.where(t<.5,top+(mid-top)*t*2,mid+(low-mid)*(t*2-1))
    def put(a,m,c):m=np.clip(m,0,1)[...,None];return a*(1-m)+np.array(c,float)*m
    aa=lambda d,s=90:np.clip(.5+d*s,0,1)
    a=put(a,aa(.56-np.hypot(u,(w+.02)))*.30*(w<.5),mid*.8)                                   # inner ring
    an=np.arctan2(w,u);rays=(np.sin(an*13)>.72)*(w<-.15)*aa(.80-r)*aa(r-.52);a=put(a,rays*.45,low*.45+light*.55)
    a=put(a,aa(np.minimum(.80-r,-w-.42))*.35,low*.65+light*.35)                                          # light pool at the bottom
    a=put(a,smooth01((w-.20)/.5)*.52,top*.55)                                                     # shadow of the lid
    a=put(a,aa(r-.865)*.96,ring)
    # the light sits on the picture-left side of both eyes, so her two eyes get mirrored copies
    L=a.copy();h=lambda a,cx,cz,rx,rz,al:put(a,aa((1-np.hypot((u-cx)/rx,(w-cz)/rz))*.15)*al,light)
    a1=h(h(L,-.40,.30,.125,.14,1),.42,.27,.085,.095,.45);iris=image('IrisPaint',a1[::-1])
    m=64;wh=np.array(R['colour']['white'],float)*np.ones((m,m,3));z=(np.arange(m)+.5)/m;sh=smooth01((z-.52)/.34)[:,None,None]*.45;wh=wh*(1-sh)+np.array([176,150,138])*sh
    return iris,image('WhitePaint',wh)

def skin_picture(o,S=2048):
    """Soft details painted by position on the head, not a photo: every texel knows its place in space."""
    K=R['colour'];Q=K['paint'];me=o.data;names=[s.material.name for s in o.material_slots];uv=np.empty(len(me.loops)*2,'f');me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    # the kit gives the lowest row of the neck no place of its own: its corners at (0,0) draw it across the whole map, and the shade of the neck lands beside the eyes. It goes round the neck in a free strip.
    row=[p for p in me.polygons if names[p.material_index].startswith('Skin') and any(abs(uv[l]).sum()<1e-4 for l in p.loop_indices)]
    if row:
        q=[me.vertices[v].co for p in row for v in p.vertices];zs=[c.z for c in q];y0=sum(c.y for c in q)/len(q);way=lambda c:math.atan2(c.x,y0-c.y)
        for p in row:
            for l in p.loop_indices:c=me.vertices[me.loops[l].vertex_index].co;d=(way(c)-way(p.center)+math.pi)%(2*math.pi)-math.pi;uv[l]=.57+(way(p.center)+d)/(2*math.pi)*.21,.09+(c.z-min(zs))/(max(zs)-min(zs))*.05
        me.uv_layers[0].data.foreach_set('uv',uv.ravel())
    if R['face'].get('marks'):   # the kit's face uses one area for both sides: give each side its own half, or a mark would show twice
        for p in me.polygons:
            if names[p.material_index].startswith('Skin'):uv[list(p.loop_indices),0]=uv[list(p.loop_indices),0]*.5+(.5 if p.center.x>0 else 0)
        me.uv_layers[0].data.foreach_set('uv',uv.ravel());S=S*3//2
    uv=uv*S
    P=np.array([v.co for v in me.vertices])*1000;N=np.array([v.normal for v in me.vertices]);me.calc_loop_triangles();ear=lambda t:abs(P[t.vertices[0],0])>64 and P[t.vertices[0],2]>1540 and P[t.vertices[0],1]>8;tris=sorted(me.loop_triangles,key=ear);pos=np.zeros((S,S,3),'f');nor=np.zeros((S,S,3),'f');hit=np.zeros((S,S),bool)
    for t in tris:
        if not names[min(t.material_index,len(names)-1)].startswith('Skin'):continue
        q=uv[list(t.loops)];a=np.clip(np.floor(q.min(0)-1).astype(int),0,S-1);b=np.clip(np.ceil(q.max(0)+1).astype(int),0,S-1);d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9:continue
        X,Y=np.meshgrid(np.arange(a[0],b[0]+1)+.5,np.arange(a[1],b[1]+1)+.5);u=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d;v=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d
        e=1.2/max(1.,np.sqrt(abs(d)));m=(u>=-e)&(v>=-e)&(u+v<=1+e);iy,ix=Y[m].astype(int),X[m].astype(int);w=np.stack([1-u-v,u,v],-1)[m];i=list(t.vertices);inside=(u>=0)&(v>=0)&(u+v<=1);k=inside[m]|~hit[iy,ix];iy,ix,w=iy[k],ix[k],w[k];pos[iy,ix]=w@P[i];nor[iy,ix]=w@N[i];hit[iy,ix]=True
    for _ in range(6):   # grow the borders so nothing leaks at the seams
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
            h2=np.roll(hit,(dy,dx),(0,1));k=h2&~hit
            for A_ in(pos,nor):A_[k]=np.roll(A_,(dy,dx),(0,1))[k]
            hit|=k
    x,y,z=pos[...,0],pos[...,1],pos[...,2];ax=abs(x);nz=nor[...,2];front=y<-30;a=np.ones((S,S,3))*np.array(K['skin'],float)
    def put(m,c):nonlocal a;m=np.clip(m,0,1)[...,None];a=a*(1-m)+np.array(c,float)*m
    G=lambda dx,dz,sx,sz:np.exp(-(dx/sx)**2-(dz/sz)**2)
    # soft shade in the folds (ear, eye sockets, nose, lips): how much open space each vertex sees
    tree=BVHTree.FromPolygons([Vector(p) for p in P],[tuple(p.vertices) for p in me.polygons if names[p.material_index].startswith('Skin')]);rng=np.random.default_rng(3);D_=unit(rng.normal(size=(40,3)));occ=np.zeros(len(P));sk={v for p in me.polygons if names[p.material_index].startswith('Skin') for v in p.vertices}
    for i in sk:
        if P[i,2]>1640 or P[i,1]>75:continue
        c=Vector(P[i]+N[i]*.25);h=[d for d in D_ if d@N[i]>.15];occ[i]=np.mean([tree.ray_cast(c,Vector(d),14.)[0] is not None for d in h])
    ao=np.zeros((S,S),'f')
    for t in tris:
        i=list(t.vertices)
        if not names[min(t.material_index,len(names)-1)].startswith('Skin') or occ[i].max()<.02:continue
        q=uv[list(t.loops)];a0=np.clip(np.floor(q.min(0)-1).astype(int),0,S-1);b0=np.clip(np.ceil(q.max(0)+1).astype(int),0,S-1);d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(q[1,1]-q[0,1])
        if abs(d)<1e-9:continue
        X,Y=np.meshgrid(np.arange(a0[0],b0[0]+1)+.5,np.arange(a0[1],b0[1]+1)+.5);u=((X-q[0,0])*(q[2,1]-q[0,1])-(q[2,0]-q[0,0])*(Y-q[0,1]))/d;v=((q[1,0]-q[0,0])*(Y-q[0,1])-(X-q[0,0])*(q[1,1]-q[0,1]))/d;e=1.5/max(1.,np.sqrt(abs(d)));m=(u>=-e)&(v>=-e)&(u+v<=1+e);ao[Y[m].astype(int),X[m].astype(int)]=np.clip(np.stack([1-u-v,u,v],-1)[m]@occ[i],0,1)
    put(smooth01((ao-.10)/.55)*Q['folds'],Q['under_jaw'])
    L={k:P[v] for k,v in MARKS.items()};mouth=(L['mouth_L']+L['mouth_R']*[-1,1,1])/2;nose=L['nose_base'];eye=R['face']['iris']['centre'];br=R['face']['brow'];inm=y<L['mouth_L'][1]+12;ny=nor[...,1]
    put(G(ax-eye[0]-3,z-(eye[1]+mouth[2])/2+4,15,8)*front*Q.get('blush_amount',.42),Q['blush'])
    top=br['mid'][1]+Q.get('fringe_from',-14)
    put(smooth01((z-top)/14)*smooth01((-y-8)/20)*Q.get('fringe_amount',.75),Q['fringe_shadow'])                           # shade under the fringe
    jaw=interp(Q.get('jaw_line',[[0,L['chin'][2]+4],[30,L['chin'][2]+15],[60,L['chin'][2]+40],[80,L['chin'][2]+62]]),ax.ravel())[:,0].reshape(ax.shape)
    put(smooth01((-nz-.30)/.35)*smooth01((jaw-z)/9+.5)*smooth01((ny+.95)/.3)*(1-smooth01((ax-65)/3))*Q.get('jaw_amount',.92),Q['under_jaw'])             # under the jaw
    put(smooth01((L['chin'][2]+2-z)/7)*Q.get('neck_amount',.6),Q['under_jaw'])                                               # the neck in the shade of the head
    if 'lid_shade' in Q:   # follows the fold of the lid, a set height above it, and ends where the fold ends
        d=Q['lid_shade'];cr=np.array([[abs(P[v,0]),P[v,2]] for g in islands(me) if len(g)==86 for v in g]);cz=np.polyval(np.polyfit(*cr.T,3),np.clip(ax,*(np.percentile(cr[:,0],[4,96]))));lo,hi=cr[:,0].min(),cr[:,0].max();b=z-cz
        put(np.where(b<0,np.exp(-(b/1.2)**2),1-smooth01(b/d['height']))*smooth01((ax-lo+2)/6)*smooth01((hi+4-ax)/8)*front*d.get('amount',.6),Q['lid'])
    else:put(G(ax-eye[0],z-eye[1]-14,17,2.4)*front*.5,Q['lid'])
    lx=mouth[0]+Q.get('mouth_corner',-.4);mz=mouth[2];c=z-mz-.3*np.cos(ax/lx*np.pi*1.5)
    put(np.exp(-((z-mz-2.6)/2.2)**2)*smooth01((lx-1.5-ax)/6)*inm*.35,Q['lip']);put(np.exp(-((z-mz+3.4)/2.6)**2)*smooth01((lx-3-ax)/6)*inm*.60,Q['lip'])
    put(np.exp(-((z-mz+9.6)/1.5)**2)*smooth01((7.5-ax)/5)*inm*.35,Q['under_jaw'])
    put((1-smooth01((abs(c)-.28)/.35))*smooth01((lx-ax)/2.2)*inm*.95*(1-(1-Q.get('mouth_middle',1))*np.exp(-(ax/(lx*Q.get('mouth_fade',.45)))**2)),Q['mouth_line'])   # weaker in the middle
    put(G(ax-3.4,z-nose[2]-1.2-(ax-3.4)*.6,1.25,.75)*(y<nose[1]+10)*.9,Q['nostril'])
    put(G(x,z-nose[2]-9.1,1.3,5)*(y<nose[1]+2)*.8,Q['nose_light'])
    for m in R['face'].get('marks',[]):put(smooth01((m['r']-np.hypot(x-m['at'][0],z-m['at'][1]))/.5+.5)*front,m['colour'])      # beauty marks, freckles, small scars
    return image('SkinPaint',a)

# ---------- hair ----------
class Lock:
    """Collects closed locks for one object."""
    def __init__(s,name):s.name=name;s.v=[];s.f=[];s.uv=[];s.m=[]
    def add(s,rings,uv,close_tip=True):
        """rings: n x k x 3 closed rings; uv: n x (k+1) x 2 for the k faces around."""
        n,k=rings.shape[:2];b=len(s.v);s.v+=rings.reshape(-1,3).tolist()
        for i in range(n-1):
            for j in range(k):
                q=(j+1)%k;s.f.append((b+i*k+j,b+(i+1)*k+j,b+(i+1)*k+q,b+i*k+q));s.uv.append([uv[i,j],uv[i+1,j],uv[i+1,j+1],uv[i,j+1]])
        for i,rev in((0,False),(n-1,True)):
            c=len(s.v);s.v.append((rings[i].mean(0)).tolist());cu=uv[i,:-1].mean(0)
            for j in range(k):
                q=(j+1)%k;t=(b+i*k+j,b+i*k+q,c);w=[uv[i,j],uv[i,j+1],cu]
                if rev:t=(t[1],t[0],t[2]);w=[w[1],w[0],w[2]]
                s.f.append(t);s.uv.append(w)
    def make(s,mat):
        me=bpy.data.meshes.new(s.name);me.from_pydata([[c/1000 for c in v] for v in s.v],[],s.f);l=me.uv_layers.new(name='UVMap');l.data.foreach_set('uv',np.array([c for f in s.uv for p in f for c in p],'f'));me.materials.append(mat)
        me.validate();bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
        bm.to_mesh(me);bm.free();me.shade_smooth();ob=bpy.data.objects.new(s.name,me);bpy.context.scene.collection.objects.link(ob);return ob
SHAPE=[(-1,0),(-.80,.62),(-.32,.97),(.32,.97),(.80,.62),(1,0),(.55,-.42),(-.55,-.42)]   # rounded top, flatter underside
ARC=5
def ribbon(L,cen,lat,nor,half,th,col,hl,off=0.,bow=0.,flip=False,cut=0.):
    """cen,lat,nor: n x 3; half: n half widths; th: n thicknesses. bow bends the ribbon round the head."""
    lat,nor=lat.copy(),nor.copy()
    if np.linalg.norm(lat[0])<.5 or np.linalg.norm(nor[0])<.5:lat[0],nor[0]=lat[1],nor[1]   # all locks meet in one point there: keep the first ring open
    n=len(cen);S=np.array(SHAPE);rings=np.empty((n,len(S),3));s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(cen,axis=0),axis=1))]
    for j,(a,b) in enumerate(S):rings[:,j]=cen+lat*(half*a)[:,None]+nor*(off+b*th-np.asarray(bow)*a*a)[:,None]
    if cut:   # the end is cut at a slant: one corner is shorter
        t=unit(np.gradient(cen,axis=0));w=smooth01((s/s[-1]-.80)/.20)
        for j,(a,b) in enumerate(S):rings[:,j]-=t*(w*cut*(a+.35*a*a))[:,None]
    v=np.where(s<hl,.35*s/hl,.35+.65*(s-hl)/max(s[-1]-hl,1));uv=np.empty((n,len(S)+1,2));c0=col/COLS;cw=1/COLS
    for j in range(len(S)+1):
        u=(S[j%len(S),0]+1)/2 if j<=ARC else 0
        if j<=ARC:uv[:,j,0]=c0+cw*(.02+.96*(1-u if flip else u))
        else:uv[:,j,0]=(6+.3+.4*(j-ARC)/4)/COLS
        uv[:,j,1]=1-np.clip(v,.002,.998)
    # underside faces use the dark column on all four corners
    L.add(rings,uv)
def taper(n,start,p=1.4,tip=.03):
    t=nodes(n);return 1-(1-tip)*np.clip((t-start)/(1-start),0,1)**p
FACES_OUT=np.array(R.get('hair',{}).get('centre',[0,25,1630]),float)   # locks turn their outer side away from this point


class Sheet:
    """A surface through guide curves that lie side by side. at(u,v): u 0..1 from the first to the last guide, v 0..1 from root to tip."""
    M=90
    def __init__(s,guides,closed):
        G=[]
        for g in guides:
            q=spline(g,s.M)
            for _ in range(10):q[1:-1]=q[1:-1]*.5+(q[:-2]+q[2:])*.25
            G.append(resample(q,s.M))
        s.G=np.array(G);s.closed=closed;s.k=len(G) if closed else len(G)-1
    def at(s,u,cols):
        """The curve at u. Catmull-Rom across the guides, so the locks between them stay on a round surface."""
        k=len(s.G)
        if s.closed:t=(u%1)*k;i=int(t)%k;pick_=lambda j:s.G[j%k]
        else:
            t=min(max(u,0),1)*(k-1);i=min(int(t),k-2)
            pick_=lambda j:s.G[j] if 0<=j<k else (2*s.G[0]-s.G[1] if j<0 else 2*s.G[-1]-s.G[-2])
        f=t-int(t) if s.closed else t-i;a,b,c,d=[pick_(i+j) for j in(-1,0,1,2)];q=.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3);return q[:cols]
    def middle(s):return s.G.mean(0)


def sheet_locks(e,rng):
    """The locks of one sheet as [from, to, layer mm, length share, highlight mm]; `locks` may be a number or that list."""
    if isinstance(e['locks'],list):return [[*l,*[None]*(5-len(l))] for l in e['locks']]
    n=e['locks'];lap=e.get('overlap',.3);layers=e.get('layers',[0,2.6]);ends=e.get('ends',.03);out=[];w=1/n
    for i in range(n):
        size=1+rng.uniform(-1,1)*e.get('uneven',.15);a=(i-lap/2)*w;b=(i+1+lap/2)*w;m=(a+b)/2;h=(b-a)/2*size
        if not e.get('closed'):a,b=max(m-h,0),min(m+h,1)
        else:a,b=m-h,m+h
        out.append([a,b,layers[i%len(layers)],1-ends*rng.random(),None])
    return out


def comb(K,o):
    """Hair combed from the hairline to one tie, as a closed sheet. The roots start under the skin, so the hairline is a clean line.
    hairline: points from the middle of the forehead over the ear to the middle of the nape, on her left; the other side is mirrored.
    outline: rows [z, half width, front y, back y] of the combed head. tie: centre, axis, radius. droop: [angle round the tie, degrees]: how
    far the strands hang on their way (0 = front, 180 = back). lift: distance to the skin near the roots."""
    C_=np.array(K.get('centre',[0,28,1630]),float);T=np.array(K['tie']['centre'],float);AX=unit(np.array(K['tie']['axis'],float));rad=K['tie']['radius'];S_=np.array(sorted(K['outline']),float);ear=K.get('ear',{'x':70,'y':[12,58],'top':1599});lift=K.get('lift',4.2);thick=K.get('thick',3.4)
    names=[s.material.name for s in o.material_slots];P=np.array([v.co for v in o.data.vertices])*1000;isear=(abs(P[:,0])>ear['x'])&(P[:,1]>ear['y'][0])&(P[:,1]<ear['y'][1])&(P[:,2]<ear['top'])
    tree=BVHTree.FromPolygons([Vector(p) for p in P],[tuple(p.vertices) for p in o.data.polygons if names[p.material_index].startswith('Skin') and not isear[list(p.vertices)].any()])
    def skin(d):   # outermost skin in this direction, seen from outside
        h=tree.ray_cast(Vector(C_+d*300),Vector(-d),299.)[0];return np.linalg.norm(np.array(h)-C_) if h is not None else None
    def body(d):   # the round outline of the combed head in this direction
        lo,hi=20.,170.
        for _ in range(30):
            m=(lo+hi)/2;p=C_+d*m;ok=S_[0,0]<p[2]<S_[-1,0]
            if ok:w,f,b=[np.interp(p[2],S_[:,0],S_[:,k]) for k in(1,2,3)];ok=(abs(p[0])/max(w-1.5,.5))**2.15+(abs(p[1]-(f+b)/2)/max((b-f)/2,1))**2.15<1
            lo,hi=(m,hi) if ok else (lo,m)
        return lo
    A_=unit(T-C_);EF=unit(np.array([0,-A_[2],A_[1]]));EX=np.array([1.,0,0]);RF=np.array([0,-AX[2],AX[1]]);n=K.get('steps',13);guides=[];line=K['hairline'];line=[*line,*[[-x,y,z] for x,y,z in line[-2:0:-1]]]
    for root in line:
        d=unit(np.array(root,float)-C_);th=np.arccos(np.clip(d@A_,-1,1));ph=np.arctan2(d@EX,d@EF)
        if root[0]==0:ph=0. if root[1]<C_[1] else np.pi
        hang=np.interp(np.degrees(abs(ph)),*zip(*K.get('droop',[[0,0],[60,12],[120,7],[180,0]])));turn=np.sign(np.sin(ph)) if abs(np.sin(ph))>1e-6 else 0;the=np.arctan2(rad+2,np.linalg.norm(T-C_));ring=T-AX*3+(RF*np.cos(ph)+EX*np.sin(ph))*rad;g=[]
        for s in np.linspace(0,1,n):
            t=th+(the-th)*s;f=ph+np.radians(hang)*np.sin(np.pi*s)*turn;q=A_*np.cos(t)+(EF*np.cos(f)+EX*np.sin(f))*np.sin(t);r=body(q);k=skin(q) or r-lift-2;over=max(r,k+lift+2);w=smooth01(s/.3);near=k+(-2.5+(lift+2.5)*smooth01(s/.10));p=C_+q*(near*(1-w)+over*w);b=smooth01((s-.8)/.2);g.append((p*(1-b)+ring*b).tolist())
        guides.append(g)
    return {**{'locks':28,'rings':18,'layers':[0,1.4,.7],'sink':1.2,'root':.5,'taper':.8,'tip':.85,'uneven':.2,'ends':0,'highlight':70,'overlap':.45},**K,'thick':thick,'closed':True,'guides':guides,'tucked':True}
def tail(T):
    """A tied tail as two sheets: the locks outside and a darker inner one, so nobody looks into it. outer, inner: [y, z] of the line that runs
    furthest from and nearest to the head; side: [x, y, z] of its left edge; the three have the same number of rows, from the tie to the tip."""
    O,I,S_=[np.array(T[k],float) for k in('outer','inner','side')]
    if not len(O)==len(I)==len(S_):raise SystemExit(f"{T['name']}: outer, inner and side need the same number of rows")
    O=np.c_[np.zeros(len(O)),O];I=np.c_[np.zeros(len(I)),I];c=(O+I)/2
    def line(deg,k,rows):a=math.radians(deg);return (c+k*((O-I)/2*math.cos(a)+S_*[1,0,0]*math.sin(a)+(S_*[0,1,1]-c*[0,1,1])*abs(math.sin(a))))[:rows].tolist()
    keys={k:v for k,v in T.items() if k not in('outer','inner','side','under')};m=len(O)
    yield {**{'locks':18,'layers':[.4,2.8,1.4],'thick':4.6,'taper':.68,'tip':.08,'uneven':.4,'ends':.12,'highlight':150,'overlap':.45,'rings':30,'wave':[7,1.2]},**keys,'closed':True,'out':'own','guides':[line(d,1,m) for d in range(0,360,30)]}
    yield {'name':T['name']+'In','locks':11,'layers':[0,1.5],'thick':4,'taper':.6,'tip':.06,'uneven':.3,'ends':.14,'highlight':150,'wave':[4,1],**T.get('under',{}),'closed':True,'out':'own','column':6,'guides':[line(d,.86,m-1) for d in range(0,360,45)]}


def keep_clear(V,n,trees,least):
    """Moves whole rings of a lock out until every corner is `least` mm from the skin, so the lock keeps its thickness. Its neighbours follow softly."""
    k=len(SHAPE);G=V[:n*k].reshape(n,k,3)
    def gap(q):
        q=Vector(q);best=(99,Vector())
        for at,t in enumerate(trees):
            c,m,_,d=t.find_nearest(q,14)
            if c is None:continue
            if at==0:o=(q-c).dot(m)>=0
            else:   # the preview neck is an open sheet: in front of it is outside
                if q.y>20:continue
                h=t.ray_cast(Vector((q.x,-200,q.z)),Vector((0,1,0)))[0];o=h is None or q.y<h.y;m=Vector((0,-1,0)) if d<1e-6 else (q-c).normalized()*(1 if o else -1)
            d=d if o else -d
            if d<best[0]:best=(d,m)
        return best
    for _ in range(3):
        need=np.zeros((n,3))
        for i in range(n):
            d,m=min((gap(q) for q in G[i]),key=lambda o:o[0])
            if d<least:need[i]=np.array(m)*(least-d)
        if not need.any():break
        a=need.copy()
        for o in(1,2,3):
            for s in(-1,1):
                r=np.roll(need,s*o,0)*(1-o/4)
                if s>0:r[:o]=0
                else:r[-o:]=0
                b=np.linalg.norm(r,axis=1)>np.linalg.norm(a,axis=1);a[b]=r[b]
        G+=a[:,None]
    V[:n*k]=G.reshape(-1,3);V[n*k]=G[0].mean(0);V[n*k+1]=G[-1].mean(0);return V


def build_hair(o):
    H=R['hair'];C=R['colour'];mat=material('Hair',img=hair_picture(),shade=C['hair']['shade']);rng=np.random.default_rng(C['hair']['seed']);made=[];count=0
    names=[x.material.name for x in o.material_slots];trees=[BVHTree.FromPolygons([v.co*1000 for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons if names[p.material_index].startswith('Skin')])];nk=bpy.data.objects.get('NeckPreview')
    if nk:trees.append(BVHTree.FromPolygons([v.co*1000 for v in nk.data.vertices],[tuple(p.vertices) for p in nk.data.polygons]))
    def sheet(e,flip):
        nonlocal count
        gs=[np.array(g,float)*([-1,1,1] if flip else [1,1,1]) for g in e['guides']];S=Sheet(gs,e.get('closed',False));tag=e['name']+('' if not e.get('mirror') else 'R' if flip else 'L')
        own=e.get('out')=='own' or 'hub' in e;hub=resample(np.array(e['hub'],float),S.M) if 'hub' in e else S.middle();th=e.get('thick',4.2);state=np.random.default_rng(len(e['name'])*31+7)
        for i,(p,q,off,end,hl) in enumerate(sheet_locks(e,state)):
            end=end or 1;off=off or 0;hl=hl or e.get('highlight',95);cols=max(8,int(S.M*end));n=e.get('rings',22);m=(p+q)/2;d=max((q-p)/2,1e-4)
            line=S.at(m,cols);A_,B_=S.at(p,cols),S.at(q,cols);t0=np.r_[0,np.cumsum(np.linalg.norm(np.diff(line,axis=0),axis=1))];at=nodes(n)*t0[-1];g=lambda X:np.stack([np.interp(at,t0,X[:,k]) for k in range(3)],1)
            c,a,b,hb=g(line),g(A_),g(B_),g(hub[:cols]);la=b-a;t=unit(np.gradient(c,axis=0));la=la-(la*t).sum(1,keepdims=True)*t;half=np.linalg.norm(la,axis=1)/2;la=unit(la)   # only the part across the lock is its width
            if e.get('wave'):   # [how far to the side at the tip, waves over the length]: every lock on its own phase
                amp,often=e['wave'];w=nodes(n);c=c+la*(amp*w**1.5*np.sin(2*np.pi*(often*w+state.random())))[:,None];t=unit(np.gradient(c,axis=0));la=unit(la-(la*t).sum(1,keepdims=True)*t)
            no=unit(np.cross(t,la));away=c-(hb if own else FACES_OUT)
            if not own:away[:,2]=np.maximum(away[:,2],0)
            sg=np.sign((no*away).sum(1));sg[sg==0]=1;no*=np.sign(sg.sum() or 1);u=nodes(n)
            h=np.maximum(half,e.get('least',1.6))*taper(n,e.get('taper',.72),e.get('power',1.5),e.get('tip',.12))*(e.get('root_width',1)+(1-e.get('root_width',1))*smooth01(u/e.get('root_length',.15)));k=th*(e.get('root',.35)+(1-e.get('root',.35))*smooth01(u/.22))*taper(n,.78,1.2,.25)
            Rb=e.get('round',75.);L=Lock(f'Hair_{tag}_{i+1:02d}');col=e['column'] if 'column' in e else (i*2+(i//3))%6
            ribbon(L,c,la,no,h,k,col,hl,off*smooth01(u/.18)-k*.5-e.get('sink',1.6),h*h/(2*Rb),flip=bool(i%2),cut=e.get('slant',0)*(1 if flip else -1 if e.get('mirror') else 1))
            if e.get('clear'):L.v=keep_clear(np.array(L.v,float),n,trees,e['clear']).tolist()
            made.append(L.make(mat));count+=1
            if e.get('tucked'):made[-1]['tucked']=len(SHAPE)*4   # its roots start under the skin on purpose
    for e in [*[comb(K,o) for K in H.get('combs',[])],*[q for T in H.get('tails',[]) for q in tail(T)],*H.get('sheets',[])]:
        sheet(e,False)
        if e.get('mirror'):sheet(e,True)
    for B in H.get('braids',[]):
        n=B.get('rings',112);c=spline(B['path'],n);ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))];t=unit(np.gradient(c,axis=0));f=np.array([*B['face'],0.][:3],float);nor=unit(f-(t@f)[:,None]*t);la=unit(np.cross(nor,t));sc=interp(B['scale'],ln/ln[-1])[:,0]
        for k in range(3):
            ph=2*np.pi*(ln/B['period']+k/3);x,z=B['amp'][0]*np.sin(ph)*sc,B['amp'][1]*np.sin(2*ph)*sc;cc=c+la*x[:,None]+nor*z[:,None];tt=unit(np.gradient(cc,axis=0));n2=unit(nor-(nor*tt).sum(1,keepdims=True)*tt);l2=unit(np.cross(n2,tt));K=8;ring=np.empty((n,K,3));uv=np.empty((n,K+1,2))
            for j in range(K+1):
                a=2*np.pi*j/K
                if j<K:ring[:,j]=cc+l2*(math.cos(a)*B['strand'][0]*sc)[:,None]+n2*(math.sin(a)*B['strand'][1]*sc)[:,None]
                uv[:,j,0]=(7+.03+.94*abs(1-2*j/K))/COLS;uv[:,j,1]=1-np.clip(.1+.8*ln/ln[-1],0,1)
            L=Lock(f"Hair_{B['name']}_{k+1}");L.add(ring,uv);made.append(L.make(mat))
    if H.get('cap'):made.append(cap(o,H['cap'],mat))
    for G in H.get('rings',[]):made.append(torus(G))
    for G in H.get('bands',[]):made.append(band(G))
    return made


def cap(o,K,mat):
    """A closed shell on the scalp, so no skin shows between the locks. `edge`: angle (-90 front, 0 side, 90 back), height angle of the hairline."""
    names=[s.material.name for s in o.material_slots];tree=BVHTree.FromPolygons([v.co*1000 for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons if names[p.material_index].startswith('Skin')]);o0=Vector(K['centre']);nu,nv=40,10;rad=np.zeros((nu,nv));dirs=np.zeros((nu,nv,3))
    for i in range(nu):
        th=2*np.pi*i/nu;d=(math.degrees(th)+90)%360;d=d if d<=180 else 360-d;lo=math.radians(np.interp(d-90,*zip(*K['edge'])))
        for j in range(nv):
            e=lo+(math.radians(88)-lo)*(j/(nv-1))**.9;dirs[i,j]=(math.cos(th)*math.cos(e),math.sin(th)*math.cos(e),math.sin(e));hit=tree.ray_cast(o0,Vector(dirs[i,j]));rad[i,j]=(hit[0]-o0).length if hit[0] else 80
    for _ in range(3):rad=np.minimum(rad,(np.roll(rad,1,0)+np.roll(rad,-1,0)+rad*2)/4+1.5)
    P1=np.array(K['centre'])+dirs*(rad+K.get('out',3.2))[...,None];P0=np.array(K['centre'])+dirs*(rad+K.get('in',1.))[...,None];P1[:,0]=P1[:,0]*.35+P0[:,0]*.65
    L=Lock('Hair_Scalp');L.v=[*P1.reshape(-1,3).tolist(),*P0.reshape(-1,3).tolist()];q=nu*nv;id_=lambda i,j,l:(i%nu)*nv+j+l*q
    uvp=lambda i,j:((6+.06+.88*((i%8)/8 if i%16<8 else 1-(i%8)/8))/COLS,.15+.6*j/(nv-1))
    for i in range(nu):
        for j in range(nv-1):
            for l in(0,1):L.f.append((id_(i,j,l),id_(i+1,j,l),id_(i+1,j+1,l),id_(i,j+1,l)));L.uv.append([uvp(i,j),uvp(i+1,j),uvp(i+1,j+1),uvp(i,j+1)])
        L.f.append((id_(i,0,1),id_(i+1,0,1),id_(i+1,0,0),id_(i,0,0)));L.uv.append([uvp(i,0)]*4)
    for l in(0,1):L.f.append(tuple(id_(i,nv-1,l) for i in range(nu)));L.uv.append([(6.5/COLS,.7)]*nu)
    return L.make(mat)


def solid(name,V,F,colour):
    """A closed part in one colour, with a simple UV (its picture is one colour anyway)."""
    me=bpy.data.meshes.new(name);me.from_pydata([[c/1000 for c in v] for v in V],[],F);C=R['colour'];me.materials.append(material(colour,C[colour],shade=C.get(colour+'_shade',[.7,.68,.72])));bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces)
    l=bm.loops.layers.uv.new('UVMap')
    for i,f in enumerate(bm.faces):
        for j,x in enumerate(f.loops):x[l].uv=((i%16+(j in(1,2)))/16,(i//16+(j in(2,3)))/(len(bm.faces)//16+1))
    bm.to_mesh(me);bm.free();me.shade_smooth();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob);return ob


def around(axis):
    ax=unit(np.array(axis,float));e1=np.cross(ax,[0,0,1.]) if abs(ax[2])<.9 else np.cross(ax,[0,1.,0]);e1=unit(e1);return ax,e1,np.cross(ax,e1)
def torus(G):
    ax,e1,e2=around(G['axis']);nu,nv=28,8;V=[];F=[]
    for i in range(nu):
        a=2*np.pi*i/nu;r=e1*math.cos(a)+e2*math.sin(a)
        for j in range(nv):b=2*np.pi*j/nv;V.append(np.array(G['centre'])+r*(G['R']+G['r']*math.cos(b))+ax*G['r']*math.sin(b))
    for i in range(nu):
        for j in range(nv):F.append((i*nv+j,((i+1)%nu)*nv+j,((i+1)%nu)*nv+(j+1)%nv,i*nv+(j+1)%nv))
    return solid(G['name'],V,F,G['colour'])
def band(G):
    """A ribbon or tie around a bunch of hair: `R` two half widths across the axis, `height` along it, `thick` outwards."""
    ax,e1,e2=around(G['axis']);nu=G.get('sides',28);prof=[(-.5,0),(-.42,1),(0,1.25),(.42,1),(.5,0)];V=[];F=[];k=len(prof)
    for i in range(nu):
        a=2*np.pi*i/nu
        for h,t in prof:r=[G['R'][0]+t*G['thick'],G['R'][1]+t*G['thick']];V.append(np.array(G['centre'])+e1*math.cos(a)*r[0]+e2*math.sin(a)*r[1]+ax*h*G['height'])
    for i in range(nu):
        for j in range(k):F.append((i*k+j,((i+1)%nu)*k+j,((i+1)%nu)*k+(j+1)%k,i*k+(j+1)%k))
    return solid(G['name'],V,F,G['colour'])

def colours(o):
    C=R['colour'];me=o.data;ic=R['face']['iris'];material('Skin',C['skin'],shade=C['skin_shade']);material('SkinPreview',C['skin'],shade=C['skin_shade']);material('Lash',C['lash'],shade=[1,1,1]);material('Brow',C['brow'],shade=[1,1,1]);material('Mouth',C['mouth'],shade=[1,1,1])
    material('Skin',img=skin_picture(o),shade=C['skin_shade']);iris,white=eye_pictures();material('Iris',img=iris,shade=[.96,.94,.94]);material('Pupil',C['iris']['pupil'],shade=[1,1,1]);material('EyeWhite',img=white,shade=[.97,.95,.95]);names=[s.material.name for s in o.material_slots];uv=me.uv_layers[0].data
    # the open slit at the tip of the nose would draw a double dark edge: the faces around it carry none
    m=me.materials[0].copy();m.name='SkinNose';m['outline']=0;me.materials.append(m);names.append(m.name);k=len(me.materials)-1
    n=Counter(e for p in me.polygons for e in p.edge_keys);slit={v for e,q in n.items() if q==1 for v in e if abs(me.vertices[v].co.x)<.0006 and me.vertices[v].co.y<-.07}
    for p in me.polygons:
        if names[p.material_index]=='Skin' and slit&set(p.vertices):p.material_index=k
    # inside the mouth: the pocket is dark, the two loose pieces in it are the teeth (in front) and the tongue
    inside=[p for p in me.polygons if names[p.material_index]=='Mouth'];up={}
    def top(i):
        while up.setdefault(i,i)!=i:i=up[i]
        return i
    for p in inside:
        for v in p.vertices:up[top(v)]=top(p.vertices[0])
    loose={}
    for p in inside:loose.setdefault(top(p.vertices[0]),[]).append(p)
    pieces=sorted(loose.values(),key=len)[:-1];pieces.sort(key=lambda f:max(me.vertices[v].co.y for p in f for v in p.vertices))
    for f,(n_,c) in zip(pieces,(('Teeth',C.get('teeth',[252,246,240])),('Tongue',C.get('tongue',[222,124,116])))):
        me.materials.append(material(n_,c,shade=[.9,.8,.8]));me.materials[-1]['outline']=0;names.append(n_)
        for p in f:p.material_index=len(me.materials)-1
    wz=[v for p in me.polygons if names[p.material_index]=='EyeWhite' for v in p.vertices];lo,hi=min(me.vertices[v].co.z for v in wz),max(me.vertices[v].co.z for v in wz)
    for p in me.polygons:
        k=names[p.material_index]
        if k not in('Iris','EyeWhite'):continue
        s=1 if p.center.x>0 else -1
        for l in p.loop_indices:
            c=me.vertices[me.loops[l].vertex_index].co*1000
            uv[l].uv=(.5+(c.x-s*ic['centre'][0])/ic['r'][0]*.5,.5+(c.z-ic['centre'][1])/ic['r'][1]*.5) if k=='Iris' else (.5,(c.z/1000-lo)/(hi-lo))
    # of the three strokes above the eye the lower two thicken the lash, the top one is the fold of the lid
    crease=material('Crease',C['crease'],shade=[1,1,1],outline=0);me.materials.append(crease);ci=len(me.materials)-1;li=names.index('Lash')
    for I in islands(me):
        if len(I)==86:
            S=set(I.tolist())
            for p in me.polygons:
                if p.material_index==li and p.vertices[0] in S:p.material_index=ci
def checks(o,parts):
    """What the later steps would trip over. Every line that starts with WARNING has to go."""
    me=o.data;names=[s.material.name for s in o.material_slots];tree=BVHTree.FromPolygons([v.co*1000 for v in me.vertices],[tuple(p.vertices) for p in me.polygons if names[p.material_index].startswith('Skin')]);total=0
    for ob in [o,*parts]:ob.data.calc_loop_triangles();total+=len(ob.data.loop_triangles)
    for ob in parts:
        bm=bmesh.new();bm.from_mesh(ob.data);e=sum(not x.is_manifold for x in bm.edges);bm.free()
        if e:print('WARNING',ob.name,'is not closed:',e,'edges')
        if ob.name=='Hair_Scalp':continue
        deep=[];skip=ob.get('tucked',0)
        for v in ob.data.vertices:   # hair inside the head: behind the nearest skin, and skin all around it
            c=v.co*1000
            if skip and (v.index<skip or v.index==len(ob.data.vertices)-2) or not ob.name.startswith('Hair_') or c.z>1745:continue
            h=tree.find_nearest(c)
            if h[0] is None or (c-h[0]).dot(h[1])>-.3 or h[3]>25:continue
            if all(tree.ray_cast(c,Vector(d))[0] is not None for d in((0,-1,0),(0,1,0),(1,.1,.1),(-1,.1,.1))):deep.append((h[3],[round(x) for x in c]))
        if deep:print('WARNING',ob.name,'goes into the skin at',len(deep),'points, deepest',round(max(deep)[0],1),'mm at',max(deep)[1])
    white=BVHTree.FromPolygons([v.co*1000 for v in me.vertices],[tuple(p.vertices) for p in me.polygons if names[p.material_index]=='EyeWhite']);gap=[]
    for v in {v for p in me.polygons if names[p.material_index]=='Iris' for v in p.vertices}:
        h=white.ray_cast(me.vertices[v].co*1000+Vector((0,-6,0)),Vector((0,1,0)))
        if h[0] is not None:gap.append(h[3]-6)
    if min(gap)<1:print('WARNING the iris is only',round(min(gap),1),'mm in front of the eye white: raise face.white_gap')
    if total>60000:print('WARNING',total,'triangles, more than 60,000')
    print('HEAD',{'triangles':total,'objects':len(parts)+1,'iris_gap_mm':[round(min(gap),1),round(max(gap),1)]})


o=face();colours(o);parts=[] if '--no-hair' in A else build_hair(o)
checks(o,parts);bpy.ops.wm.save_as_mainfile(filepath=str(OUT),compress=True)
