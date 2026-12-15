"""Install the Qingxiao audit-loop build (pass 7) into the game, or take it back out.

    python tools/patches/wire-qxp7.py           # install (backs up the live files first, once)
    python tools/patches/wire-qxp7.py --remove  # put the backed-up files back
    python tools/patches/wire-qxp7.py --check   # say which version is live

Source:  work/kit/qx-eval/p7/
Backups: work/kit/backup-qx-p7/
"""
import hashlib
import os
import shutil
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = os.path.join(ROOT, "work", "kit", "qx-eval", "p7")
BAK = os.path.join(ROOT, "work", "kit", "backup-qx-p7")
# (file in p7/, live path, backup name)
FILES = [
    ("qingxiao.glb", "public/assets/qingxiao/qingxiao.glb", "qingxiao.glb"),
    ("qingxiao-events.json", "public/assets/qingxiao/qingxiao-events.json", "qingxiao-events.json"),
    ("qingxiao-anim.glb", "tools/blender/out/qingxiao-anim.glb", "qingxiao-anim.out.glb"),
]


def md5(p):
    if not os.path.exists(p):
        return None
    with open(p, "rb") as f:
        return hashlib.md5(f.read()).hexdigest()


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "--install"
    os.makedirs(BAK, exist_ok=True)
    for src, live, bak in FILES:
        s, l, b = os.path.join(SRC, src), os.path.join(ROOT, live), os.path.join(BAK, bak)
        state = "pass7" if md5(l) == md5(s) else "backup" if md5(l) == md5(b) else "other"
        if mode == "--check":
            print(f"{live}: {state}")
        elif mode == "--remove":
            if not os.path.exists(b):
                sys.exit(f"no backup for {live}; nothing changed for it")
            shutil.copy2(b, l)
            print(f"{live}: restored from backup")
        else:
            if state == "pass7":
                print(f"{live}: already pass 7")
                continue
            if not os.path.exists(b):  # keep the first backup: it is the pre-install file
                shutil.copy2(l, b)
            shutil.copy2(s, l)
            print(f"{live}: installed pass 7")


if __name__ == "__main__":
    main()
