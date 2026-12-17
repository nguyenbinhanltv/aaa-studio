/*!
00GameDevs exported assets — original code only
This license applies only to original code delivered by the VFX, Shader and Object copy/download functions. Website UI code, branding, avatars and promotional images are not licensed by this notice. Third-party code retains its own copyright and license.

The MIT License

Copyright (c) 2026 00GameDevs (@00vchannel)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

Third-party dependency: Three.js (including its addons).
Keep the notices supplied with each dependency when distributing your game.
The notice below does not replace any additional notices in imported modules.

The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
// 00GameDevs custom GLSL: Gravitational lens shader
// Source effect: Luminous Vortex Black Hole; version: black-hole-2
// Complete isolated shader demonstration, including original-effect comparison.
// Includes the original shared builders for geometry, attributes and lifecycle.
// Requires three@0.187.0. Three.js: MIT, copyright three.js authors.
// const demo = await createShaderDemo(renderer); demo.resize(width,height);
// Your loop: demo.update(deltaSeconds); demo.render();
// demo.render({view:'before'}) shows the full effect; 'split' compares both.
// demo.pipeline.selectedMaterials exposes the selected GLSL and uniforms.
// demo.dispose() releases this demo, never the supplied renderer.
import * as THREE from "three";
import {adapter,buildDemo,createEffect} from "./shared.js";
const spec={"id":"custom-lensing","custom":true,"source":"black-hole-runtime.js","name":"lensing","english":"Gravitational lens shader","zh":"引力透鏡 Shader","purpose":"Gravitational lens shader","description":{"zh":"讓黑洞後面的風景像被吸力拉彎，中央黑球仍保持圓形；玻璃可能不會跟著變形。","en":"Bends scenery behind a black hole while keeping its dark center round. Glass may stay unchanged."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ffab42"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":4,"step":0.01,"default":2.2},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":4,"step":0.05,"default":2}],"role":"lensing","fingerprint":"2c2dffb238bca05928356286d118378d9120980225c0f27b3bee31e95e8a26cc","preset":{"id":"black-hole","name":"渦光黑洞","english":"Luminous Vortex Black Hole","category":"area","kind":2,"variant":9,"schools":["astral"],"color":"#ffab42","seed":719903,"duration":6,"burst":false,"maxParticles":256,"defaultDensity":1,"lifecycle":{"start":1.1,"end":1.4},"previewTime":2.2,"thumbnailTime":2.2,"sizeRange":{"min":0.25,"max":12,"default":6},"detailRange":{"min":0.25,"max":4,"default":2},"previewActiveDuration":13.7,"description":"黑洞周圍的亮光不斷往內捲，後面的景物也像被吸力拉彎。","tags":"黑洞 引力 重力 吸積盤 扭曲 星界 black hole gravity gravitational lens accretion distortion astral 黑洞 Black Hole"},"partZh":"引力透鏡","partEn":"Gravitational lens","indices":[2],"impact":false,"cycle":4,"usedBy":[{"id":"black-hole","zh":"渦光黑洞","en":"Luminous Vortex Black Hole","index":2}],"versionId":"black-hole-2"};
export const defaultOptions={"color":"#ffab42","time":2.2,"detail":2};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
