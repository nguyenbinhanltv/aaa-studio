"""VFX loop round 43 (the user, 2026-12-15): Rin's ultimate (Skyrend) timed and framed after the 11 s clip
C:/Users/PC/Videos/1215/1215-1.mp4. Needs wire-vfx-r42.py.

    python tools/patches/wire-vfx-r43.py            put the changes in
    python tools/patches/wire-vfx-r43.py --remove   take them out again

The clip's ultimate, from the press: hand close-up to 0.3 s, a low angle under the storm to about 1.15 s, her face to
about 1.3 s, a black beat of about 0.12 s, a white star at a small figure, then the tear with the lens leant over by
about 25 degrees. The cut still lands where the Skyrend clip strikes (1.68 s).

1. Beats retimed: hand 0-0.32, sky 0.32-1.12 (lance at 0.8, tilt 0.8-1.08), face 1.12-1.30, black 1.30-1.42, wide.
2. Black beat: impact-frame kind 10 in the post pass (src/render.ts), held a frame at a time; replaces r42's white wash.
3. A white star (flare and glint) at her as the wide shot opens.
4. Dutch angle: the wide shot leans 0.17 rad; at the cut it leans to 0.44 and comes back level behind the ink frames.
   FOV 54 -> 60 over the wide shot. Roll and FOV are worked out each frame from the gameplay camera, which main.ts
   sets afresh every frame (lookAt, fov), so an interrupted ultimate leaves nothing behind.

Pools only (vfx.flare, shapes.glint); no new meshes, materials or programs.

Backup before the first run: work/kit/backup-vfx-r43/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RN = "src/render.ts"
SWAPS = [
    (DF, "star: boolean; // vfx-r43", "      glint: boolean;\n",
     "      glint: boolean;\n      star: boolean; // vfx-r43: the white star at the wide shot has fired\n"),
    (DF, "glint: false, star: false };", "lance: false, glint: false };", "lance: false, glint: false, star: false };"),
    (DF, "roll = 0; // vfx-r43", "let weight = 1,\n      fov = 32;", "let weight = 1,\n      fov = 32,\n      roll = 0; // vfx-r43: the lens leans (radians)"),
    (DF, "tc < 0.32) { // vfx-r43", "    if (f.hit < 0 && tc < 0.4) {", "    if (f.hit < 0 && tc < 0.32) { // vfx-r43 (was 0.4)"),
    (DF, "tc < 1.12) { // vfx-r43", "} else if (f.hit < 0 && tc < 1.0) {", "} else if (f.hit < 0 && tc < 1.12) { // vfx-r43 (was 1.0)"),
    (DF, "smooth(tc, 0.32, 1.12);", "const u = smooth(tc, 0.4, 1.0);", "const u = smooth(tc, 0.32, 1.12);"),
    (DF, "tc >= 0.8) { // vfx-r43", "if (!f.lance && tc >= 0.72) {", "if (!f.lance && tc >= 0.8) { // vfx-r43 (was 0.72)"),
    (DF, "smooth(tc, 0.8, 1.08);", "look.y += 2 * smooth(tc, 0.72, 0.98);", "look.y += 2 * smooth(tc, 0.8, 1.08);"),
    (DF, "tc < 1.3) { // vfx-r43", "} else if (f.hit < 0 && tc < 1.36) {", "} else if (f.hit < 0 && tc < 1.3) { // vfx-r43 (was 1.36)"),
    (DF, "smooth(tc, 1.12, 1.3)", "smooth(tc, 1.0, 1.36)", "smooth(tc, 1.12, 1.3)"),
    (DF, "// vfx-r43: no white wash", "      if (f.glint && accent.white <= 0 && tc >= 1.27 && tc < 1.3) whiten(0.16);\n",
     "      // vfx-r43: no white wash here any more; the clip goes to black after her face.\n"),
    (DF, "fov = 54 + 6 * smooth(tc, 1.42, 1.68);",
     "      look.copy(target).lerp(pos, 0.3).setY(2.7);\n      fov = 60;",
     """      look.copy(target).lerp(pos, 0.3).setY(2.7);
      fov = 54 + 6 * smooth(tc, 1.42, 1.68); // vfx-r43 (was 60)
      // vfx-r43: a black beat after her face, then a white star at her, small under the sky, and the lens leans.
      if (f.hit < 0 && tc < 1.42) host.frame(10, 1);
      if (!f.star && f.hit < 0 && tc >= 1.42) {
        f.star = true;
        vfx.flare(u2.copy(chestAt), theme.light, 170);
        shapes.glint(u1.copy(chestAt), 3.6, 0.32);
      }
      roll =
        0.17 * f.side * (f.hit < 0 ? smooth(tc, 1.42, 1.62) : 1 - smooth(f.hit, TEAR + 0.12, TEAR + 0.3));"""),
    (DF, "roll += 0.27 * f.side * up; // vfx-r43", "        fov += 8 * up;\n",
     "        fov += 8 * up;\n        roll += 0.27 * f.side * up; // vfx-r43: leant right over at the cut\n"),
    (DF, "camera.rotateZ(roll * weight); // vfx-r43",
     "    if (f.hit < 0 && tc >= 0.4 && tc < 1.0) camera.rotateZ(-0.05 * f.side * weight);",
     "    if (f.hit < 0 && tc >= 0.32 && tc < 1.12) camera.rotateZ(-0.05 * f.side * weight);\n    camera.rotateZ(roll * weight); // vfx-r43"),
    (RN, "(kind>8.5&&kind<9.5)", "if(kind<5.5||kind>8.5){", "if(kind<5.5||(kind>8.5&&kind<9.5)){"),
    (RN, "kind>9.5?vec3(.012,.018,.05)", "   else c=vec3(1.);}",
     "   else c=kind>9.5?vec3(.012,.018,.05)+vec3(.05,.1,.25)*exp(-dot(q,q)*40.):vec3(1.);} // vfx-r43: 10 is the black beat"),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r43")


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
