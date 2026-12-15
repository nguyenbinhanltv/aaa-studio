"""Re-apply the hooks for src/rinforms.ts (Rin's two bodies) after another edit
removes them. Safe to run again: each insert is skipped when already present.

    python tools/patches/wire-rinforms.py
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
done = []


def patch(path, marker, anchor, new, before=False):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if marker in s:
        return
    if s.count(anchor) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, anchor, s.count(anchor)))
    s = s.replace(anchor, new + anchor if before else anchor + new)
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace("\n", nl))
    done.append(path + ": " + marker)


# actors.ts hands out the hit-flash uniforms of Rin's shader.
patch("src/actors.ts", "tone: { flash: playerFlash", "    model,fabricGroup,blade,clips:rin.animations,\n",
      "    tone: { flash: playerFlash, rim: playerRim },\n")
# main.ts: load the bodies, update them after the pose is final, warm their shaders.
patch("src/main.ts", 'from "./rinforms"', 'import { dualForm } from "./dualform";\n', 'import { rinForms } from "./rinforms";\n')
patch("src/main.ts", "tone: heroTone", "    hero,model,fabricGroup,blade,clips,\n", "    tone: heroTone,\n")
patch("src/main.ts", "const skins =", "  const jadeRig=await stringblade(scene,hero,model,blade,fabricGroup,clips)\n",
      "  // Rin's two bodies ride the rig above. ?rin=classic and the showcase capture keep the old one.\n"
      "  const skins =\n"
      "    /[?&](rin=classic|showcase)\\b/.test(location.search)\n"
      "      ? null\n"
      "      : await rinForms({ hero, model, blade, fabric: fabricGroup, tone: heroTone });\n")
patch("src/main.ts", "wear: skins", "    enabled: !showcase && query.get(\"kit\") !== \"classic\",\n",
      "    wear: skins ? (amount) => skins.wear(amount) : undefined,\n")
patch("src/main.ts", "skins?.update(", "    form.view(real);\n", "    skins?.update(real);\n")
patch("src/main.ts", "skins?.warm(true)", "  form.warm(true);\n", "  skins?.warm(true);\n")
patch("src/main.ts", "skins?.warm(false)", "  form.warm(false);\n", "  skins?.warm(false);\n")
# Rig QA (?formQA): the tests read the bodies' state from window.__skins.
patch("src/main.ts", "__skins: skins", "  const form = dualForm({\n",
      '  if (skins && query.has("formQA")) Object.assign(window, { __skins: skins });\n', before=True)
print("\n".join(done) if done else "already wired")
