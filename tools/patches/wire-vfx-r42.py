"""VFX loop round 42 (the user, 2026-12-15: "kết hợp với video reference ban đầu và bộ video của dreamina. Sau đó dựng
shader + VFX ngay trong Three.js vào game cho ultimate của nhân vật Rin"). Needs wire-vfx-r38.py.

    python tools/patches/wire-vfx-r42.py            put the changes in
    python tools/patches/wire-vfx-r42.py --remove   take them out again

Three Dreamina tests (work/rin-ref/dreamina/ult-test/) set against the reference video's ultimate order (hand, sky,
quiet face, cut, ink, line drawing, colour back). Built in engine; no video is played. Only shapes, rhythm and
colour are taken, never a shot.

1. A lance of light (P1): late in the sky beat (0.72 s) a cyan-white streak runs from her raised hand straight up
   through the storm, with a glint at the hand; the lens tilts up after it. A first try with a column from the floor
   and a flare washed the face close-up white; both were dropped.
2. The quiet face beat (P3): a slow push in, a small cyan star at her eyes at 1.2 s, and a short white wash that
   peaks as the cut to the wide shot comes.
3. The tear's ribbons (P2): each is now a blade, narrow at the root, widest past the middle and drawn to a point at
   its tip (was widening to the rim); the white cross at the root grows to 1.9x over the tear's hold.

Pools only (shapes.streak, shapes.glint): no new meshes, materials or programs.

Backup before the first run: work/kit/backup-vfx-r42/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
SWAPS = [
    (
        DF,
        "lance: boolean; // vfx-r42",
        """      drawn: number;
    } | null = null,""",
        """      drawn: number;
      lance: boolean; // vfx-r42: the lance of light and the eye glint have fired
      glint: boolean;
    } | null = null,""",
    ),
    (
        DF,
        "drawn: 0, lance: false, glint: false }; // vfx-r42",
        """    fin = { t: 0, hit: -1, frames: 0, side: 1, beat: 0, drawn: 0 };""",
        """    fin = { t: 0, hit: -1, frames: 0, side: 1, beat: 0, drawn: 0, lance: false, glint: false }; // vfx-r42""",
    ),
    (
        DF,
        "hw=mix(w0,w1,smoothstep(0.,.6,t/len))*smoothstep(len,len*.55,t)",
        """float d=an-cen-bend*t*t,hw=mix(w0,w1,t)*(1.-.2*sin(t*8.+cen*9.));""",
        """float d=an-cen-bend*t*t,hw=mix(w0,w1,smoothstep(0.,.6,t/len))*smoothstep(len,len*.55,t)*(1.-.12*sin(t*8.+cen*9.)); // vfx-r42: a blade, pointed at its tip""",
    ),
    (
        DF,
        "const g = 1 + 0.9 * clamp(1 - beamLeft / 0.6, 0, 1); // vfx-r42",
        """      flare.scale.set(i ? 0.07 : 0.11, i ? 9 : 34, 1);""",
        """      const g = 1 + 0.9 * clamp(1 - beamLeft / 0.6, 0, 1); // vfx-r42: the cross grows over the tear's hold
      flare.scale.set((i ? 0.07 : 0.11) * g, (i ? 9 : 34) * g, 1);""",
    ),
    (
        DF,
        "// vfx-r42: a lance of light",
        """        );
      }
    } else if (f.hit < 0 && tc < 1.36) {""",
        """        );
      }
      // vfx-r42: a lance of light from her raised hand straight up through the storm; the lens follows it up.
      if (!f.lance && tc >= 0.72) {
        f.lance = true;
        const l = bone("LeftHand"),
          r = bone("RightHand");
        if (l && r) {
          l.getWorldPosition(u1);
          r.getWorldPosition(u2);
          if (u2.y > u1.y) u1.copy(u2);
        } else u1.copy(chestAt).setY(chestAt.y + 0.8);
        u1.y += 0.3;
        u2.copy(u1).setY(u1.y + 42);
        shapes.streak(u1, u2, 0.18, 0.8, 1.7);
        shapes.glint(u1, 0.5, 0.25);
      }
      look.y += 2 * smooth(tc, 0.72, 0.98);
    } else if (f.hit < 0 && tc < 1.36) {""",
    ),
    (
        DF,
        "addScaledVector(fwd, 0.95 - 0.22 * smooth(tc, 1.0, 1.36)) // vfx-r42",
        """        .addScaledVector(fwd, 0.95)""",
        """        .addScaledVector(fwd, 0.95 - 0.22 * smooth(tc, 1.0, 1.36)) // vfx-r42: a slow push in on her face (P3)""",
    ),
    (
        DF,
        "// vfx-r42: a cold glint across her eyes",
        """      f.beat = 3;
    } else {""",
        """      f.beat = 3;
      // vfx-r42: a cold glint across her eyes before the cut.
      if (!f.glint && tc >= 1.2) {
        f.glint = true;
        u1.copy(look).lerp(eye, 0.1);
        u1.y += 0.05;
        shapes.glint(u1, 0.13, 0.2);
      }
      // vfx-r42: a white wash that peaks as the cut to the wide shot comes (P3).
      if (f.glint && accent.white <= 0 && tc >= 1.27 && tc < 1.3) whiten(0.16);
    } else {""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r42")


def backup():
    if REMOVE or os.path.isdir(BACKUP):
        return
    import hashlib, shutil
    os.makedirs(BACKUP)
    lines = []
    for f in sorted({e[0] for e in SWAPS}):
        src = os.path.join(ROOT, f)
        shutil.copy2(src, os.path.join(BACKUP, os.path.basename(f)))
        lines.append("%s  %s" % (hashlib.md5(open(src, "rb").read()).hexdigest(), f))
    open(os.path.join(BACKUP, "MANIFEST"), "w").write("\n".join(lines) + "\n")


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if REMOVE:
        if new not in s:
            return
        old, new = new, old
    elif marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old[:90], s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
