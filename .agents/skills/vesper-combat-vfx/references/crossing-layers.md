# Crossing translucent layers

First turn history off and reverse the draw order of two overlapping veils. A color change in a frozen frame points to blending. A duplicate appearing only after a move points to history. A stable but hidden face points to excessive opacity. These corrections are independent.

## Order, visibility and cost

[Three.js transparency](https://threejs.org/manual/pages/transparency.html) explains object sorting and intersecting surfaces. [Unity's Japanese sorting guide](https://docs.unity3d.com/ja/2022.3/Manual/sprites-sort.html) describes distance conventions. [Plasma's Chinese OIT guide](https://docs.plasmagameengine.com/zh-Hans/manual/graphics/order-independent-transparency) illustrates the center-sort failure. [Epic's Korean material guide](https://dev.epicgames.com/documentation/ko-kr/unreal-engine/using-transparency-in-unreal-engine-materials) connects overdraw to screen overlap. A per-object priority cannot order two intersecting ribbons correctly everywhere.

- Keep an opaque or cutout core where a hard surface is intended. Test soft layers against opaque depth with depth writes off. For a fixed crossing, split at the intersection. For separated shells draw the rear before the front. Additive sparks commute with each other in linear unclamped RGB but still need occlusion and can wash out a pose.
- For many soft surfaces consider [McGuire and Bavoil's weighted blended approximation](https://jcgt.org/published/0002/02/09/paper.pdf) and [implementation notes](https://casual-effects.blogspot.com/2015/03/implemented-weighted-blended-order.html). In linear space accumulate vec4(rgb * a, a) * weight additively into zero. Multiply a separate transmittance target, initially one, by 1−a. Resolve with:

~~~glsl
vec3 veil(vec3 opaque, vec4 accum, float transmittance) {
  vec3 mean = accum.rgb / max(accum.a, 1e-5);
  return mix(mean, opaque, clamp(transmittance, 0.0, 1.0));
}
~~~

Use straight input RGB, positive bounded weights and matching coverage in both draws. Three.js WebGL2 fallback: two transparent passes with identical frozen time and opaque-depth rejection, then a fullscreen composite to a different target. For transmittance use CustomBlending, ZeroFactor and OneMinusSrcAlphaFactor with source alpha a. Check float target blending and framebuffer completeness. Multiple render targets alone do not guarantee independent blend equations. Drop this approach if two passes exceed the budget or a near-opaque front surface must dominate.

**Counterexample.** Half-red and half-blue over black give RGB (0.5,0,0.25) with red in front and (0.25,0,0.5) in reverse. Equal weights give (0.375,0,0.375) in either order. Stable output can lose the lead color. Keep the protagonist's narrow edge outside a low-contrast mist group, respecting the actual depth of occluders. Two identical veils of opacity 0.5 hide 75% of the background. To share a total opacity A equally over N coincident veils use 1−(1−A)^(1/N) as an initial estimate.

## Answer to the disappearing-trail test

The resolve helper produced RGB8 (96,0,96) for the equal-weight example. This verifies the composite calculation only. The two accumulation passes were not benchmarked.

On a 128-sample row for ticks 0–31, two seven-sample strips centered at 14+3t and 112−3t were visible until tick 25 exclusive. A foreground bar removed samples within six of 35+t. Mix the previous **raw** binary frame at weight 0.8, with no reprojection. Summed absolute error versus current visibility was 195.2 with no mask, 97.6 when rejecting only at currently lit samples, and zero when rejecting on the union of both footprints. There were 122 newly dark samples. This deliberately simple CPU control discards all smoothing for those strips. Zero residual here does not establish a production TAA solution.

For a real host compare current coverage to history in the same coordinates used by the resolve. Include newly uncovered areas, ID changes and expired trails. Retain stable background history elsewhere. See [motion filtering](motion-filtering.md). Test two opposing ink crescents crossing behind a moving pillar. Measure false tails, missed tips and shimmer separately. The open tradeoff is how much spatial flicker returns when history is rejected on thin edges.
