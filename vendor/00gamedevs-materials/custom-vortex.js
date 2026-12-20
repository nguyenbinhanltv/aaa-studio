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
// 00GameDevs custom GLSL: Vortex surface shader
// Source effect: Leaf-Swept Vortex; version: wind-vortex-1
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
const spec={"id":"custom-vortex","custom":true,"source":"runtime.js","name":"vortex","english":"Vortex surface shader","zh":"旋風表面 Shader","purpose":"Vortex surface shader","description":{"zh":"讓一層層氣流繞圈往上捲，亮暗不同的地方讓旋風看起來更有厚度。","en":"Spirals layers of air upward, using light and dark to give the wind a fuller shape."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#a4dfd1"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":4,"step":0.01,"default":2.2}],"role":"vortex","fingerprint":"82363ce0f61bbb7baa8f74134cdad22ad8605dfd5aa80a637a05136fa8631fa4","preset":{"id":"wind-vortex","lifecycle":{"start":1.7,"end":1.4},"name":"捲葉風旋","english":"Leaf-Swept Vortex","category":"vortex","color":"#a4dfd1","description":"旋風不停往上捲，葉子穿過中央，地面的灰塵也被捲進去。","tags":"風 龍捲風 旋風 卡通 賽璐璐 風旋 Wind vortex","maxParticles":768,"kind":4,"variant":0,"duration":5,"burst":false,"seed":156179,"renderStyle":"toon","schools":["wind"]},"partZh":"旋風表面","partEn":"Vortex surface","indices":[1],"impact":false,"cycle":4,"usedBy":[{"id":"wind-vortex","zh":"捲葉風旋","en":"Leaf-Swept Vortex","index":1}],"versionId":"wind-vortex-1"};
export const defaultOptions={"color":"#a4dfd1","time":2.2};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
