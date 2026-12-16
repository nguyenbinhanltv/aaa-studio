import json, sys
a = json.load(open(sys.argv[1]))["clips"]; b = json.load(open(sys.argv[2]))["clips"]
keys = sys.argv[3].split(",") if len(sys.argv) > 3 else ["popDeg", "pops", "lockedFrames", "plantedPct", "relHandPeak", "quietJitterMm"]
print("clip".ljust(24) + "".join(k.rjust(20) for k in keys))
tot = {k: [0, 0] for k in keys}
for n in b:
    if n not in a: continue
    row = n.ljust(24)
    for k in keys:
        row += f"{a[n][k]:>9} -> {b[n][k]:<7}"
        tot[k][0] += a[n][k]; tot[k][1] += b[n][k]
    if any(a[n][k] != b[n][k] for k in keys) or "-a" in sys.argv: print(row)
print("TOTAL".ljust(24) + "".join(f"{round(tot[k][0],1):>9} -> {round(tot[k][1],1):<7}" for k in keys))
print("MAX".ljust(24) + "".join(f"{max(a[n][k] for n in b if n in a):>9} -> {max(b[n][k] for n in b if n in a):<7}" for k in keys))
