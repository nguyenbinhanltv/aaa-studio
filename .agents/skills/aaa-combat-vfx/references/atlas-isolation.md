# Keep painted frames separate under minification

A neighboring orange frame appears in a violet spark at distance. Freeze playback. If it disappears at mip zero, investigate the mip chain. If it persists, inspect UV bounds, atlas origin and border texels. If only dark backgrounds expose a fringe, inspect color under transparent texels and the blend convention.

[Texture atlases, wrapping and mipmapping](https://0fps.net/2013/07/09/texture-atlases-wrapping-and-mip-mapping/) explains tile contamination and discontinuities from wrapping. [Three.js DataArrayTexture](https://threejs.org/docs/pages/DataArrayTexture.html) offers independent same-size layers in WebGL2. Select packing before painting tiny accents.

- For a clamped atlas, align the crop and pivot across every frame. Extend the edge colors into padding. For straight alpha dilate useful RGB beneath zero alpha. For premultiplied assets filter already premultiplied linear color and alpha together. Keep transparent outer margins if the effect should disappear there.
- Generate each tile's mip chain in isolation before packing each level, with borders appropriate to that level. A base-level half-texel inset alone does not fix mixed coarse mips. If the coarsest level cannot separate frames, limit the usable range or use an array.
- For equal-sized frames, set up DataArrayTexture with deliberate filters and mip policy. Use ShaderMaterial with GLSL3, sampler2DArray and texture(frames,vec3(uv,float(layer))). Interpolate animation explicitly across two layers. Check MAX_ARRAY_TEXTURE_LAYERS. Do not rely on filtering across the layer index.

~~~glsl
vec2 atlasUV(vec2 uv, vec2 tile, vec2 interior, float pad, vec2 atlasSize) {
  vec2 origin = tile * (interior + 2.0*pad) + pad;
  return (origin + 0.5 + clamp(uv,0.0,1.0)*(interior-1.0)) / atlasSize;
}
~~~

Here tile is zero-based in texture orientation and interior excludes an equal border on all sides. For a repeated motif compute gradients from continuous coordinates before fract, scale them to the atlas region and use textureGrad with periodic padding. Clamp and repeat are different authoring contracts.

**Exercise.** Draw one broad white tongue and two ink hooks. Put saturated diagnostic colors in adjacent tiles, then shrink and rotate the card behind the character. Compare the same alpha footprint against black and pale sand. At small sizes drop the hooks before the tongue. Avoid solving edge bleed with a brighter outline.

**Probe.** Two horizontal tiles with 8×8 interiors and two border texels form a 24×12 atlas. Tile (1,0), local UV (0,1) maps to (14.5/24,9.5/12). WebGL2 returned (154,202) in RG8-equivalent channels. Padding increases texel area by 125% in this deliberately tiny example.

**Minification control.** With generated mips and linear filtering, a bare 8×4 atlas containing adjacent 4×4 red and blue frames returned RGB8 (159,0,96) at U=0.4375, V=0.5, explicit LOD 2. The same local UV (0.875,0.5) on the red layer of a 4×4×2 DataArrayTexture returned (255,0,0). Even uniform frames can mix through the sampling footprint. This test covered uncompressed RGBA8 only.
