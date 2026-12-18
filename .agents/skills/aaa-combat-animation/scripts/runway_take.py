"""One Runway Gen-4 Turbo pilot. Planning is offline. Never retry a POST."""
import argparse
import base64
from datetime import datetime, timezone
from decimal import Decimal
import http.client
import json
import os
from pathlib import Path
import uuid

from fal_take import check_ref, dump, fingerprint, read, write

HOST = "api.dev.runwayml.com"
VERSION = "2024-11-06"
KEY = "RUNWAYML_API_SECRET"


def configure(prompt, seed, data, rate):
    price = Decimal(rate)
    if not price.is_finite() or price <= 0 or not 0 <= seed < 2**32:
        raise ValueError("Invalid credits per second or seed")
    if not prompt.strip() or len(prompt.encode("utf-16-le")) > 2000:
        raise ValueError("Expected 1 to 1000 UTF-16 units")
    uri = "data:image/png;base64," + base64.b64encode(data).decode()
    if len(uri) > 5_000_000:
        raise ValueError("Encoded PNG exceeds the inline budget")
    settings = dict(model="gen4_turbo", duration=5, ratio="1280:720",
                    promptText=prompt, seed=seed)
    terms = dict(host=HOST, version=VERSION, settings=settings, count=1,
                 sha256=fingerprint(data), credits_per_second=str(price),
                 estimated_credits=str(price*5))
    return terms, dict(settings, promptImage=uri)


def plan(folder, image, prompt, seed, rate):
    digest = check_ref(image)
    terms, _ = configure(prompt.read_text("utf-8-sig").strip(), seed, image.read_bytes(), rate)
    if digest != terms["sha256"]:
        raise ValueError("Reference changed during planning")
    quote = dict(id=uuid.uuid4().hex, at=datetime.now(timezone.utc).isoformat(),
                 image=str(image.resolve()), terms=terms)
    folder.mkdir(parents=True, exist_ok=False)
    write(folder/"quote.json", quote)
    return "APPROVE-" + fingerprint(dump(quote))


def request(method, path, body=None):
    conn = http.client.HTTPSConnection(HOST, timeout=90)
    try:
        conn.request(method, path, body, {"Authorization": "Bearer "+os.environ[KEY],
                     "X-Runway-Version": VERSION, "Content-Type": "application/json"})
        res = conn.getresponse()
        if not 200 <= res.status < 300:
            raise RuntimeError(f"HTTP {res.status}. Reconcile task history before any new job.")
        return json.loads(res.read())
    finally:
        conn.close()


def submit(folder, approval, send=request):
    raw = (folder/"quote.json").read_bytes()
    if approval != "APPROVE-" + fingerprint(raw):
        raise ValueError("Approval must match this quote")
    q = json.loads(raw)
    age = datetime.now(timezone.utc) - datetime.fromisoformat(q["at"])
    if not 0 <= age.total_seconds() <= 3600:
        raise ValueError("Quote expired")
    terms = q["terms"]
    cfg = terms["settings"]
    expected, payload = configure(cfg["promptText"], cfg["seed"],
                                  Path(q["image"]).read_bytes(), terms["credits_per_second"])
    if terms != expected:
        raise ValueError("Changed reference or terms")
    if send is request and not os.environ.get(KEY):
        raise ValueError("Set RUNWAYML_API_SECRET outside chat")
    write(folder/"attempt.json", dict(id=q["id"], quote=fingerprint(raw)))
    result = send("POST", "/v1/image_to_video", dump(payload))
    task = str(uuid.UUID(result["id"]))
    write(folder/"receipt.json", dict(id=task))
    return task


def status(folder, send=request):
    task = str(uuid.UUID(read(folder/"receipt.json")["id"]))
    result = send("GET", "/v1/tasks/"+task)
    if result["id"] != task:
        raise ValueError("Unexpected response ID")
    if result["status"] == "SUCCEEDED" and not (folder/"result.json").exists():
        if not result.get("output"):
            raise ValueError("Missing output. Check task history.")
        write(folder/"result.json", dict(id=task, output=result["output"]))
    return result["status"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="cmd", required=True)
    for name in ("plan", "submit", "status"):
        cmd = commands.add_parser(name)
        cmd.add_argument("folder", type=Path)
        if name == "plan":
            cmd.add_argument("image", type=Path)
            cmd.add_argument("prompt", type=Path)
            cmd.add_argument("--seed", type=int, required=True)
            cmd.add_argument("--credits-per-second", required=True)
        elif name == "submit":
            cmd.add_argument("--user-approval", required=True)
    a = parser.parse_args()
    if a.cmd == "plan":
        print(plan(a.folder, a.image, a.prompt, a.seed, a.credits_per_second))
    elif a.cmd == "submit":
        print(submit(a.folder, a.user_approval))
    else:
        print(status(a.folder))
