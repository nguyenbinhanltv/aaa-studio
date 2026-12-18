import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { PerspectiveCamera, OrthographicCamera, Sphere, Vector3 } from "three";
import { chromium } from "playwright-core";
import { screenLOD } from "./screen_lod.mjs";

const roots = [{},{},{}];
const choose = screenLOD(roots,[500,100],0.1);
const cam = new PerspectiveCamera(90,1,.01,100);
const bounds = new Sphere(new Vector3(),1);
const seen = [2,3.1,3.3,3,2.7,15,2].map(z => {
  cam.position.z = z;
  const {index} = choose(cam,bounds,1000);
  assert.equal(roots.filter(o => o.visible).length,1);
  return index;
});
assert.deepEqual(seen,[0,0,1,1,0,2,0]);
assert.equal(choose(new OrthographicCamera(-3,3,3,-3),bounds,1000).index,1);
const source = readFileSync(new URL("../assets/face-light.glsl",import.meta.url),"utf8");
const browser = await chromium.launch({headless:true,channel:"chrome",
  args:["--mute-audio","--enable-unsafe-swiftshader"]});
try {
  const page = await browser.newPage({offline:true});
  const values = await page.evaluate(code => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 8;
    const gl = canvas.getContext("webgl2");
    const program = gl.createProgram();
    function shader(stage, src) {
      const s = gl.createShader(stage);
      gl.shaderSource(s,"#version 300 es\nprecision highp float;\n"+src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    shader(gl.VERTEX_SHADER,"void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}");
    shader(gl.FRAGMENT_SHADER,code+"\nuniform vec3 L;out vec4 color;void main(){vec3 n=vec3(0,0,1);color=vec4(shadeVesperFace(vec3(1.),vec4(.25,.75,.5,0.),L,n,n,vec3(.2),vec3(0.),.01,1.),1.);}");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    return [[0,0,1],[0,0,-1],[-1,0,0],[1,0,0],[0,1,0]].map(v=>{
      gl.uniform3fv(gl.getUniformLocation(program,"L"),v);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const rgba = new Uint8Array(4);
      gl.readPixels(4,4,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      if(gl.getError()) throw Error("WebGL error");
      return rgba[0];
    });
  },source);
  const [front,back,left,right,top] = values;
  assert(front>back && right>left && top>back && top<front);
  console.log("PASS LOD",seen,"WebGL2 red channel",values);
} finally {
  await browser.close();
}
