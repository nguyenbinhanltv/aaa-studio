"""Build Kaede from the local VRoid Studio 1.0 export. Blender 5.3, project root."""
import bpy, bmesh, shutil
from pathlib import Path
from math import *
from mathutils import Vector as V, Matrix
from collections import defaultdict
root=Path(__file__).resolve().parents[2]
raw=root/'assets/raw/kaede'
tmp=root/'work/kaede'
tmp.mkdir(parents=True,exist_ok=True)
(root/'public/assets/kaede').mkdir(parents=True,exist_ok=True)
shutil.copyfile(raw/'Kaede.vrm',tmp/'base.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(tmp/'base.glb'))
sc=bpy.context.scene
rig=next(o for o in sc.objects if o.type=='ARMATURE')
rig.name='Kaede'
face,body=sc.objects['Face'],sc.objects['Body']
for o in list(sc.objects):
 if o not in [face,body,rig]:bpy.data.objects.remove(o,do_unlink=True)
def rgb(h):
 if type(h)!=str:return V(h)
 return V([int(h[i:i+2],16)/255 for i in (0,2,4)])
def lin(c):return tuple(((a+.055)/1.055)**2.4 if a>.04045 else a/12.92 for a in rgb(c))+(1,)
def mix(a,b,t):return rgb(a).lerp(rgb(b),max(0,min(t,1)))
ink='231623'; black='302b39'; slate='443c48'; red='ac1936'; scarlet='d52d44'; wine='691733'
gold='e1b474'; shine='ffe3a1'; bronze='97603e'; ivory='fff4dd'; cord='613d36'; jade='54d5c5'
H='J_Bip_C_Head'; U='J_Bip_C_UpperChest'; C='J_Bip_C_Chest'; P='J_Bip_C_Hips'; S='J_Bip_C_Spine'
def side(s,n):return 'J_Bip_'+('L' if s==1 else 'R')+'_'+n
def smooth(z,marks):
 for (a,x),(b,y) in zip(marks,marks[1:]):
  if z<=a:return x
  if z<b:return {x:1-(z-a)/(b-a),y:(z-a)/(b-a)}
 return marks[-1][1]
def torso(q):return smooth(q.z,[(930,P),(1005,S),(1120,C),(1210,U)])
def leg(q):return smooth(q.z,[(70,side(s,'Foot')),(130,side(s,'LowerLeg')),(485,side(s,'LowerLeg')),(555,side(s,'UpperLeg'))])
def arm(q):return smooth(abs(q.x),[(302,side(s,'UpperArm')),(352,side(s,'LowerArm')),(528,side(s,'LowerArm')),(558,side(s,'Hand'))])
def bind(o,weights):
 o.parent=rig
 o.modifiers.new('Skin','ARMATURE').object=rig
 gs={}
 for i,w in enumerate(weights):
  for name,k in ({w:1} if isinstance(w,str) else w).items():
   if name not in gs:gs[name]=o.vertex_groups.new(name=name)
   gs[name].add([i],k,'REPLACE')
# New animation chains
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
bones=rig.data.edit_bones
for b in list(bones):
 if b.name.startswith('J_Sec'):bones.remove(b)
def chain(name,parent,points):
 for i,(a,b) in enumerate(zip(points,points[1:])):
  j=bones.new(name+str(i));j.head=V(a)*.001;j.tail=V(b)*.001;j.parent=bones[parent];parent=j.name
for s in [-1,1]:
 chain('Tail'+str(s)+'_',H,[(x*s,y,z) for x,y,z in [(104,53,1560),(148,105,1410),(211,142,1230),(302,160,1040),(300,140,876)]])
 chain('Mantle'+str(s)+'_',P,[(s*117,55,965),(s*182,139,741),(s*271,188,443)])
bpy.ops.object.mode_set(mode='OBJECT')
def tail(q):return smooth(-q.z,[(-z,'Tail'+str(s)+'_'+str(i)) for i,z in enumerate([1500,1350,1160,995])])
def coat(q):return smooth(-q.z,[(-955,P),(-836,'Mantle'+str(s)+'_0'),(-630,'Mantle'+str(s)+'_1')])
# Retain head, neck and exposed limbs. Recut the glove and stocking borders.
bm=bmesh.new();bm.from_mesh(body.data)
for x in [-.616,.616]:
 bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),dist=.000001,plane_co=(x,0,0),plane_no=(1,0,0))
for f in list(bm.faces):
 x,y,z=f.calc_center_median()*1000;x=abs(x)
 if f.material_index!=0 or not (z>1307 and x<109 or x>405 and z>1200 or 385<z<819):
  bm.faces.remove(f);continue
 if x>405 and 493<x<616:f.material_index=1
 elif f.calc_center_median().x>0 and z<618:f.material_index=2
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
bm.to_mesh(body.data);bm.free()
def plain(name,color,vc=False):
 m=bpy.data.materials.new(name);m.use_nodes=True
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 bs.inputs[0].default_value=lin(color)
 if vc:
  a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Col';nt.links.new(a.outputs[0],bs.inputs[0])
 return m
while len(body.data.materials)>3:body.data.materials.pop(index=3)
body.data.materials[1]=plain('Opera gloves',black)
body.data.materials[2]=plain('Silk stocking','66454c')
body.name='Kaede • Skin'
for m in list(face.data.materials)+[body.data.materials[0]]:
 matname=m.name.split('_')[3]
 m.name=matname
 if matname in ['Body','Face','EyeWhite','EyeIris','FaceBrow','FaceEyeline','FaceMouth']:
  texture=next(n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE')
  if matname=='EyeIris':
   # Fire opal, drawn in UV space as two original irises
   import numpy as np
   texture=bpy.data.images.new('Fire opal',width=1024,height=512,alpha=True)
   yy,xx=np.mgrid[0:512,0:1024]
   x=(xx%512-256)/122;y=(yy-251)/138
   r=np.sqrt(x*x+y*y);a=np.arctan2(y,x)
   px=np.zeros((512,1024,4),dtype='float32')
   def wash(h,f):
    t=np.clip(f,0,1)[:,:,None]
    px[:,:,:3]+=t*(np.array(lin(h)[:3])-px[:,:,:3])
   def soft(x):return np.clip(x*75+.5,0,1)
   wash('341322',r*0+1);wash('a72a2c',soft(.88-r)*np.clip(.5-1.6*y,0,1))
   wash('ff9938',soft(.82-r)*np.clip(-y*1.48+.1,0,1))
   wash('ffe586',soft(.80-r)*np.clip(-y*2.2-.56,0,1))
   wash('ffcb59',soft(.81-r)*soft(r-.46)*np.maximum(0,np.sin(a*31+r*2))**6*.37)
   wash('622031',soft(.48-r))
   wash('2c1021',soft(.31-np.sqrt(x*x+(y*.78)**2)))
   wash('ffb055',soft(.29-abs(x)*1.28-abs(y+.40)*.94))
   wash('ff7340',np.exp(-((x-.42)**2+(y+.24)**2)*17)*.5)
   for dx,dy,sz in [(-.42,.22,.145),(-.21,.08,.048),(.5,-.33,.075),(.36,-.46,.034)]:
    wash('fffdf3',soft(sz-np.sqrt((x-dx)**2+(y-dy)**2)))
   px[:,:,3]=soft(1-r);texture.pixels.foreach_set(px.ravel());texture.pack()
  nt=m.node_tree;nt.nodes.clear()
  t=nt.nodes.new('ShaderNodeTexImage');t.image=texture;t.location=(-500,0)
  bs=nt.nodes.new('ShaderNodeBsdfPrincipled');out=nt.nodes.new('ShaderNodeOutputMaterial');out.location=(320,0)
  nt.links.new(t.outputs[0],bs.inputs[0]);nt.links.new(bs.outputs[0],out.inputs[0])
  if matname not in ['Face','Body']:
   nt.links.new(t.outputs[1],bs.inputs['Alpha']);m.surface_render_method='DITHERED'
# Soft blush and eyelid shadow carried as vertex colors in the GLB.
for ob in [body,face]:
 col=ob.data.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
 for v,d in zip(ob.data.vertices,col.data):
  x,y,z=v.co*1000
  if ob==face:
   t=exp(-((abs(x)-53)/30)**2-((z-1425)/12)**2) if y<-30 else 0
   d.color=lin(mix('ffffff','fb978c',t*.28))
  else:
   t=max(exp(-((z-520)/45)**2),exp(-((z-742)/64)**2))
   d.color=lin(mix('ffffff','eb918b',t*.24))
# Expression combinations, independent of the rest pose
keys=face.data.shape_keys.key_blocks
def expression(name,**props):
 for k,v in props.items():keys['Fcl_'+k].value=v
 face.shape_key_add(name=name,from_mix=True).value=0
 for k in props:keys['Fcl_'+k].value=0
expression('Focus',BRW_Angry=.43,EYE_Angry=.05,MTH_Down=.36,EYE_Surprised=.25)
expression('Cry',ALL_Angry=.8,MTH_A=.38,MTH_Large=.55,EYE_Surprised=.86)
expression('Smile',BRW_Fun=.48,EYE_Joy=.19,EYE_Surprised=.22,MTH_Up=1,MTH_Large=.46)
expression('Blink',EYE_Close=1)
expression('Wink',EYE_Close_L=1,MTH_Up=.62)
expression('Surprise',ALL_Surprised=.85)
expression('Sad',ALL_Sorrow=.78)
# Sculpt smiling corners and a deeper, clearly articulated open jaw.
for k,lift in [('Smile',.0048),('Wink',.0035),('Focus',-.0017)]:
 for v in keys[k].data:
  x,y,z=v.co
  if y<-.043 and abs(x)<.04:
   v.co.z+=lift*exp(-((abs(x)-.018)/.011)**2-((z-1.393)/.015)**2)
for v in keys['Cry'].data:
 x,y,z=v.co
 if y<-.04 and abs(x)<.043:
  v.co.z-=.006*exp(-((z-1.379)/.009)**2-(x/.026)**4)
# Parametric garment patterns in millimetres, front along -Y.
parts=defaultdict(lambda:[[],[],[],[]])
def grid(n,m,fn,c,w,reverse=False):
 vs,fs,cs,ws=parts[group];base=len(vs)
 for j in range(m+1):
  for i in range(n+1):
   u,v=i/n,j/m
   q=V(fn(u,v));vs.append(q*.001)
   cs.append(lin(c(u,v) if callable(c) else c))
   ws.append(w(q) if callable(w) else w)
   if i*j:
    a=base+j*(n+1)+i;f=(a-n-2,a-n-1,a,a-1)
    fs.append(f[::-1] if reverse else f)
def spline(pts,t):
 a=min(len(pts)-2,int(t*(len(pts)-1)));t=t*(len(pts)-1)-a
 p,q,r,h=[V(pts[max(0,min(len(pts)-1,i))]) for i in range(a-1,a+3)]
 return q+.5*t*(r-p+t*(2*p-5*q+4*r-h+t*(3*(q-r)+h-p)))
def pipe(points,r,c,w,n=6,k=1):
 pts=[V(p) for p in points];frames=[]
 count=(len(pts)-1)*k
 for i in range(count+1):
  t=i/count;p=spline(pts,t)
  d=(spline(pts,min(1,t+.001))-spline(pts,max(0,t-.001))).normalized()
  a=d.orthogonal().normalized() if i==0 else (a-d*d.dot(a)).normalized()
  frames.append((p,a,d.cross(a)))
 def fn(u,t):
  p,a,b=frames[round(t*count)]
  return p+(a*cos(tau*u)+b*sin(tau*u))*(r(t) if callable(r) else r)
 grid(n,count,fn,c,w)
def lathe(rows,c,w,x=0,n=32):
 def fn(u,v):
  z,rx,ry,y=rows[round(v*(len(rows)-1))];a=tau*u
  return (x+rx*sin(a),y-ry*cos(a),z)
 grid(n,len(rows)-1,fn,c,w)
def ball(p,r,c,w,n=12):
 x,y,z=p;a,b,d=r
 lathe([(z+d*sin(i*pi/8),a*cos(i*pi/8),b*cos(i*pi/8),y) for i in range(-4,5)],c,w,x,n)
def plaque(p,r,c,w,rot=0,edge=0,trim=gold):
 x,y,z=p;dx,dy,dz=r
 def ring(y,scale):
  return [(x+(a*dx*cos(rot)+b*dz*sin(rot))*scale,y,z+(b*dz*cos(rot)-a*dx*sin(rot))*scale) for a,b in [(-.85,-1),(.85,-1),(1,-.85),(1,.85),(.85,1),(-.85,1),(-1,.85),(-1,-.85),(-.85,-1)]]
 rows=[ring(y+dy,0),ring(y+dy,.92),ring(y+dy*.69,1),ring(y-dy*.69,1),ring(y-dy,.92),ring(y-dy,0)]
 grid(8,5,lambda u,v:rows[round(v*5)][round(u*8)],c,w)
 if edge:pipe(rows[-2],edge,trim,w)
def gem(x,y,z,d,w,sg=-1):
 for scale,col in [(1,ink),(.89,gold),(.65,bronze),(.49,red)]:
  grid(4,1,lambda u,v:(x+d*.72*scale*sin(tau*u)*v,y+sg*d*(.74-.28*scale-.32*v*scale),z+d*scale*cos(tau*u)*v),col,w,sg==1)
 ball((x,y+sg*d*.61,z+.14*d),(d*.11,d*.06,d*.13),ivory,w,6)
def tassel(x,y,z,size,w):
 ball((x,y,z),(9,9,10),gold,w)
 ball((x,y,z-12),(7,7,7),jade,w)
 for j in [-1,0,1]:
  pipe([(x+j*3,y,z-15),(x+j*8,y,z-size*.53),(x+j*12+5,y+j*4,z-size+abs(j)*6)],lambda t:3+4*sin(pi*t)+2*t,[wine,scarlet,red][j+1],w,8,4)

group='Camellia • Hair'
def lacquer(v):return mix('e44a4e','891333',v**1.6)
def cap(u,v):
 a=tau*u;t=(1.23+1.48*min(1,(1-cos(a))*.85))*v
 r=1+.014*cos(a*16+v*3)
 return (110*r*sin(a)*sin(t),26-128*r*cos(a)*sin(t),1480+140*cos(t))
grid(80,24,cap,lambda u,v:mix(lacquer(v),'53132c',.22+.13*sin(16*tau*u+v*3)),H,True)
def lock(pts,width,w=H,deep=1,shade=0,twist=0,glint=.35):
 n=(len(pts)-1)*6;frames=[]
 for i in range(n+1):
  t=i/n;p=spline(pts,t)
  d=(spline(pts,min(1,t+.001))-spline(pts,max(0,t-.001))).normalized()
  a=d.cross(V((sin(t*twist),cos(t*twist),0))).normalized()
  radius=spline([(x,0,0) for x in width],t).x
  frames.append((p,a*radius,d.cross(a)*radius*deep*.46))
 def shape(u,v):
  p,a,b=frames[round(v*n)]
  return p+a*sin(tau*u)+b*cos(tau*u)
 def color(u,v):
  h=cos(u*tau)
  c=mix(lacquer(v),'621331',shade+.45*(1-abs(h))+.08*sin(tau*u*4+v))
  if glint:
   g=abs(v-glint-.025*cos(tau*u*3)-.036*sin(tau*u))
   c=mix(c,'ff9b8c',max(0,1-g*15)*.78*abs(h))
  return mix(c,'ff6d68',max(0,1-abs(u-.93)*25)*sin(pi*v)*.56)
 grid(12,n,shape,color,w,True)
 if max(width)>11:
  pipe([shape(.25,i/n) for i in range(n+1)],lambda t:.25+.69*sin(pi*t),'5c132a',w,4)
for s in [-1,1]:
 def mirror(pts):return [(s*x,y,z) for x,y,z in pts]
 for j in range(6):
  a=1.23+j*.35
  lock([(s*sin(a+o)*r,26-cos(a+o)*r*1.16,z) for r,o,z in [(22,-.36,1615),(90,-.24,1564),(106,0,1482),(95,.05,1415),(56,.21,1360+16*cos(j*4))]],[9,28,26,21,0],H,.72,.16,0,.3)
 lock(mirror([(7,-8,1613),(49,-67,1589),(87,-61,1519),(94,-37,1422),(83,-30,1357),(53,-46,1332)]),[7,23,24,16,10,0],H,1,.13)
 lock(mirror([(12,-24,1616),(54,-68,1578),(85,-77,1508),(88,-66,1441),(48,-74,1411)]),[9,30,23,16,0],H,1.2,.01,0,.43)
 lock(mirror([(22,-32,1611),(65,-67,1576),(100,-43,1514),(105,-20,1455),(118,-19,1428)]),[7,23,17,8,0],H,.92,.04)
 lock(mirror([(0,-35,1612),(36,-89,1576),(56,-95,1510),(72,-80,1461)]),[10,27,20,0],H,.91,.03,0,.5)
 lock(mirror([(6,-40,1611),(28,-94,1563),(28,-103,1526),(42,-98,1481)]),[8,21,16,0],H,.85,.04,0,.44)
 # Fanned twin tails with different curls, spine and edge strands
 for j in [-1,0,1]:
  lock(mirror([(94,47+j*9,1560),(134+j*10,65,1548),(161+j*16,105,1420),(205+j*24,152-j*16,1253),(300+j*29,165-j*24,1084),(326+j*35,145-j*22,938+28*j),(282+j*40,152,899+32*j),(216+j*46,134,921+32*j)]),[12,23,24,23,27,21,11,0],tail,1.55,.11*abs(j),s*j*.52,.61)
 lock(mirror([(104,41,1562),(144,42,1504),(167,65,1382),(239,109,1196),(302,99,1028),(273,83,904),(249,84,834),(275,85,823)]),[6,16,12,12,18,16,7,0],tail,1.24,.05,0,.54)
 lock(mirror([(127,68,1555),(162,111,1428),(217,154,1299),(326,158,1160),(398,115,1055),(377,105,945)]),[4,7,5,6,8,0],tail,1.4,.06,0,.62)
 lock(mirror([(104,53,1554),(126,69,1413),(162,101,1280),(216,94,1151),(223,88,1022),(197,69,961)]),[4,8,6,9,8,0],tail,1,.11)
lock([(-7,-33,1615),(-8,-84,1585),(-11,-110,1539),(-4,-113,1498),(9,-99,1459)],[8,23,28,21,0],H,1,0,0,.5)
lock([(3,-58,1605),(16,-108,1556),(14,-118,1514),(7,-110,1477)],[4,12,11,0],H,.64,.01,0,.39)
group='Hairpins'
for s in [-1,1]:
 for dx,dz,size in [(12,74,17),(62,52,19),(53,-58,27),(49,-122,16)]:
  p=V((s*98,26,1570));d=V((s*dx,-17,dz));a=V((s*dz,0,-dx)).normalized()
  def leaf(u,v):return p+d*v+a*(u*2-1)*size*sin(pi*v)**.78+V((0,-12*sin(pi*v)*(1-abs(u*2-1)),0))
  grid(4,9,leaf,lambda u,v:mix(ink,slate,.8 if u<.5 else .36),H,s>0)
  for e in [.08,.92]:pipe([leaf(e,i/10) for i in range(11)],1.4,gold,H)
  pipe([leaf(.5,t) for t in [.22,.49,.84]],1.1,bronze,H)
  if dz>0:gem(*(leaf(.5,.68)+V((0,-1,0))),7,H)
 ball((s*99,29,1567),(16,28,21),ink,H)
 gem(s*102,-2,1565,17,H)
 ball((s*94,4,1402),(6,6,7),gold,H)
 gem(s*94,2,1381,13,H)
group='Bodice'
# Fitted meridian paneling, stand collar and piping
profiles=[(857,155,101,5),(928,138,98,-3),(1000,108,80,-28),(1058,97,75,-39),(1100,103,78,-37),(1142,117,92,-34),(1190,126,106,-28),(1230,129,91,-12),(1277,140,71,11),(1302,122,57,21),(1320,50,45,25),(1351,48,44,25)]
def form(a,t,pad=0):
 z,rx,ry,y=spline(profiles,t)
 return V(((rx+pad)*sin(a),y-(ry+pad)*cos(a),z))
def base(u,v):
 a=abs(u-.5)*tau
 if v>.736:return black
 if a<.48+max(0,v-.34)*.42:return black
 if a<1.85:return mix('80132e','c7313f',v+.19)
 return red
grid(64,44,lambda u,v:form(tau*(u-.5),v),base,torso)
for s in [-1,1]:
 def panel(u,v):
  t=.13+.59*v
  return form(s*(.44+.32*v+.58*u),t,2)
 grid(9,22,panel,lambda u,v:mix(wine,scarlet,sin(pi*u)*.73),torso,s<0)
 pipe([panel(0,i/24) for i in range(25)],3,gold,torso)
 def bib(u,v):return form(s*u*(.035+v*.53),.485+.274*v,4)
 grid(12,18,bib,lambda u,v:mix(ivory,'d2b5a8',.25*(1+cos(u*16))),torso,s<0)
 pipe([bib(1,i/18) for i in range(19)],3,gold,torso)
 def lapel(u,v):return form(s*(.52*(1-v)+u*1.75),.728+.19*v+.04*sin(u*pi),5)
 grid(16,9,lapel,black,U,s<0)
 pipe([lapel(i/20,0) for i in range(21)],3,gold,U)
 pipe([lapel(0,i/10) for i in range(11)],2,gold,U)
for z in [1349,1323]:
 lathe([(z-3,51,47,25),(z+3,51,47,25)],gold,U)
plaque((0,-23,1328),(22,4,4),gold,U)
gem(0,-28,1327,10,U)
pipe([(0,-21,1327),(0,-37,1302),(0,-73,1281)],3,gold,U)
ball((0,-67,1281),(10,9,14),bronze,U)
gem(0,-73,1281,18,U)
for z,y in [(1046,-118),(1092,-119),(1133,-126)]:
 ball((0,y+5,z),(44,16,6),black,torso)
 plaque((0,y,z),(47,7,7),ink,torso,0,1.6,bronze)
 for s in [-1,1]:gem(s*42,y-8,z,11,torso)
# Cross body sash
for back in [1,-1,-2]:
 def sash(u,v):
  return form((pi if back<0 else 0)+(-1 if back==-1 else 1)*(2.6*v-1.24),.354+.42*v+.062*(u-.5),13 if back==-2 else 8)
 grid(4,36,sash,lambda u,v:mix('432c30',cord,sin(pi*u)),torso,True)
 for e in [0,1,.16,.84]:pipe([sash(e,i/36) for i in range(37)],1.9 if e in [0,1] else .75,ink if e in [0,1] else bronze,torso,5)
 for j in [24,27]:
  pipe([sash(i/6,j/36) for i in range(7)],3.5,gold,torso)
gem(*sash(.5,.714),16,U)

group='Skirt • Mantle'
def pleat(u,v):
 a=u*tau;r=(1-v)**1.3*(8*sin(24*a)+3*sin(48*a))
 return ((205-80*v+r)*sin(a),5-v*19-(155-60*v+r)*cos(a),717+246*v+7*(1-v)*cos(24*a))
grid(192,9,pleat,lambda u,v:mix(ivory,'b18a81',.33*(1+sin(24*tau*u))+.3*v),P)
pipe([pleat(i/192,0) for i in range(193)],2.2,'dcae8d',P,4)
for s in [-1,1]:
 def fabric(u,v):
  a=s*(.29-.18*v+u*2.9)
  return V(((202-v*69)*sin(a),3-12*v-(157-v*55)*cos(a),751+201*v+17*sin(u*8)*(1-v)))
 grid(48,10,fabric,lambda u,v:mix(red,wine,.3+.27*cos(u*52)),P,s<0)
 for v in [0,.055]:pipe([fabric(i/48,v) for i in range(49)],2.7 if v==0 else 1.4,gold,P)
 def flap(u,v):
  a=s*(.29-.16*v+.38*u)
  return ((208-v*67)*sin(a),-9*v-(164-v*54)*cos(a),745+u*43+v*(212-43*u))
 grid(7,10,flap,black,P,s<0)
 for i in [0,1]:pipe([flap(i,j/10) for j in range(11)],3.1,gold,P)
 pipe([flap(i/9,0) for i in range(10)],3,gold,P)
 for e in [-1,1]:pipe([V(flap(.5+e*u,.09+v))+V((s*2,-4,0)) for u,v in [(0,0),(0,.11),(.31,.17),(.4,.26)]],2,gold,P,6,3)
 # swept tails and embroidered leaves
 for inner in [False,True]:
  def train(u,v):
   a=(1.03+.96*u if not inner else 2.03+.99*u)
   x=(312-170*v)*sin(a) if not inner else (250-108*v)*sin(a)
   y=137*(1-v)-(181-74*v)*cos(a)+11*sin(7*u)*(1-v)
   z=(422+164*u if not inner else 561+89*u)
   return V((s*x,y,z+(964-z)*v))
  grid(20,20,train,lambda u,v:mix(red if inner or u>.36 else black,wine if inner or u>.36 else ink,.32+.29*cos(13*u)+.16*v),coat,s<0)
  for a in [0,1,.35] if not inner else [0,1]:
   pipe([train(a,i/24) for i in range(25)],4 if a!=.35 else 2.4,gold,coat)
  for v in [0,.037]:pipe([train(i/20,v) for i in range(21)],3 if not v else 1.4,gold,coat)
  for a in [.25,.65]:
   for b in [-1,1]:
    pipe([train(a+b*x,y)+V((s*3,3,0)) for x,y in [(0,.06),(.02,.13),(.12,.19),(.14,.26),(.08,.27),(.06,.23)]],lambda t:3.2*sin(pi*t)+.6,gold,coat,5,3)
  if not inner:tassel(*train(0,0),99,coat)
group='Harness'
for diag in [0,1]:
 def belt(u,v):
  a=u*tau;r=134+25*diag
  return (r*sin(a),-16-(98+diag*9)*cos(a),962+v*37-diag*(44+49*sin(a))+9*sin(a))
 grid(60,4,belt,cord,P)
 for v in [0,.15,.85,1]:pipe([belt(i/60,v) for i in range(61)],2.6 if v in (0,1) else .8,ink if v in (0,1) else bronze,P,5)
 for j in [-4,4,13,24,33,43]:
  for offset in [-.006,.006]:pipe([belt(j/60+offset,t) for t in [-.06,.5,1.06]],4,gold,P)
plaque((0,-121,981),(26,8,22),ink,P,0,5)
plaque((9,-132,981),(15,4,3),gold,P)
plaque((-120,-91,939),(47,32,53),cord,P,.19,3,ink)
plaque((-120,-124,958),(42,6,25),'784839',P,.19,2,bronze)
plaque((-118,-133,937),(9,4,31),cord,P,.19,2,ink)
gem(-119,-139,944,14,P)
pipe([(-61,-116,953),(-58,-145,940),(-57,-153,920)],4,red,P)
plaque((-65,-155,889),(22,4,43),'e8be86',P,.21,2,bronze)
for j in range(3):gem(-62-j*3,-161,908-j*17,8,P)
gem(99,-129,872,29,P)
pipe([(99,-131,852),(103,-140,836),(106,-153,810)],3,cord,P)
tassel(106,-153,815,86,P)
gem(0,99,958,30,P,1)
for s in [-1,1]:
 pipe([(0,94,951),(16*s,154,911),(20*s,222,861)],3,wine,P,7,4)
 tassel(20*s,222,861,91,P)
 # Forked gold vine on rear waist
 for j in [0,1]:
  pipe([form(pi+s*a,t,3) for a,t in [(.018,.21),(.08,.28+j*.04),(.28,.31+j*.05),(.45,.37+j*.06),(.43,.42+j*.07)]],lambda t:1+2.4*sin(t*pi),gold,torso,6,4)
gem(0,85,1182,22,U,1)
group='Footwear'
for s in [-1,1]:
 x=s*77;foot=side(s,'Foot')
 if s==1:
  lathe([(605,50,57,2),(627,53,62,2),(633,54,60,2)],black,leg,x)
  lathe([(624,55,63,2),(629,55,63,2)],gold,leg,x)
  gem(x,-60,616,25,leg)
 lathe([(55,39,58,17),(105,36,47,25),(139,32,39,34),(185,34,41,36),(300,45,55,44),(370,53,63,42),(462,53,62,37)],lambda u,v:mix(ink,slate,.48+.22*sin(8*tau*u)),leg,x)
 for z,r,d,y,h in [(113,38,50,27,27),(393,56,68,41,61)]:
  def band(u,v):
   a=tau*u;return (x+(r+2*v)*sin(a),y-(d+2*v)*cos(a),z+v*h+13*cos(4*a))
  grid(36,5,band,black,leg)
  for j in [0,1]:pipe([band(i/36,j) for i in range(37)],3,gold,leg)
  gem(x,y-d-5,z+h*.5+12,h*.43,leg)
 for e in [-1,1]:
  pipe([(x+e*a,y,z) for a,y,z in [(6,-9,145),(12,-12,285),(16,-22,342),(37,-13,391)]],2.4,bronze,leg,6,4)
  pipe([(x,-16,313),(x+e*23,-23,365),(x+e*42,-9,395)],2.8,gold,leg)
 gem(x,-18,322,19,leg)
 lathe([(17,44,67,-77),(31,45,82,-63),(51,43,101,-39),(64,41,96,-29),(91,36,65,4),(124,31,44,28)],black,foot,x)
 lathe([(5,44,65,-81),(11,46,69,-79),(23,46,72,-75),(45,43,97,-34)],wine,foot,x)
 lathe([(0,24,19,49),(12,25,19,48),(61,35,35,39)],red,foot,x)
 pipe([(x+40*sin(a*.15),-42-98*cos(a*.15),41+11*cos(a*.15)) for a in range(-10,11)],2,bronze,foot)
group='Sleeves'
for s in [-1,1]:
 def sleeve(rows,c,w=arm,n=24):
  def fn(u,v):
   x,r=rows[round(v*(len(rows)-1))];a=tau*u
   return (s*x,25-r*cos(a),1274+r*sin(a))
  grid(n,len(rows)-1,fn,c,w,s>0)
 end=435 if s==1 else 510
 sleeve([(72,34),(101,59),(133,63),(196,50),(238,46),(288,43),(319,45),(334,38),(354,46),(383,41),(end,36)],lambda u,v:mix(ink,slate,.62+.28*cos(6*tau*u+v*15)))
 sleeve([(207,52),(210,54),(235,51),(238,47)],red)
 for a,r in [(207,53),(233,52),(149,64),(536,34)]:
  sleeve([(a,r),(a+5,r)],gold)
 sleeve([(end-41,43),(end-38,54),(end-31,54),(end+21,42),(end+24,36)],red)
 sleeve([(end-42,54),(end-33,56)],gold)
 sleeve([(end+17,45),(end+24,43)],wine)
 sleeve([(511,33),(519,34),(550,32)],black)
 sleeve([(515,35),(521,35),(522,34)],gold)
 gem(s*(end-18),-26,1274,16,arm)
 if s==1:
  group='Pauldron'
  for i in [2,1,0]:
   start=74+60*i;length=118 if not i else 64
   def plate(u,v):
    a=(u-.5)*4.52
    r=([68,81,71][i]+(8*sin(pi*v) if i else 17*sin(pi*v)))-(0 if i else 35*(1-v)**5)-i*4*v
    return (start+v*length-14*abs(sin(a))*v,25-r*sin(a),1284+r*cos(a))
   grid(32,10,plate,lambda u,v:mix(bronze,gold,.34+.52*sin(v*pi)+.11*cos(26*u)),arm)
   for v in [0,.94,1]:pipe([plate(j/32,v) for j in range(33)],3.2,shine if v<1 else cord,arm)
   for u in [0,1]:pipe([plate(u,j/10) for j in range(11)],3,bronze,arm)
  for u in [.23,.77]:
   pipe([V(plate(u+i,v))+V((0,-3 if u>.5 else 3,2)) for i,v in [(0,.86),(-.1,.68),(-.11,.4),(-.04,.25),(.02,.38),(-.02,.54)]],3.8,shine,arm,7,4)
  gem(135,-66,1293,21,arm)
  for sign in [1,-1]:
   pipe([(x,25+sign*y,z) for x,y,z in [(108,70,1309),(137,84,1311),(159,82,1300),(178,75,1281),(163,76,1262),(152,79,1274)]],lambda t:1+2.3*sin(t*pi),bronze,arm,7,4)
  group='Sleeves'

for name,(vs,fs,cs,ws) in parts.items():
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update()
 o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
 me.materials.append(plain(name,'ffffff',True))
 attr=me.color_attributes.new(name='Col',type='BYTE_COLOR',domain='POINT')
 for d,col in zip(attr.data,cs):d.color=col
 bind(o,ws)
 bm=bmesh.new();bm.from_mesh(me)
 bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000002)
 bm.to_mesh(me);bm.free()
 for f in me.polygons:f.use_smooth=True
# Relaxed arms in the display pose. Keep the original T bind.
def pose(name,axis,deg):
 b=rig.pose.bones[name];m=b.bone.matrix_local.to_3x3()
 b.rotation_quaternion=(m.inverted()@Matrix.Rotation(radians(deg),3,axis)@m).to_quaternion()
for s in [-1,1]:
 pose(side(s,'UpperArm'),'Y',s*66)
 pose(side(s,'LowerArm'),'Z',-s*9)
 pose(side(s,'Hand'),'X',56)
 for f in ['Ring','Little','Middle','Index']:
  for j in [1,2,3]:pose(side(s,f+str(j)),'Y',s*(5 if f=='Index' else 10))
bpy.context.view_layer.update()
sc.view_settings.view_transform='Standard'
sc.render.engine='CYCLES'
sc.cycles.samples=16
sc.world=bpy.data.worlds.new('Pearl');sc.world.color=(.7,.72,.77)
sc.render.resolution_x=1000;sc.render.resolution_y=1500
def aim(o,z):o.rotation_euler=(V((0,0,z))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-5,.89));sc.camera=bpy.context.object;aim(sc.camera,.82)
sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=1.83
for p,e in [((-2,-3,4),220),((1,2,3),260)]:
 bpy.ops.object.light_add(type='AREA',location=p)
 o=bpy.context.object;o.data.energy=e;o.data.shape='DISK';o.data.size=3;aim(o,1)
bpy.ops.object.select_all(action='DESELECT')
for o in sc.objects:
 if o.type in ['MESH','ARMATURE']:o.select_set(True)
bpy.context.view_layer.objects.active=face
rig.show_in_front=False;rig.data.display_type='STICK'
for a in bpy.context.screen.areas:
 if a.type=='VIEW_3D':
  v=a.spaces.active;v.overlay.show_overlays=False
  v.region_3d.view_perspective='CAMERA';v.shading.color_type='TEXTURE'
  v.shading.type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
# Play the timeline to audition the hand-combined expressions.
sc.render.fps=30
reel=[(1,'Neutral'),(12,'Neutral'),(19,'Focus'),(48,'Focus'),(53,'Blink'),(57,'Focus'),(68,'Cry'),(94,'Cry'),(108,'Neutral'),(120,'Smile'),(154,'Smile'),(160,'Wink'),(173,'Wink'),(184,'Smile'),(195,'Neutral')]
sc.frame_end=reel[-1][0]
for f,active in reel:
 sc.timeline_markers.new(active,frame=f)
 for name in ['Focus','Blink','Cry','Wink','Smile']:
  k=keys[name];k.value=float(active==name);k.keyframe_insert(data_path='value',frame=f)
face.data.shape_keys.animation_data.action.name='Kaede • Expressions'
sc.frame_set(1)
face.active_shape_key_index=keys.find('Focus')
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(tmp/'stage.blend'),compress=True)
face.data.shape_keys.animation_data_clear()
for k in list(keys)[1:]:
 if k.name.startswith('Fcl_') and k.name not in ['Fcl_MTH_'+v for v in 'AIUEO']:face.shape_key_remove(k)
bpy.ops.export_scene.gltf(filepath=str(root/'public/assets/kaede/Kaede.glb'),use_selection=True,export_animations=False,export_rest_position_armature=False,export_morph_normal=False,export_vertex_color='ACTIVE',export_all_vertex_colors=True)
# The rig object itself has no transform. Move its skinned children to the scene
# root so a glTF player never has to choose whether to apply the parent matrix.
import json,struct
path=root/'public/assets/kaede/Kaede.glb'
b=path.read_bytes()
length=struct.unpack_from('<I',b,12)[0]
doc=json.loads(b[20:20+length])
scene=doc['scenes'][doc['scene']]
parent=doc['nodes'][scene['nodes'][0]]
assert set(parent)=={'name','children'} and parent['name']=='Kaede'
for index in list(parent['children']):
 if 'skin' in doc['nodes'][index]:
  scene['nodes'].append(index);parent['children'].remove(index)
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
rest=b[20+length:]
path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(js)+len(rest),len(js),b'JSON')+js+rest)

# Keep editable VRoid keys in the .blend. Shade the source independently of
# glTF's PBR material model so the eyes stay legible under the studio lights.
bpy.ops.wm.open_mainfile(filepath=str(tmp/'stage.blend'))
sc=bpy.context.scene
sc.world.use_nodes=True
bg=sc.world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value=lin('ede9eb');bg.inputs['Strength'].default_value=1
for m in {m for o in sc.objects if o.type=='MESH' for m in o.data.materials}:
 nt=m.node_tree;bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 def node(typ,x,y):
  n=nt.nodes.new('ShaderNode'+typ);n.location=(x,y);return n
 def plug(src,dest):nt.links.new(src,dest)
 source=bs.inputs[0].links[0].from_socket if bs.inputs[0].links else None
 if source is None:
  source=node('RGB',-600,300).outputs[0];source.default_value=bs.inputs[0].default_value
 source.node.location=(-1150,350)
 if m.name in ('Face','Body'):
  a=node('VertexColor',-1120,10);a.layer_name='Col'
  mixnode=node('MixRGB',-790,320);mixnode.blend_type='MULTIPLY';mixnode.inputs[0].default_value=1
  plug(source,mixnode.inputs[1]);plug(a.outputs[0],mixnode.inputs[2]);source=mixnode.outputs[0]
 geom=node('NewGeometry',-1170,-280)
 dot=node('VectorMath',-956,-270);dot.operation='DOT_PRODUCT'
 plug(geom.outputs['Normal'],dot.inputs[0]);dot.inputs[1].default_value=(-.52,-.6,.61)
 ramp=node('ValToRGB',-740,-185);plug(dot.outputs['Value'],ramp.inputs[0])
 soft=m.name.startswith(('Face','Eye','Body'))
 lo,hi=ramp.color_ramp.elements
 lo.position=.035;hi.position=.12
 lo.color=lin('fff6f5' if soft else 'd6bace');hi.color=(1,1,1,1)
 ramp.color_ramp.elements.new(.65).color=(1.04,1.04,1.04,1)
 mul=node('MixRGB',-375,300);mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1
 plug(source,mul.inputs[1]);plug(ramp.outputs[0],mul.inputs[2])
 plug(mul.outputs[0],bs.inputs['Emission Color'])
 bs.inputs['Emission Strength'].default_value=.97 if soft else .88
 bs.inputs[0].default_value=(0,0,0,1)
 for l in list(bs.inputs[0].links):nt.links.remove(l)
 bs.inputs['Specular IOR Level'].default_value=0 if soft else .21
 bs.inputs['Roughness'].default_value=.54
sc.render.film_transparent=False
sc.cycles.samples=8
bpy.ops.wm.save_as_mainfile(filepath=str(raw/'Kaede.blend'),compress=True)

