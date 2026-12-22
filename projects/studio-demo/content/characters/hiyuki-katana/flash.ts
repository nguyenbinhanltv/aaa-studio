import * as T from "three";

// Share the Studio preference across the four sword players. Read it even
// while paused so a checkbox change affects the frame already on screen.
// The checkbox may be built after this module loads (the Studio builds the project's controls on mount), so it is
// looked up until found, then kept.
let control: HTMLInputElement | null = null;
const box = () => (control ??= typeof document === "undefined" ? null : (document.getElementById("reduceFlash") as HTMLInputElement | null));
export const reducedFlash = () => box()?.checked === true;
const strength = { get value() { return reducedFlash() ? .32 : 1; } };
const wired = new WeakSet<T.Material>();

// Attenuate emission before bloom. Keep the opaque costume, ground, target,
// and dark undersides of strokes at their authored exposure.
export function bindFlashes(root: T.Object3D) {
  root.traverse(node => {
    const material = (node as T.Mesh).material;
    if (!material) return;
    for (const mat of Array.isArray(material) ? material : [material]) {
      const additive = mat.blending === T.AdditiveBlending;
      if (wired.has(mat) || (!additive && !(mat instanceof T.ShaderMaterial && mat.transparent))) continue;
      wired.add(mat);
      const compile = mat.onBeforeCompile;
      const key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + ":hiyuki-flash:" + additive;
      mat.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.uniforms.hiyukiEmission = strength;
        // A wrapper also handles early returns in the particle shaders.
        const amount = additive ? "hiyukiEmission" :
          "mix(1.,hiyukiEmission,smoothstep(.3,1.2,max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b)))";
        shader.fragmentShader = shader.fragmentShader.replace(/void\s+main\s*\(/, "void hiyukiStroke(")
          + "\nuniform float hiyukiEmission;\nvoid main(){ hiyukiStroke(); gl_FragColor.rgb *= " + amount + "; }";
      };
    }
  });
}
