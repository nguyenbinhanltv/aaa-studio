"""VFX loop round 39 (the user, 2026-12-15: approved the particle/VFX refinement plan, "Duyệt, làm hết"; step 1 of 5):
upload only the live part of the particle buffers. Needs nothing else.

    python tools/patches/wire-vfx-r39.py            put the changes in
    python tools/patches/wire-vfx-r39.py --remove   take them out again

Each frame with anything alive, the mote pool (1200 slots, four attributes, about 60 KB), the cut and the shard pools,
and the hit sparks of src/fx.ts (440 instance matrices and colours) were uploaded whole. Now only the first k slots, the
live ones the frame just packed, are uploaded (update ranges). The attribute lists are built once: nothing allocates
per frame.

Backup before the first run: work/kit/backup-vfx-r39/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

HV, FX = "src/havoc.ts", "src/fx.ts"
SWAPS = [
    (
        HV,
        "// vfx-r39: upload only the live slots",
        """function attribute(g: T.BufferGeometry, name: string, n: number, size: number) {""",
        """// vfx-r39: upload only the live slots (the first k, packed this frame) of each attribute, not the whole pool.
function upload(k: number, attrs: readonly T.BufferAttribute[]) {
  for (const a of attrs) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, k * a.itemSize);
    a.needsUpdate = true;
  }
}
function attribute(g: T.BufferGeometry, name: string, n: number, size: number) {""",
    ),
    (
        HV,
        "const cutLive = [cutA, cutD, cutC, cutP, cutS]; // vfx-r39",
        """    cutS = attribute(cutGeo, "iS", CUTS, 1);
""",
        """    cutS = attribute(cutGeo, "iS", CUTS, 1);
  const cutLive = [cutA, cutD, cutC, cutP, cutS]; // vfx-r39
""",
    ),
    (
        HV,
        "const shardLive = [shardMesh.instanceMatrix, shardC, shardP]; // vfx-r39",
        """  shardMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
""",
        """  shardMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const shardLive = [shardMesh.instanceMatrix, shardC, shardP]; // vfx-r39
""",
    ),
    (
        HV,
        "const moteLive = [moteA, moteV, moteC, moteP]; // vfx-r39",
        """    moteP = attribute(moteGeo, "iP", MOTES, 4);
""",
        """    moteP = attribute(moteGeo, "iP", MOTES, 4);
  const moteLive = [moteA, moteV, moteC, moteP]; // vfx-r39
""",
    ),
    (
        HV,
        "    if ((cutMesh.visible = k > 0)) upload(k, cutLive); // vfx-r39",
        """    if ((cutMesh.visible = k > 0))
      cutA.needsUpdate =
        cutD.needsUpdate =
        cutC.needsUpdate =
        cutP.needsUpdate =
        cutS.needsUpdate =
          true;
""",
        """    if ((cutMesh.visible = k > 0)) upload(k, cutLive); // vfx-r39
""",
    ),
    (
        HV,
        "    if ((shardMesh.visible = k > 0)) upload(k, shardLive); // vfx-r39",
        """    if ((shardMesh.visible = k > 0))
      shardMesh.instanceMatrix.needsUpdate =
        shardC.needsUpdate =
        shardP.needsUpdate =
          true;
""",
        """    if ((shardMesh.visible = k > 0)) upload(k, shardLive); // vfx-r39
""",
    ),
    (
        HV,
        "    if ((moteMesh.visible = k > 0)) upload(k, moteLive); // vfx-r39",
        """    if ((moteMesh.visible = k > 0))
      moteA.needsUpdate =
        moteV.needsUpdate =
        moteC.needsUpdate =
        moteP.needsUpdate =
          true;
""",
        """    if ((moteMesh.visible = k > 0)) upload(k, moteLive); // vfx-r39
""",
    ),
    (
        FX,
        "// vfx-r39: only the live sparks",
        """    if (k > 0) {
      sparks.instanceMatrix.needsUpdate = true;
      sparks.instanceColor!.needsUpdate = true;
    }
""",
        """    if (k > 0) // vfx-r39: only the live sparks are uploaded
      for (const a of sparkLive) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, k * a.itemSize);
        a.needsUpdate = true;
      }
""",
    ),
    (
        FX,
        "const sparkLive = [sparks.instanceMatrix, sparks.instanceColor!]; // vfx-r39",
        """  sparks.instanceColor!.setUsage(T.DynamicDrawUsage);
""",
        """  sparks.instanceColor!.setUsage(T.DynamicDrawUsage);
  const sparkLive = [sparks.instanceMatrix, sparks.instanceColor!]; // vfx-r39
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r39")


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
