"""Local quote by default workflow. One explicit request per approved quote, no retries."""
import argparse
import base64
from datetime import datetime, timezone
from decimal import Decimal
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit
import uuid

HOST = "queue.fal.run"
ENDPOINT = "minimax/h3-max/image-to-video"


def fingerprint(data):
    return hashlib.sha256(data).hexdigest()


def dump(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=2).encode()


def write(path, value):
    with path.open("xb") as out:
        out.write(dump(value))


def read(path):
    return json.loads(path.read_text("utf-8-sig"))


def check_ref(path):
    from PIL import Image
    with Image.open(path) as im:
        if im.format != "PNG" or im.width != 1280 or im.height != 720:
            raise ValueError("Expected a 1280x720 two-view reference PNG")
        im.verify()
    return fingerprint(path.read_bytes())


def plan(folder, image, prompt, seed, rate):
    price = Decimal(rate)
    if not price.is_finite() or price <= 0 or not 0 <= seed < 2**31:
        raise ValueError("Invalid unit price or seed")
    text = prompt.read_text("utf-8-sig").strip()
    if not text:
        raise ValueError("Missing action")
    quote = dict(id=uuid.uuid4().hex, at=datetime.now(timezone.utc).isoformat(),
                 endpoint=ENDPOINT, image=str(image.resolve()), sha256=check_ref(image),
                 prompt=text, seed=seed, duration=5, resolution="768P", count=1,
                 usd_per_second=str(price), estimate_usd=str(price*5))
    folder.mkdir(parents=True, exist_ok=False)
    write(folder/"quote.json", quote)
    return fingerprint(dump(quote))


def queue(method, path, body=None):
    key = os.environ.get("FAL_KEY")
    if not key:
        raise ValueError("FAL_KEY must be set outside chat")
    conn = http.client.HTTPSConnection(HOST, timeout=90)
    try:
        conn.request(method, path, body, {"Authorization":"Key "+key,
                     "Content-Type":"application/json","X-Fal-No-Retry":"1"})
        res = conn.getresponse()
        if not 200 <= res.status < 300:
            raise RuntimeError(f"Queue HTTP {res.status}. Check the provider log before any new quote.")
        return json.loads(res.read())
    finally:
        conn.close()


def submit(folder, approval, send=queue):
    path = folder/"quote.json"
    raw = path.read_bytes()
    quote = json.loads(raw)
    if approval != "APPROVE-"+fingerprint(raw):
        raise ValueError("Wrong or missing one-use user approval")
    stamp = datetime.fromisoformat(quote["at"])
    if not 0 <= (datetime.now(timezone.utc)-stamp).total_seconds() <= 3600:
        raise ValueError("Expired quote. Recheck current rate and request fresh approval.")
    image = Path(quote["image"])
    data = image.read_bytes()
    if (quote["endpoint"]!=ENDPOINT or quote["count"]!=1 or quote["duration"]!=5 or
        quote["resolution"]!="768P" or fingerprint(data)!=quote["sha256"] or
        Decimal(quote["usd_per_second"])*5 != Decimal(quote["estimate_usd"])):
        raise ValueError("Quote or reference changed")
    if send is queue and not os.environ.get("FAL_KEY"):
        raise ValueError("Missing FAL_KEY")
    payload = {k:quote[k] for k in ("prompt","duration","resolution","seed")}
    payload.update(image_url="data:image/png;base64,"+base64.b64encode(data).decode(),
                   prompt_expansion_mode="disabled",enable_safety_checker=True)
    # Mark before I/O. An ambiguous timeout is never an instruction to resubmit.
    write(folder/"attempt.json",dict(id=quote["id"],quote=fingerprint(raw)))
    receipt = send("POST","/"+ENDPOINT,dump(payload))
    write(folder/"receipt.json",{k:receipt[k] for k in ("request_id","status_url","response_url")})
    return receipt["request_id"]


def collect(folder, send=queue):
    receipt = read(folder/"receipt.json")
    def fetch(field):
        url = urlsplit(receipt[field])
        if (url.scheme != "https" or url.netloc != HOST or
            not re.fullmatch(r"/minimax(?:/[a-zA-Z0-9_-]+)*/requests/[a-zA-Z0-9_-]+(?:/status)?",url.path)
            or url.path.split("/requests/")[1].split("/")[0] != receipt["request_id"]):
            raise ValueError("Invalid queue URL")
        return send("GET",url.path)
    state = fetch("status_url")
    if state["status"]=="COMPLETED" and not (folder/"result.json").exists():
        result = fetch("response_url")
        if not result.get("video",{}).get("url"):
            raise ValueError("No video. Inspect job before proceeding.")
        write(folder/"result.json",result)
    return state["status"]


if __name__=="__main__":
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="op",required=True)
    a=sub.add_parser("plan")
    a.add_argument("folder",type=Path)
    a.add_argument("image",type=Path)
    a.add_argument("prompt",type=Path)
    a.add_argument("--seed",type=int,required=True)
    a.add_argument("--usd-per-second",required=True)
    a=sub.add_parser("submit")
    a.add_argument("folder",type=Path)
    a.add_argument("--user-approval",required=True)
    sub.add_parser("status").add_argument("folder",type=Path)
    args=p.parse_args()
    if args.op=="plan":
        print("Local quote SHA-256",plan(args.folder,args.image,args.prompt,args.seed,args.usd_per_second))
    elif args.op=="submit":
        print("Request",submit(args.folder,args.user_approval))
    else:
        print(collect(args.folder))
