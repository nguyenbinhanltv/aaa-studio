"""Re-apply the motion hooks in Qingxiao's Blender pipeline after another edit
removes them. Safe to run again: each change is skipped when its marker is
already in the file.

    python tools/patches/wire-qxmotion.py

What they do:
  - qingxiao_mocap.py: feet that slide under a travel laid on the Root step
    instead (tools/blender/qingxiao_plant.py), and around a hit the per-frame
    rotation cap is wider for the sword arm so the blade is not held back.
  - qingxiao.py: QX_OUT=<dir> sends a whole export there instead of into the
    project, to try a change without touching the shipped files; and the
    hand-keyed clips of tools/blender/qingxiao_keyed.py replace their mocap
    versions.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
done = []


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker)


M = "tools/blender/qingxiao_mocap.py"
swap(M, "from qingxiao_plant import plant_feet",
     "from qingxiao_clips import Q_EASES, analyze_qingxiao_clip, q_ease\n",
     "from qingxiao_clips import Q_EASES, analyze_qingxiao_clip, q_ease\n"
     "from qingxiao_plant import plant_feet\n")
swap(M, "clip.plant_report = ",
     "        self._align_ground_or_flight(raw_frames, clip, spec, target_rebound_hz=target_rebound_hz)\n",
     "        self._align_ground_or_flight(raw_frames, clip, spec, target_rebound_hz=target_rebound_hz)\n\n"
     "        # Feet that only ride along with a travel laid on the Root take steps instead\n"
     "        # (tools/blender/qingxiao_plant.py). QX_RAW=1 skips it, to compare against.\n"
     "        clip.plant_report = None if os.environ.get(\"QX_RAW\") else plant_feet(self, raw_frames, clip, spec)\n")
swap(M, "import os\n", "import json\nimport math\n", "import json\nimport math\nimport os\n")
swap(M, "dur: float, hits=()):",
     "    def _cleanup_anatomy(self, frames: list, clip_name: str, dur: float):\n",
     "    def _cleanup_anatomy(self, frames: list, clip_name: str, dur: float, hits=()):\n")
swap(M, "strike = not os.environ.get(",
     "            t_sec = (idx / max(1, len(frames) - 1)) * dur\n\n            # 1. Clavicle/Shoulder anti-pinch",
     "            t_sec = (idx / max(1, len(frames) - 1)) * dur\n"
     "            # From four frames before a hit to two after, the caps below open up for the\n"
     "            # sword arm: held to 48 degrees a frame the blade trails the pose the hit was\n"
     "            # timed to land on. Every other bone keeps its cap, and so does a flurry (hits\n"
     "            # under a tenth of a second apart), where the windows would run into one.\n"
     "            strike = not os.environ.get(\"QX_RAW\") and any(\n"
     "                -4.0 / 60.0 <= t_sec - float(h) <= 2.0 / 60.0 and all(o is h or abs(float(o) - float(h)) >= 0.1 for o in hits)\n"
     "                for h in hits\n"
     "            )\n\n"
     "            # 1. Clavicle/Shoulder anti-pinch")
swap(M, "wrist_step = math.radians(60.0) if strike",
     "                    if step_ang > max_wrist_step:\n"
     "                        qh = prev_hand[side].slerp(qh, max_wrist_step / step_ang).normalized()\n",
     "                    wrist_step = math.radians(60.0) if strike and side == \"Right\" else max_wrist_step\n"
     "                    if step_ang > wrist_step:\n"
     "                        qh = prev_hand[side].slerp(qh, wrist_step / step_ang).normalized()\n")
swap(M, "bone_step = math.radians(72.0) if strike",
     "                    if step_ang > max_bone_step:\n"
     "                        q = pq.slerp(q, max_bone_step / step_ang).normalized()\n",
     "                    bone_step = math.radians(72.0) if strike and bn in (\"RightArm\", \"RightForeArm\", \"RightHand\") else max_bone_step\n"
     "                    if step_ang > bone_step:\n"
     "                        q = pq.slerp(q, bone_step / step_ang).normalized()\n")
swap(M, "self._cleanup_anatomy(raw_frames, name, dur, hit_times)",
     "        self._cleanup_anatomy(raw_frames, name, dur)\n",
     "        self._cleanup_anatomy(raw_frames, name, dur, hit_times)\n")

Q = "tools/blender/qingxiao.py"
swap(Q, 'os.environ.get("QX_OUT")',
     '    out_dir = BASE / "out"\n',
     '    aside = os.environ.get("QX_OUT")\n    out_dir = Path(aside) if aside else BASE / "out"\n')
swap(Q, "if aside else PROJECT",
     '    events_out = PROJECT / "public" / "assets" / "qingxiao" / "qingxiao-events.json"\n',
     '    events_out = (Path(aside) if aside else PROJECT / "public" / "assets" / "qingxiao") / "qingxiao-events.json"\n')
swap(Q, "import os\n", "import json\nimport math\n", "import json\nimport math\nimport os\n")
swap(Q, "from qingxiao_keyed import replace",
     "from qingxiao_mocap import QingxiaoMocapPipeline  # noqa: E402\n",
     "from qingxiao_mocap import QingxiaoMocapPipeline  # noqa: E402\n"
     "from qingxiao_keyed import replace as keyed  # noqa: E402\n")
swap(Q, "clips, events_payload = keyed(",
     "    clips, events_payload = mocap.build_all_47_clips()\n",
     "    clips, events_payload = mocap.build_all_47_clips()\n"
     "    # Hand-keyed clips take the place of their mocap versions (tools/blender/qingxiao_keyed.py).\n"
     "    clips, events_payload = keyed(rig, clips, events_payload)\n")
print("\n".join(done) if done else "already wired")
