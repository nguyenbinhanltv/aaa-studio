"""Inspect consecutive presentation frames of a local video without retiming."""
import argparse
from fractions import Fraction
import io
import json
from pathlib import Path
import re
import subprocess

from PIL import Image, ImageDraw


def window(source, output, start, count, mark=None, width=320):
    if start < 0 or not 1 <= count <= 48 or not 160 <= width <= 960:
        raise ValueError("Expected start >= 0, count 1..48 and width 160..960")
    end = start + count
    if mark is not None and not start <= mark < end:
        raise ValueError("Marked frame is outside the requested window")
    if output.suffix.lower() != ".png" or not source.is_file():
        raise ValueError("Expected a local video and a new .png path")
    # Show timestamps before scaling. Never seek to a guessed keyframe or
    # normalize VFR. One lossless tile avoids keeping native frames in RAM.
    cols = min(count, 3)
    rows = (count + cols - 1) // cols
    graph = (f"trim=start_frame={start}:end_frame={end},showinfo=checksum=0,"
             f"scale={width}:min(960\\,round({width}/dar)):flags=lanczos,"
             f"setsar=1,tile={cols}x{rows}")
    result = subprocess.run([
        "ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-copyts",
        "-protocol_whitelist", "file,pipe", "-i", str(source.resolve()),
        "-map", "0:V:0", "-an", "-sn", "-vf", graph, "-frames:v", "1",
        "-c:v", "png", "-f", "image2pipe", "-"
    ], capture_output=True)
    log = result.stderr.decode(errors="replace")
    if result.returncode:
        raise ValueError(log[-1000:])
    bases = re.findall(r"Parsed_showinfo_[^\]]+\] config in time_base:\s*(\d+/\d+)", log)
    stamps = re.findall(r"Parsed_showinfo_[^\]]+\]\s+n:\s*\d+\s+pts:\s*(-?\d+)", log)
    if len(bases) != 1 or len(stamps) != count:
        raise ValueError(f"Need {count} timestamped frames on one time base, got {len(stamps)}")
    pts = list(map(int, stamps))
    if any(a >= b for a, b in zip(pts, pts[1:])):
        raise ValueError("Non-increasing presentation timestamps")
    base = Fraction(bases[0])
    tile = Image.open(io.BytesIO(result.stdout)).convert("RGB")
    height = tile.height // rows
    if height >= 960:
        raise ValueError("Reduce thumbnail width for this tall recording")
    sheet = Image.new("RGB", (cols * width, rows * (height + 22)), "#101520")
    draw = ImageDraw.Draw(sheet)
    frames = []
    for i, tick in enumerate(pts):
        frame = start + i
        row, col = divmod(i, cols)
        x, y = col * width, row * (height + 22)
        sheet.paste(tile.crop((x, row * height, x + width, (row + 1) * height)), (x, y + 22))
        seconds = float(tick * base)
        if frame == mark:
            draw.rectangle((x, y, x + width - 1, y + 21), fill="#ffe08a")
        draw.text((x + 4, y + 4), f"f{frame}   {seconds:.6f} s",
                  fill="black" if frame == mark else "white")
        frames.append(dict(frame=frame, pts=tick, seconds=seconds))
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("xb") as out:
        sheet.save(out, "PNG")
    return dict(source=str(source), time_base=str(base), mark=mark, frames=frames)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--start", type=int, required=True)
    parser.add_argument("--count", type=int, required=True)
    parser.add_argument("--mark", type=int)
    parser.add_argument("--width", type=int, default=320)
    try:
        print(json.dumps(window(**vars(parser.parse_args())), indent=2))
    except (OSError, ValueError) as error:
        parser.error(str(error))
