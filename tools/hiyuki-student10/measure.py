"""Measure the supplied Student 10 video locally. Python 3, numpy, FFmpeg and ffprobe."""
import csv
import hashlib
import subprocess as sp
import sys
from pathlib import Path
import numpy as np

root = Path('work/vfx-ref/hiyuki/student10')
sha = '2972b992a8f8990b66ce2f823b039ddf3a40d724d86daa2a8937d297f5cd3ec3'


def decode(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != sha:
        raise ValueError("This timing sheet belongs to GnoA5k-ktdM, 1440p60")
    root.mkdir(parents=True, exist_ok=True)
    ff = ['ffmpeg', '-v', 'error', '-y', '-i', str(source)]
    sp.run(ff + ['-filter_complex', '[0:v]split=2[a][b];[a]scale=1280:720:flags=lanczos[preview];[b]scale=384:216[tiny]',
                 '-map', '[preview]', '-an', '-fps_mode', 'passthrough', '-c:v', 'libx264',
                 '-threads', '7', '-crf', '15', '-preset', 'veryfast', '-g', '30', '-pix_fmt', 'yuv420p',
                 '-movflags', '+faststart', root/'reference.mp4', '-map', '[tiny]', '-an', '-fps_mode',
                 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', root/'frames.rgb'], check=True)
    sp.run(ff + ['-map', '0:a', '-f', 'f32le', root/'stereo.f32'], check=True)
    pts = sp.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                           'packet=pts_time', '-of', 'csv=p=0', source])
    (root/'pts.txt').write_bytes(pts)


def measure():
    frames = np.memmap(root/'frames.rgb', 'u1', 'r').reshape(-1, 216, 384, 3)
    stamps = np.sort(np.loadtxt(root/'pts.txt'))
    assert len(frames) == len(stamps) == 2873
    assert np.max(np.abs(stamps - np.arange(len(frames))/60)) < 1.e-6
    channels = np.fromfile(root/'stereo.f32', '<f4').reshape(-1, 2)
    assert not np.count_nonzero(channels)
    print('Samples per channel', len(channels), 'peaks', abs(channels).max(axis=0))
    with (root/'frames.csv').open('w', newline='') as f:
        w = csv.writer(f)
        w.writerow('frame,time_s,delta_rgb,luma,light_pct,white_pct,purple_pct,blue_pct,orange_pct,gold_pct,cx,cy'.split(','))
        prev = frames[0].astype('i2')
        for k, frame in enumerate(frames):
            p = frame.astype('i2')
            r, g, b = p.transpose(2, 0, 1)
            light = (r > 175) | (g > 175) | (b > 175)
            white = (r >= 208) & (g >= 208) & (b >= 208)
            masks = (light, white, (b > 120) & (r > g+24) & (b > g+43),
                     (b > 145) & (b > r+30) & (g >= r-5), (r > 145) & (r > g+35) & (g > b+15),
                     (r > 135) & (g > 120) & (g > b+16) & (abs(r-g) < 35))
            y, x = np.nonzero(light)
            center = [round((v.mean()+.5)/n, 5) if x.size else '' for v,n in [(x,384),(y,216)]]
            w.writerow([k, round(k/60,6), round(abs(p-prev).mean(),4),
                        round(.2126*r.mean()+.7152*g.mean()+.0722*b.mean(),4),
                        *(round(m.mean()*100,5) for m in masks), *center])
            prev = p


if __name__ == '__main__':
    if sys.argv[1] != '--cached':
        decode(Path(sys.argv[1]))
    measure()
