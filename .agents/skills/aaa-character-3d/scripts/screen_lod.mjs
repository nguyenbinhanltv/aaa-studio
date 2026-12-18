// Project a conservative enclosing sphere into a viewport, in physical pixels.
// levels must be independent preview roots with identical transforms and rig state.
export function screenLOD(levels, cutoffs = [700, 180], hysteresis = 0.12) {
  if (!levels.length || new Set(levels).size !== levels.length ||
      levels.length !== cutoffs.length + 1 ||
      !(hysteresis >= 0 && hysteresis < 1) ||
      cutoffs.some((p,i) => !Number.isFinite(p) || p <= 0 || (i && p >= cutoffs[i-1])))
    throw new RangeError("Invalid levels, screen diameters or hysteresis");
  let index = -1;
  return function select(camera, sphere, height) {
    const {center, radius} = sphere;
    if (!(height > 0 && radius > 0)) throw new RangeError("Invalid viewport or bounds");
    camera.updateWorldMatrix(true, false);
    const v = camera.matrixWorldInverse.elements;
    const z = -(v[2]*center.x + v[6]*center.y + v[10]*center.z + v[14]);
    const px = height * Math.abs(camera.projectionMatrix.elements[5]) * radius;
    const size = camera.isOrthographicCamera ? px : px / Math.max(1e-6,z-radius);
    if (index < 0) {
      index = cutoffs.filter(p => size < p).length;
    } else {
      while (index < cutoffs.length && size < cutoffs[index]*(1-hysteresis)) index++;
      while (index > 0 && size > cutoffs[index-1]*(1+hysteresis)) index--;
    }
    levels.forEach((root,i) => { root.visible = i === index; });
    return {index, pixels:size};
  };
}
