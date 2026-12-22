"""The 26 face shapes and the gaze of a head built on the kit's face, from named parts. After `expressions.mjs init`.

  Blender --background WORK/current.blend --disable-autoexec --python-exit-code 1 --python pipelines/avatar/scripted/face.py -- CHARACTER_FOLDER BUILD_FOLDER

Materials name the parts: Skin, EyeWhite, Iris, Pupil (and Highlight), Lash, Brow, Mouth, Teeth, Tongue. The lids and the lip rim come from
`face` in parts.json. Next: `node pipelines/avatar/expressions.mjs register CHARACTER`."""
import bpy,sys,json,importlib.util
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent;REPO=HERE.parents[2];sys.path.insert(0,str(HERE))
import named_parts as np_
folder,build=[Path(a).resolve() for a in sys.argv[sys.argv.index('--')+1:][:2]]
spec=importlib.util.spec_from_file_location('expression_studio',REPO/'pipelines/avatar/expression-studio.py');studio=importlib.util.module_from_spec(spec);sys.modules['expression_studio']=studio;spec.loader.exec_module(studio)
h=studio.attach(folder/'work/expression-authoring');h.state['render_objects']=['Head'];o=bpy.data.objects['Head'];made=np_.read(build/'parts.json')
rows=[r for r in made['parts'] if r['group']=='head'];found=np_.named(o,rows);kind={};world=[o.matrix_world@v.co for v in o.data.vertices]
for r,part in found:
    for i in part:kind[i]=r['material']
skin=max((part for r,part in found if r['material']=='Skin'),key=len)
if not made.get('face'):raise SystemExit('parts.json has no face points: run export.py with --face')
lo,hi=np_.box(world);rlo=[min(r['min'][i] for r in rows) for i in range(3)];rhi=[max(r['max'][i] for r in rows) for i in range(3)];scale=(hi[2]-lo[2])/(rhi[2]-rlo[2])
def vertex(p):
    q=Vector([(p[i]-rlo[i])*scale+lo[i] for i in range(3)]);i=min(skin,key=lambda i:(world[i]-q).length)
    if (world[i]-q).length>.0015:raise SystemExit('A face point is not on the skin: the head was changed after export.py')
    return i
points={k:vertex(p) for k,p in made['face'].items() if isinstance(p[0],float)};rim={k:[vertex(p) for p in v] for k,v in made['face'].items() if not isinstance(v[0],float)}
listed=h.list_blink_parts(['Head']);pick=lambda *names:[{'object':'Head','seed':r['seed']} for r in listed if kind[r['seed']] in names]
seed=next(r['seed'] for r in listed if r['seed'] in set(skin))
h.prepare_blink('Head',skin_seed=seed);h.set_blink_points({k:list(world[i]) for k,i in points.items()});h.set_blink_followers(pick('Lash'));h.fit_blink();h.transfer_eyes(reviewed=True)
h.prepare_mouth('Head',seed,upper=rim['upper'],lower=rim['lower'])
brows={}
for r in listed:
    if kind[r['seed']]=='Brow':brows['L' if (r['bounds'][0][0]+r['bounds'][1][0])>0 else 'R']={'object':'Head','seed':r['seed']}
if len(brows)!=2:raise SystemExit(f'{len(brows)} brows found, expected a left and a right one')
h.prepare_brows(brows);h.transfer_mouth(reviewed=True);h.transfer_brows(reviewed=True);h.set_gaze(pick('Iris','Pupil','Highlight'))
def keep_off_the_lash():
    """The kit's brows move for a face with a high brow: a brow shape that would cross the lash is made smaller."""
    kb=o.data.shape_keys.key_blocks;basis=kb['Basis'].data if 'Basis' in kb else kb[0].data;M=o.matrix_world;brow=[i for i,k in kind.items() if k=='Brow'];lash=[world[i] for i,k in kind.items() if k=='Lash'];tall=hi[2]-lo[2];step=tall*.012;edge={}
    for p in lash:k=round(p.x/step);edge[k]=max(edge.get(k,-9),p.z)
    for k in kb:
        if not k.name.startswith('EA_brow_'):continue
        a=[(M@basis[i].co,M@k.data[i].co) for i in brow];share=1.
        while share>.3 and any((q:=u.lerp(v,share)).z<edge.get(round(q.x/step),-9)+tall*.004 for u,v in a if u.z>=edge.get(round(u.x/step),-9)+tall*.004):share-=.05
        if share<1:
            for i in range(len(k.data)):k.data[i].co=basis[i].co.lerp(k.data[i].co,share)
            print('FACE',k.name,'at',round(share,2),'so that the brow stays above the lash')
def teeth_follow_the_lips():
    """The upper teeth go with the middle of the upper lip and the tongue half way with the lower one, or they would hang in an open mouth."""
    kb=o.data.shape_keys.key_blocks;basis=kb[0].data;mid=lambda r:sorted(r,key=lambda i:abs(world[i].x))[:5]
    for k in kb[1:]:
        for part,lip,share in(('Teeth',mid(rim['upper']),1.),('Tongue',mid(rim['lower']),.5)):
            d=sum(((k.data[i].co-basis[i].co) for i in lip),Vector())/len(lip)*share
            if d.length>1e-5:
                for i in (i for i,q in kind.items() if q==part):k.data[i].co=basis[i].co+d
keep_off_the_lash();teeth_follow_the_lips()
for name,mix in (('blink',{'blink':1}),('happy',{'happy_eye':.6,'happy_mouth':1,'brow_happy':1}),('aa',{'aa':1}),('angry',{'angry_eye':1,'angry_mouth':1,'brow_angry':1})):h.capture(combination=mix,angles=['Front'],label=name)
h.capture(combination={'blink':1},display='solid',angles=['Profile90'],label='blink-side');h.capture_gaze()
keys=o.data.shape_keys.key_blocks;h.save(export=True)
print('FACE keys',len(keys)-1,'depth',h.state['mask'].get('fitted_depth'),'pictures',json.dumps([c['paths'] for c in h.state['captures']]))
