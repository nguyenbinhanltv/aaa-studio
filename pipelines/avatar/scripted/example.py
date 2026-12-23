"""The example as a build folder: example.json as recipe.json, and pictures/ with the outlines of its four body drawings
(example-outlines.json) in one plain colour per height. Enough for `run.mjs head`, `body` and `look`; the real drawings are
not in the repository, so the clothes come out in flat colours.

  PYTHON pipelines/avatar/scripted/example.py FOLDER"""
import sys,json,shutil
from pathlib import Path
from PIL import Image,ImageDraw
HERE=Path(__file__).resolve().parent;F=Path(sys.argv[1]);O=json.loads((HERE/'example-outlines.json').read_text());(F/'pictures').mkdir(parents=True,exist_ok=True)
if (F/'recipe.json').exists():raise SystemExit('There is a recipe.json already: '+str(F))
shutil.copyfile(HERE/'example.json',F/'recipe.json');BANDS=[(330,(120,150,170)),(395,(226,208,184)),(640,(220,200,172)),(880,(70,64,68)),(2000,(110,70,48))]   # hair, collar, jacket, trousers, boots
for view in('front','left','right','back'):
    im=Image.new('RGB',(O['size'],O['size']),(206,206,210));d=ImageDraw.Draw(im);half=O['step']//2
    for y,*runs in O[view]:
        for a,b in zip(runs[::2],runs[1::2]):d.rectangle((a,y-half,b-1,y+half),fill=next(c for low,c in BANDS if y<low))
    im.save(F/'pictures'/f'body-{view}.png')
print('EXAMPLE',F)
