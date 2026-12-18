"""Frame evidence, seeded landmark tracks and review proxies. Python + Pillow, NumPy, SciPy, FFmpeg."""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.signal import correlate2d
from scipy.ndimage import uniform_filter


def track(image, template, point, radius):
    x,y = map(int,point)
    r = len(template)//2
    left, top = max(0,x-radius-r), max(0,y-radius-r)
    block = image[top:y+radius+r+1,left:x+radius+r+1]
    n = template.size
    if min(block.shape)<2*r+1 or template.std()<3:
        return None
    f = template-template.mean()
    var = uniform_filter(block**2,2*r+1)-uniform_filter(block,2*r+1)**2
    denom = np.sqrt(np.maximum(var[r:-r,r:-r],1e-8))*n*template.std()
    score = correlate2d(block,f,mode="valid")/denom
    i,j = np.unravel_index(score.argmax(),score.shape)
    value = score[i,j]
    score[max(0,i-r):i+r+1,max(0,j-r):j+r+1] = -2
    if value<.7 or value-score.max()<.04:
        return None
    return [int(left+j+r),int(top+i+r),float(min(1,value))]


def extract(cfg,out):
    src = Path(cfg["source"]).resolve(strict=True)
    info = json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0",
        "-show_entries","frame=best_effort_timestamp_time","-of","json",str(src)]))
    times = [float(f["best_effort_timestamp_time"]) for f in info["frames"]]
    if not times or any(b<=a for a,b in zip(times,times[1:])):
        raise ValueError("Missing or nonmonotonic presentation times")
    subprocess.run(["ffmpeg","-v","error","-n","-i",str(src),"-map","0:v:0","-fps_mode","passthrough",
                    "-start_number","0",str(out/"frame-%06d.png")],check=True)
    if len(list(out.glob("frame-*.png")))!=len(times):
        raise ValueError("Timestamp count mismatch")
    rows,templates,points = [],{},{}
    previous = None
    r = int(cfg.get("patch",5))
    if r<1:
        raise ValueError("Invalid patch radius")
    for i,t in enumerate(times):
        with Image.open(out/f"frame-{i:06}.png") as im:
            image = np.array(im.convert("L"),dtype=float)
        change = 0 if previous is None else float(np.mean(abs(image-previous)))
        previous = image
        if i in cfg.get("cuts",[]):
            points.clear()
        seeds = cfg.get("seeds",{}).get(str(i),{})
        for label,(x,y) in seeds.items():
            if not (r<=x<image.shape[1]-r and r<=y<image.shape[0]-r):
                raise ValueError("Seed too close to edge")
            templates[label]=image[y-r:y+r+1,x-r:x+r+1]
            points[label]=[x,y,1.]
        for label in list(points):
            if label not in seeds:
                points[label]=track(image,templates[label],points[label][:2],cfg.get("search",18))
                if points[label] is None:
                    del points[label]
        rows.append(dict(frame=i,pts=t,change=change,landmarks=dict(points)))
    (out/"tracks.json").write_text(json.dumps(rows,indent=2),"utf8")


def preview(cfg,out):
    folder = Path(cfg["folder"]).resolve()
    for index in cfg["views"]:
        frames = sorted(folder.glob(f"view{index}-*.png"))
        if not frames or any(f.name!=f"view{index}-{i:05}.png" for i,f in enumerate(frames)):
            raise ValueError("Missing frames")
        ids = sorted(set(cfg.get("frames",[0,len(frames)//2,len(frames)-1])))
        sheet = Image.new("RGB",(240*len(ids),264),"#151926")
        draw = ImageDraw.Draw(sheet)
        for j,k in enumerate(ids):
            with Image.open(frames[k]) as im:
                im.thumbnail((240,240))
                sheet.paste(im,(240*j,0))
            draw.text((240*j+8,243),f"View {index} / frame {cfg['start']+k}")
        sheet.save(out/f"sheet{index}.png")
        for speed in (1,.5):
            subprocess.run(["ffmpeg","-v","error","-n","-framerate",str(cfg["fps"]*speed),"-i",
                str(folder/f"view{index}-%05d.png"),"-an","-c:v","libx264","-pix_fmt","yuv420p",
                "-movflags","+faststart",str(out/f"view{index}-{speed}x.mp4")],check=True)


if __name__=="__main__":
    op, source, folder = sys.argv[1:]
    dest = Path(folder).resolve()
    dest.mkdir(parents=True,exist_ok=False)
    {"extract":extract,"preview":preview}[op](json.loads(Path(source).read_text("utf-8-sig")),dest)
