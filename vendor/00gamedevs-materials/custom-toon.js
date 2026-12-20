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
// 00GameDevs custom GLSL: Custom toon surface shader
// Source effect: Surging Flame Tide; version: flame-surge-0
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
const spec={"id":"custom-toon","custom":true,"source":"runtime.js","name":"toon","english":"Custom toon surface shader","zh":"自訂卡通表面 Shader","purpose":"Custom toon surface shader","description":{"zh":"用幾塊清楚的顏色畫出明暗，加上花紋，讓形狀像卡通一樣展開和收起。","en":"Uses clear color patches and patterns for a cartoon shape that opens and closes."},"category":"material","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ff823e"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":3,"step":0.01,"default":0.7}],"role":"toon","fingerprint":"ab33da7606e18999ca9f3bc28c5f600fa2f7ac46b32276a1568db068bcdf906f","preset":{"id":"flame-surge","quantity":{"min":1,"max":10,"default":5,"label":"火舌數量","unit":"道","help":"獨立翻捲火舌的數量，保留煙霧與火星。"},"lifecycle":{"start":0.30000000000000004,"end":1.35},"name":"翻湧炎潮","english":"Surging Flame Tide","kind":3,"variant":4,"color":"#ff823e","duration":3,"burst":true,"description":"大片火焰像扇子一樣往上翻，邊緣散成小火星。","category":"burst","tags":"火焰 Fire 法術 魔法 火瀑噴湧 Flame surge","schools":["fire"],"maxParticles":512,"seed":302119,"previewTime":0.7,"thumbnailTime":0.7},"partZh":"主體","partEn":"Main surface","indices":[0],"impact":false,"cycle":3,"usedBy":[{"id":"flame-surge","zh":"翻湧炎潮","en":"Surging Flame Tide","index":0}],"versionId":"flame-surge-0"};
export const defaultOptions={"color":"#ff823e","time":0.7};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
