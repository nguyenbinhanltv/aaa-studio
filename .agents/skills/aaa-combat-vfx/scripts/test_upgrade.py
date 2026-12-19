"""Offline checks for the production workflow and comparison tool."""
import math
import subprocess
import json
from pathlib import Path
import re
import shutil
import tempfile
import unittest
from PIL import Image
from review_delta import silhouette, timing
from frame_window import window

ROOT = Path(__file__).resolve().parents[1]


def read(name):
    return (ROOT/name).read_text("utf8")


class SkillTests(unittest.TestCase):
    def test_decisions(self):
        workflow = read("references/workflow.md")
        rows = re.findall(r"^\| (\d\d) · (.*)$", workflow, re.M)
        self.assertEqual([i for i, _ in rows], [f"{i:02d}" for i in range(22)])
        for i, row in rows:
            parts = row.rstrip("|").split("|")
            self.assertTrue(len(parts) == 4 and all(v.strip() for v in parts), i)
        self.assertIn("22-step", read("agents/openai.yaml"))
        self.assertIn("End the turn", workflow)
        self.assertIn("does not authorize replacing", workflow)

    def test_modules(self):
        for group in range(3, 8):
            text = read(f"references/p{group}-production.md")
            self.assertIn(f"references/p{group}-production.md", read("SKILL.md"))
            rows = re.findall(r"^\| (P\d-\d+) \| (.*)$", text, re.M)
            self.assertEqual([k for k, _ in rows],
                             [f"P{group}-{10*group+i}" for i in range(11, 21)])
            for key, row in rows:
                self.assertEqual(len(row.rstrip("|").split("|")), 3, key)

    def test_links(self):
        for path in [ROOT/"SKILL.md", ROOT/"assets/brief.template.md", *ROOT.glob("references/*.md")]:
            for link in re.findall(r"\]\(([^)]+)\)", path.read_text("utf8")):
                if link.startswith(("#", "https:", "http:")):
                    continue
                self.assertTrue((path.parent/link.split("#")[0]).exists(), (path.name, link))

    def test_time(self):
        a = dict(birth=1, peak=3, end=5, shared=False)
        b = dict(a, birth=0, peak=4)
        row = timing({"arc": a}, {"arc": b}, 60)["arc"]
        self.assertEqual(row["ms"], dict(birth=-16.667, peak=16.667, end=0))
        self.assertEqual(timing({"a": a}, {"a": dict(b, shared=True)}, 60)["a"]["unknown"], "shared")
        self.assertEqual(timing({"a": a}, {"b": b}, 24)["a"]["unknown"], "missing")
        for fps in (0, float("nan"), -60):
            self.assertRaises(ValueError, timing, {"a": a}, {"a": b}, fps)
        self.assertRaises(ValueError, timing, {"a": a}, {"a": dict(b, peak=7)}, 60)

    def test_images(self):
        with tempfile.TemporaryDirectory() as folder:
            base, ref, take, region = [Path(folder)/(n+".png") for n in ("base","ref","take","mask")]
            img = Image.new("RGB", (5, 3), "white")
            img.save(base)
            for file, x in ((ref, 1), (take, 2)):
                frame = img.copy()
                frame.paste("black", (x, 1, x+2, 2))
                frame.save(file)
            mask = Image.new("L", img.size)
            mask.paste(255, (1, 1, 3, 2))
            mask.save(region)
            result = silhouette(base, ref, take, 24, region)
            self.assertAlmostEqual(result["intersection_over_union"], 1/3)
            self.assertEqual(result["centroid_shift_xy_px"], [1, 0])
            self.assertEqual(result["protected_changed_fraction"], 0.5)
            self.assertIsNone(silhouette(base, base, base, 24)["intersection_over_union"])
            self.assertRaises(ValueError, silhouette, base, ref, take, 0)
            Image.new("RGB", (1, 3)).save(take)
            self.assertRaises(ValueError, silhouette, base, ref, take, 24)

    def test_measure_handoff(self):
        program = '''
import { analyze } from './scripts/measure.mjs'
const spec = { camera:{position:[0,0,3],target:[0,0,0],fov:45},
               unit:{H:2}, layers:[{name:'arc',birth:4,end:8}] }
function take(offset) {
    const frames = Array.from({length:20}, (_, i) => {
        const image = new Uint8Array(64)
        if (i >= 4+offset && i <= 8+offset) image.fill(255,0,i === 6+offset ? 8 : 4)
        return image
    })
    return analyze(spec, frames, 8, 8)
}
console.log(JSON.stringify([take(0),take(2)]))
'''
        reports = json.loads(subprocess.check_output(
            ['node', '--input-type=module', '-e', program], cwd=ROOT))
        self.assertEqual(timing(*reports, 25)['arc']['ms'], dict(birth=80, peak=80, end=80))

    def test_gap_and_roi(self):
        with tempfile.TemporaryDirectory() as folder:
            base, ring, disk, roi, gap, side = [Path(folder)/(n+".png")
                                               for n in ("base","ring","disk","roi","gap","side")]
            im = Image.new("RGB", (9, 7))
            im.save(base)
            im.paste("white", (2,1,7,6))
            im.save(roi)
            im.paste("black", (3,2,6,5))
            im.save(ring)
            im.paste("white", (3,2,6,5))
            im.paste("white", (0,0,1,1))
            im.save(disk)
            empty = Image.new("L", im.size)
            empty.paste(255, (3,2,6,5))
            empty.save(gap)
            empty = Image.new("L", im.size)
            empty.putpixel((0,0),255)
            empty.save(side)
            row = silhouette(base, ring, disk, 24, side, roi, gap)
            self.assertEqual(row["centroid_shift_xy_px"], [0,0])
            self.assertEqual(row["compared_pixels"], 25)
            self.assertEqual(row["extra_pixels"], 9)
            self.assertEqual(row["gap"]["newly_filled_fraction"], 1)
            self.assertEqual(row["protected_changed_fraction"], 1)
            reverse = silhouette(base, disk, ring, 24, roi=roi, gap=gap)
            self.assertEqual(reverse["missing_pixels"], 9)
            self.assertEqual(reverse["gap"]["newly_filled_fraction"], 0)
            self.assertRaises(ValueError, silhouette, base, ring, disk, 24, roi=roi, gap=side)

    @unittest.skipUnless(shutil.which("ffmpeg"), "FFmpeg needed for frame-window tests")
    def test_frame_window_vfr(self):
        with tempfile.TemporaryDirectory() as folder:
            src, dst = Path(folder)/"frames.mkv", Path(folder)/"sheet.png"
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                            "nullsrc=s=160x90:r=10:d=0.6", "-vf",
                            "format=gray,geq=lum='N*40',setpts='N+gte(N,3)+2'",
                            "-fps_mode", "passthrough", "-c:v", "ffv1", str(src)], check=True)
            result = window(src, dst, 1, 5, 3, 160)
            self.assertEqual([f["seconds"] for f in result["frames"]], [.3,.4,.6,.7,.8])
            with Image.open(dst) as sheet:
                self.assertEqual(sheet.size, (480,224))
                for i in range(5):
                    self.assertEqual(sheet.getpixel((160*(i%3)+80,112*(i//3)+60))[0],40*(i+1))
                self.assertEqual(sheet.getpixel((479,0)), (255,224,138))
            self.assertRaises(FileExistsError, window, src, dst, 0, 1)
            self.assertRaises(ValueError, window, src, dst, 2, 2, 4)
            self.assertRaises(ValueError, window, src, dst, 5, 2)

    def test_uniform_extinction(self):
        for steps in (1, 8, 16, 64):
            opacity = 1 - math.exp(-0.4 * 3 / steps)
            self.assertAlmostEqual(1 - (1-opacity)**steps, 1 - math.exp(-1.2))


if __name__ == "__main__":
    unittest.main()
