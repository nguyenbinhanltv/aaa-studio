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
// 00GameDevs custom GLSL: Sweep blade shader
// Source effect: Azure Blade Sweep; version: azure-sweep-0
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
const spec={"id":"custom-sweep","custom":true,"source":"azure-sweep-runtime.js","name":"sweep","english":"Sweep blade shader","zh":"迴旋刀光 Shader","purpose":"Sweep blade shader","description":{"zh":"彎曲藍色刀光快速展開，尾巴追上前端後消失，旁邊帶著柔光與細亮線。","en":"A curved blue slash opens quickly, with soft glow and fine lines, then closes from tail to tip."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#2878ff"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":0.85,"step":0.01,"default":0.32},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"sweep","fingerprint":"698925f4ffa1fa27f17dfa5972e8260c5678859599fe53d166c3b20fccb82e21","preset":{"id":"azure-sweep","name":"蒼刃迴斬","english":"Azure Blade Sweep","category":"area","kind":2,"variant":10,"schools":["arcane"],"color":"#2878ff","seed":829641,"duration":0.85,"burst":true,"maxParticles":12,"defaultDensity":0.5,"lifecycle":{"start":0.08,"end":0.43},"previewTime":0.32,"thumbnailTime":0.32,"description":"藍白刀光掃出接近一整圈，停留一下後，尾巴追上前端並消失。","tags":"斬擊 迴旋 刀光 劍氣 藍色 奧術 slash sweep sword blade arc azure spin arcane 蒼藍迴旋斬 Azure Sweep"},"partZh":"通透刀面","partEn":"Translucent blade","indices":[0],"impact":false,"cycle":0.85,"usedBy":[{"id":"azure-sweep","zh":"蒼刃迴斬","en":"Azure Blade Sweep","index":0}],"versionId":"azure-sweep-0"};
export const defaultOptions={"color":"#2878ff","time":0.32,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
