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
// 00GameDevs custom GLSL: Golden-Bladed Lightning Arrow Shader
// Source effect: Golden-Bladed Lightning Arrow; version: electric-magic-arrow-strike-0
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
const spec={"id":"custom-electricArrow","custom":true,"source":"electric-arrow-runtime.js","name":"electricArrow","english":"Golden-Bladed Lightning Arrow Shader","zh":"金刃雷矢 Shader","purpose":"Golden-Bladed Lightning Arrow Shader","description":{"zh":"金色箭身纏著跳動閃電，打中時向外炸開，再散成小光點。","en":"A golden arrow carries jumping lightning that bursts outward on impact and fades into light."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ffd36a"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":4,"step":0.01,"default":1.15},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"electricArrow","fingerprint":"d57bc999ae414c25ba9c8123df5260cdca9191d0fea7ddef2dbc5a6797ed650c","preset":{"id":"electric-magic-arrow-strike","name":"金刃雷矢","english":"Golden-Bladed Lightning Arrow","category":"projectile","kind":0,"variant":7,"schools":["storm"],"color":"#ffd36a","seed":829646,"duration":5,"burst":false,"maxParticles":256,"defaultDensity":0.5,"lifecycle":{"start":1.2,"end":1.4},"previewTime":1.15,"thumbnailTime":1.15,"description":"金色箭身纏著閃電往前飛，打中時炸出雷光與兩道光圈。","tags":"雷光 魔箭 雷電 魔法箭 蓄力 命中 弓箭 投射物 電擊 電流 金色 electric magic arrow strike lightning charge impact projectile golden 雷光魔箭 Electric Magic Arrow Strike"},"partZh":"彈體","partEn":"Projectile body","indices":[0],"impact":false,"cycle":4,"usedBy":[{"id":"electric-magic-arrow-strike","zh":"金刃雷矢","en":"Golden-Bladed Lightning Arrow","index":0}],"versionId":"electric-magic-arrow-strike-0"};
export const defaultOptions={"color":"#ffd36a","time":1.15,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
