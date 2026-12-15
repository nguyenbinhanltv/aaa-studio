"""VFX loop round 36 (the user, 2026-12-15: "Làm lần lượt cả 5 mục", item 5 of 5): Rin's ultimate, colour
coming back. Needs wire-vfx-r35.py.

    python tools/patches/wire-vfx-r36.py            put the changes in
    python tools/patches/wire-vfx-r36.py --remove   take them out again

Colour came back under the dark storm grade, so the burst read small and dim. A new final-pass accent, `glare`
(src/render.ts, 0 = off), lifts the frame into bright cyan with a glow at the centre of the shot; the kit drives it
for the 0.9 s after the burst, strongest at the burst. The burst's star is larger and the water blobs spread wider and go sooner.

Backup before the first run: work/kit/backup-vfx-r36/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RT, DF = "src/render.ts", "src/dualform.ts"
SWAPS = [
    (
        RT,
        "glare: { value: 0 }, // vfx-r36",
        """      storm: { value: 0 }, // vfx-r30: the ultimate's storm grade
""",
        """      storm: { value: 0 }, // vfx-r30: the ultimate's storm grade
      glare: { value: 0 }, // vfx-r36: the ultimate's cyan colour return
""",
    ),
    (
        RT,
        "fringe,sketch,white,storm,glare;",
        """fringe,sketch,white,storm;""",
        """fringe,sketch,white,storm,glare;""",
    ),
    (
        RT,
        " // vfx-r36: glare",
        """  g=mix(g,c*vec3(.75,.95,1.15),keep);c=mix(c,g,storm);}
""",
        """  g=mix(g,c*vec3(.75,.95,1.15),keep);c=mix(c,g,storm);}
 // vfx-r36: glare, the colour return: the frame lifted into bright cyan, a glow at the centre of the shot.
 if(glare>.001){vec2 gq=vec2((v.x-.5)*aspect,v.y-.55);
  c=mix(c,c*vec3(.55,1.05,1.6)*1.5,glare)+vec3(.0,.06,.2)*glare+vec3(.45,.95,1.2)*glare*exp(-dot(gq,gq)*7.)*1.1;}
""",
    ),
    (
        RT,
        "glare: post.uniforms.glare as { value: number }, // vfx-r36",
        """      storm: post.uniforms.storm as { value: number },
""",
        """      storm: post.uniforms.storm as { value: number },
      glare: post.uniforms.glare as { value: number }, // vfx-r36
""",
    ),
    (
        DF,
        "glare?: { value: number }; // vfx-r36",
        """    storm?: { value: number }; // vfx-r30: the ultimate's storm grade
""",
        """    storm?: { value: number }; // vfx-r30: the ultimate's storm grade
    glare?: { value: number }; // vfx-r36: the cyan colour return
""",
    ),
    (
        DF,
        "if (out.glare) out.glare.value = ", 
        """    if (out.storm) out.storm.value = storm.level < 0.004 ? 0 : storm.level;
""",
        """    if (out.storm) out.storm.value = storm.level < 0.004 ? 0 : storm.level;
    // vfx-r36: the cyan lift of the colour return, strongest at the burst, gone with the storm's hold.
    if (out.glare) out.glare.value = storm.after > 0 ? Math.min(1, (0.9 - storm.after) / 0.05) * (storm.after / 0.9) ** 1.6 : 0;
""",
    ),
    (
        DF,
        "shapes.star(at(1.4, u3), 4.6); // vfx-r36",
        """    shapes.star(at(1.4, u3), 3.2);
""",
        """    shapes.star(at(1.4, u3), 4.6); // vfx-r36 (was 3.2)
""",
    ),
    (
        DF,
        "shapes.blobs(at(1.3, u1), 10, 5.5, 0.55, 0.7); // vfx-r36",
        """    shapes.blobs(at(1.3, u1), 10, 4.5, 0.55, 0.75); // vfx-r32: glass water (was a blue sphere, 9 m then 5.5 m)
""",
        """    shapes.blobs(at(1.3, u1), 10, 5.5, 0.55, 0.7); // vfx-r36 (was 10, 4.5, 0.55, 0.75); vfx-r32: glass water
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r36")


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
