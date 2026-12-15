"""VFX loop round 56: the water-glass greatsword as a model, after the clip (C:/Users/PC/Videos/1215/1215-1.mp4,
1.98-2.5 s), at the user's request ("Làm kiếm kính trước").

    python tools/patches/wire-vfx-r56.py            put the changes in (and install the model)
    python tools/patches/wire-vfx-r56.py --remove   take them out again (and delete the model from public/)

The model: tools/blender/rin_glass_sword.py -> tools/blender/out/glass/rin_glass_sword.glb, 3.4 m of crinkled water
with antler branches, splash spikes and droplets, ~7k triangles, installed as public/assets/vfx/rin_glass_sword.glb.
It replaces r45's stretched octahedron at the sword beat: rooted in her hand, along the raised blade, its broad side
turned to the lens, and it grows from the hilt to the tip on its v coordinate (new uniform `grow` on the kit's one glow
program, new mode 12: water-glass, bright at grazing angles and on the growing front, ripples running up inside).
The octahedron stays as the fallback until the file has loaded.
Backup before the first run: work/kit/backup-vfx-r56/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
RU = "src/rinult.ts"
SWAPS = [
    (DF,
     'uniform float fade,time,mode,ink,grow;',
     'uniform vec3 a,b;uniform float fade,time,mode,ink;varying vec2 vUv;',
     'uniform vec3 a,b;uniform float fade,time,mode,ink,grow;varying vec2 vUv;'),
    (DF,
     'grow: { value: 1 }, // vfx-r56',
     '        ink: { value: +ink },\n',
     '        ink: { value: +ink },\n        grow: { value: 1 }, // vfx-r56: how much of a growing shape shows, on its v (mode 12)\n'),
    (DF,
     '// vfx-r56: water-glass',
     ' else if(mode>10.5){float sd=floor(time*9.)+mode*7.,yy=vUv.y;',
     ' else if(mode>11.5){float g=vUv.y;if(g>grow)discard; // vfx-r56: water-glass, grown up to grow on v\n  float front=smoothstep(grow-.05,grow,g)*step(grow,.995),fr=pow(f,2.2);\n  float cs=pow(abs(sin(vUv.x*37.7+g*80.-time*3.+sin(g*25.+time*1.3)*2.5)),14.);\n  k=fr*2.4+.05+cs*(.25+.9*fr)+front*2.6;c=mix(a*.7,vec3(1.25,1.35,1.5),clamp(pow(f,3.)*1.2+front,0.,1.));}\n else if(mode>10.5){float sd=floor(time*9.)+mode*7.,yy=vUv.y;'),
    (RU,
     'import { GLTFLoader }',
     'import * as T from "three";\n',
     'import * as T from "three";\nimport { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"; // vfx-r56\n'),
    (RU,
     'let glassModel = false; // vfx-r56',
     '  const glassMat = glow(0);\n  const glass = add(new T.Mesh(octa, glassMat));\n',
     '  const glassMat = glow(12); // vfx-r56: water-glass (r45 mode 0)\n  const glass = add(new T.Mesh<T.BufferGeometry, T.ShaderMaterial>(octa, glassMat));\n  // vfx-r56: the modelled greatsword (tools/blender/rin_glass_sword.py); the octahedron until it has loaded.\n  let glassModel = false; // vfx-r56\n  new GLTFLoader()\n    .loadAsync("/assets/vfx/rin_glass_sword.glb")\n    .then((g) => {\n      g.scene.traverse((o) => {\n        if (!glassModel && (o as T.Mesh).isMesh) {\n          glass.geometry = (o as T.Mesh).geometry;\n          glassModel = true;\n        }\n      });\n    })\n    .catch((e) => console.warn("rin_glass_sword.glb:", e));\n'),
    (RU,
     'if (glassModel) { // vfx-r56',
     '        glass.visible = true;\n        glass.position.copy(blade.hilt).addScaledVector(x, span * grow * 0.5);\n        glass.quaternion.setFromUnitVectors(y.set(0, 1, 0), x);\n        glass.scale.set(0.11 + 0.05 * grow, Math.max(0.01, span * grow * 0.56), 0.04);\n        glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 1.4;\n',
     '        glass.visible = true;\n        if (glassModel) { // vfx-r56: rooted in her hand along the blade, broad side to the lens, grown on v\n          glass.position.copy(blade.hilt);\n          z.subVectors(camera.position, blade.hilt);\n          z.addScaledVector(x, -z.dot(x)).normalize();\n          y.crossVectors(x, z).normalize();\n          m4.makeBasis(y, x, z);\n          glass.quaternion.setFromRotationMatrix(m4);\n          glass.scale.setScalar(1);\n          glassMat.uniforms.grow.value = grow;\n          glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 1.2;\n        } else {\n        glass.position.copy(blade.hilt).addScaledVector(x, span * grow * 0.5);\n        glass.quaternion.setFromUnitVectors(y.set(0, 1, 0), x);\n        glass.scale.set(0.11 + 0.05 * grow, Math.max(0.01, span * grow * 0.56), 0.04);\n        glassMat.uniforms.grow.value = 1;\n        glassMat.uniforms.fade.value = Math.min(1, age / 0.08) * Math.min(1, blade.left / 0.18) * 1.4;\n        }\n'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r56")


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

# vfx-r56: the model itself, built by tools/blender/rin_glass_sword.py (not under public/ until installed here).
GLB_SRC = os.path.join(ROOT, "tools", "blender", "out", "glass", "rin_glass_sword.glb")
GLB = os.path.join(ROOT, "public", "assets", "vfx", "rin_glass_sword.glb")
if REMOVE:
    if os.path.exists(GLB):
        os.remove(GLB)
        print("removed public/assets/vfx/rin_glass_sword.glb")
elif not os.path.exists(GLB) or open(GLB, "rb").read() != open(GLB_SRC, "rb").read():
    import shutil
    shutil.copy2(GLB_SRC, GLB)
    print("installed public/assets/vfx/rin_glass_sword.glb")
