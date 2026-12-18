"""One offline operation per invocation against a separately installed AnyMove checkout."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

REV = "8b42c4818ea702de90edd7f2cb22195b6a34dbf0"


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream,"sha256").hexdigest()


def run(repo, creature, stage, out, options):
    def git(*args):
        return subprocess.check_output(["git","-C",repo,*args],text=True).strip()
    if git("rev-parse","HEAD") != REV or git("status","--porcelain","--","mocap","tools","blender"):
        raise ValueError("Use the reviewed revision with clean upstream code")
    asset=repo/"assets"/creature
    if asset.resolve().parent!=(repo/"assets").resolve():
        raise ValueError("Expected a named asset")
    config=asset/"creature.json"
    info=asset/"rigged/rig_info.json"
    files=[config]
    def file(key):
        p=Path(options[key]).resolve(strict=True)
        files.append(p)
        return p
    py=sys.executable
    cmd=[py]
    if stage=="prompt":
        action=options["action"].strip()
        if not action or "\n" in action:
            raise ValueError("Give one action")
        cmd+=["tools/make_prompt.py",asset,action,out/"prompt.txt"]
        products=["prompt.txt"]
    else:
        files.append(info)
        if stage=="train":
            dataset=Path(options["dataset"]).resolve(strict=True)
            if not list(dataset.glob("*_meta.json")):
                raise ValueError("No labeled dataset")
            epochs,batch=options["epochs"],options["batch"]
            if not all(type(i) is int and i>0 for i in (epochs,batch)):
                raise ValueError("Invalid training budget")
            cmd+=["-m","mocap.train",dataset,info,out/"reader.pt",epochs,batch]
            products=["reader.pt"]
        elif stage=="detect":
            cmd+=["-m","mocap.detect",file("video"),file("reader"),file("ref"),
                  out/"det.npz",out/"overlay.mp4"]
            products=["det.npz","overlay.mp4"]
        elif stage=="solve":
            cmd+=["-m","mocap.solve",file("detections"),info,out/"motion.json"]
            products=["motion.json"]
        elif stage=="trim":
            motion=file("motion")
            first,end=options["start"],options["end"]
            n=len(json.loads(motion.read_text("utf8"))["trans"])
            if not (type(first) is int and type(end) is int and 0<=first<end<=n):
                raise ValueError("Invalid half-open trim")
            if not all(first<=x<end for x in options["protected_frames"]):
                raise ValueError("Trim would drop a protected frame")
            cmd+=["tools/shape_clip.py",motion,out/"motion.json","--start",first,"--end",end]
            products=["motion.json"]
        else:
            raise ValueError("Unsupported stage")
    inputs={str(p):sha(p) for p in files}
    out.mkdir(parents=True,exist_ok=False)
    env={**os.environ,"MOCAP_CREATURE":str(asset),"PYTHONUTF8":"1","PYTHONDONTWRITEBYTECODE":"1",
         "HF_HUB_OFFLINE":"1","TRANSFORMERS_OFFLINE":"1","HF_HUB_DISABLE_TELEMETRY":"1"}
    env.pop("FAL_KEY",None)
    env.pop("PYTHONPATH",None)
    with (out/"stage.log").open("xb") as log:
        subprocess.run(list(map(str,cmd)),cwd=repo,env=env,stdout=log,stderr=subprocess.STDOUT,check=True)
    if any(not (out/f).stat().st_size for f in products):
        raise ValueError("Empty output")
    record=dict(stage=stage,source=REV,inputs=inputs,options=options,status="pending review",
                outputs={f:sha(out/f) for f in products})
    (out/"stage.json").write_text(json.dumps(record,indent=2),"utf8")


if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("repo",type=Path)
    p.add_argument("creature")
    p.add_argument("stage",choices=["prompt","train","detect","solve","trim"])
    p.add_argument("spec",type=Path)
    p.add_argument("out",type=Path)
    a=p.parse_args()
    run(a.repo.resolve(),a.creature,a.stage,a.out.resolve(),json.loads(a.spec.read_text("utf-8-sig")))
