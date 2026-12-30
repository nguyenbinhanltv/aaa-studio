"""Compares the renders of render.py with the pictures of the character, in numbers and on one sheet.

  PYTHON pipelines/avatar/scripted/compare.py PICTURES RENDERS OUT --frame head|body --recipe RECIPE.json [--landmarks LANDMARKS.json]

PYTHON needs Pillow and NumPy. PICTURES holds <frame>-<view>.png (plain background, all in one scale). In the recipe:
  "pictures": {"head": {"size":1254, "metres_per_pixel":0.00035, "row":[803,1.4955], "chin":1.4865,
                        "landmarks":{"iris_L":[741,547]}, "colours":{"hair":[22,60,62],"skin":[250,214,190]}},
               "body": {"size":1254, "metres_per_pixel":0.001333, "row":[1210,0], "top":1.505,
                        "bands":{"waist":[1.24,1.03]}, "colours":{"cream":[232,214,190]}}}
`row` is one pixel row of the front picture whose height is known. `chin` (head) or `top` (body) is where the outline is
cut, in metres. `elevation` {"above": 25}: degrees a picture really looks down, for render.py (default 35).
OUT/report.json, OUT/sheet.png (picture | colour | differences | clay); renders without a picture follow at the end: look at
them too. Differences: red = only in the picture, blue = only in the model. 1.0 = identical. `moved_mm`: the picture was slid
sideways this far to fit; more than 8 mm means the depth or the picture is off, whatever the outline says.
contour (head, needs the colours `skin` and `hair`): the edge of the face alone, without hair and neck, row by row: how far the model stands
out (+) or back (-) in mm, after the best place sideways. One view alone says little: a face is right when every view agrees.
OUT/close.png (head): eyes, nose and mouth large, picture | model | both laid over each other, from render.py --frame face.
outline: the whole figure; bands: the same per height; colours: the area nearest to each named colour.
Landmarks are compared from the front only, in millimetres; `over` lists those more than 1% of the head height off."""
import sys,json,math
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
GREY=208.


def figure(a):
    """Everything the plain background does not reach from the border: light areas inside the drawing belong to it."""
    edge=np.concatenate([a[:6].reshape(-1,3),a[:,:6].reshape(-1,3),a[:,-6:].reshape(-1,3)]);plain=np.abs(a-np.median(edge,0)).max(2)<=16;out=np.zeros_like(plain)
    out[0],out[-1],out[:,0],out[:,-1]=plain[0],plain[-1],plain[:,0],plain[:,-1]
    while True:
        old=out.sum()
        for turn in(False,True):   # whole stretches of background at a time, along the rows and then along the columns
            b,o=(plain.T,out.T) if turn else (plain,out);k=np.cumsum(np.c_[np.ones(len(b),bool),b[:,1:]!=b[:,:-1]].ravel());o=(np.bincount(k,o.ravel())[k]>0).reshape(b.shape)&b;out=o.T if turn else o
        if out.sum()==old:return ~out


def shift(a,dx,dy,fill):
    b=np.full_like(a,fill);h,w=a.shape[:2];b[max(0,dy):h-max(0,-dy),max(0,dx):w-max(0,-dx)]=a[max(0,-dy):h-max(0,dy),max(0,-dx):w-max(0,dx)];return b


def overlap(a,b):return float((a&b).sum()/max(1,(a|b).sum()))


def areas(a,mask,colours):
    if not colours:return {}
    near=np.stack([((a-np.array(c,float))**2).sum(2) for c in colours.values()]).argmin(0);return {n:mask&(near==i) for i,n in enumerate(colours)}


def contour(want,wm,have,hm,side,mm,rows,front=False):
    """The edge of the face in both, where skin is the outermost thing: distances in mm, + where the model stands out."""
    def edge(a,m):
        if side>0:a,m=a[:,::-1],m[:,::-1]
        i=m.argmax(1);skin=np.array([m[y].any() and a[y,i[y]+3:i[y]+10].mean()>.6 for y in range(len(m))]);return i,np.convolve(skin,np.ones(7),'same')>6.5   # not where hair begins
    def face(i,skin):   # from the front the neck is wider than the chin: only rows wider than the neck are face
        w=(len(i)/2-i)*mm;low=range(max(rows.start,rows.stop-round(8/mm)),rows.stop);return skin&(w>max((w[r] for r in low if skin[r]),default=0)+1)
    (i,a),(j,b)=edge(want,wm),edge(have,hm)
    if front:a,b=face(i,a),face(j,b)
    y=np.array([r for r in range(rows.start,rows.stop) if a[r] and b[r]])
    if len(y)*mm<=12:return None,None
    s=(i[np.minimum(y+3,len(i)-1)]-i[np.maximum(y-3,0)])/6;return y,(i[y]-j[y])*mm/np.sqrt(1+s*s)   # across the edge, not along the row: under the chin a row more or less is no fault


def picture(path,n,front,body):
    """One picture in the framing of the front one: the same top row (body: and the same soles), its middle in the middle.
    Also the way from its own pixels to that framing: scale, right, down."""
    im=Image.open(path).convert('RGB');a=np.asarray(im).astype(float);m=figure(a);rows=np.where(m.sum(1)>(22 if body else 3))[0];top,low=int(rows[0]),int(rows[-1])
    if front is None:front=(top,low,im.size[0])
    k=(front[1]-front[0])/(low-top) if body else 1.;k*=n/front[2];r=im.resize((round(im.size[0]*k),round(im.size[1]*k)),Image.LANCZOS)
    o=Image.new('RGB',(n,n),tuple(int(c) for c in np.median(a[:8].reshape(-1,3),0)));o.paste(r,(round(n/2-im.size[0]*k/2),round(front[0]*n/front[2]-top*k)));return np.asarray(o).astype(float),front,(k,round(n/2-im.size[0]*k/2),round(front[0]*n/front[2]-top*k))


def close(pics,renders,out,placed,span,middle,n,t=520):
    """Eyes, nose and mouth large. Shapes of a few millimetres do not show on a sheet of whole heads."""
    f=json.loads((renders/'face.json').read_text());strips=[]
    for v,yaw in f['yaw'].items():
        g=Image.open(renders/f'face_{v}.png').convert('RGBA').resize((t,t),Image.LANCZOS);b=Image.new('RGBA',g.size,(208,208,208,255));b.alpha_composite(g);g=b.convert('RGB');s=Image.new('RGB',(t*3,t),'white');s.paste(g,(t,0));note='no picture'
        if v in placed:
            (k,right,down),dx,dy=placed[v];x=n/2+math.sin(math.radians(yaw))*(f['depth']-f['head_depth'])/span*n-dx;y=(middle+span/2-f['height'])/span*n-dy;h=f['span']/2/span*n
            c=Image.open(pics/f'head-{v}.png').convert('RGB').transform((t,t),Image.EXTENT,[(x-h-right)/k,(y-h-down)/k,(x+h-right)/k,(y+h-down)/k],Image.BICUBIC,fillcolor=(208,208,208));s.paste(c,(0,0));s.paste(Image.blend(c,g,.5),(t*2,0));note=''
        ImageDraw.Draw(s).text((8,8),f'{v}  {note}',fill=(180,0,0));strips.append(s)
    whole=Image.new('RGB',(t*3,t*len(strips)),'white')
    for i,s in enumerate(strips):whole.paste(s,(0,t*i))
    whole.save(out/'close.png')


def main():
    a=sys.argv[1:];pics,renders,out=[Path(p) for p in a[:3]];opt=lambda k:a[a.index(k)+1] if k in a else None
    frame=opt('--frame') or 'head';body=frame=='body';recipe=json.loads(Path(opt('--recipe')).read_text());p=recipe['pictures'][frame];out.mkdir(parents=True,exist_ok=True)
    n=1024 if body else 768;span=p['size']*p['metres_per_pixel'];middle=p['row'][1]+(p['row'][0]-p['size']/2)*p['metres_per_pixel'];row=lambda z:max(0,min(n,round((middle+span/2-z)/span*n)))
    report={'frame':frame,'views':{}};sheet=[];placed={};front=None;tile=560 if body else 420
    names=['front']+sorted(f.stem[len(frame)+1:] for f in pics.glob(frame+'-*.png') if f.stem!=frame+'-front')
    for v in names:
        f=renders/f'color_{v}.png'
        if not (pics/f'{frame}-{v}.png').exists():continue
        want,front,way=picture(pics/f'{frame}-{v}.png',n,front,body)
        if not f.exists():continue
        wm=figure(want);r=np.asarray(Image.open(f).convert('RGBA').resize((n,n),Image.LANCZOS)).astype(float);rm=r[...,3]>127
        cut=slice(row(p['top']),n) if body and 'top' in p else slice(0,n) if v.startswith('above') or 'chin' not in p else slice(0,row(p['chin']))
        if body:wm[:cut.start]=False;rm[:cut.start]=False
        across=range(-60,61,2) if v not in('front','back') else range(-6,7,2);down=range(-90,91,6) if v.startswith('above') else [0]
        dx,dy=max(((x,y) for y in down for x in across),key=lambda s:overlap(shift(wm,*s,False)[cut],rm[cut])) if v!='front' else (0,0)
        want,wm=shift(want,dx,dy,GREY),shift(wm,dx,dy,False);wa,ra=areas(want,wm,p.get('colours')),areas(r[...,:3],rm,p.get('colours'))
        d={'outline':round(overlap(wm[cut],rm[cut]),3),'moved_mm':[round(q*span/n*1000,1) for q in(dx,dy)],'colours':{c:round(overlap(wa[c],ra[c]),3) for c in wa}}
        placed[v]=(way,dx,dy)
        if not body and {'skin','hair'}<=set(p.get('colours') or {}) and not v.startswith(('above','top','back')):
            mm=span/n*1000;found=[(y,q-(0 if v=='front' else np.median(q))) for y,q in (contour(wa['skin'],wm,ra['skin'],rm,s,mm,range(cut.start or 0,cut.stop),v=='front') for s in ((-1,1) if v=='front' else (-1,) if v.startswith('left') else (1,))) if y is not None]
            if found:y,q=[np.concatenate(x) for x in zip(*found)];q=q.astype(float);w=abs(q).argmax();d['contour_mm']={'mean':round(float(abs(q).mean()),1),'worst':round(float(q[w]),1),'at':round(float(middle+span/2-y[w]*span/n),4)}
        if p.get('bands'):d['bands']={b:round(overlap(wm[row(hi):row(lo)],rm[row(hi):row(lo)]),3) for b,(hi,lo) in p['bands'].items()}
        report['views'][v]=d;alpha=r[...,3:]/255;colour=r[...,:3]*alpha+GREY*(1-alpha);miss,extra=[np.zeros_like(wm) for _ in(0,1)];miss[cut],extra[cut]=(wm&~rm)[cut],(rm&~wm)[cut];diff=(want+colour)/2;diff[miss]=diff[miss]*.25+np.array([230,40,40])*.75;diff[extra]=diff[extra]*.25+np.array([40,80,230])*.75
        d['missing'],d['extra']=[round(float(q.sum()/max(1,wm[cut].sum())),3) for q in(miss,extra)];tiles=[want,colour,diff];c=renders/f'clay_{v}.png'
        if c.exists():
            k=np.asarray(Image.open(c).convert('RGBA').resize((n,n))).astype(float);tiles.append(k[...,:3]*k[...,3:]/255+GREY*(1-k[...,3:]/255))
        strip=Image.new('RGB',(tile*4,tile),'white')
        for i,t in enumerate(tiles):strip.paste(Image.fromarray(t.clip(0,255).astype('uint8')).resize((tile,tile),Image.LANCZOS),(tile*i,0))
        ImageDraw.Draw(strip).text((8,8),f"{v}  outline {d['outline']}",fill=(180,0,0));sheet.append(strip)
    for f in sorted(renders.glob('color_*.png')):   # the views nobody drew
        v=f.stem[6:]
        if v in report['views']:continue
        strip=Image.new('RGB',(tile*4,tile),'white')
        for i,g in((1,f),(3,renders/f'clay_{v}.png')):
            if g.exists():r=Image.open(g).convert('RGBA').resize((tile,tile),Image.LANCZOS);b=Image.new('RGBA',r.size,(208,208,208,255));b.alpha_composite(r);strip.paste(b.convert('RGB'),(tile*i,0))
        ImageDraw.Draw(strip).text((8,8),f'{v}  no picture',fill=(120,120,120));sheet.append(strip)
    if (renders/'face.json').exists():close(pics,renders,out,placed,span,middle,n)
    if opt('--landmarks') and p.get('landmarks'):
        at=json.loads(Path(opt('--landmarks')).read_text());mm=p['metres_per_pixel']*1000;x0=p.get('middle',p['size']/2);tall=p.get('head_height',.25)*1000
        off={k:[round(at[k][0]*1000-(x-x0)*mm,1),round(at[k][2]*1000-((middle+span/2)*1000-y*mm),1)] for k,(x,y) in p['landmarks'].items() if k in at}
        report['landmarks_mm']=off;report['over']=[k for k,d in off.items() if max(map(abs,d))>tall*.01]
    whole=Image.new('RGB',(tile*4,tile*max(1,len(sheet))),'white')
    for i,s in enumerate(sheet):whole.paste(s,(0,tile*i))
    whole.save(out/'sheet.png');(out/'report.json').write_text(json.dumps(report,indent=1))
    for v,d in report['views'].items():print(f"{v:9} outline {d['outline']:.3f}  missing {d['missing']:.3f} extra {d['extra']:.3f}"+(f" moved {d['moved_mm'][0]:g} mm" if abs(d['moved_mm'][0])>4 else '')+(f"  face {d['contour_mm']['mean']} mm, worst {d['contour_mm']['worst']:+} at {d['contour_mm']['at']}" if 'contour_mm' in d else '')+'  '+' '.join(f'{k} {x:.2f}' for k,x in [*d.get('bands',{}).items(),*d['colours'].items()]))
    if 'over' in report:print('landmarks',report['landmarks_mm'],'over 1%:',report['over'])


if __name__=='__main__':main()
