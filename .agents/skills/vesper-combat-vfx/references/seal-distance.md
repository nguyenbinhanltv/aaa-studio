# Sharp corners on magical seals

Use for calligraphic cuts, angular glyphs and nested symbols. A procedural ring is cheaper for a circle. Painted alpha is useful for dry-brush grain. A multichannel signed distance field (MSDF) is worth testing when repeated scaling rounds the corners of a vector design.

[Improved Corners with Multi-Channel Signed Distance Fields](https://dcgi.fel.cvut.cz/en/publications/2018/sloup-cgf-msdf/) motivates preserving corners through multiple distance channels. The [msdfgen reference](https://github.com/chlumsky/msdfgen) documents color space and screen pixel range. RGB here describes edge distances. Packing three unrelated gray masks into RGB will not produce a valid MSDF.

1. Draw an original open seal with a long spearhead, a narrow countershape and one deliberately missing segment. Define a fixed artboard and origin across variants. Supply vector contours to a distance generator with edge coloring. Preserve the distance range and scale as metadata. Reserve padding for the widest intended outline and filter footprint.
2. Set the Three.js texture to NoColorSpace. Sample all three channels at the same UV. Assume positive inside and a boundary at 0.5. Verify against an inside/outside test patch. Reconstruct a scalar at the fragment, then apply color.
3. For a uniformly scaled 2D symbol use spanPx = bakedRange × displayedWidth / bakedWidth for matching regions. For perspective use the generator's derivative estimate, e.g. half the dot product of bakedRange / textureSize and 1 / max(fwidth(uv),epsilon), with consistent atlas units and a lower bound of 1. At severe grazing angles compare an alternate mesh or simplified marking.

~~~glsl
float medianDistance(vec3 v) {
  return max(min(v.r,v.g),min(max(v.r,v.g),v.b)) - 0.5;
}
float sealCoverage(vec3 v, float spanPx, float biasPx) {
  return clamp(0.5 + medianDistance(v)*spanPx + biasPx,0.0,1.0);
}
~~~

One RGB sample supports a fill at zero bias and an outer stroke by subtracting fill from coverage at positive bias. Keep the offset within the encoded distance range. A wide halo can reveal false edges from distant channel intersections. Prefer an independent true-distance channel or restrained bloom for that case. Draw the core before adding rotating scratches. Animate a reveal mask independently from the distance decode.

**Exercise.** On a sloped floor, rotate the seal beneath a stationary camera while pulling back. Check the wedge opening and countershape at the smallest projected size. If the wedge vanishes, enlarge the negative space in a small variant or remove secondary marks. Thickening every line will close the hole sooner. If adjacent symbols appear, inspect [atlas isolation](atlas-isolation.md). For diagonal shimmer see [motion filtering](motion-filtering.md).

**Probe.** At span 4 and bias 0, RGB triples (0.2,0.5,0.8), (0.55,0.8,0.1) and (0.1,0.2,0.9) yield coverage 0.5, 0.7 and 0. WebGL2 returned (127,178,0). The median test says nothing about edge coloring quality or compressed mips. Open test: the minimum readable gap for the authored glyph at gameplay scale.
