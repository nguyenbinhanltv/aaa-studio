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
// 00GameDevs custom GLSL: Golden spatial ripple shader
// Source effect: Golden Chain Rain; version: golden-chain-rain-5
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
const spec={"id":"custom-goldenRipple","custom":true,"source":"golden-chain-runtime.js","name":"goldenRipple","english":"Golden spatial ripple shader","zh":"金色空間漣漪 Shader","purpose":"Golden spatial ripple shader","description":{"zh":"高處的金色水波向外流動，亮心遮住背景，邊緣慢慢淡成柔和金光。","en":"Golden water ripples flow outward at the aerial source. Their bright centers hide the background, while the edges soften into a golden haze."},"category":"special","adapter":"custom","core":false,"dependencies":[],"controls":[{"key":"color","label":"顏色","en":"Color","type":"color","default":"#ffd166"},{"key":"time","label":"展示時間","en":"Sample time","min":0,"max":7.5,"step":0.01,"default":1.65},{"key":"detail","label":"紋理／亮光強度","en":"Pattern / glow strength","min":0.25,"max":2,"step":0.05,"default":1}],"role":"goldenRipple","fingerprint":"264dd3e6168f3e8c1b2f62cb93ee650d3fc7b189cc315c21945c89e7036de596","preset":{"textureDensity":{"min":0.25,"max":3,"default":0.7},"crackBloom":{"min":0,"max":5,"default":0.15},"crackBloomSpread":{"min":0.25,"max":3,"default":1},"id":"golden-chain-rain","name":"金鏈驟雨","english":"Golden Chain Rain","category":"area","kind":2,"variant":15,"schools":["light"],"color":"#ffd166","seed":829647,"duration":7.5,"burst":true,"maxParticles":2454,"defaultDensity":0.5,"lifecycle":{"start":0.35,"end":1.1},"previewTime":1.65,"thumbnailTime":1.65,"quantity":{"min":1,"max":12,"default":8,"label":"每波鎖鏈數量","unit":"條","help":"每波落下的鎖鏈條數，固定連續三波；裝飾密度不會減少鎖鏈或鏈節。"},"spread":{"min":0.5,"max":2,"default":1,"label":"落點散布範圍","help":"拉開鎖鏈起點與落點的水平間距；鏈節粗細、落下高度與演出時間不變。"},"description":"金鏈連落三波，箭頭插地炸出金色碎片；地裂散出柔光，碎片沿裂縫緩緩浮起。","tags":"金鏈 鎖鏈 驟雨 聖光 金色 落擊 三波 範圍 地裂 插地 漣漪 水波 碎片 golden chain rain holy light gold cracks embedded arrows ripples fragments"},"partZh":"高處金色空間漣漪","partEn":"Golden aerial source ripples","indices":[4],"impact":false,"cycle":7.5,"usedBy":[{"id":"golden-chain-rain","zh":"金鏈驟雨","en":"Golden Chain Rain","index":4}],"versionId":"golden-chain-rain-5"};
export const defaultOptions={"color":"#ffd166","time":1.65,"detail":1};
export default async function createShaderDemo(renderer,options={}){return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},adapter,{createEffect});}
