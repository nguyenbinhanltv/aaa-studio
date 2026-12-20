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
// 00GameDevs custom GLSL: Rune / sigil shader
// Source effect: Threadwoven Beam; version: continuous-beam-5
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
const spec={"id":"custom-sigil","custom":true,"source":"runtime.js","name":"sigil","english":"Rune / sigil shader","zh":"符文／法陣 Shader","purpose":"Rune / sigil shader","description":{"zh":"畫出會發光的魔法線條與符號，亮紋沿著圖案移動。","en":"Draws glowing magic lines and symbols with light moving along the pattern."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ff6555"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":4,"step":0.01,"default":1.8},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"sigil","fingerprint":"1bdc9b53ead158976d6c2046d8671a055980395e992e43e8747d052b78ea9e40","preset":{"id":"continuous-beam","lifecycle":{"start":0.4,"end":0.6},"name":"繞絲光束","english":"Threadwoven Beam","category":"beam","color":"#ff6555","description":"細光線持續往前射，光絲繞著它轉，打中時冒出火花。","tags":"雷射 激光 武器 科幻 持續光束 Continuous beam","maxParticles":512,"kind":1,"variant":0,"duration":5,"burst":false,"seed":45935},"partZh":"符文／法陣","partEn":"Rune / sigil","indices":[5,6],"impact":false,"cycle":4,"usedBy":[{"id":"continuous-beam","zh":"繞絲光束","en":"Threadwoven Beam","index":5},{"id":"continuous-beam","zh":"繞絲光束","en":"Threadwoven Beam","index":6}],"versionId":"continuous-beam-5"};
export const defaultOptions={"color":"#ff6555","time":1.8,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
