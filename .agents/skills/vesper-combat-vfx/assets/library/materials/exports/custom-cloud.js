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
// 00GameDevs custom GLSL: Smoke shader
// Source effect: White-Hot Fireburst; version: fire-explosion-1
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
const spec={"id":"custom-cloud","custom":true,"source":"runtime.js","name":"cloud","english":"Smoke shader","zh":"煙霧 Shader","purpose":"Smoke shader","description":{"zh":"讓煙團翻捲、變淡，邊緣慢慢散開，像煙在空氣中消失。","en":"Makes smoke roll and fade, with edges spreading out as it disappears into the air."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ff5c26"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":2.8,"step":0.01,"default":0.35},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"cloud","fingerprint":"d070fcf5e4be0b76ddf95a38b37b3928c0679b815cf2e7181c15815f79594bc5","preset":{"id":"fire-explosion","lifecycle":{"start":0.27999999999999997,"end":1.26},"name":"白熱炎爆","english":"White-Hot Fireburst","category":"burst","color":"#ff5c26","description":"火球炸開並吹出一圈煙，火焰慢慢變成煙霧，留下小火星。","tags":"火焰 爆破 命中 卡通 賽璐璐 火焰爆炸 Fire explosion","maxParticles":256,"kind":3,"variant":0,"duration":2.8,"burst":true,"seed":119431,"renderStyle":"toon","schools":["fire"]},"partZh":"煙霧","partEn":"Smoke","indices":[1],"impact":false,"cycle":2.8,"usedBy":[{"id":"fire-explosion","zh":"白熱炎爆","en":"White-Hot Fireburst","index":1}],"versionId":"fire-explosion-1"};
export const defaultOptions={"color":"#ff5c26","time":0.35,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
