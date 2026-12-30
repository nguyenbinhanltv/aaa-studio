"""Numbers out of the pictures, before anything is built: where each row (or column) of a picture enters and leaves the figure.

  PYTHON pipelines/avatar/scripted/measure.py PICTURES OUT.json --frame head|body --recipe RECIPE.json [--step 10] [--views front,left] [--columns]

Needs Pillow and NumPy, and `pictures` of the recipe (see compare.py). Millimetres of the build. A run is [from, to]:
front and back pictures give x (her left is +), side pictures give y (her back is +), so front, left and back speak of the
same points. `runs`: the whole figure; `colours`: only the pixels nearest to that named colour. --columns walks along x
instead of z (arms). OUT.json holds every view; the screen shows one line per height."""
import sys,json
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parent))
from compare import picture,figure,areas
FLIP={'front':1,'left':1,'right':-1,'back':-1}   # which way the picture's right side points


def runs(line,least):
    """Stretches of at least `least` pixels; gaps of up to four pixels (drawn lines) do not split them."""
    d=np.flatnonzero(np.diff(np.r_[0,line.astype(int),0]));r=[]
    for a,b in zip(d[::2],d[1::2]):
        if r and a-r[-1][1]<=4:r[-1][1]=b
        else:r.append([a,b])
    return [(a,b) for a,b in r if b-a>=least]


def main():
    a=sys.argv[1:];pics,out=Path(a[0]),Path(a[1]);opt=lambda k,d=None:a[a.index(k)+1] if k in a else d
    frame=opt('--frame','head');p=json.loads(Path(opt('--recipe')).read_text())['pictures'][frame];step=float(opt('--step','10'));body=frame=='body'
    n=p['size'];mm=p['metres_per_pixel']*1000;top=p['row'][1]*1000+p['row'][0]*mm;mid=p.get('middle',n/2);front=None;result={}
    for v in ['front']+[v for v in opt('--views','left,right,back').split(',') if v!='front']:
        f=pics/f'{frame}-{v}.png'
        if v not in FLIP or not f.exists():continue
        im,front,_=picture(f,n,front,body);m=figure(im);col=areas(im,m,p.get('colours'));at=(lambda c:(c-mid)*mm*FLIP[v]) if v in('front','back') else (lambda c:(c-p.get('middle_'+v,n/2))*mm*FLIP[v]);rows=[]
        if '--columns' in a:
            for x in np.arange(np.floor(at(0)/step)*step if FLIP[v]>0 else at(n),at(n) if FLIP[v]>0 else at(0),step):
                c=int(round(x/mm*FLIP[v]+(mid if v in('front','back') else n/2)))
                if 0<=c<n and m[:,c].any():rows.append({'x':round(float(x),1),'runs':[[round(top-e*mm,1),round(top-s*mm,1)] for s,e in runs(m[:,c],3)]})
        else:
            for z in np.arange(np.floor(top/step)*step,top-n*mm,-step):
                r=int(round((top-z)/mm))
                if not (0<=r<n and m[r].any()):continue
                say=lambda k:[sorted((round(float(at(s)),1),round(float(at(e)),1))) for s,e in runs(k[r],8 if k is not m else 3)]
                rows.append({'z':round(float(z),1),'runs':say(m),'colours':{c:say(k) for c,k in col.items() if k[r].any()}})
        result[v]=rows;print('==',v)
        for q in rows:print(' ',q.get('z',q.get('x')),' '.join(f'{a:g}..{b:g}' for a,b in q['runs']),*[f"| {c} "+' '.join(f'{a:g}..{b:g}' for a,b in k) for c,k in q.get('colours',{}).items() if k])
    out.write_text(json.dumps(result))


if __name__=='__main__':main()
