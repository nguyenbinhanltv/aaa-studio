"""Cleanup loop, round 1 (stage 3/4 of work/cleanup/PLAN.md, approved by the user 2026-12-15).

    python tools/patches/wire-cleanup-r1.py            put the change in
    python tools/patches/wire-cleanup-r1.py --remove   take it out again

Small per-frame savings, no visible change:
  src/render.ts  no MSAA on the default framebuffer (everything renders through the composer's
                 targets and SMAA; the canvas only receives the final full-screen pass);
                 the post tint is re-parsed only when the theme colour changes.
  src/main.ts    `?trail=0` is read once, not scanned from location.search every frame;
                 the always-true `kaedeReady` flag and its two dead guards are gone.
  src/roster.ts  the team HUD writes a style or title only when its value changes.

Backup before the first run: work/kit/backup-cleanup-r1/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

R, M, ROSTER = "src/render.ts", "src/main.ts", "src/roster.ts"

SWAPS = [
    (R, "// cleanup-r1: no MSAA",
     "    antialias: true,\n",
     "    antialias: false, // cleanup-r1: no MSAA; the composer's targets + SMAA do the anti-aliasing\n"),
    (R, "// cleanup-r1: tint key",
     "  const savedClear = new T.Color();\n",
     "  const savedClear = new T.Color();\n  let tintKey: unknown = null; // cleanup-r1: tint key, parse the theme colour only when it changes\n"),
    (R, "// cleanup-r1: tint parse",
     "    post.uniforms.tint.value.set(theme.core);\n",
     "    if (tintKey !== theme.core) post.uniforms.tint.value.set((tintKey = theme.core)); // cleanup-r1: tint parse\n"),
    (M, "// cleanup-r1: kaede slot",
     "  // Kaede (2): her slot shows from milestone 08 step 3; she plays once src/kaede.ts lands (step 4).\n"
     "  const kaedeReady=true\n"
     "  const showRoster=roster(party,[jadeRig.portrait(device,0),jadeRig.portrait(device,1),'/assets/kaede/portrait.webp'],swap,()=>form.s.left>0,i=>i<2||kaedeReady)\n",
     "  // cleanup-r1: kaede slot always playable (the milestone-08 `kaedeReady` flag was always true).\n"
     "  const trailOff = location.search.includes(\"trail=0\"); // cleanup-r1: read once, not every frame\n"
     "  const showRoster=roster(party,[jadeRig.portrait(device,0),jadeRig.portrait(device,1),'/assets/kaede/portrait.webp'],swap,()=>form.s.left>0)\n"),
    (M, "// cleanup-r1: dead guard",
     "    if(index===2&&!kaedeReady)return\n",
     "    // cleanup-r1: dead guard removed (kaedeReady was always true)\n"),
    (M, "// cleanup-r1: trail query",
     "        !location.search.includes(\"trail=0\") &&\n",
     "        !trailOff && // cleanup-r1: trail query\n"),
    (ROSTER, "// cleanup-r1: write only changes",
     " const set=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}\n",
     " const set=(el:Element,text:string)=>{if(el.textContent!==text)el.textContent=text}\n"
     " // cleanup-r1: write only changes. A style or title is written only when its value differs from the last one.\n"
     " const last=new WeakMap<Element,Record<string,string>>()\n"
     " const put=(el:Element,k:string,v:string)=>{let r=last.get(el);if(!r)last.set(el,r={});if(r[k]===v)return;r[k]=v\n"
     "  const h=el as HTMLElement;if(k==='title')h.title=v;else if(k==='transform')h.style.transform=v;else h.style.setProperty(k,v)}\n"),
    (ROSTER, "// cleanup-r1: flight",
     "      if(s.flight){set($('flight'),'Flight Qi   '+Math.ceil(s.qi));$('flight').style.setProperty('--qi',s.qi+'%')}\n"
     "      bars[0].style.transform='scaleX('+s.heart/100+')';bars[1].style.transform='scaleX('+s.cadence/100+')'\n",
     "      if(s.flight){set($('flight'),'Flight Qi   '+Math.ceil(s.qi));put($('flight'),'--qi',s.qi+'%')} // cleanup-r1: flight\n"
     "      put(bars[0],'transform','scaleX('+s.heart/100+')');put(bars[1],'transform','scaleX('+s.cadence/100+')')\n"),
    (ROSTER, "// cleanup-r1: cards",
     "      c.ring.style.setProperty('--concerto',m.concerto+'%')\n"
     "      c.el.title=NAMES[i]+(ready(i)?' · '+m.hp+' HP · '+m.concerto+' Concerto':' · coming soon')\n",
     "      put(c.ring,'--concerto',m.concerto+'%') // cleanup-r1: cards\n"
     "      put(c.el,'title',NAMES[i]+(ready(i)?' · '+m.hp+' HP · '+m.concerto+' Concerto':' · coming soon'))\n"),
    (ROSTER, "// cleanup-r1: hp bar",
     "      c.fill.style.transform='scaleX('+m.hp/12000+')'\n",
     "      put(c.fill,'transform','scaleX('+m.hp/12000+')') // cleanup-r1: hp bar\n"),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-cleanup-r1")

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
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])

backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
