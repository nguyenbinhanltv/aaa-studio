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
// 00GameDevs custom GLSL: Arcane ground cracks shader
// Source effect: Arcane Arrow Rain; version: arcane-arrow-rain-4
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
const spec={"id":"custom-arcaneCracks","custom":true,"source":"arcane-arrow-rain-runtime.js","name":"arcaneCracks","english":"Arcane ground cracks shader","zh":"奧術地裂 Shader","purpose":"Arcane ground cracks shader","description":{"zh":"落點裂出紫色能量紋，由中心向外連成一片，稍後連同柔光慢慢淡去。","en":"Energy cracks spread from each landing point, linking outward from the center before fading with their soft glow."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#9700ff"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":6.5,"step":0.01,"default":2.29},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1},{"key":"density","label":"粒子密度","en":"Particle density","min":0.125,"max":1,"step":0.025,"default":0.5}],"role":"arcaneCracks","fingerprint":"2d9a13bcd99c3910a736cc7aba5767be65cd6eca4e93191912de115575f05ecf","preset":{"id":"arcane-arrow-rain","name":"奧術箭雨","english":"Arcane Arrow Rain","category":"area","kind":2,"variant":20,"schools":["arcane"],"color":"#9700ff","seed":829662,"duration":6.5,"burst":true,"maxParticles":1024,"defaultDensity":0.5,"lifecycle":{"start":0.3,"end":1},"previewTime":2.29,"thumbnailTime":2.29,"quantity":{"min":8,"max":128,"default":64,"label":"箭雨數量","unit":"支","help":"這次落下的魔法箭總數；中心先落、外圈跟上。裝飾密度不會減少箭。"},"spread":{"min":0.5,"max":2,"default":1,"label":"落點散布範圍","help":"拉開箭雨落點的水平間距；箭的大小、落下高度與演出時間不變。"},"description":"箭雨落地後，每支箭齊亮白金四芒星，金羽飛散，紫色爆風掃過外圈。","tags":"奧術 魔法 箭雨 紫色 能量 落擊 範圍 插地 地裂 光尾 漣漪 arcane arrow rain purple magic energy arrows ground cracks trails"},"partZh":"奧術地裂","partEn":"Arcane ground cracks","indices":[3],"impact":false,"cycle":6.5,"usedBy":[{"id":"arcane-arrow-rain","zh":"奧術箭雨","en":"Arcane Arrow Rain","index":3}],"versionId":"arcane-arrow-rain-4"};
export const defaultOptions={"color":"#9700ff","time":2.29,"detail":1,"density":0.5};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
