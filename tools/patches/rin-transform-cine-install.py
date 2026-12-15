"""Install (or take back) Rin's clips with Transform_In_Cine (tools/patches/rin-transform-cine.py, vfx-r46).

    python tools/patches/rin-transform-cine-install.py            copy work/rin-cine/out/{hero.glb, anim-events.json, clips.json} in
    python tools/patches/rin-transform-cine-install.py --remove   put the backed-up originals back

The three files come from one export (RIN_OUT=work/rin-cine/out blender -b --python tools/blender/rin_clips.py, then
gltf-transform meshopt --level medium) and stay together. Before the first install the live ones are copied to
work/kit/backup-rin-cine/ with their md5 in MANIFEST. An install refuses if a live file changed since that backup;
--remove refuses if a live file is no longer the one installed.
"""
import hashlib, os, shutil, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT = os.path.join(ROOT, "work", "rin-cine", "out")
BACKUP = os.path.join(ROOT, "work", "kit", "backup-rin-cine")
FILES = [("hero.glb", "public/assets/hero.glb"), ("anim-events.json", "public/assets/anim-events.json"), ("clips.json", "src/clips.json")]
md5 = lambda p: hashlib.md5(open(p, "rb").read()).hexdigest()

os.makedirs(BACKUP, exist_ok=True)
for name, live in FILES:
    live_p, saved, new = os.path.join(ROOT, live), os.path.join(BACKUP, "live-" + name), os.path.join(OUT, name)
    if "--remove" in sys.argv:
        if not os.path.exists(saved):
            print("no backup for", live); continue
        if md5(live_p) == md5(saved):
            print("already original", live); continue
        if md5(live_p) != md5(new):
            sys.exit("%s changed since the install; not overwriting it" % live)
        shutil.copy2(saved, live_p); print("restored", live)
    else:
        if not os.path.exists(saved):
            shutil.copy2(live_p, saved)
            with open(os.path.join(BACKUP, "MANIFEST"), "a") as f:
                f.write("%s  %s  (live before vfx-r46 transform clip install)\n" % (md5(saved), live))
        if md5(live_p) == md5(new):
            print("already installed", live); continue
        if md5(live_p) != md5(saved):
            sys.exit("%s changed since the backup; not overwriting it" % live)
        shutil.copy2(new, live_p); print("installed", live)
