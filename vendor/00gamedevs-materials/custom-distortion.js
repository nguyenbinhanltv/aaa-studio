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
// 00GameDevs custom GLSL: Spatial distortion shader
// Source effect: Rift-Shattering Slashes; version: dimensional-rend-0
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
const spec={"id":"custom-distortion","custom":true,"source":"utility-runtime.js","name":"distortion","english":"Spatial distortion shader","zh":"空間錯位 Shader","purpose":"Spatial distortion shader","description":{"zh":"讓背景像碎片一樣錯開，再慢慢恢復原位；煙霧和玻璃可能不會一起變形。","en":"Shifts pieces of the background before restoring them. Smoke and glass may stay unchanged."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#729dff"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":3.4,"step":0.01,"default":0.64},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"distortion","fingerprint":"760d8be833982fd6dc8a77dc9ec599f97c845e97bdd8b0602fd45b2674372e81","preset":{"id":"dimensional-rend","name":"裂空碎斬","english":"Rift-Shattering Slashes","category":"area","kind":6,"variant":1,"schools":["astral"],"color":"#729dff","seed":671423,"duration":3.4,"burst":true,"maxParticles":128,"defaultDensity":0.3,"lifecycle":{"start":0.2,"end":2.4},"previewTime":0.64,"thumbnailTime":0.64,"sizeRange":{"min":0.25,"max":4,"default":2},"panelCount":{"min":0,"max":32,"default":9},"quantity":{"min":1,"max":32,"default":18,"label":"斬痕數量","unit":"道","help":"一次施放劃出的斬痕總數；空間切片由粒子密度控制。"},"spread":{"min":0.5,"max":4,"default":2,"label":"散布範圍","help":"只改變斬痕之間的距離，不改斬痕長度、數量或演出時間。"},"description":"刀光劃過時，背景像碎玻璃一樣錯開、散開，再慢慢恢復。","tags":"斬擊 次元 空間 裂縫 連斬 星界 slash cut rift dimensional rend spatial astral 次元裂斬 Dimensional Rend"},"partZh":"空間切口","partEn":"Spatial cuts","indices":[0],"impact":false,"cycle":3.4,"usedBy":[{"id":"dimensional-rend","zh":"裂空碎斬","en":"Rift-Shattering Slashes","index":0}],"versionId":"dimensional-rend-0"};
export const defaultOptions={"color":"#729dff","time":0.64,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
