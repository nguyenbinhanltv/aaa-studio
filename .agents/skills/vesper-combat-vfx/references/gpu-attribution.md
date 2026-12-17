# Identify the expensive VFX layer

A frame total alone cannot distinguish fill, submission, texture traffic or a post pass. Ask what cost disappeared and what cue was lost. [Epic's Korean transparency notes](https://dev.epicgames.com/documentation/ko-kr/unreal-engine/using-transparency-in-unreal-engine-materials) show why overlapping layers matter. [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer) explains the reset behavior of renderer.info. [MDN's query overview](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) and [WebGL2 result API](https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext/getQueryParameter) distinguish elapsed GPU time from result availability.

## Capture one decision at a time

For a worked exercise across techniques, combine a [ground fissure](ground-breaks.md), [directionally lit dust](six-way-smoke.md) and [two crossing veils](crossing-layers.md). Keep geometry and camera fixed, toggle only dust lighting, then restore it before toggling the second veil. Record the protected contour and label the pass whose GPU time changes. The isolated formula probes in these studies use Three.js r180 in headless Chrome WebGL2 with linear 8-bit readback. They do not predict cost on a player's device.

1. Label hardware, browser, render pixels, device pixel ratio, warm-up, sample count, cast seed, viewpoint, frame IDs and quality tier. Measure compilation spikes separately. Compare quiet, isolated peak and simultaneous casts. Alternate A and B on the same schedule to expose drift.
2. In an authorized benchmark save renderer.info.autoReset, set false, reset before the measured frame, then read calls, triangles and resources after all passes. Restore the prior setting. Calls do not count shaded pixels. Resource counts do not report VRAM bytes. CPU wall time around render submission is not GPU duration.
3. With an available WebGL2 extension, queue bounded non-overlapping queries. Tag each with the original frame and variant. Use a later animation tick to poll. The excerpt assumes this code owns the timer target and pending queue.

~~~js
const gl = renderer.getContext();
const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
const pending = [];
function timed(tag, draw) {
  if (!ext || pending.length >= 8 || gl.isContextLost()) return draw();
  const q = gl.createQuery();
  if (!q) return draw();
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
  try { return draw(); }
  finally {
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    pending.push({q, tag});
  }
}
function poll(report) {
  if (!ext) return;
  if (gl.isContextLost()) { pending.length = 0; return; }
  if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
    for (const {q} of pending) gl.deleteQuery(q);
    pending.length = 0;
    return;
  }
  while (pending.length &&
         gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
    const {q, tag} = pending.shift();
    const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
    gl.deleteQuery(q);
    report(tag, ms);
  }
}
~~~

Delete unconsumed queries on normal teardown. Reacquire the extension after context restoration. Share the disjoint check with any host profiler. Count skipped, invalid and completed samples. Never busy-wait or present an unsupported query as zero. Exclude screenshots and readback from timed sections. Report median and p95 per variant with actual measured counts. A 16.67 ms or 8.33 ms frame budget is shared by the whole application.

| Controlled change | Interpretation to test | Preserve during reduction |
| --- | --- | --- |
| Halve both dimensions of the wash buffer only | Quarter as many target pixels, plus resampling overhead. Inspect depth halos. | Full-resolution warning and core |
| Replace the material with a constant output at matched depth, coverage and blending | A large GPU change implicates shader or sampling cost. Check whether discard changed. | Same geometry and silhouette |
| Batch identical shards with equal total triangles | Compare CPU submission and GPU separately. Larger bounds can harm culling. | Same poses and visible count |
| Freeze refraction capture, then remove the capture pass | Isolate scene redraw from distortion math. Frozen capture is diagnostic only. | Check foreground contours in the real version |

**Exercise.** Compare three overlapping smoke bursts. Retain the primary arc, disable six-way illumination on distant plumes, then try reducing the wash resolution separately. Reject a faster variant if it hides a counter cue or introduces edge halos. Use [verification](verification.md) for the handoff.

**Probe.** In isolated headless Chrome, three WebGL2 quad draws with auto-reset disabled reported three calls and six triangles. A nonnegative elapsed query became available on a later poll. This tests API plumbing only. The actual driver, thermal state and combat budget remain unmeasured.
