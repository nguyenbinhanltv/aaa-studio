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
// 00GameDevs custom GLSL: Spell indicator shader
// Source effect: Red Circle Spell Indicator; version: spell-indicator-circle-0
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
const spec={"id":"custom-spellIndicator","custom":true,"source":"spell-indicator-runtime.js","name":"spellIndicator","english":"Spell indicator shader","zh":"範圍預警 Shader","purpose":"Spell indicator shader","description":{"zh":"外框標出危險區，裡面的顏色慢慢填滿，提醒攻擊快要來了。","en":"An outline marks danger and slowly fills with color as an attack approaches."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ff303e"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":2.15,"step":0.01,"default":1},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"spellIndicator","fingerprint":"cc42a636a2ba46528f695ba854f8d960d245f68ed3431d570e4c620d39759fa3","preset":{"id":"spell-indicator-circle","name":"紅色圓形預警","english":"Red Circle Spell Indicator","category":"area","kind":2,"variant":16,"schools":["arcane"],"indicatorShape":"circle","color":"#ff303e","seed":829650,"duration":2.15,"burst":true,"maxParticles":0,"defaultDensity":0.5,"lifecycle":{"start":0,"end":0.15},"previewTime":1,"thumbnailTime":1,"sizeRange":{"min":0.25,"max":20,"default":3},"description":"紅色圓圈標出危險區，顏色慢慢填滿提醒攻擊將到，倒數結束後消失。","tags":"紅色 圓形 預警 危險 攻擊 範圍 倒數 指示器 技能 奧術 red circle spell indicator telegraph warning aoe countdown danger arcane"},"partZh":"範圍預警","partEn":"Spell indicator","indices":[0],"impact":false,"cycle":2.15,"usedBy":[{"id":"spell-indicator-circle","zh":"紅色圓形預警","en":"Red Circle Spell Indicator","index":0},{"id":"spell-indicator-sector","zh":"紅色扇形預警","en":"Red Sector Spell Indicator","index":0}],"versionId":"spell-indicator-circle-0"};
export const defaultOptions={"color":"#ff303e","time":1,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
