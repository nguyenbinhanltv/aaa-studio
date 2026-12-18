"""Local-only regression tests. No credentials, external requests or production inputs."""
from pathlib import Path
import json
import tempfile
from unittest.mock import patch
from PIL import Image
import fal_take as fal
import take_review as qa


def reject(error,func,*args):
    try:
        func(*args)
    except error:
        return
    raise AssertionError("Expected rejection")


def test(folder):
    image=folder/"pair.png"
    Image.new("RGB",(1280,720),"grey").save(image)
    prompt=folder/"action.txt"
    prompt.write_text("Synthetic take",encoding="utf8")
    job=folder/"job"
    token="APPROVE-"+fal.plan(job,image,prompt,7,"0.08")
    assert fal.read(job/"quote.json")["estimate_usd"]=="0.40"
    calls=[]
    def fake(method,path,body=None):
        calls.append(method)
        url="https://queue.fal.run/minimax/h3-max/requests/local"
        if method=="POST":
            data=json.loads(body)
            assert data["seed"]==7 and data["image_url"].startswith("data:image/png;base64,")
            return dict(request_id="local",status_url=url+"/status",response_url=url)
        if path.endswith("/status"):
            return dict(status="COMPLETED")
        return dict(video=dict(url="https://example.invalid/test.mp4"))
    reject(ValueError,fal.submit,job,"",fake)
    original=image.read_bytes()
    image.write_bytes(original+b"x")
    reject(ValueError,fal.submit,job,token,fake)
    image.write_bytes(original)
    assert not calls
    assert fal.submit(job,token,fake)=="local"
    reject(FileExistsError,fal.submit,job,token,fake)
    assert fal.collect(job,fake)=="COMPLETED"
    assert calls==["POST","GET","GET"]
    another=folder/"unknown"
    key="APPROVE-"+fal.plan(another,image,prompt,8,"0.08")
    def fail(*args):
        raise TimeoutError()
    reject(TimeoutError,fal.submit,another,key,fail)
    reject(FileExistsError,fal.submit,another,key,fake)
    assert len(calls)==3
    take=folder/"sample"
    take.mkdir()
    payload=take/"motion.json"
    fal.write(payload,{"trans":[[0,0,0]]*6})
    manifest=folder/"rows.json"
    entry=dict(clip="Sample",take="sample",sha256=qa.digest(payload),
               decision="pending",user_reply="",options=dict(start=0,end=6))
    fal.write(manifest,[entry])
    dest=folder/"picks.json"
    reject(ValueError,qa.picks,manifest,folder,dest)
    entry.update(decision="approved",user_reply="fixture-only")
    manifest.write_bytes(fal.dump([entry]))
    qa.picks(manifest,folder,dest)
    assert qa.read(dest)["Sample"]["end"]==6
    payload.write_text("{}",encoding="utf8")
    reject(ValueError,qa.picks,manifest,folder,folder/"stale.json")
    print("PASS offline quote, changed input, missing approval, single POST, GET polling, timeout, replay and pack checks")


if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp, patch("http.client.HTTPSConnection",side_effect=AssertionError):
        test(Path(tmp))
