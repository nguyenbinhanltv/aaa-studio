"""Contact sheets of spectrograms for the WAVs written by render-sfx.mjs.

    python projects/studio-demo/pipelines/audio/spectro.py [dir] [filter]

Writes <dir>/_sheet-N.png, 12 sounds per sheet: waveform on top, log-frequency
spectrogram below (60 Hz - 20 kHz, 70 dB range). A way to check a sound's shape
(transient, sweep, ring, tail) without playing it.
"""
import glob, os, sys
import numpy as np
from scipy.io import wavfile
from scipy import signal
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

d = sys.argv[1] if len(sys.argv) > 1 else "work/audio-preview"
flt = sys.argv[2] if len(sys.argv) > 2 else ""
files = sorted(f for f in glob.glob(os.path.join(d, "*.wav")) if flt in os.path.basename(f))
per = 12
for page in range(0, len(files), per):
    chunk = files[page:page + per]
    fig, axes = plt.subplots(4, 6, figsize=(24, 13), gridspec_kw={"height_ratios": [1, 3, 1, 3]})
    for ax in axes.flat:
        ax.axis("off")
    for i, f in enumerate(chunk):
        sr, x = wavfile.read(f)
        x = x.astype(np.float32) / 32768
        mono = x.mean(axis=1) if x.ndim > 1 else x
        row, col = (i // 6) * 2, i % 6
        aw, asp = axes[row][col], axes[row + 1][col]
        t = np.arange(len(mono)) / sr
        aw.axis("on"); asp.axis("on")
        if x.ndim > 1:
            aw.plot(t, x[:, 0], lw=0.4, color="#2a6fb0")
            aw.plot(t, -np.abs(x[:, 1]) * 0 + x[:, 1] * 0, lw=0)
        aw.plot(t, mono, lw=0.4, color="#222")
        aw.set_ylim(-1, 1); aw.set_xlim(0, t[-1]); aw.set_xticks([]); aw.set_yticks([])
        aw.set_title(os.path.basename(f)[:-4].replace("sfx_", ""), fontsize=10)
        n = 1024 if len(mono) > 8192 else 256
        fr, tt, s = signal.spectrogram(mono, sr, nperseg=n, noverlap=n * 7 // 8, window="hann")
        db = 10 * np.log10(s + 1e-12)
        top = db.max()
        asp.pcolormesh(tt, fr[1:], db[1:], vmin=top - 70, vmax=top, cmap="magma", shading="auto")
        asp.set_yscale("log"); asp.set_ylim(60, 20000)
        asp.set_yticks([100, 1000, 10000]); asp.set_yticklabels(["100", "1k", "10k"], fontsize=7)
        asp.tick_params(axis="x", labelsize=7)
    out = os.path.join(d, f"_sheet-{page // per + 1}.png")
    fig.tight_layout()
    fig.savefig(out, dpi=70)
    plt.close(fig)
    print(out)
