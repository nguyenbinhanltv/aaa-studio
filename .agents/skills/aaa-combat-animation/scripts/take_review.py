"""Offline diagnostic evidence and fail-closed approved take manifests."""
import hashlib
import json
from pathlib import Path
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont


def read(path):
    return json.loads(path.read_text("utf-8-sig"))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def review(info_file,motion_file,det_file,out):
    info,m=read(info_file),read(motion_file)
    names=m["joint_names"]
    joints=np.asarray(m["joints"],float)
    if (m["bones"]!=[b["name"] for b in info["bones"]] or
        names!=[k["name"] for k in info["keypoints"]] or
        joints.shape!=(len(m["trans"]),len(names),3) or len(joints)<3 or not np.isfinite(joints).all()):
        raise ValueError("Mismatched or invalid take")
    scores={}
    with np.load(det_file,allow_pickle=False) as d:
        labels=list(d["names"].astype(str))
        if len(d["front_uv"])!=len(joints) or len(d["side_uv"])!=len(joints) or abs(float(d["fps"])-m["fps"])>.001:
            raise ValueError("Different clocks")
        for key in m["sync"]["paw_agreement"]:
            if key=="score":
                continue
            index=labels.index(key)
            keep=(d["front_conf"][:,index]>.3)&(d["side_conf"][:,index]>.3)
            u,v=[d[view+"_uv"][keep,index,1] for view in ("front","side")]
            scores[key]=None
            if len(u)>=30 and max(np.ptp(u),np.ptp(v))>=8 and min(np.std(u),np.std(v))>0:
                corr=float(np.corrcoef(u,v)[0,1])
                if np.isfinite(corr):
                    scores[key]=corr
    legs=[x for k,x in scores.items() if x is not None and not k.startswith(("wrist","handtip"))]
    errors=m["reproj_confident_px"]
    if not all(np.isfinite(errors[k]) for k in ("front_x_only","side")):
        raise ValueError("Missing reprojection evidence")
    acceleration=np.linalg.norm(np.diff(joints,n=2,axis=0),axis=-1)
    worst,bone=np.unravel_index(acceleration.argmax(),acceleration.shape)
    worst=int(worst)+1
    summary=dict(sha256=digest(motion_file),frames=len(joints),fps=m["fps"],confidence_errors_px=errors,
                 correlation=scores,leg_mean=float(np.mean(legs)) if legs else None,
                 slide_cm_per_frame=m["contacts"]["slide_cm"],suspected=m["swap_suspect_frames"],
                 worst_second_difference=dict(frame=worst,joint=names[bone],meters=float(acceleration.max())),
                 screening="inspect",approval="pending")
    if legs and np.mean(legs)>=.8 and errors["front_x_only"]<=3 and errors["side"]<=8.5:
        summary["screening"]="shortlist"
    out.mkdir(parents=True,exist_ok=False)
    (out/"review.json").write_text(json.dumps(summary,indent=2,allow_nan=False),"utf8")
    # Draw both orthographic projections of the same solved skeleton. No input video pixels.
    ids=[0,worst-1,worst,worst+1,len(joints)-1]
    img=Image.new("RGB",(1150,525),"#0c1626")
    draw=ImageDraw.Draw(img)
    font=ImageFont.load_default(size=15)
    draw.text((14,10),"ANYMOVE   /   SOLVED JOINTS     +     FRONT AND SIDE     /     PEAK SECOND DIFFERENCE AT FRAME "+str(worst),font=font)
    center=(joints.max((0,1))+joints.min((0,1)))*.5
    xyz=(joints-center)*(202/max(np.ptp(joints,axis=(0,1)).max(),1e-8))
    for col,t in enumerate(ids):
        x=col*230
        draw.text((x+12,44),f"F{t:03}    {t/m['fps']:.3f} s",font=font,fill="#ffd68e" if t==worst else "#99bddc")
        for row in (0,1):
            y=70+row*225
            draw.rectangle((x+3,y,x+226,y+217),fill="#132339")
            def project(i):
                a,b,c=xyz[t,i]
                return x+115+(a if row==0 else -b),y+109-c
            for b in info["bones"]:
                p1,p2=[project(names.index(b[k])) for k in ("head_joint","tail_joint")]
                draw.line([p1,p2],width=2,fill="#76e6db" if row==0 else "#89baff")
            for i in range(len(names)):
                u,v=project(i)
                draw.ellipse((u-2,v-2,u+2,v+2),fill="#f7faff")
            u,v=project(bone)
            draw.ellipse((u-5,v-5,u+5,v+5),outline="#ffad66",width=2)
    img.save(out/"skeleton.png")


def picks(spec,folder,out):
    rows=read(spec)
    if not rows:
        raise ValueError("Empty plan")
    selected={}
    for row in rows:
        name,take=row["clip"],row["take"]
        if name in selected or not all(re.fullmatch("[A-Za-z0-9_-]+",x) for x in (name,take)):
            raise ValueError("Duplicate clip or invalid label")
        path=folder/take/"motion.json"
        if (row.get("decision")!="approved" or not row.get("user_reply","").strip()
            or digest(path)!=row["sha256"]):
            raise ValueError("Missing approval or changed take")
        opts=row["options"]
        if set(opts)-{"loop","skip","cycle","locomotion","start","end"}:
            raise ValueError("Unsupported pack field")
        n=len(read(path)["trans"])
        if opts.get("loop") is True:
            low,high=opts["cycle"]
            if "start" in opts or "end" in opts or not (0<=opts["skip"]<n and 1<low<=high<=n):
                raise ValueError("Invalid loop")
        elif set(opts)!={"start","end"} or not 0<=opts["start"]<opts["end"]<=n:
            raise ValueError("Require explicit trim to protect authored events")
        selected[name]={"take":take,**opts}
    with out.open("x",encoding="utf8") as f:
        json.dump(selected,f,indent=2)


if __name__=="__main__":
    cmd,*args=sys.argv[1:]
    {"review":review,"picks":picks}[cmd](*map(Path,args))
