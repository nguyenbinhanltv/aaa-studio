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
// 00GameDevs custom GLSL: Raised magic smoke wave shader
// Source effect: Sacred Relic Descent; version: sacred-relic-descent-8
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
const spec={"id":"custom-healingSmoke","custom":true,"source":"sacred-relic-runtime.js","name":"healingSmoke","english":"Raised magic smoke wave shader","zh":"中段能量煙浪 Shader","purpose":"Raised magic smoke wave shader","description":{"zh":"白金煙浪從物件中段向外翻捲，中央留空，與地面光波一起散去。","en":"White-gold smoke rolls outward from mid-height, leaving an open center, and fades with the ground wave."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#f5cc75"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":13,"step":0.01,"default":3.85},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1},{"key":"density","label":"粒子密度","en":"Particle density","min":0.125,"max":1,"step":0.025,"default":0.5}],"role":"healingSmoke","fingerprint":"178933cbf848c6a8c46aca5fea006e744f5d121c051441a42648aef94f7c1dcb","preset":{"id":"sacred-relic-descent","name":"聖遺物・治癒降臨","english":"Sacred Relic Descent","category":"area","kind":2,"variant":18,"schools":["light"],"color":"#f5cc75","seed":829652,"duration":13,"burst":true,"maxParticles":416,"defaultDensity":0.5,"lifecycle":{"start":1.35,"end":1.65},"previewTime":3.85,"thumbnailTime":3.85,"spread":{"min":0.5,"max":1.5,"default":1,"label":"治療光波範圍","help":"一起調整貼地光波與中段煙浪的範圍，不改高度、三角錐、砸地或時間。"},"description":"多層白金法陣旋轉，三角錐砸地揚石，每兩秒推出水紋光波與中段煙浪。","tags":"聖遺物 治癒 白金 三角錐 暫代 召喚 落地 光波 魔法陣 碎石 塵浪 地裂 中段 煙浪 雙層 sacred relic healing holy triangular pyramid tetrahedron placeholder summon descent pulse debris dust cracks mid-height magic smoke ring two-layer"},"partZh":"中段能量煙浪","partEn":"Raised magic smoke wave","indices":[8],"impact":false,"cycle":13,"usedBy":[{"id":"sacred-relic-descent","zh":"聖遺物・治癒降臨","en":"Sacred Relic Descent","index":8}],"versionId":"sacred-relic-descent-8"};
export const defaultOptions={"color":"#f5cc75","time":3.85,"detail":1,"density":0.5};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
