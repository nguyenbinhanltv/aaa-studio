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
// 00GameDevs custom GLSL: Spatial sweep shader
// Source effect: Riftblade Sweep; version: spatial-sweep-0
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
const spec={"id":"custom-spatialSweep","custom":true,"source":"spatial-sweep-runtime.js","name":"spatialSweep","english":"Spatial sweep shader","zh":"空間斬擊 Shader","purpose":"Spatial sweep shader","description":{"zh":"透明彎刀光拉扯後面的景物，邊緣帶著細白光；玻璃等透明東西可能不會變形。","en":"A clear curved slash stretches the view behind it with a thin white edge. Glass may stay unchanged."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":0.85,"step":0.01,"default":0.32},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"spatialSweep","fingerprint":"1faf7750883def2c1374f38b76697af037923ae40bee6feaed6fd80a9d6f052e","preset":{"id":"spatial-sweep","name":"裂空迴斬","english":"Riftblade Sweep","category":"area","kind":2,"variant":12,"schools":["astral"],"color":"#e9f5ff","seed":829643,"duration":0.85,"burst":true,"maxParticles":8,"defaultDensity":0.5,"lifecycle":{"start":0.08,"end":0.43},"previewTime":0.32,"thumbnailTime":0.32,"description":"透明刀光掃過一圈，後面的景物被拉扯、錯開，再跟著刀光消失。","tags":"斬擊 迴旋 透明 空間 扭曲 折射 高速 衝擊 動漫 spatial sweep slash refraction distortion shock anime astral 空間迴旋斬 Spatial Sweep"},"partZh":"透明折射刀面","partEn":"Refractive blade","indices":[0],"impact":false,"cycle":0.85,"usedBy":[{"id":"spatial-sweep","zh":"裂空迴斬","en":"Riftblade Sweep","index":0}],"versionId":"spatial-sweep-0"};
export const defaultOptions={"time":0.32,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
