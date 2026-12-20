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
// 00GameDevs custom GLSL: Grass wind / brush shader
// Source effect: Windswept Meadow; version: painterly-grass-0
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
const spec={"id":"custom-grass","custom":true,"source":"grass-runtime.js","name":"grass","english":"Grass wind / brush shader","zh":"草葉風動／筆觸 Shader","purpose":"Grass wind / brush shader","description":{"zh":"草根留在原地，草尖隨風彎動，葉子帶著像畫筆留下的細紋。","en":"Keeps grass roots still while the tips bend in the wind, with painted-looking streaks on the leaves."},"category":"material","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#829544"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":4,"step":0.01,"default":2.2},{"key":"detail","label":"筆觸強度","en":"Brush strength","min":0.25,"max":2,"step":0.05,"default":1},{"key":"density","label":"植被密度","en":"Vegetation density","min":0.125,"max":1,"step":0.025,"default":0.75}],"role":"grass","fingerprint":"4fe5f9f7819a4ef0227558297677096b3139592331357befa5af38a80a7a0b7a","preset":{"id":"painterly-grass","name":"風拂草地","english":"Windswept Meadow","category":"environment","kind":10,"variant":0,"schools":["nature"],"color":"#829544","maxParticles":512,"defaultDensity":0.75,"seed":607319,"duration":5,"burst":false,"lifecycle":{"start":0.6,"end":0.8},"previewMode":"continuous","previewTime":2.2,"thumbnailTime":2.2,"description":"像畫筆畫出的草地，點綴白色小花，草尖和花朵會隨風輕輕擺動。","tags":"草地 草叢 白花 手繪 油畫 筆觸 植被 環境 自然 grass painterly meadow foliage flowers wind Nature 手繪草地 Painterly Grass"},"partZh":"草葉","partEn":"Grass blades","indices":[0],"impact":false,"cycle":4,"usedBy":[{"id":"painterly-grass","zh":"風拂草地","en":"Windswept Meadow","index":0}],"versionId":"painterly-grass-0"};
export const defaultOptions={"color":"#829544","time":2.2,"detail":1,"density":0.75};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
