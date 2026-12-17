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
// 00GameDevs custom GLSL: Surrounding intake smoke shader
// Source effect: Darkchain Sigil Rupture; version: darkchain-detonation-19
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
const spec={"id":"custom-groundSmoke","custom":true,"source":"darkchain-detonation-runtime.js","name":"groundSmoke","english":"Surrounding intake smoke shader","zh":"周圍聚能煙霧 Shader","purpose":"Surrounding intake smoke shader","description":{"zh":"幾股深色煙貼著地面繞彎，靠近中央後升起、縮小，像被黑球吸進去。","en":"Dark smoke curves along the ground, then rises and shrinks near the center as if drawn into a dark ball."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#8300ff"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":5.15,"step":0.01,"default":0.85},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1},{"key":"density","label":"粒子密度","en":"Particle density","min":0.125,"max":1,"step":0.025,"default":0.5}],"role":"groundSmoke","fingerprint":"22ead69582b630309d6ca82f797cbabcd90115ac577d5ccee9fc1d10f66d8e20","preset":{"id":"darkchain-detonation","name":"闇鏈崩陣","english":"Darkchain Sigil Rupture","category":"area","kind":2,"variant":14,"schools":["dark"],"color":"#8300ff","seed":829645,"duration":5.15,"burst":true,"maxParticles":384,"defaultDensity":0.5,"lifecycle":{"start":0.45,"end":1.35},"previewTime":3.3,"thumbnailTime":3.3,"description":"魔法陣把鎖鏈和煙吸向黑球，黑球縮小後炸開，震散鎖鏈並噴出紅紫閃電。","tags":"闇鏈 聚爆 黑暗 紫色 魔法陣 鎖鏈 聚集 蓄力 脈動 能量球 爆炸 darkchain detonation dark purple lightning discharge magic circle sigil chains charge pulse orb explosion 暗能 雷裂 電弧 壓力波 闇鏈聚爆 Darkchain Detonation"},"partZh":"周圍持續聚能煙霧","partEn":"Continuous surrounding intake smoke","indices":[19],"impact":false,"cycle":5.15,"usedBy":[{"id":"darkchain-detonation","zh":"闇鏈崩陣","en":"Darkchain Sigil Rupture","index":19}],"versionId":"darkchain-detonation-19"};
export const defaultOptions={"color":"#8300ff","time":0.85,"detail":1,"density":0.5};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
