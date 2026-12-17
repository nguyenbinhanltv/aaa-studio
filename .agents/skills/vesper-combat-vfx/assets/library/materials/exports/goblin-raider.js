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
// 00GameDevs — Goblin Raider / 哥布林掠奪者; three@0.187.0.
// const goblin = createGameObject(); scene.add(goblin.group);
// Switch animations: goblin.setAnimation('idle' | 'walk' | 'cackle_taunt' | 'slash_attack' | 'death' | 'demo_sequence');
// Sockets & events: goblin.onAnimationEvent((ev, spawn) => { ... }); or goblin.sockets.weaponImpact / goblin.sockets.bombThrow / goblin.sockets.taunt / goblin.getSpawnTransform().
// In your render loop: goblin.update(deltaSeconds). Or use goblin.setTime(seconds) / goblin.setQuality('high' | 'medium' | 'low').
// Units: meters; Y up; origin at base center. Call goblin.dispose() when finished.
import * as THREE from "three";
var __vfxModule = (function(exports, three) {

Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
//#region \0rolldown/runtime.js
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") {
			for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) {
					__defProp(to, key, {
						get: ((k) => from[k]).bind(null, key),
						enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
					});
				}
			}
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));

//#endregion
three = __toESM(three, 1);

//#region src/objects/goblin-raider-core.js
	const _GoblinSharedTextures = {
		noiseTex: null,
		plateTex: null,
		refCount: 0,
		acquire(THREE) {
			this.refCount++;
			if (this.noiseTex && this.plateTex) return {
				noiseTex: this.noiseTex,
				plateTex: this.plateTex
			};
			const hash2 = (x, y, p) => {
				const xm = (x % p + p) % p;
				const ym = (y % p + p) % p;
				let h = Math.imul(xm, 374761393) ^ Math.imul(ym, 668265263) ^ Math.imul(p, 1442695041);
				h = Math.imul(h ^ h >>> 13, 1274126177);
				return ((h ^ h >>> 16) >>> 0) / 4294967296;
			};
			const tileNoise = (u, v, p) => {
				const gx = u * p, gy = v * p;
				const ix = gx | 0, iy = gy | 0;
				const fx = gx - ix, fy = gy - iy;
				const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
				const a = hash2(ix, iy, p), b = hash2(ix + 1, iy, p);
				const c = hash2(ix, iy + 1, p), d = hash2(ix + 1, iy + 1, p);
				return a + (b - a) * ux + (c + (d - c) * ux - (a + (b - a) * ux)) * uy;
			};
			const tileFbm = (u, v, baseP, oct) => {
				let val = 0, amp = .5, p = baseP, norm = 0;
				for (let o = 0; o < oct; o++) {
					val += amp * tileNoise(u, v, p);
					norm += amp;
					p <<= 1;
					amp *= .5;
				}
				return val / norm;
			};
			const nSize = 128;
			const nData = /* @__PURE__ */ new Uint8Array(65536);
			for (let y = 0; y < nSize; y++) {
				const v = y / nSize;
				for (let x = 0; x < nSize; x++) {
					const u = x / nSize;
					const idx = (y * nSize + x) * 4;
					nData[idx + 0] = tileNoise(u, v, 8) * 255 | 0;
					nData[idx + 1] = tileFbm(u, v, 4, 2) * 255 | 0;
					nData[idx + 2] = tileFbm(u, v, 4, 4) * 255 | 0;
					nData[idx + 3] = tileFbm(u * 2 + .37, v * .5 + .71, 6, 3) * 255 | 0;
				}
			}
			const noiseTex = new THREE.DataTexture(nData, nSize, nSize, THREE.RGBAFormat);
			noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
			noiseTex.magFilter = THREE.LinearFilter;
			noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
			noiseTex.generateMipmaps = true;
			noiseTex.needsUpdate = true;
			const pSize = 256;
			const cells = 6;
			const jitterX = /* @__PURE__ */ new Float32Array(36);
			const jitterY = /* @__PURE__ */ new Float32Array(36);
			const cellIds = /* @__PURE__ */ new Float32Array(36);
			for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) {
				const k = cy * cells + cx;
				jitterX[k] = hash2(cx, cy, 103) * .74;
				jitterY[k] = hash2(cx + 19, cy + 43, 109) * .74;
				cellIds[k] = hash2(cx + 61, cy + 79, 137);
			}
			const pData = new Uint8Array(pSize * pSize * 4);
			for (let y = 0; y < pSize; y++) {
				const v = y / pSize;
				for (let x = 0; x < pSize; x++) {
					const u = x / pSize;
					const wx = (tileFbm(u + .13, v + .41, 4, 2) - .5) * .28;
					const wy = (tileFbm(u + .67, v + .23, 4, 2) - .5) * .28;
					let gx = u * cells + wx;
					if (gx < 0) gx += cells;
					else if (gx >= cells) gx -= cells;
					let gy = v * cells + wy;
					if (gy < 0) gy += cells;
					else if (gy >= cells) gy -= cells;
					const ix = gx | 0, iy = gy | 0;
					const fx = gx - ix, fy = gy - iy;
					let md = 8, md2 = 8;
					let mrx = 0, mry = 0, mr2x = 1, mr2y = 0;
					let bestId = 0;
					for (let dj = -1; dj <= 1; dj++) {
						let ny = iy + dj;
						if (ny < 0) ny += cells;
						else if (ny >= cells) ny -= cells;
						const rowOff = ny * cells;
						for (let di = -1; di <= 1; di++) {
							let nx = ix + di;
							if (nx < 0) nx += cells;
							else if (nx >= cells) nx -= cells;
							const k = rowOff + nx;
							const rx = di + jitterX[k] - fx;
							const ry = dj + jitterY[k] - fy;
							const d = rx * rx + ry * ry;
							if (d < md) {
								md2 = md;
								mr2x = mrx;
								mr2y = mry;
								md = d;
								mrx = rx;
								mry = ry;
								bestId = cellIds[k];
							} else if (d < md2) {
								md2 = d;
								mr2x = rx;
								mr2y = ry;
							}
						}
					}
					const dx = mr2x - mrx, dy = mr2y - mry;
					const len = Math.sqrt(dx * dx + dy * dy) || 1;
					const edgeD = ((mrx + mr2x) * .5 * dx + (mry + mr2y) * .5 * dy) / len;
					const brush = tileFbm(u * 2, v * 2, 6, 3);
					const scar = tileFbm(u * 1.5 + .31, v * 3 + .53, 4, 3);
					const idx = (y * pSize + x) * 4;
					const eNorm = edgeD / .65;
					pData[idx + 0] = eNorm <= 0 ? 0 : eNorm >= 1 ? 255 : eNorm * 255 | 0;
					pData[idx + 1] = bestId * 255 | 0;
					pData[idx + 2] = brush <= 0 ? 0 : brush >= 1 ? 255 : brush * 255 | 0;
					pData[idx + 3] = scar <= 0 ? 0 : scar >= 1 ? 255 : scar * 255 | 0;
				}
			}
			const plateTex = new THREE.DataTexture(pData, pSize, pSize, THREE.RGBAFormat);
			plateTex.wrapS = plateTex.wrapT = THREE.RepeatWrapping;
			plateTex.magFilter = THREE.LinearFilter;
			plateTex.minFilter = THREE.LinearMipmapLinearFilter;
			plateTex.generateMipmaps = true;
			plateTex.needsUpdate = true;
			this.noiseTex = noiseTex;
			this.plateTex = plateTex;
			return {
				noiseTex,
				plateTex
			};
		},
		release() {
			this.refCount = Math.max(0, this.refCount - 1);
			if (this.refCount === 0) {
				if (this.noiseTex) {
					this.noiseTex.dispose();
					this.noiseTex = null;
				}
				if (this.plateTex) {
					this.plateTex.dispose();
					this.plateTex = null;
				}
			}
		}
	};
	function createGoblinRaider$1(THREE, mergeGeometriesFn, userOptions = {}) {
		const params = Object.assign({
			skinColor: "#4c6e2f",
			armorColor: "#2d2f36",
			clothColor: "#752028",
			glowCoreColor: "#fff3b0",
			glowMidColor: "#ff6814",
			inkColor: "#100c16",
			glowIntensity: 1.35,
			emberIntensity: 1.15,
			outlineWidth: .01,
			scale: 1
		}, userOptions);
		const root = new THREE.Group();
		root.name = "GoblinRaiderRoot";
		const { noiseTex, plateTex } = _GoblinSharedTextures.acquire(THREE);
		const disposables = {
			geometries: [],
			materials: [],
			instancedMeshes: []
		};
		const trackInst = (im) => {
			disposables.instancedMeshes.push(im);
			return im;
		};
		const trackGeo = (g) => {
			disposables.geometries.push(g);
			return g;
		};
		const trackMat = (m) => {
			if (m && m.isShaderMaterial && typeof m.fragmentShader === "string" && m.uniforms) {
				m.uniforms.uLinearOutput = sharedUniforms.uLinearOutput;
				m.fragmentShader = "uniform float uLinearOutput;\n" + m.fragmentShader.replace(/(\bgl_FragColor\s*=\s*[^;]+;)/, "$1\n        if (uLinearOutput > 0.5) gl_FragColor.rgb = pow(max(gl_FragColor.rgb, vec3(0.0)), vec3(2.2));");
			}
			disposables.materials.push(m);
			return m;
		};
		const MAX_BONES = 24;
		const boneList = [];
		const boneIndexMap = /* @__PURE__ */ new Map();
		const boneMatrices = Array.from({ length: MAX_BONES }, () => new THREE.Matrix4());
		const _rootInv = new THREE.Matrix4();
		function getBoneIndex(obj) {
			let idx = boneIndexMap.get(obj);
			if (idx === void 0) {
				idx = boneList.length;
				boneList.push(obj);
				boneIndexMap.set(obj, idx);
			}
			return idx;
		}
		const batchedBodyGeos = [];
		const batchedTeethGeos = [];
		const batchedEyeGeos = [];
		const batchedSocketGeos = [];
		const batchedFlameGeos = [];
		const batchedAuraGeos = [];
		function tagBoneGeo(geo, boneIdx) {
			const count = geo.attributes.position.count;
			const arr = new Float32Array(count);
			arr.fill(boneIdx);
			geo.setAttribute("aBoneIdx", new THREE.BufferAttribute(arr, 1));
			return geo;
		}
		function stripToCoreAttrs(geo) {
			for (const k of Object.keys(geo.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") geo.deleteAttribute(k);
			return geo;
		}
		const sharedUniforms = {
			uTime: { value: 0 },
			uVfxTime: { value: 0 },
			uNoiseTex: { value: noiseTex },
			uPlateTex: { value: plateTex },
			uSkinColor: { value: new THREE.Color(params.skinColor) },
			uArmorColor: { value: new THREE.Color(params.armorColor) },
			uClothColor: { value: new THREE.Color(params.clothColor) },
			uGlowCoreColor: { value: new THREE.Color(params.glowCoreColor) },
			uGlowMidColor: { value: new THREE.Color(params.glowMidColor) },
			uInkColor: { value: new THREE.Color(params.inkColor) },
			uGlowIntensity: { value: params.glowIntensity },
			uOutlineWidth: { value: params.outlineWidth },
			uLinearOutput: { value: 0 },
			uBoneMatrices: { value: boneMatrices },
			uLifeGlow: { value: 1 },
			uImpactAge: { value: -1 },
			uImpactOrigin: { value: new THREE.Vector3(0, 0, .56) },
			uImpactRadius: { value: .92 }
		};
		const bodyArmorMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uPlateTex: sharedUniforms.uPlateTex,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uSkinColor: sharedUniforms.uSkinColor,
				uArmorColor: sharedUniforms.uArmorColor,
				uClothColor: sharedUniforms.uClothColor,
				uGlowCoreColor: sharedUniforms.uGlowCoreColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aMatId;
      attribute float aEmissive;
      attribute float aWear;
      attribute float aAo;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vViewNormal;
      varying vec2 vUv;
      varying float vMatId;
      varying float vEmissive;
      varying float vWear;
      varying float vAo;
      void main() {
        vObjPos = position;
        vObjNormal = normal;
        vUv = uv;
        vMatId = aMatId;
        vEmissive = aEmissive;
        vWear = aWear;
        vAo = aAo;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(position, 1.0));
        vViewPos = -mvPos.xyz;
        vViewNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow;
      uniform sampler2D uPlateTex, uNoiseTex;
      uniform vec3 uSkinColor, uArmorColor, uClothColor, uGlowCoreColor, uGlowMidColor, uInkColor;
      varying vec3 vViewPos, vObjPos, vObjNormal, vViewNormal;
      varying vec2 vUv;
      varying float vMatId, vEmissive, vWear, vAo;

      const vec3 KEY_DIR   = vec3(0.46, 0.76, 0.46);
      const vec3 FILL_DIR  = vec3(-0.70, 0.28, 0.65);
      const vec3 RIM_DIR   = vec3(-0.24, 0.54, -0.81);
      const vec3 UNDER_DIR = vec3(0.18, -0.84, 0.51);

      void main() {
        vec3 smoothN = normalize(vViewNormal);
        vec3 rawCross = cross(dFdx(-vViewPos), dFdy(-vViewPos));
        float rawLen = length(rawCross);
        vec3 faceN = rawLen > 1e-6 ? (rawCross / rawLen) : smoothN;
        if (dot(faceN, smoothN) < 0.0) faceN = -faceN;
        vec3 viewDir = normalize(vViewPos);

        // Triplanar sample into forged-plate & painterly brushstroke LUT
        vec3 wn = abs(normalize(vObjNormal));
        wn = wn * wn; wn = wn * wn;
        wn /= (wn.x + wn.y + wn.z + 1e-5);
        vec3 sc = vObjPos * vec3(2.45, 2.25, 2.45);
        vec4 pSample = texture2D(uPlateTex, sc.yz) * wn.x
                     + texture2D(uPlateTex, sc.xz) * wn.y
                     + texture2D(uPlateTex, sc.xy) * wn.z;
        vec4 nSample = texture2D(uNoiseTex, sc.yz * 1.40) * wn.x
                     + texture2D(uNoiseTex, sc.xz * 1.40) * wn.y
                     + texture2D(uNoiseTex, sc.xy * 1.40) * wn.z;

        float edgeDist = pSample.r * 0.65;
        float cellId = pSample.g;
        float brush = pSample.b;
        float grain = nSample.b;
        float streak = nSample.a;

        int matKind = int(floor(vMatId + 0.5));
        float life = clamp(uLifeGlow, 0.06, 2.2);
        float ao = clamp(vAo, 0.24, 1.0);
        vec3 col = vec3(0.0);

        if (matKind == 0) {
          // CHANNEL 0: Thick-Painted Dark-Fantasy Goblin Skin (earthy olive-moss + plum-teal crevices + ochre highlights + zero plastic sheen!)
          vec3 n = normalize(mix(smoothN, faceN, 0.20));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float grainTex = (brush - 0.5) * 0.28 + (grain - 0.5) * 0.18;
          float painterly = smoothstep(-0.36, 0.64, ndl + grainTex) * mix(0.42, 1.08, ao);
          float cel = ndl > 0.34 ? 1.24 : (ndl > -0.06 ? 0.94 : 0.58);
          vec3 deepShadow = mix(vec3(0.036, 0.026, 0.068), uSkinColor * vec3(0.22, 0.25, 0.32), 0.50);
          vec3 midSkin = uSkinColor * vec3(0.88, 0.92, 0.64);
          vec3 hiSkin = uSkinColor * vec3(1.34, 1.30, 0.76) + vec3(0.10, 0.08, 0.01);
          col = mix(deepShadow, midSkin, smoothstep(0.05, 0.50, painterly * cel));
          col = mix(col, hiSkin, smoothstep(0.52, 0.96, painterly * cel));
          // Rich painterly brush mottling & weathered goblin skin grain
          col *= (0.80 + 0.34 * brush) * (0.88 + 0.22 * streak);
          // Subtle warm crimson subsurface blush on nose tip, ear tips & knuckles (vWear 0.50..0.72)
          float blushMask = (1.0 - smoothstep(0.72, 0.78, vWear)) * smoothstep(0.48, 0.68, vWear);
          col = mix(col, mix(col * vec3(1.24, 0.74, 0.58), vec3(0.68, 0.24, 0.16), 0.42), blushMask * 0.72);
          float sss = smoothstep(-0.22, 0.10, ndl) * (1.0 - smoothstep(0.10, 0.38, ndl)) * ao;
          col += vec3(0.09, 0.044, 0.014) * sss * (0.65 + 0.50 * grain);
          col += mix(vec3(0.06, 0.12, 0.18), uSkinColor * 0.46, 0.48) * ndf * 0.38 * ao;
          // Tight dry matte oil-paint highlight (eliminates plastic lime toy shine!)
          float skinSpec = smoothstep(0.84, 0.97, dot(reflect(-KEY_DIR, n), viewDir)) * ao;
          col += vec3(0.18, 0.20, 0.10) * skinSpec * (0.45 + 0.55 * brush);
          // Bold dark-crimson tribal raider war-paint (vWear > 0.76)
          float paintMask = smoothstep(0.76, 0.88, vWear) * smoothstep(0.30, 0.60, brush + (grain - 0.5) * 0.26);
          vec3 warPaint = mix(vec3(0.18, 0.018, 0.025), vec3(0.82, 0.10, 0.05), clamp(painterly + 0.16, 0.0, 1.0));
          col = mix(col, warPaint, paintMask * 0.94);
          col *= mix(0.34, 1.0, ao);
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
          col += vec3(0.28, 0.38, 0.30) * fres * smoothstep(0.02, 0.78, n.y) * 0.46 * ao;
          col += uGlowMidColor * pow(max(0.0, dot(n, UNDER_DIR)), 1.9) * 0.18 * min(1.3, life) * ao;
        } else if (matKind == 1 || matKind == 7) {
          // CHANNEL 1 / 7: Authentic Forged Blackened Gunmetal Scrap-Iron (Channel 7 adds crisp zero-tri Antique Gold Border!)
          vec3 facetTilt = vec3(
            fract(cellId * 13.7) - 0.5,
            fract(cellId * 29.3) - 0.5,
            fract(cellId * 41.1) - 0.5
          ) * 0.18;
          vec3 n = normalize(mix(smoothN, faceN, 0.48) + facetTilt);
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float ramp = smoothstep(-0.34, 0.72, ndl + (brush - 0.5) * 0.22);
          float cel = ndl > 0.42 ? 1.32 : (ndl > 0.02 ? 0.88 : 0.44);
          vec3 darkIron = mix(vec3(0.022, 0.022, 0.028), uArmorColor * vec3(0.26, 0.26, 0.30), 0.50);
          vec3 midSteel = uArmorColor * vec3(0.84, 0.85, 0.90) + vec3(0.020, 0.021, 0.026);
          vec3 brightEdge = uArmorColor * vec3(1.38, 1.40, 1.46) + vec3(0.14, 0.14, 0.16);
          col = mix(darkIron, midSteel, clamp((ramp * cel - 0.14) * 0.94, 0.0, 1.0)) * (0.78 + 0.28 * cellId);
          // Subtle forged-hammer bevels & dark-inked hammered seams (ZERO periwinkle mosaic spiderwebs!)
          float bevel = smoothstep(0.028, 0.068, edgeDist) * (1.0 - smoothstep(0.068, 0.140, edgeDist));
          col += vec3(0.09, 0.10, 0.12) * bevel * smoothstep(-0.14, 0.68, ndl + 0.22);
          float edgeWear = smoothstep(0.56, 0.96, vWear) * (0.48 + 0.52 * brush);
          col = mix(col, brightEdge, edgeWear * smoothstep(-0.12, 0.68, ndl + 0.20) * 0.42);
          float spec = smoothstep(0.68, 0.88, dot(reflect(-KEY_DIR, n), viewDir));
          col += vec3(0.76, 0.78, 0.82) * spec * (0.58 + 0.36 * brush);
          col += vec3(0.07, 0.09, 0.13) * ndf * 0.46;
          float aa = max(0.011, fwidth(edgeDist) * 1.05);
          float seam = 1.0 - smoothstep(0.008 - aa, 0.032 + aa, edgeDist);
          float tightHalo = 1.0 - smoothstep(0.014, 0.048, edgeDist);
          float lavaPulse = 0.82 + 0.18 * sin(uVfxTime * 4.2 + cellId * 12.56 + vObjPos.y * 6.0);
          float lavaPocket = smoothstep(0.62, 0.90, grain * 0.60 + vWear * 0.40) * smoothstep(0.76, 0.94, vWear);
          float lavaStrength = lavaPocket * clamp(uGlowIntensity * 0.72, 0.0, 1.5) * lavaPulse * smoothstep(0.16, 0.86, life);
          vec3 coldSeam = mix(col, uInkColor * 0.28, seam * 0.88);
          vec3 magmaSeam = mix(uGlowMidColor * 1.38, uGlowCoreColor * 1.60, smoothstep(0.50, 0.95, seam * lavaPulse));
          col = mix(coldSeam, magmaSeam, seam * lavaStrength);
          col += uGlowMidColor * tightHalo * lavaStrength * 0.14;
          if (matKind == 7) {
            float uHalf = abs(fract(vUv.x * 2.0) - 0.5) * 2.0;
            float vDist = abs(vUv.y - 0.5) * 2.0;
            float edgeD = max(uHalf, vDist);
            float inGold = smoothstep(0.74, 0.80, edgeD);
            float inkLine = smoothstep(0.68, 0.73, edgeD) * (1.0 - smoothstep(0.75, 0.80, edgeD));
            if (inGold > 0.01 || inkLine > 0.01) {
              float gScroll = smoothstep(-0.26, 0.44, sin(vObjPos.x * 74.0 + vObjPos.y * 58.0 + brush * 5.0) * cos(vObjPos.z * 74.0 - vObjPos.y * 62.0 + grain * 4.5));
              float gRamp = smoothstep(-0.34, 0.68, ndl + (brush - 0.5) * 0.18 + (gScroll - 0.5) * 0.22);
              vec3 gCol = mix(vec3(0.09, 0.045, 0.018), vec3(0.56, 0.36, 0.12), smoothstep(0.04, 0.54, gRamp));
              gCol = mix(gCol, vec3(1.00, 0.84, 0.42), smoothstep(0.52, 0.94, gRamp));
              gCol = mix(vec3(0.08, 0.04, 0.02), gCol * 1.15, mix(0.46, 1.0, gScroll));
              gCol += vec3(1.0, 0.90, 0.58) * smoothstep(0.60, 0.84, dot(reflect(-KEY_DIR, n), viewDir)) * 0.72;
              col = mix(col, uInkColor * 0.45, inkLine * 0.82);
              col = mix(col, gCol, inGold);
            }
          }
          col *= mix(0.30, 1.0, ao);
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.2);
          // Strictly gate metal Fresnel by upward normal so boot soles (n.y < 0) NEVER glow cyan!
          col += vec3(0.34, 0.40, 0.48) * fres * smoothstep(0.02, 0.75, n.y) * 0.56;
          col += uGlowMidColor * pow(max(0.0, dot(n, UNDER_DIR)), 1.9) * 0.22 * min(1.4, life);
        } else if (matKind == 2) {
          // CHANNEL 2: Antique Engraved Alchemical Brass & Forged Gold Filigree
          vec3 n = normalize(mix(smoothN, faceN, 0.40));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float scrollA = sin(vObjPos.x * 74.0 + vObjPos.y * 58.0 + brush * 5.2);
          float scrollB = cos(vObjPos.z * 74.0 - vObjPos.y * 62.0 + grain * 4.8);
          float filigree = smoothstep(-0.28, 0.46, scrollA * scrollB);
          float groove = 1.0 - smoothstep(0.015, 0.052, edgeDist);
          float relief = clamp(filigree * 0.72 + (1.0 - groove) * 0.28, 0.0, 1.0);
          float ramp = smoothstep(-0.34, 0.68, ndl + (brush - 0.5) * 0.20 + (relief - 0.5) * 0.22);
          vec3 antiqueCrevice = vec3(0.088, 0.044, 0.018);
          vec3 bronzeMid = vec3(0.54, 0.35, 0.13);
          vec3 goldHi = vec3(1.00, 0.84, 0.44);
          col = mix(antiqueCrevice, bronzeMid, smoothstep(0.04, 0.54, ramp));
          col = mix(col, goldHi, smoothstep(0.52, 0.94, ramp) * (0.64 + 0.36 * vWear));
          col = mix(antiqueCrevice * 0.9, col * 1.14, mix(0.44, 1.0, relief));
          float spec = smoothstep(0.60, 0.84, dot(reflect(-KEY_DIR, n), viewDir));
          col += vec3(1.0, 0.92, 0.60) * spec * (0.55 + 0.45 * relief);
          col += vec3(0.22, 0.16, 0.08) * ndf * 0.52;
          col *= (0.86 + 0.24 * brush) * mix(0.36, 1.0, ao);
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.1);
          col += vec3(0.95, 0.74, 0.36) * fres * 0.64;
          col += uGlowMidColor * pow(max(0.0, dot(n, UNDER_DIR)), 1.9) * 0.28 * min(1.5, life);
        } else if (matKind == 3) {
          // CHANNEL 3: Stitched Raider Brown Leather (<0.62) OR Gold-Embroidered Damask Rogue Cloth (>=0.62)
          vec3 n = normalize(mix(smoothN, faceN, 0.24));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float ramp = smoothstep(-0.34, 0.70, ndl + (streak - 0.5) * 0.26);
          float isCloth = smoothstep(0.56, 0.68, vWear);
          vec3 leatherBase = mix(uInkColor * 1.1, vec3(0.19, 0.10, 0.06), 0.72);
          vec3 leatherLit = vec3(0.48, 0.27, 0.14) + vec3(0.04, 0.02, 0.01);
          float leatherCrack = 1.0 - (1.0 - smoothstep(0.012, 0.048, edgeDist)) * 0.36;
          vec3 cL = mix(leatherBase, leatherLit, ramp) * leatherCrack * (0.80 + 0.34 * mix(brush, streak, 0.5));
          vec3 clothShadow = mix(uInkColor * 0.9, uClothColor * vec3(0.24, 0.20, 0.34), 0.62);
          vec3 clothLit = uClothColor * vec3(1.36, 1.18, 1.12) * (0.84 + 0.32 * brush);
          vec3 cC = mix(clothShadow, clothLit, ramp);
          float weave = 0.5 + 0.5 * sin(vUv.x * 84.0 + vUv.y * 24.0) * sin(vUv.y * 84.0 - vUv.x * 24.0);
          cC *= (0.88 + 0.20 * weave);
          // Gold embroidered rogue border along scarf/hood/loincloth hems + scorched soot tip!
          float borderSide = (1.0 - smoothstep(0.06, 0.13, vUv.x)) + smoothstep(0.87, 0.94, vUv.x);
          float borderHem = smoothstep(0.73, 0.77, vUv.y) * (1.0 - smoothstep(0.81, 0.85, vUv.y));
          float goldFiligree = clamp(borderSide + borderHem, 0.0, 1.0) * (0.55 + 0.45 * sin(vUv.y * 56.0 + vUv.x * 42.0));
          vec3 goldTrim = mix(vec3(0.44, 0.28, 0.09), vec3(0.98, 0.80, 0.38), clamp(ramp + 0.15, 0.0, 1.0));
          cC = mix(cC, goldTrim, goldFiligree * 0.84 * smoothstep(0.72, 0.85, vWear));
          float sootHem = smoothstep(0.84, 0.98, vUv.y) * smoothstep(0.72, 0.85, vWear);
          cC = mix(cC, uInkColor * 0.70, sootHem * 0.62);
          col = mix(cL, cC, isCloth) * mix(0.36, 1.0, ao);
          col += mix(vec3(0.18, 0.10, 0.06), uClothColor * 0.42, isCloth) * ndf * 0.48;
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
          col += mix(vec3(0.28, 0.22, 0.16), uClothColor * 0.75 + vec3(0.16, 0.08, 0.08), isCloth) * fres * 0.52;
        } else if (matKind == 4) {
          // CHANNEL 4: Wet Seared-Crimson Inner Mouth Palate, Gums & Curling Tongue
          vec3 n = normalize(mix(smoothN, faceN, 0.18));
          float ndl = max(0.0, dot(n, KEY_DIR));
          float ndf = max(0.0, dot(n, FILL_DIR));
          float ridge = 0.5 + 0.5 * sin(vObjPos.z * 64.0 + abs(vObjPos.x) * 34.0 + (brush - 0.5) * 3.0);
          float lit = (0.48 + 0.60 * ndl + 0.36 * ndf) * mix(0.45, 1.0, ao);
          vec3 deepCrimson = vec3(0.18, 0.022, 0.032);
          vec3 wetFlesh = vec3(0.80, 0.12, 0.12) * (0.84 + 0.30 * brush);
          col = mix(deepCrimson, wetFlesh, smoothstep(0.18, 0.82, ridge * 0.60 + vWear * 0.45)) * lit;
          float wetSpec = pow(max(0.0001, dot(reflect(-KEY_DIR, n), viewDir)), 14.0);
          col += vec3(1.0, 0.74, 0.66) * wetSpec * 0.62;
        } else if (matKind == 5) {
          // CHANNEL 5: Wrapped Bandages/Scruffy Fur (<0.72) OR Gleaming Alchemical Goggle/Vial Glass (>=0.72)
          vec3 n = normalize(mix(smoothN, faceN, 0.24));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          if (vWear >= 0.72) {
            // Faceted gleaming emerald-teal alchemical glass lens with crisp curved highlight!
            float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 1.8);
            vec3 deepGlass = vec3(0.02, 0.14, 0.18);
            vec3 glowGlass = vec3(0.10, 0.74, 0.58);
            col = mix(deepGlass, glowGlass, clamp(0.28 + 0.56 * (1.0 - fres) + 0.20 * brush, 0.0, 1.0));
            float glassSpec = smoothstep(0.68, 0.88, dot(reflect(-KEY_DIR, n), viewDir));
            col += vec3(0.95, 1.00, 0.96) * glassSpec * 1.10;
            col += vec3(0.42, 0.96, 0.82) * fres * 0.62;
          } else {
            float strand = 0.5 + 0.5 * sin(vUv.x * 56.0 + streak * 6.5 + vObjPos.y * 34.0);
            vec3 wrapDark = vec3(0.14, 0.11, 0.09);
            vec3 wrapMid = vec3(0.46, 0.40, 0.31);
            vec3 wrapHi = vec3(0.72, 0.65, 0.52);
            vec3 baseW = mix(wrapDark, mix(wrapMid, wrapHi, smoothstep(0.25, 0.85, vWear)), smoothstep(-0.28, 0.64, ndl) * (0.48 + 0.52 * strand));
            col = baseW * mix(0.34, 1.0, ao) + vec3(0.11, 0.10, 0.09) * ndf * 0.46;
            float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
            col += vec3(0.42, 0.38, 0.32) * fres * 0.46;
          }
        } else {
          // CHANNEL 6: Weathered Trophy Bone, Mini Skulls & Claws
          vec3 n = normalize(mix(smoothN, faceN, 0.40));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float rib = 0.84 + 0.22 * sin(vUv.y * 44.0 + grain * 3.5);
          float crack = 1.0 - (1.0 - smoothstep(0.015, 0.052, edgeDist)) * 0.46;
          vec3 boneRoot = vec3(0.15, 0.10, 0.065);
          vec3 boneMid = vec3(0.60, 0.50, 0.35);
          vec3 boneTip = vec3(0.92, 0.85, 0.68);
          vec3 baseBone = mix(boneRoot, mix(boneMid, boneTip, smoothstep(0.30, 0.90, vWear)), smoothstep(0.04, 0.70, vWear + 0.14));
          vec3 shBone = mix(vec3(0.05, 0.04, 0.068), baseBone * 0.36, 0.50);
          col = mix(shBone, baseBone * 1.08, smoothstep(-0.24, 0.60, ndl + (brush - 0.5) * 0.22));
          col *= rib * crack * (0.84 + 0.26 * brush) * mix(0.16, 1.0, ao * ao);
          col += baseBone * 0.20 * ndf * ao;
          float spec = smoothstep(0.72, 0.90, dot(reflect(-KEY_DIR, n), viewDir));
          col += vec3(0.38, 0.33, 0.24) * spec * ao;
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
          col += vec3(0.48, 0.42, 0.32) * fres * 0.44 * ao;
        }

        // Blazing Molten Scimitar Runes, Fire-Bomb Core, Alchemical Vials & Pack Sight-Gauge!
        if (vEmissive > 0.02) {
          float pulse = 0.86 + 0.14 * sin(uVfxTime * 5.2 + vObjPos.y * 8.0 + cellId * 6.2831);
          float runeNoise = smoothstep(0.12, 0.84, vEmissive + (grain - 0.44) * 0.28);
          float coreHot = smoothstep(0.50, 0.95, vEmissive * (0.86 + 0.34 * grain));
          vec3 hotCol = mix(vec3(0.98, 0.18, 0.03), uGlowMidColor * 1.32, smoothstep(0.08, 0.54, vEmissive));
          vec3 glowCol = mix(hotCol, uGlowCoreColor * 1.56, coreHot);
          float gain = uGlowIntensity * pulse * clamp(life, 0.08, 2.2);
          col = mix(col, glowCol * (1.02 + 0.42 * gain), runeNoise * clamp(0.18 + 0.82 * life, 0.0, 1.0));
          col += uGlowMidColor * vEmissive * 0.38 * gain;
        }

        // Dramatic silhouette rim gated strictly by upward normal so boot soles NEVER glow blue underneath!
        float backRim = pow(max(0.0001, 1.0 - max(0.0, dot(smoothN, viewDir))), 2.5)
                      * max(0.0, dot(smoothN, RIM_DIR) + 0.40)
                      * smoothstep(0.02, 0.64, smoothN.y);
        col += vec3(0.28, 0.36, 0.46) * backRim * 0.46 * mix(0.45, 1.0, ao);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const outlineMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uOutlineWidth: sharedUniforms.uOutlineWidth,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aOutlineScale;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      uniform float uOutlineWidth;
      void main() {
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec3 skinnedPos = (bMat * vec4(position, 1.0)).xyz;
        vec3 skinnedN = normalize(mat3(bMat) * normal);
        vec3 extruded = skinnedPos + skinnedN * (uOutlineWidth * aOutlineScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor, 1.0);
      }
    `,
			side: THREE.BackSide
		}));
		const teethMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute float aTuskGrad;
      uniform mat4 uBoneMatrices[24];
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying float vGrad;
      void main() {
        vGrad = aTuskGrad;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(position, 1.0));
        vViewNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor, uGlowMidColor;
      uniform float uLifeGlow;
      varying vec3 vViewNormal, vViewDir;
      varying float vGrad;
      void main() {
        vec3 n = normalize(vViewNormal);
        vec3 lightDir = normalize(vec3(0.44, 0.76, 0.47));
        float ndl = dot(n, lightDir);
        vec3 baseRoot = vec3(0.36, 0.28, 0.16);
        vec3 midIvory = vec3(0.84, 0.76, 0.54);
        vec3 ivoryTip = vec3(0.98, 0.96, 0.86);
        vec3 ivory = mix(baseRoot, mix(midIvory, ivoryTip, smoothstep(0.26, 0.86, vGrad)), smoothstep(0.02, 0.42, vGrad));
        vec3 shaded = mix(mix(uInkColor * 1.3, ivory * 0.48, 0.58), ivory * 1.12, smoothstep(-0.24, 0.56, ndl));
        float spec = smoothstep(0.72, 0.90, dot(reflect(-lightDir, n), normalize(vViewDir)));
        shaded += vec3(0.45, 0.40, 0.30) * spec;
        float rim = pow(max(0.0001, 1.0 - max(0.0, dot(n, normalize(vViewDir)))), 2.3);
        shaded += mix(vec3(0.55, 0.50, 0.38), uGlowMidColor, 0.25) * rim * 0.45 * clamp(uLifeGlow, 0.15, 1.6);
        gl_FragColor = vec4(shaded, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uGlowCoreColor: sharedUniforms.uGlowCoreColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec3 aEyeLocal;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      varying vec3 vEyeLocal;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vEyeLocal = aEyeLocal;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(position, 1.0));
        vViewNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow;
      uniform vec3 uGlowCoreColor, uGlowMidColor, uInkColor;
      varying vec3 vEyeLocal, vViewNormal, vViewDir;
      void main() {
        vec3 p = normalize(vEyeLocal);
        float front = smoothstep(-0.10, 0.30, p.z);
        float radial = length(vec2(p.x * 1.02, p.y * 1.32));
        float slit = (1.0 - smoothstep(0.11, 0.19, length(vec2(p.x * 2.55, p.y * 0.68)))) * front;
        float browHood = 1.0 - smoothstep(0.18, 0.64, p.y) * 0.78;
        float lowerRim = 1.0 - smoothstep(-0.80, -0.36, -p.y) * 0.40;
        float rimOcc = 1.0 - smoothstep(0.52, 0.94, radial) * 0.58;
        float pulse = 0.92 + 0.08 * sin(uVfxTime * 6.2);
        float life = clamp(uLifeGlow, 0.06, 2.0);
        float gain = (0.86 + 0.42 * uGlowIntensity) * pulse * mix(0.14, 1.26, clamp(life, 0.0, 1.0));
        vec3 iris = mix(uGlowCoreColor * 1.60, uGlowMidColor * 1.36, smoothstep(0.16, 0.58, radial));
        iris = mix(iris, vec3(0.68, 0.08, 0.02), smoothstep(0.56, 0.90, radial));
        vec3 col = mix(iris * browHood * lowerRim * rimOcc * gain, uInkColor * 0.28, slit * 0.98);
        float glint = smoothstep(0.82, 0.94, dot(normalize(vViewNormal), normalize(vec3(0.32, 0.72, 0.61))));
        col += vec3(1.0, 0.98, 0.92) * glint * 0.78 * clamp(life, 0.1, 1.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeSocketMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      void main() {
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(position, 1.0));
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor;
      void main() {
        gl_FragColor = vec4(uInkColor * 0.42, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const flameMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uGlowCoreColor: sharedUniforms.uGlowCoreColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute vec3 aFlameMeta; // x: phase, y: swayAmp, z: kind (0=pyro flame, 1=eye-streak)
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vPhase, vKind, vLife;
      void main() {
        vUv = uv;
        vPhase = aFlameMeta.x;
        vKind = aFlameMeta.z;
        float life = smoothstep(0.14, 0.72, uLifeGlow);
        vLife = life;
        vec3 p = position;
        float h = uv.y;
        float t = uVfxTime * (vKind > 0.5 ? 10.2 : 7.2) + vPhase;
        float sway = aFlameMeta.y * h * h;
        p.x += sin(t + h * 4.8) * sway;
        p.z += cos(t * 0.86 + h * 4.2 + vPhase) * sway * 0.82;
        p.y += sin(t * 1.50 + vPhase) * sway * 0.28;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(p, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow;
      uniform sampler2D uNoiseTex;
      uniform vec3 uGlowCoreColor, uGlowMidColor, uInkColor;
      varying vec2 vUv;
      varying float vPhase, vKind, vLife;
      void main() {
        if (vLife < 0.02) discard;
        float speed = vKind > 0.5 ? 2.8 : 1.95;
        vec2 nuv = vec2(vUv.x * 1.4 + sin(vPhase) * 0.37, vUv.y * 1.15 - uVfxTime * speed);
        float n1 = texture2D(uNoiseTex, nuv).b;
        float n2 = texture2D(uNoiseTex, nuv * 2.1 + vec2(0.31, -uVfxTime * 0.9)).g;
        float turb = n1 * 0.65 + n2 * 0.35;
        float xDist = abs(vUv.x * 2.0 - 1.0);
        float taper = mix(0.92, 0.04, pow(vUv.y, 1.18));
        float shape = (taper - xDist) + (turb - 0.45) * 0.48 * smoothstep(0.05, 0.75, vUv.y);
        float alpha = smoothstep(0.0, 0.16, shape) * (1.0 - smoothstep(0.74, 1.0, vUv.y)) * smoothstep(0.0, 0.10, vUv.y);
        alpha *= vLife * clamp(0.45 + 0.55 * uGlowIntensity, 0.0, 1.35);
        if (alpha < 0.04) discard;
        float hot = clamp((1.0 - vUv.y * 0.82) * 0.72 + (1.0 - xDist) * 0.38 + (turb - 0.5) * 0.25, 0.0, 1.0);
        vec3 deepRed = vec3(0.68, 0.06, 0.02);
        vec3 midFire = uGlowMidColor * 1.34;
        vec3 coreFire = uGlowCoreColor * 1.62;
        vec3 col = mix(deepRed, midFire, smoothstep(0.18, 0.58, hot));
        col = mix(col, coreFire, smoothstep(0.56, 0.88, hot));
        float edgeRim = 1.0 - smoothstep(0.02, 0.22, shape);
        col = mix(col, mix(uInkColor, vec3(0.45, 0.03, 0.01), 0.55), edgeRim * 0.52 * (1.0 - vKind * 0.7));
        gl_FragColor = vec4(col * clamp(0.75 + 0.35 * uGlowIntensity, 0.4, 1.8), clamp(alpha * 0.94, 0.0, 1.0));
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const weaponAuraMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uGlowCoreColor: sharedUniforms.uGlowCoreColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute float aAuraEdge;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vEdge, vLife;
      void main() {
        vUv = uv;
        vEdge = aAuraEdge;
        vLife = smoothstep(0.16, 0.78, uLifeGlow);
        vec3 p = position;
        float w = sin(uVfxTime * 9.0 + position.y * 12.0) * 0.009 * aAuraEdge;
        p.x += w;
        p.z += cos(uVfxTime * 7.8 + position.y * 10.0) * 0.011 * aAuraEdge;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(p, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow;
      uniform sampler2D uNoiseTex;
      uniform vec3 uGlowCoreColor, uGlowMidColor;
      varying vec2 vUv;
      varying float vEdge, vLife;
      void main() {
        if (vLife < 0.02 || vEdge < 0.02) discard;
        float n = texture2D(uNoiseTex, vec2(vUv.x * 2.2, vUv.y * 2.0 - uVfxTime * 2.4)).b;
        float n2 = texture2D(uNoiseTex, vec2(vUv.x * 3.8 + 0.4, vUv.y * 3.1 - uVfxTime * 3.4)).g;
        float flicker = 0.65 + 0.55 * (n * 0.6 + n2 * 0.4);
        float a = vEdge * flicker * vLife * clamp(uGlowIntensity * 0.28, 0.0, 0.52);
        if (a < 0.02) discard;
        vec3 col = mix(uGlowMidColor * 1.18, uGlowCoreColor * 1.42, smoothstep(0.45, 0.92, vEdge * flicker));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.48));
      }
    `,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const _vUp = new THREE.Vector3(0, 1, 0);
		const _vFwd = new THREE.Vector3(0, 0, 1);
		const _pVec = new THREE.Vector3();
		const _qTmp = new THREE.Quaternion();
		const _mTmp = new THREE.Matrix4();
		const _sTmp = new THREE.Vector3();
		function sampleArr(arr, t) {
			if (typeof arr === "number") return arr;
			const f = Math.max(0, Math.min(1, t)) * (arr.length - 1);
			const i0 = Math.floor(f);
			const i1 = Math.min(arr.length - 1, i0 + 1);
			const u = f - i0;
			return arr[i0] + (arr[i1] - arr[i0]) * u;
		}
		function applyBodyAttrs(geo, matId, emissive, wear, outlineScale, ao = 1) {
			const count = geo.attributes.position.count;
			const mArr = new Float32Array(count);
			const eArr = new Float32Array(count);
			const wArr = new Float32Array(count);
			const aArr = new Float32Array(count);
			const oArr = new Float32Array(count);
			mArr.fill(matId);
			eArr.fill(emissive);
			wArr.fill(wear);
			aArr.fill(ao);
			oArr.fill(outlineScale);
			geo.setAttribute("aMatId", new THREE.BufferAttribute(mArr, 1));
			geo.setAttribute("aEmissive", new THREE.BufferAttribute(eArr, 1));
			geo.setAttribute("aWear", new THREE.BufferAttribute(wArr, 1));
			geo.setAttribute("aAo", new THREE.BufferAttribute(aArr, 1));
			geo.setAttribute("aOutlineScale", new THREE.BufferAttribute(oArr, 1));
			return geo;
		}
		function createSculptedLoft(points, rxArr, ryArr, radSegs = 6, opts = {}) {
			const { matId = 0, emissive = 0, wear = .25, ao = .96, outlineScale = .85, profile = "round", capStart = true, capEnd = true, refAxis = null } = opts;
			const maxR = Array.isArray(rxArr) ? Math.max(...rxArr) : rxArr;
			const effRad = Math.min(radSegs, maxR >= .075 ? 8 : maxR >= .032 ? 6 : 5);
			const curve = new THREE.CatmullRomCurve3(points);
			const totalRings = Math.max(1, points.length - 1);
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			const frames = [];
			let prevT = new THREE.Vector3();
			let prevN = new THREE.Vector3();
			for (let i = 0; i <= totalRings; i++) {
				const t = i / totalRings;
				const pos = curve.getPoint(t);
				const tan = curve.getTangent(t).normalize();
				let norm;
				if (i === 0) {
					const ref = refAxis ? refAxis.clone().normalize() : Math.abs(tan.dot(_vFwd)) > .9 ? _vUp : _vFwd;
					const side = new THREE.Vector3().crossVectors(tan, ref);
					if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
					side.normalize();
					norm = new THREE.Vector3().crossVectors(side, tan).normalize();
				} else {
					_qTmp.setFromUnitVectors(prevT, tan);
					norm = prevN.clone().applyQuaternion(_qTmp).normalize();
				}
				const binorm = new THREE.Vector3().crossVectors(tan, norm).normalize();
				frames.push({
					pos,
					tan,
					norm,
					binorm,
					t
				});
				prevT.copy(tan);
				prevN.copy(norm);
			}
			const pushVert = (x, y, z, u, v, m, e, w, aVal, o) => {
				positions.push(x, y, z);
				uvs.push(u, v);
				matIds.push(m);
				emissives.push(e);
				wears.push(w);
				aos.push(aVal);
				outScales.push(o);
			};
			for (let i = 0; i <= totalRings; i++) {
				const fr = frames[i];
				const rx = sampleArr(rxArr, fr.t);
				const ry = sampleArr(ryArr, fr.t);
				const em = sampleArr(emissive, fr.t);
				const wr = sampleArr(wear, fr.t);
				const aoT = sampleArr(ao, fr.t);
				const os = sampleArr(outlineScale, fr.t);
				for (let j = 0; j <= effRad; j++) {
					const u = j / effRad;
					const a = u * Math.PI * 2;
					let ca = Math.cos(a);
					let sa = Math.sin(a);
					let localAo = aoT;
					if (profile === "muscular") {
						const lobe = 1 + .08 * Math.cos(2 * a) + .05 * Math.cos(3 * a);
						ca *= lobe;
						sa *= 1 + .06 * Math.sin(2 * a);
						localAo *= .88 + .12 * Math.max(0, lobe - .92);
					} else if (profile === "plate") {
						const p = .68;
						ca = Math.sign(ca) * Math.pow(Math.abs(ca), p);
						sa = Math.sign(sa) * Math.pow(Math.abs(sa), p);
					} else if (profile === "fluted") {
						const flute = 1 + .08 * Math.cos(6 * a);
						ca *= flute;
						sa *= flute;
					} else if (profile === "hex") {
						const r = 1 / Math.max(.84, Math.cos(a % (Math.PI / 3) - Math.PI / 6));
						ca *= Math.min(1.12, r * .94);
						sa *= Math.min(1.12, r * .94);
					} else if (profile === "boot") {
						if (ca < 0) ca = Math.max(-.5, ca * .52);
						sa *= 1.06;
					} else if (profile === "blade") sa *= ca > 0 ? Math.max(.08, 1 - ca * .92) : 1.05;
					pushVert(fr.pos.x + fr.norm.x * (ca * ry) + fr.binorm.x * (sa * rx), fr.pos.y + fr.norm.y * (ca * ry) + fr.binorm.y * (sa * rx), fr.pos.z + fr.norm.z * (ca * ry) + fr.binorm.z * (sa * rx), u, fr.t, matId, em, wr, localAo, os);
				}
			}
			const stride = effRad + 1;
			for (let i = 0; i < totalRings; i++) for (let j = 0; j < effRad; j++) {
				const a = i * stride + j;
				const b = (i + 1) * stride + j;
				const c = (i + 1) * stride + (j + 1);
				const d = i * stride + (j + 1);
				indices.push(a, d, b, b, d, c);
			}
			if (capStart) {
				const f0 = frames[0];
				const cIdx = positions.length / 3;
				pushVert(f0.pos.x, f0.pos.y, f0.pos.z, .5, 0, matId, sampleArr(emissive, 0), sampleArr(wear, 0), sampleArr(ao, 0), sampleArr(outlineScale, 0));
				for (let j = 0; j < effRad; j++) indices.push(cIdx, j, j + 1);
			}
			if (capEnd) {
				const f1 = frames[totalRings];
				const cIdx = positions.length / 3;
				const base = totalRings * stride;
				pushVert(f1.pos.x, f1.pos.y, f1.pos.z, .5, 1, matId, sampleArr(emissive, 1), sampleArr(wear, 1), sampleArr(ao, 1), sampleArr(outlineScale, 1));
				for (let j = 0; j < effRad; j++) indices.push(cIdx, base + j + 1, base + j);
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMatId", new THREE.Float32BufferAttribute(matIds, 1));
			geo.setAttribute("aEmissive", new THREE.Float32BufferAttribute(emissives, 1));
			geo.setAttribute("aWear", new THREE.Float32BufferAttribute(wears, 1));
			geo.setAttribute("aAo", new THREE.Float32BufferAttribute(aos, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outScales, 1));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		function createBeveledArmorPlate(width, height, depth, opts = {}) {
			const { matId = 1, emissive = 0, wear = .55, ao = .96, outlineScale = .85, taperTop = 1, taperBottom = .88, archZ = .03, centerRidge = 0, goldBorder = true } = opts;
			const segX = Math.abs(archZ) > .08 ? 3 : 2;
			const ySteps = [
				{
					y: -height * .5,
					s: taperBottom * .82,
					d: .44
				},
				{
					y: 0,
					s: (taperBottom + taperTop) * .55,
					d: 1.12
				},
				{
					y: height * .5,
					s: taperTop * .84,
					d: .44
				}
			];
			const effMat = matId === 1 && emissive === 0 && goldBorder ? 7 : matId;
			const effOutline = matId === 2 && outlineScale <= .56 ? 0 : outlineScale;
			const rings = [];
			for (let iy = 0; iy < ySteps.length; iy++) {
				const ys = ySteps[iy];
				const hw = width * .5 * ys.s;
				const hd = depth * .5 * ys.d;
				const ring = [];
				for (let ix = 0; ix <= segX; ix++) {
					const u = ix / segX * 2 - 1;
					const arch = (1 - u * u) * archZ + Math.max(0, 1 - Math.abs(u) * 2.2) * centerRidge;
					ring.push(new THREE.Vector3(u * hw, ys.y, arch + hd * (1 - .22 * u * u)));
				}
				for (let ix = segX - 1; ix >= 1; ix--) {
					const u = ix / segX * 2 - 1;
					const arch = (1 - u * u) * archZ;
					ring.push(new THREE.Vector3(u * hw, ys.y, arch - hd * (1 - .22 * u * u)));
				}
				rings.push(ring);
			}
			const rLen = rings[0].length;
			const positions = [], uvs = [], wears = [], aos = [], indices = [];
			for (let iy = 0; iy < rings.length; iy++) {
				const v = iy / (rings.length - 1);
				const isEdgeY = iy === 0 || iy === rings.length - 1;
				for (let j = 0; j <= rLen; j++) {
					const p = rings[iy][j % rLen];
					const isEdgeX = j === 0 || j === segX || j === rLen;
					positions.push(p.x, p.y, p.z);
					uvs.push(j / rLen, v);
					wears.push(isEdgeY || isEdgeX ? Math.min(1, wear + .28) : wear);
					aos.push(isEdgeY ? ao * .85 : ao);
				}
			}
			const stride = rLen + 1;
			for (let iy = 0; iy < rings.length - 1; iy++) for (let j = 0; j < rLen; j++) {
				const a = iy * stride + j;
				const b = (iy + 1) * stride + j;
				const c = (iy + 1) * stride + (j + 1);
				const d = iy * stride + (j + 1);
				indices.push(a, d, b, b, d, c);
			}
			const botCenter = positions.length / 3;
			positions.push(0, ySteps[0].y, archZ * .5);
			uvs.push(.5, 0);
			wears.push(wear);
			aos.push(ao * .82);
			for (let j = 0; j < rLen; j++) indices.push(botCenter, j, j + 1);
			const topCenter = positions.length / 3;
			const topBase = (rings.length - 1) * stride;
			positions.push(0, ySteps[ySteps.length - 1].y, archZ * .5);
			uvs.push(.5, 1);
			wears.push(wear);
			aos.push(ao * .88);
			for (let j = 0; j < rLen; j++) indices.push(topCenter, topBase + j + 1, topBase + j);
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			applyBodyAttrs(geo, effMat, emissive, wear, effOutline, ao);
			geo.setAttribute("aWear", new THREE.Float32BufferAttribute(wears, 1));
			geo.setAttribute("aAo", new THREE.Float32BufferAttribute(aos, 1));
			return geo;
		}
		function createSculptedSkullGeo(scale = .085, opts = {}) {
			const { matId = 6, wear = .62, outlineScale = .48, glowingEyes = true } = opts;
			const thetas = [
				0,
				.38,
				.82,
				1.55,
				2.38,
				Math.PI,
				-2.38 + Math.PI * 2,
				-1.55 + Math.PI * 2,
				-.82 + Math.PI * 2,
				-.38 + Math.PI * 2,
				Math.PI * 2
			];
			const phis = [
				0,
				.64,
				1.32,
				1.88,
				2.48,
				Math.PI
			];
			const segU = thetas.length - 1;
			const segV = phis.length - 1;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			for (let iv = 0; iv <= segV; iv++) {
				const v = iv / segV;
				const phi = phis[iv];
				const sp = Math.sin(phi), cp = Math.cos(phi);
				for (let iu = 0; iu <= segU; iu++) {
					const u = iu / segU;
					const theta = thetas[iu];
					const st = Math.sin(theta), ct = Math.cos(theta);
					let x = sp * st * .86;
					let y = cp * 1.06;
					let z = sp * ct * .94;
					let aoVal = .94;
					let emVal = 0;
					if (y < -.1) {
						const jw = Math.min(1, (-y - .1) / .82);
						x *= 1 - .44 * jw;
						z *= 1 - .12 * jw;
					}
					if (ct > .1) {
						const brow = Math.exp(-Math.pow((y - (.28 + Math.abs(x) * .18)) / .18, 2)) * Math.exp(-Math.pow(x / .78, 2)) * ct;
						z += .24 * brow;
						for (const s of [-1, 1]) {
							const dEye = Math.hypot((x - s * .32) / .24, (y - .04) / .22);
							const pit = Math.exp(-dEye * dEye * 2) * Math.max(0, ct - .2);
							z -= .4 * pit;
							aoVal *= 1 - .86 * pit;
							if (glowingEyes && dEye < .88 && ct > .48) emVal = Math.max(emVal, (1 - dEye / .88) * 1);
						}
						const dNose = Math.hypot(x / .18, (y + .24) / .22);
						const nPit = Math.exp(-dNose * dNose * 2.2) * Math.max(0, ct - .35);
						z -= .32 * nPit;
						aoVal *= 1 - .8 * nPit;
					}
					positions.push(x * scale, y * scale, z * scale);
					uvs.push(u, v);
					matIds.push(matId);
					emissives.push(emVal);
					wears.push(wear + .18 * Math.max(0, cp));
					aos.push(aoVal);
					outScales.push(emVal > .2 ? 0 : outlineScale);
				}
			}
			const stride = segU + 1;
			for (let iv = 0; iv < segV; iv++) for (let iu = 0; iu < segU; iu++) {
				const a = iv * stride + iu;
				const b = (iv + 1) * stride + iu;
				const c = (iv + 1) * stride + (iu + 1);
				const d = iv * stride + (iu + 1);
				indices.push(a, b, d, b, c, d);
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMatId", new THREE.Float32BufferAttribute(matIds, 1));
			geo.setAttribute("aEmissive", new THREE.Float32BufferAttribute(emissives, 1));
			geo.setAttribute("aWear", new THREE.Float32BufferAttribute(wears, 1));
			geo.setAttribute("aAo", new THREE.Float32BufferAttribute(aos, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outScales, 1));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		function addRivet(pos, radius, bone, matId = 2) {
			const g = stripToCoreAttrs(new THREE.SphereGeometry(radius, 4, 2));
			transformGeo(g, pos, [
				0,
				0,
				0
			], [
				1,
				1,
				.72
			]);
			applyBodyAttrs(g, matId, 0, .88, 0, .95);
			addBodyGeo(g, bone);
		}
		function addChainArc(p0, p1, sagVec, linkR, bone, matId = 2) {
			const effLinks = 3;
			const pts = [];
			for (let i = 0; i <= effLinks; i++) {
				const t = i / effLinks;
				const sag = 4 * t * (1 - t);
				pts.push(new THREE.Vector3(p0.x + (p1.x - p0.x) * t + sagVec.x * sag, p0.y + (p1.y - p0.y) * t + sagVec.y * sag, p0.z + (p1.z - p0.z) * t + sagVec.z * sag));
			}
			for (let i = 0; i < effLinks; i++) {
				const a = pts[i], b = pts[i + 1];
				const mid = a.clone().add(b).multiplyScalar(.5);
				const dir = b.clone().sub(a);
				const len = dir.length();
				if (len < 1e-4) continue;
				dir.divideScalar(len);
				const linkGeo = stripToCoreAttrs(new THREE.TorusGeometry(len * .42, linkR, 3, 3));
				const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
				const twist = new THREE.Quaternion().setFromAxisAngle(dir, i % 2 * Math.PI * .5);
				q.premultiply(twist);
				_mTmp.compose(mid, q, _sTmp.set(1.25, .72, 1));
				linkGeo.applyMatrix4(_mTmp);
				applyBodyAttrs(linkGeo, matId, 0, .82, 0, .9);
				addBodyGeo(linkGeo, bone);
			}
		}
		function createTatteredBannerGeo(widthTop, widthBot, length, thickness, opts = {}) {
			const { matId = 3, wear = .88, ao = .92, outlineScale = .72, archZ = .025, curveZ = .04, notchDepth = .09, notchPhase = 0 } = opts;
			const segX = 4, segY = 2;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			const buildFace = (frontSign) => {
				const baseV = positions.length / 3;
				for (let iy = 0; iy <= segY; iy++) {
					const v = iy / segY;
					const w = widthTop + (widthBot - widthTop) * v;
					for (let ix = 0; ix <= segX; ix++) {
						const u = ix / segX;
						const xNorm = u * 2 - 1;
						const saw = ix % 2 === 1 ? 1 : .16 * Math.sin(ix * 2.3 + notchPhase);
						const notch = Math.pow(v, 1.8) * notchDepth * saw;
						const y = -(v * length - notch);
						const z = (1 - xNorm * xNorm) * archZ + Math.sin(v * Math.PI) * curveZ + Math.sin(xNorm * Math.PI * 2 + v * 2.5) * .012 * v + frontSign * thickness * .5 * (1 - .4 * v);
						positions.push(xNorm * w * .5, y, z);
						uvs.push(u, v);
						matIds.push(matId);
						emissives.push(0);
						wears.push(wear);
						aos.push(ao * (1 - .16 * v));
						outScales.push(frontSign > 0 ? outlineScale : 0);
					}
				}
				const stride = 5;
				for (let iy = 0; iy < segY; iy++) for (let ix = 0; ix < segX; ix++) {
					const a = baseV + iy * stride + ix;
					const b = baseV + (iy + 1) * stride + ix;
					const c = baseV + (iy + 1) * stride + (ix + 1);
					const d = baseV + iy * stride + (ix + 1);
					if (frontSign > 0) indices.push(a, b, d, b, c, d);
					else indices.push(a, d, b, b, d, c);
				}
			};
			buildFace(1);
			buildFace(-1);
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMatId", new THREE.Float32BufferAttribute(matIds, 1));
			geo.setAttribute("aEmissive", new THREE.Float32BufferAttribute(emissives, 1));
			geo.setAttribute("aWear", new THREE.Float32BufferAttribute(wears, 1));
			geo.setAttribute("aAo", new THREE.Float32BufferAttribute(aos, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outScales, 1));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		function createRootedSpikeGeo(anchorPos, outDir, curveDir, height, baseR, curveAmt, embedFrac = .28, asTooth = false, opts = {}) {
			const effRad = 4;
			const effSegs = 2;
			const dir = outDir.clone().normalize();
			const cDir = curveDir ? curveDir.clone().normalize() : new THREE.Vector3(0, 0, 1);
			const embed = height * Math.max(.18, embedFrac);
			const basePt = anchorPos.clone().addScaledVector(dir, -embed);
			const spinePts = [];
			const radii = [];
			for (let i = 0; i <= effSegs; i++) {
				const u = i / effSegs;
				const along = u * height;
				const bend = curveAmt * u * u;
				spinePts.push(basePt.clone().addScaledVector(dir, along).addScaledVector(cDir, bend));
				radii.push(baseR * Math.pow(Math.max(.015, 1 - u * .95), .72));
			}
			if (asTooth) {
				const curve = new THREE.CatmullRomCurve3(spinePts);
				const positions = [], uvs = [], grads = [], indices = [];
				let prevT = new THREE.Vector3();
				let prevN = new THREE.Vector3();
				for (let i = 0; i <= effSegs; i++) {
					const t = i / effSegs;
					const pos = curve.getPoint(t);
					const tan = curve.getTangent(t).normalize();
					let norm;
					if (i === 0) {
						const ref = Math.abs(tan.dot(_vFwd)) > .88 ? _vUp : _vFwd;
						const side = new THREE.Vector3().crossVectors(tan, ref).normalize();
						norm = new THREE.Vector3().crossVectors(side, tan).normalize();
					} else {
						_qTmp.setFromUnitVectors(prevT, tan);
						norm = prevN.clone().applyQuaternion(_qTmp).normalize();
					}
					const binorm = new THREE.Vector3().crossVectors(tan, norm).normalize();
					prevT.copy(tan);
					prevN.copy(norm);
					const r = radii[i];
					for (let j = 0; j <= effRad; j++) {
						const a = j / effRad * Math.PI * 2;
						const ca = Math.cos(a), sa = Math.sin(a);
						positions.push(pos.x + (norm.x * ca + binorm.x * sa) * r, pos.y + (norm.y * ca + binorm.y * sa) * r, pos.z + (norm.z * ca + binorm.z * sa) * r);
						uvs.push(j / effRad, t);
						grads.push(t);
					}
				}
				const stride = 5;
				for (let i = 0; i < effSegs; i++) for (let j = 0; j < effRad; j++) {
					const a = i * stride + j;
					const b = (i + 1) * stride + j;
					const c = (i + 1) * stride + (j + 1);
					const d = i * stride + (j + 1);
					indices.push(a, d, b, b, d, c);
				}
				const baseC = positions.length / 3;
				positions.push(spinePts[0].x, spinePts[0].y, spinePts[0].z);
				uvs.push(.5, 0);
				grads.push(0);
				for (let j = 0; j < effRad; j++) indices.push(baseC, j, j + 1);
				const tipC = positions.length / 3;
				const tipB = 10;
				positions.push(spinePts[effSegs].x, spinePts[effSegs].y, spinePts[effSegs].z);
				uvs.push(.5, 1);
				grads.push(1);
				for (let j = 0; j < effRad; j++) indices.push(tipC, tipB + j + 1, tipB + j);
				const geo = new THREE.BufferGeometry();
				geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
				geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
				geo.setAttribute("aTuskGrad", new THREE.Float32BufferAttribute(grads, 1));
				geo.setIndex(indices);
				geo.computeVertexNormals();
				return geo;
			}
			return createSculptedLoft(spinePts, radii, radii, effRad, {
				matId: opts.matId ?? 1,
				emissive: opts.emissive ?? 0,
				wear: opts.wear ?? .68,
				ao: opts.ao ?? .94,
				outlineScale: opts.outlineScale ?? .65,
				profile: opts.profile ?? "hex"
			});
		}
		function transformGeo(geo, pos, rot, scl) {
			_mTmp.compose(_pVec.set(pos[0], pos[1], pos[2]), _qTmp.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])), _sTmp.set(scl ? scl[0] : 1, scl ? scl[1] : 1, scl ? scl[2] : 1));
			geo.applyMatrix4(_mTmp);
			return geo;
		}
		function addBodyGeo(geo, bone) {
			tagBoneGeo(geo, getBoneIndex(bone));
			batchedBodyGeos.push(geo);
		}
		function addTeethGeo(geo, bone) {
			tagBoneGeo(geo, getBoneIndex(bone));
			batchedTeethGeos.push(geo);
		}
		function addFlamePlume(basePos, dirVec, width, height, swayAmp, phase, kind, bone, crossed = true) {
			const dir = dirVec.clone().normalize();
			const ref = Math.abs(dir.dot(_vFwd)) > .88 ? _vUp : _vFwd;
			const sideA = new THREE.Vector3().crossVectors(dir, ref).normalize();
			const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize();
			const planes = crossed ? [sideA, sideB] : [sideA];
			const segY = 5, segX = 2;
			const positions = [], uvs = [], metas = [], indices = [];
			for (let pIdx = 0; pIdx < planes.length; pIdx++) {
				const sVec = planes[pIdx];
				const baseV = positions.length / 3;
				for (let iy = 0; iy <= segY; iy++) {
					const v = iy / segY;
					const w = width * Math.sin(Math.pow(v, .55) * Math.PI * .88 + .14) * (1 - .42 * v);
					const cx = basePos.x + dir.x * (v * height);
					const cy = basePos.y + dir.y * (v * height);
					const cz = basePos.z + dir.z * (v * height);
					for (let ix = 0; ix <= segX; ix++) {
						const u = ix / segX;
						const xOff = (u * 2 - 1) * w * .5;
						const bow = (1 - Math.pow(u * 2 - 1, 2)) * width * .14 * (pIdx === 0 ? 1 : -1);
						const ortho = pIdx === 0 ? sideB : sideA;
						positions.push(cx + sVec.x * xOff + ortho.x * bow, cy + sVec.y * xOff + ortho.y * bow, cz + sVec.z * xOff + ortho.z * bow);
						uvs.push(u, v);
						metas.push(phase + pIdx * 1.57, swayAmp, kind);
					}
				}
				const stride = 3;
				for (let iy = 0; iy < segY; iy++) for (let ix = 0; ix < segX; ix++) {
					const a = baseV + iy * stride + ix;
					const b = baseV + (iy + 1) * stride + ix;
					const c = baseV + (iy + 1) * stride + (ix + 1);
					const d = baseV + iy * stride + (ix + 1);
					indices.push(a, d, b, b, d, c);
				}
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aFlameMeta", new THREE.Float32BufferAttribute(metas, 3));
			geo.setIndex(indices);
			tagBoneGeo(geo, getBoneIndex(bone));
			batchedFlameGeos.push(geo);
		}
		function addAuraGeo(geo, bone) {
			tagBoneGeo(geo, getBoneIndex(bone));
			batchedAuraGeos.push(geo);
		}
		const rootBody = new THREE.Group();
		rootBody.name = "RootBody";
		root.add(rootBody);
		const pelvisGroup = new THREE.Group();
		pelvisGroup.name = "Pelvis";
		rootBody.add(pelvisGroup);
		getBoneIndex(pelvisGroup);
		const spineGroup = new THREE.Group();
		spineGroup.name = "Spine";
		spineGroup.position.set(0, .11, .01);
		pelvisGroup.add(spineGroup);
		getBoneIndex(spineGroup);
		const neckGroup = new THREE.Group();
		neckGroup.name = "Neck";
		neckGroup.position.set(0, .54, .095);
		spineGroup.add(neckGroup);
		getBoneIndex(neckGroup);
		const headGroup = new THREE.Group();
		headGroup.name = "Head";
		headGroup.position.set(0, .125, .055);
		neckGroup.add(headGroup);
		getBoneIndex(headGroup);
		const JAW_HINGE_Y = -.036;
		const JAW_HINGE_Z = .012;
		const JAW_MOUTH_R = .132;
		const jawGroup = new THREE.Group();
		jawGroup.name = "LowerJaw";
		jawGroup.position.set(0, JAW_HINGE_Y, JAW_HINGE_Z);
		headGroup.add(jawGroup);
		getBoneIndex(jawGroup);
		const earLGroup = new THREE.Group();
		earLGroup.name = "EarL";
		earLGroup.position.set(.132, .054, -.012);
		headGroup.add(earLGroup);
		getBoneIndex(earLGroup);
		const earRGroup = new THREE.Group();
		earRGroup.name = "EarR";
		earRGroup.position.set(-.132, .054, -.012);
		headGroup.add(earRGroup);
		getBoneIndex(earRGroup);
		const hoodTailGroup = new THREE.Group();
		hoodTailGroup.name = "HoodTail";
		hoodTailGroup.position.set(-.02, .195, -.115);
		headGroup.add(hoodTailGroup);
		getBoneIndex(hoodTailGroup);
		const scarfTailGroup = new THREE.Group();
		scarfTailGroup.name = "ScarfTail";
		scarfTailGroup.position.set(0, .515, -.395);
		spineGroup.add(scarfTailGroup);
		getBoneIndex(scarfTailGroup);
		const upperArmL = new THREE.Group();
		upperArmL.name = "UpperArmL";
		upperArmL.position.set(.255, .48, .055);
		spineGroup.add(upperArmL);
		getBoneIndex(upperArmL);
		const forearmL = new THREE.Group();
		forearmL.name = "ForearmL";
		forearmL.position.set(.02, -.255, 0);
		upperArmL.add(forearmL);
		getBoneIndex(forearmL);
		const handL = new THREE.Group();
		handL.name = "HandL";
		handL.position.set(0, -.245, .025);
		forearmL.add(handL);
		getBoneIndex(handL);
		const bombLGroup = new THREE.Group();
		bombLGroup.name = "FireBombL";
		bombLGroup.position.set(0, -.068, .088);
		handL.add(bombLGroup);
		getBoneIndex(bombLGroup);
		const upperArmR = new THREE.Group();
		upperArmR.name = "UpperArmR";
		upperArmR.position.set(-.255, .48, .055);
		spineGroup.add(upperArmR);
		getBoneIndex(upperArmR);
		const forearmR = new THREE.Group();
		forearmR.name = "ForearmR";
		forearmR.position.set(-.02, -.255, 0);
		upperArmR.add(forearmR);
		getBoneIndex(forearmR);
		const handR = new THREE.Group();
		handR.name = "HandR";
		handR.position.set(0, -.245, .025);
		forearmR.add(handR);
		getBoneIndex(handR);
		const scimitarRGroup = new THREE.Group();
		scimitarRGroup.name = "SawScimitarR";
		scimitarRGroup.position.set(0, -.05, .052);
		handR.add(scimitarRGroup);
		getBoneIndex(scimitarRGroup);
		const HIP_X = .145;
		const HIP_Y = -.02;
		const HIP_Z = -.02;
		const KNEE_DY = -.305;
		const KNEE_DZ = .03;
		const ANKLE_DY = -.31;
		const ANKLE_DZ = -.03;
		const L1 = Math.hypot(KNEE_DY, KNEE_DZ);
		const L2 = Math.hypot(ANKLE_DY, ANKLE_DZ);
		const THETA1_0 = Math.atan2(KNEE_DZ, .305);
		const THETA2_0 = Math.atan2(ANKLE_DZ, .31);
		const BOOT_SOLE_Y = -.105;
		const thighL = new THREE.Group();
		thighL.name = "ThighL";
		thighL.position.set(HIP_X, HIP_Y, HIP_Z);
		pelvisGroup.add(thighL);
		getBoneIndex(thighL);
		const shinL = new THREE.Group();
		shinL.name = "ShinL";
		shinL.position.set(0, KNEE_DY, KNEE_DZ);
		thighL.add(shinL);
		getBoneIndex(shinL);
		const footL = new THREE.Group();
		footL.name = "FootL";
		footL.position.set(0, ANKLE_DY, ANKLE_DZ);
		shinL.add(footL);
		getBoneIndex(footL);
		const thighR = new THREE.Group();
		thighR.name = "ThighR";
		thighR.position.set(-.145, HIP_Y, HIP_Z);
		pelvisGroup.add(thighR);
		getBoneIndex(thighR);
		const shinR = new THREE.Group();
		shinR.name = "ShinR";
		shinR.position.set(0, KNEE_DY, KNEE_DZ);
		thighR.add(shinR);
		getBoneIndex(shinR);
		const footR = new THREE.Group();
		footR.name = "FootR";
		footR.position.set(0, ANKLE_DY, ANKLE_DZ);
		shinR.add(footR);
		getBoneIndex(footR);
		const loinFrontGroup = new THREE.Group();
		loinFrontGroup.name = "LoinFront";
		loinFrontGroup.position.set(0, -.012, .175);
		pelvisGroup.add(loinFrontGroup);
		getBoneIndex(loinFrontGroup);
		const tauntSocket = new THREE.Object3D();
		tauntSocket.name = "Socket_Taunt";
		tauntSocket.position.set(0, JAW_HINGE_Y, .14400000000000002);
		headGroup.add(tauntSocket);
		const weaponImpactSocket = new THREE.Object3D();
		weaponImpactSocket.name = "Socket_WeaponImpact";
		weaponImpactSocket.position.set(0, .52, .24);
		scimitarRGroup.add(weaponImpactSocket);
		const bombThrowSocket = new THREE.Object3D();
		bombThrowSocket.name = "Socket_BombThrow";
		bombThrowSocket.position.set(0, 0, 0);
		bombLGroup.add(bombThrowSocket);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.095, -.01),
			new THREE.Vector3(0, .005, .01),
			new THREE.Vector3(0, .125, .01)
		], [
			.165,
			.195,
			.175
		], [
			.125,
			.145,
			.13
		], 7, {
			matId: 3,
			wear: .36,
			ao: .88,
			outlineScale: .78,
			profile: "plate"
		}), pelvisGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.01, .008),
			new THREE.Vector3(0, .055, .014),
			new THREE.Vector3(0, .115, .01)
		], [
			.206,
			.22,
			.2
		], [
			.148,
			.162,
			.144
		], 7, {
			matId: 3,
			wear: .44,
			ao: .9,
			outlineScale: .82,
			profile: "plate"
		}), pelvisGroup);
		for (const ty of [.002, .105]) addBodyGeo(createSculptedLoft([new THREE.Vector3(0, ty - .01, .01), new THREE.Vector3(0, ty + .01, .012)], [.214, .214], [.158, .158], 7, {
			matId: 2,
			wear: .86,
			ao: .96,
			outlineScale: .36,
			profile: "plate"
		}), pelvisGroup);
		for (let i = 0; i < 8; i++) {
			const a = i / 8 * Math.PI * 2;
			if (Math.cos(a) > .72) continue;
			addRivet([
				Math.sin(a) * .222,
				.055,
				.012 + Math.cos(a) * .162
			], .012, pelvisGroup, 2);
		}
		addBodyGeo(transformGeo(createBeveledArmorPlate(.165, .145, .056, {
			matId: 1,
			wear: .86,
			archZ: .028,
			outlineScale: .5
		}), [
			0,
			.052,
			.158
		], [
			.06,
			0,
			0
		]), pelvisGroup);
		addBodyGeo(transformGeo(createSculptedSkullGeo(.064, {
			matId: 2,
			wear: .9,
			outlineScale: .36,
			glowingEyes: true
		}), [
			0,
			.058,
			.198
		], [
			.08,
			0,
			0
		], [
			1.06,
			1,
			.78
		]), pelvisGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .2, .078, .022),
				new THREE.Vector3(s * .22, .028, .026),
				new THREE.Vector3(s * .214, -.03, .022)
			], [
				.028,
				.048,
				.038
			], [
				.036,
				.054,
				.042
			], 6, {
				matId: 3,
				wear: .42,
				ao: .88,
				outlineScale: .66,
				profile: "plate"
			}), pelvisGroup);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.064, .046, .024, {
				matId: 3,
				wear: .86,
				archZ: .014,
				outlineScale: .36
			}), [
				s * .228,
				.052,
				.028
			], [
				0,
				s * Math.PI * .48,
				-s * .14
			]), pelvisGroup);
			addRivet([
				s * .25,
				.042,
				.032
			], .011, pelvisGroup, 2);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.125, .042, -.156),
			new THREE.Vector3(0, .024, -.172),
			new THREE.Vector3(.12, .004, -.156)
		], [
			.022,
			.02,
			.012
		], [
			.014,
			.013,
			.009
		], 5, {
			matId: 3,
			wear: .46,
			ao: .88,
			outlineScale: .44,
			profile: "plate"
		}), pelvisGroup);
		addBodyGeo(createSculptedLoft([new THREE.Vector3(-.125, .042, -.156), new THREE.Vector3(-.185, .056, -.142)], [.016, .014], [.016, .014], 5, {
			matId: 2,
			wear: .9,
			ao: .96,
			outlineScale: .38,
			profile: "hex"
		}), pelvisGroup);
		addBodyGeo(transformGeo(createTatteredBannerGeo(.19, .15, .33, .018, {
			matId: 3,
			wear: .9,
			ao: .9,
			outlineScale: .72,
			archZ: .024,
			curveZ: .048,
			notchDepth: .082,
			notchPhase: .2
		}), [
			0,
			0,
			.018
		], [
			-.14,
			0,
			0
		]), loinFrontGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.098, .098, .024, {
			matId: 1,
			emissive: .55,
			wear: .86,
			archZ: .014,
			outlineScale: .34
		}), [
			0,
			-.135,
			.058
		], [
			-.14,
			0,
			0
		]), loinFrontGroup);
		for (const rc of [
			{
				x: 0,
				wTop: .24,
				wBot: .3,
				len: .38,
				rotY: 0,
				rotX: .3,
				ph: .5
			},
			{
				x: .14,
				wTop: .16,
				wBot: .2,
				len: .33,
				rotY: .34,
				rotX: .26,
				ph: 1.4
			},
			{
				x: -.14,
				wTop: .16,
				wBot: .2,
				len: .33,
				rotY: -.34,
				rotX: .26,
				ph: 2.3
			}
		]) addBodyGeo(transformGeo(createTatteredBannerGeo(rc.wTop, rc.wBot, rc.len, .018, {
			matId: 3,
			wear: .88,
			ao: .88,
			outlineScale: .62,
			archZ: -.02,
			curveZ: -.045,
			notchDepth: .095,
			notchPhase: rc.ph
		}), [
			rc.x,
			0,
			-.148
		], [
			rc.rotX,
			rc.rotY,
			0
		]), pelvisGroup);
		function createSculptedGoblinTorsoGeo() {
			const segY = 9, segT = 12;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			for (let iy = 0; iy <= segY; iy++) {
				const v = iy / segY;
				const y = -.03 + v * .61;
				const rxBase = v < .3 ? .14 + v / .3 * .022 : v < .76 ? .162 + Math.sin((v - .3) / .46 * Math.PI * .6) * .036 : .194 * (1 - Math.pow((v - .76) / .24, 1.35) * .44);
				const rzBase = v < .28 ? .104 + v / .28 * .018 : v < .78 ? .122 + Math.sin((v - .28) / .5 * Math.PI * .62) * .024 : .142 * (1 - Math.pow((v - .78) / .22, 1.35) * .38);
				const zCenter = .015 + v * .068;
				for (let it = 0; it <= segT; it++) {
					const u = it / segT;
					const theta = u * Math.PI * 2;
					const st = Math.sin(theta), ct = Math.cos(theta);
					const x = rxBase * st;
					let z = zCenter + rzBase * ct;
					const yOut = y;
					let aoVal = .94;
					const wearVal = .34;
					const emVal = 0;
					if (ct < -.15) {
						const backF = Math.max(0, -ct - .15) / .85;
						const hunch = Math.exp(-Math.pow((y - .44) / .14, 2)) * backF;
						z -= .01 * hunch;
					}
					if (y < .5) aoVal *= .85;
					positions.push(x, yOut, z);
					uvs.push(u, v);
					matIds.push(0);
					emissives.push(emVal);
					wears.push(wearVal);
					aos.push(aoVal);
					outScales.push(v > .82 ? .62 : 0);
				}
			}
			const stride = 13;
			for (let iy = 0; iy < segY; iy++) for (let it = 0; it < segT; it++) {
				const a = iy * stride + it;
				const b = (iy + 1) * stride + it;
				const c = (iy + 1) * stride + (it + 1);
				const d = iy * stride + (it + 1);
				indices.push(a, d, b, b, d, c);
			}
			const botC = positions.length / 3;
			positions.push(0, -.03, .015);
			uvs.push(.5, 0);
			matIds.push(0);
			emissives.push(0);
			wears.push(.3);
			aos.push(.6);
			outScales.push(0);
			for (let it = 0; it < segT; it++) indices.push(botC, it + 1, it);
			const topC = positions.length / 3;
			const topB = 117;
			positions.push(0, .58, .083);
			uvs.push(.5, 1);
			matIds.push(0);
			emissives.push(0);
			wears.push(.3);
			aos.push(.7);
			outScales.push(0);
			for (let it = 0; it < segT; it++) indices.push(topC, topB + it, topB + it + 1);
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMatId", new THREE.Float32BufferAttribute(matIds, 1));
			geo.setAttribute("aEmissive", new THREE.Float32BufferAttribute(emissives, 1));
			geo.setAttribute("aWear", new THREE.Float32BufferAttribute(wears, 1));
			geo.setAttribute("aAo", new THREE.Float32BufferAttribute(aos, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outScales, 1));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		addBodyGeo(createSculptedGoblinTorsoGeo(), spineGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.055, .012),
			new THREE.Vector3(0, .15, .035),
			new THREE.Vector3(0, .34, .056),
			new THREE.Vector3(0, .5, .076)
		], [
			.18,
			.214,
			.246,
			.236
		], [
			.142,
			.168,
			.192,
			.182
		], 8, {
			matId: 3,
			wear: .42,
			ao: [
				.76,
				.9,
				.95,
				.88
			],
			outlineScale: .8,
			profile: "plate"
		}), spineGroup);
		for (const [sy, sz, rx, rz] of [[
			.1,
			.03,
			.214,
			.172
		], [
			.21,
			.044,
			.232,
			.184
		]]) {
			addBodyGeo(createSculptedLoft([new THREE.Vector3(0, sy - .015, sz), new THREE.Vector3(0, sy + .015, sz)], [rx, rx], [rz, rz], 8, {
				matId: 3,
				wear: .36,
				ao: .92,
				outlineScale: .34,
				profile: "plate"
			}), spineGroup);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.052, .04, .022, {
				matId: 2,
				wear: .92,
				archZ: .01,
				outlineScale: 0
			}), [
				0,
				sy,
				sz + rz + .006
			], [
				0,
				0,
				0
			]), spineGroup);
		}
		addBodyGeo(transformGeo(createBeveledArmorPlate(.175, .165, .042, {
			matId: 1,
			wear: .84,
			archZ: .038,
			centerRidge: .016,
			taperTop: .96,
			taperBottom: .88,
			outlineScale: .7
		}), [
			-.102,
			.355,
			.234
		], [
			-.1,
			-.34,
			.1
		]), spineGroup);
		addRivet([
			-.042,
			.365,
			.264
		], .013, spineGroup, 2);
		addRivet([
			-.15,
			.335,
			.228
		], .012, spineGroup, 2);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(.155, .455, .205),
			new THREE.Vector3(.105, .375, .264),
			new THREE.Vector3(.008, .255, .266),
			new THREE.Vector3(-.112, .132, .232),
			new THREE.Vector3(-.205, .095, -.02)
		], [
			.024,
			.03,
			.03,
			.026,
			.024
		], [
			.012,
			.014,
			.014,
			.012,
			.012
		], 6, {
			matId: 3,
			wear: .46,
			ao: .94,
			outlineScale: .42,
			profile: "plate"
		}), spineGroup);
		for (const s of [-1, 1]) addBodyGeo(createSculptedLoft([
			new THREE.Vector3(s * .145, .43, .225),
			new THREE.Vector3(s * .162, .51, .135),
			new THREE.Vector3(s * .155, .52, -.065),
			new THREE.Vector3(s * .138, .43, -.185)
		], [
			.022,
			.024,
			.024,
			.022
		], [
			.01,
			.011,
			.011,
			.01
		], 5, {
			matId: 3,
			wear: .42,
			ao: .92,
			outlineScale: .38,
			profile: "plate"
		}), spineGroup);
		for (const [vx, vy, vz, rz] of [
			[
				.112,
				.38,
				.288,
				-.56
			],
			[
				.022,
				.268,
				.29,
				-.58
			],
			[
				-.068,
				.16,
				.266,
				-.6
			]
		]) {
			const vial = stripToCoreAttrs(new THREE.CylinderGeometry(.016, .018, .054, 6));
			transformGeo(vial, [
				vx,
				vy,
				vz
			], [
				.14,
				0,
				rz
			]);
			applyBodyAttrs(vial, 5, .78, .9, 0, .98);
			addBodyGeo(vial, spineGroup);
			for (const endS of [-1, 1]) {
				const cap = stripToCoreAttrs(new THREE.CylinderGeometry(.019, .02, .017, 6));
				transformGeo(cap, [
					vx - Math.sin(rz) * .031 * endS,
					vy + Math.cos(rz) * .031 * endS,
					vz + .004 * endS
				], [
					.14,
					0,
					rz
				]);
				applyBodyAttrs(cap, 2, 0, .92, 0, .96);
				addBodyGeo(cap, spineGroup);
			}
		}
		addRivet([
			.145,
			.44,
			.248
		], .014, spineGroup, 2);
		addChainArc(new THREE.Vector3(-.042, .365, .268), new THREE.Vector3(.145, .44, .252), new THREE.Vector3(0, -.028, .036), .0078, spineGroup, 2);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.118, .525, .075),
			new THREE.Vector3(-.095, .51, .168),
			new THREE.Vector3(0, .5, .2),
			new THREE.Vector3(.095, .51, .168),
			new THREE.Vector3(.118, .525, .075),
			new THREE.Vector3(.096, .555, -.015),
			new THREE.Vector3(0, .568, -.048),
			new THREE.Vector3(-.096, .555, -.015),
			new THREE.Vector3(-.118, .525, .075)
		], [
			.036,
			.04,
			.044,
			.04,
			.036,
			.038,
			.042,
			.038,
			.036
		], [
			.042,
			.044,
			.046,
			.044,
			.042,
			.044,
			.046,
			.044,
			.042
		], 7, {
			matId: 3,
			wear: .7,
			ao: .88,
			outlineScale: .74,
			profile: "muscular",
			capStart: false,
			capEnd: false
		}), spineGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.205, .475, .065),
			new THREE.Vector3(-.155, .482, .19),
			new THREE.Vector3(0, .475, .238),
			new THREE.Vector3(.155, .482, .19),
			new THREE.Vector3(.205, .475, .065),
			new THREE.Vector3(.175, .505, -.08),
			new THREE.Vector3(0, .522, -.135),
			new THREE.Vector3(-.175, .505, -.08),
			new THREE.Vector3(-.205, .475, .065)
		], [
			.044,
			.048,
			.052,
			.048,
			.044,
			.044,
			.048,
			.044,
			.044
		], [
			.032,
			.036,
			.04,
			.036,
			.032,
			.034,
			.036,
			.034,
			.032
		], 7, {
			matId: 3,
			wear: .7,
			ao: .9,
			outlineScale: .76,
			profile: "plate",
			capStart: false,
			capEnd: false
		}), spineGroup);
		addBodyGeo(transformGeo(createTatteredBannerGeo(.24, .12, .135, .018, {
			matId: 3,
			wear: .9,
			ao: .92,
			outlineScale: .68,
			archZ: .03,
			curveZ: .018,
			notchDepth: .042,
			notchPhase: .6
		}), [
			0,
			.505,
			.242
		], [
			-.14,
			0,
			0
		]), spineGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.06, .06, .022, {
			matId: 2,
			wear: .94,
			archZ: .012,
			outlineScale: .32
		}), [
			0,
			.482,
			.285
		], [
			-.14,
			0,
			Math.PI * .25
		]), spineGroup);
		addRivet([
			0,
			.482,
			.302
		], .013, spineGroup, 2);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.242, .515, -.395),
			new THREE.Vector3(0, .515, -.395),
			new THREE.Vector3(.242, .515, -.395)
		], [
			.016,
			.018,
			.016
		], [
			.016,
			.018,
			.016
		], 5, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: .36,
			profile: "hex"
		}), spineGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .104, .505, -.28),
				new THREE.Vector3(s * .104, .512, -.345),
				new THREE.Vector3(s * .104, .515, -.395)
			], [
				.02,
				.017,
				.019
			], [
				.02,
				.017,
				.019
			], 5, {
				matId: 1,
				wear: .84,
				ao: .92,
				outlineScale: .34,
				profile: "hex"
			}), spineGroup);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(s * .09, .515, -.395), new THREE.Vector3(s * .118, .515, -.395)], [.024, .024], [.024, .024], 5, {
				matId: 2,
				wear: .94,
				ao: .96,
				outlineScale: .26,
				profile: "hex"
			}), spineGroup);
			addRivet([
				s * .244,
				.515,
				-.395
			], .021, spineGroup, 2);
		}
		addBodyGeo(createSculptedLoft([new THREE.Vector3(0, .504, -.355), new THREE.Vector3(0, .515, -.395)], [.022, .022], [.022, .022], 5, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: .28,
			profile: "hex"
		}), spineGroup);
		for (const [px, wTop, wBot, len, nDepth, nPhase] of [[
			.172,
			.108,
			.132,
			.43,
			.095,
			.3
		], [
			-.172,
			.102,
			.124,
			.38,
			.085,
			1.8
		]]) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(px - wTop * .5, 0, 0),
				new THREE.Vector3(px, 0, 0),
				new THREE.Vector3(px + wTop * .5, 0, 0)
			], [
				.024,
				.025,
				.024
			], [
				.024,
				.025,
				.024
			], 6, {
				matId: 3,
				wear: .88,
				ao: .92,
				outlineScale: .44,
				profile: "round"
			}), scarfTailGroup);
			for (const bs of [-1, 1]) {
				const bx = px + bs * (wTop * .38);
				addBodyGeo(createSculptedLoft([new THREE.Vector3(bx - .009, 0, 0), new THREE.Vector3(bx + .009, 0, 0)], [.027, .027], [.027, .027], 5, {
					matId: 2,
					wear: .94,
					ao: .96,
					outlineScale: .24,
					profile: "hex"
				}), scarfTailGroup);
			}
			addBodyGeo(transformGeo(createTatteredBannerGeo(wTop, wBot, len, .016, {
				matId: 3,
				wear: .92,
				ao: .9,
				outlineScale: .72,
				archZ: 0,
				curveZ: -.02,
				notchDepth: nDepth,
				notchPhase: nPhase
			}), [
				px,
				0,
				0
			], [
				0,
				0,
				0
			]), scarfTailGroup);
		}
		addBodyGeo(transformGeo(createBeveledArmorPlate(.32, .4, .075, {
			matId: 1,
			wear: .84,
			archZ: -.032,
			taperTop: 1.08,
			taperBottom: .84,
			outlineScale: .76
		}), [
			0,
			.32,
			-.175
		], [
			.12,
			0,
			0
		]), spineGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, .14, -.275),
			new THREE.Vector3(0, .28, -.29),
			new THREE.Vector3(0, .44, -.285),
			new THREE.Vector3(0, .56, -.265)
		], [
			.135,
			.165,
			.162,
			.125
		], [
			.098,
			.118,
			.115,
			.092
		], 7, {
			matId: 1,
			wear: .82,
			ao: .9,
			outlineScale: .84,
			profile: "fluted"
		}), spineGroup);
		for (const [by, bz, rx, rz] of [
			[
				.2,
				-.282,
				.166,
				.118
			],
			[
				.36,
				-.288,
				.174,
				.126
			],
			[
				.5,
				-.276,
				.156,
				.112
			]
		]) addBodyGeo(createSculptedLoft([new THREE.Vector3(0, by - .016, bz), new THREE.Vector3(0, by + .016, bz)], [rx, rx], [rz, rz], 7, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: .38,
			profile: "plate"
		}), spineGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.088, .24, .042, {
			matId: 1,
			emissive: .98,
			wear: .92,
			archZ: -.016,
			outlineScale: .2
		}), [
			0,
			.36,
			-.398
		], [
			.06,
			0,
			0
		]), spineGroup);
		for (const gy of [
			.29,
			.36,
			.43
		]) addBodyGeo(transformGeo(createBeveledArmorPlate(.115, .022, .024, {
			matId: 2,
			wear: .94,
			archZ: -.01,
			outlineScale: 0
		}), [
			0,
			gy,
			-.415
		], [
			.06,
			0,
			0
		]), spineGroup);
		addBodyGeo(transformGeo(createSculptedSkullGeo(.072, {
			matId: 6,
			wear: .64,
			outlineScale: .46,
			glowingEyes: true
		}), [
			0,
			.165,
			-.39
		], [
			.12,
			Math.PI,
			0
		], [
			1.04,
			1,
			.84
		]), spineGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(.185, .22, -.245),
			new THREE.Vector3(.195, .22, -.305),
			new THREE.Vector3(.185, .22, -.365)
		], [
			.046,
			.056,
			.046
		], [
			.046,
			.056,
			.046
		], 6, {
			matId: 3,
			wear: .44,
			ao: .88,
			outlineScale: .58,
			profile: "round"
		}), spineGroup);
		for (const kz of [-.27, -.34]) addBodyGeo(createSculptedLoft([new THREE.Vector3(.192, .22, kz - .01), new THREE.Vector3(.192, .22, kz + .01)], [.058, .058], [.058, .058], 6, {
			matId: 2,
			wear: .9,
			ao: .96,
			outlineScale: .28,
			profile: "hex"
		}), spineGroup);
		for (const s of [-1, 1]) {
			const topX = s * .22, topY = .86, topZ = -.31;
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .11, .48, -.26),
				new THREE.Vector3(s * .16, .64, -.285),
				new THREE.Vector3(s * .2, .77, -.302),
				new THREE.Vector3(topX, topY, topZ)
			], [
				.044,
				.038,
				.042,
				.066
			], [
				.044,
				.038,
				.042,
				.066
			], 6, {
				matId: 1,
				wear: .86,
				ao: .9,
				outlineScale: .76,
				profile: "fluted"
			}), spineGroup);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(s * .175, .68, -.29), new THREE.Vector3(s * .192, .73, -.298)], [.052, .05], [.052, .05], 6, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .36,
				profile: "hex"
			}), spineGroup);
			const rim = stripToCoreAttrs(new THREE.TorusGeometry(.068, .012, 3, 6));
			transformGeo(rim, [
				topX,
				topY,
				topZ
			], [
				Math.PI * .5 + .08,
				0,
				-s * .24
			]);
			applyBodyAttrs(rim, 2, 0, .92, 0, .96);
			addBodyGeo(rim, spineGroup);
			for (let k = 0; k < 3; k++) {
				const a = k / 3 * Math.PI * 2 + .5;
				const ca = Math.cos(a), sa = Math.sin(a);
				addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(topX + ca * .058, .855, topZ + sa * .058), new THREE.Vector3(ca * .42 + s * .22, .9, sa * .42 - .1), new THREE.Vector3(-ca * .25, .3, -sa * .25), .105, .014, .02, .26, false, {
					matId: 1,
					emissive: [
						.45,
						.2,
						0
					],
					wear: .9,
					outlineScale: .46
				}), spineGroup);
			}
			const coal = stripToCoreAttrs(new THREE.SphereGeometry(.052, 5, 4));
			transformGeo(coal, [
				topX,
				.854,
				topZ
			], [
				0,
				0,
				0
			], [
				1,
				.65,
				1
			]);
			applyBodyAttrs(coal, 1, 1, .96, 0, 1);
			addBodyGeo(coal, spineGroup);
			addFlamePlume(new THREE.Vector3(topX, .865, topZ), new THREE.Vector3(s * .16, .98, -.1), .15, .3, .048, s * 1.3 + .4, 0, spineGroup, true);
			addFlamePlume(new THREE.Vector3(topX + s * .015, .865, -.295), new THREE.Vector3(s * .26, .94, .14), .1, .21, .042, s * 2.4 + 1.7, 0, spineGroup, false);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.04, -.02),
			new THREE.Vector3(0, .055, .022),
			new THREE.Vector3(0, .14, .052)
		], [
			.105,
			.088,
			.082
		], [
			.098,
			.085,
			.08
		], 6, {
			matId: 0,
			wear: .34,
			ao: [
				.72,
				.9,
				.84
			],
			outlineScale: [
				0,
				.62,
				0
			],
			profile: "muscular"
		}), neckGroup);
		function createSculptedGoblinHeadGeo() {
			const segU = 22, segV = 16;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			for (let iv = 0; iv <= segV; iv++) {
				const v = iv / segV;
				const phi = v * Math.PI;
				const sp = Math.sin(phi), cp = Math.cos(phi);
				for (let iu = 0; iu <= segU; iu++) {
					const u = iu / segU;
					const theta = u * Math.PI * 2;
					const st = Math.sin(theta), ct = Math.cos(theta);
					const crownFlat = cp > .62 ? 1 - (cp - .62) * .24 : 1;
					let x = sp * st * .146;
					let y = .068 + cp * .136 * crownFlat;
					let z = -.008 + sp * ct * .148;
					let aoVal = .96;
					let wearVal = .34;
					let emVal = 0;
					if (ct > .02) {
						const browCenterY = .088 + Math.min(.032, Math.abs(x) * .28);
						const browMask = Math.exp(-Math.pow((y - browCenterY) / .022, 2)) * Math.exp(-Math.pow(x / .146, 2)) * Math.pow(ct, .78);
						z += .056 * browMask;
						y += .007 * browMask;
						const glabella = Math.exp(-Math.pow(x / .015, 2)) * Math.exp(-Math.pow((y - .09) / .028, 2)) * ct;
						z -= .016 * glabella;
						aoVal *= 1 - .44 * glabella;
						for (const s of [-1, 1]) {
							const eyeY = .052 + Math.max(0, s * x - .056) * .2;
							const ex = (x - s * .06) / .044;
							const ey = (y - eyeY) / .029;
							const dEye = Math.hypot(ex, ey);
							const socketPit = Math.exp(-dEye * dEye * 1.95) * Math.pow(Math.max(0, ct - .08), .72);
							z -= .056 * socketPit;
							aoVal *= 1 - .46 * socketPit;
							const latRim = Math.exp(-Math.pow((x - s * .108) / .024, 2)) * Math.exp(-Math.pow((y - .056) / .036, 2)) * Math.max(0, ct + .06);
							z += .04 * latRim;
							x += s * .014 * latRim;
							const upLid = Math.exp(-Math.pow((y - (eyeY + .022)) / .009, 2)) * Math.exp(-Math.pow((x - s * .06) / .036, 2)) * Math.max(0, ct - .35);
							const loLid = Math.exp(-Math.pow((y - (eyeY - .021)) / .009, 2)) * Math.exp(-Math.pow((x - s * .06) / .034, 2)) * Math.max(0, ct - .35);
							z += .02 * upLid + .014 * loLid;
							aoVal *= 1 - .3 * upLid;
						}
						for (const s of [-1, 1]) {
							const cx = (x - s * .098) / .042;
							const cy = (y - .02) / .022;
							const cheek = Math.exp(-(cx * cx + cy * cy) * 1.6) * Math.max(0, ct + .22);
							x += s * .026 * cheek;
							z += .034 * cheek;
							const jowl = Math.exp(-Math.pow((x - s * .096) / .034, 2)) * Math.exp(-Math.pow((y + .012) / .034, 2)) * Math.max(0, ct + .2);
							x += s * .01 * jowl;
							z += .014 * jowl;
							y -= .012 * jowl;
						}
						const lipArch = Math.exp(-Math.pow((y + .012 - Math.abs(x) * .22) / .016, 2)) * Math.exp(-Math.pow(x / .105, 2)) * Math.pow(ct, 1.1);
						z += .032 * lipArch;
						if (y < -.02 && Math.abs(x) < .09 && ct > .38) {
							const cave = Math.min(1, (-.02 - y) / .038) * (1 - Math.abs(x) / .094);
							z -= .058 * cave;
							aoVal *= 1 - .54 * cave;
						}
						if (Math.exp(-Math.pow((y - .018) / .015, 2)) * Math.exp(-Math.pow((Math.abs(x) - .088) / .034, 2)) * Math.max(0, ct - .24) > .44) wearVal = .88;
					}
					positions.push(x, y, z);
					uvs.push(u, v);
					matIds.push(0);
					emissives.push(emVal);
					wears.push(wearVal);
					aos.push(aoVal);
					outScales.push(ct > .42 && y > -.025 && y < .12 || y < -.02 ? 0 : .74);
				}
			}
			const stride = 23;
			for (let iv = 0; iv < segV; iv++) for (let iu = 0; iu < segU; iu++) {
				const a = iv * stride + iu;
				const b = (iv + 1) * stride + iu;
				const c = (iv + 1) * stride + (iu + 1);
				const d = iv * stride + (iu + 1);
				indices.push(a, b, d, b, c, d);
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMatId", new THREE.Float32BufferAttribute(matIds, 1));
			geo.setAttribute("aEmissive", new THREE.Float32BufferAttribute(emissives, 1));
			geo.setAttribute("aWear", new THREE.Float32BufferAttribute(wears, 1));
			geo.setAttribute("aAo", new THREE.Float32BufferAttribute(aos, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outScales, 1));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		addBodyGeo(createSculptedGoblinHeadGeo(), headGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, .056, .116),
			new THREE.Vector3(0, .046, .168),
			new THREE.Vector3(0, .028, .218),
			new THREE.Vector3(0, .008, .25),
			new THREE.Vector3(0, -.002, .236)
		], [
			.03,
			.027,
			.028,
			.023,
			.013
		], [
			.034,
			.03,
			.028,
			.022,
			.011
		], 7, {
			matId: 0,
			wear: [
				.38,
				.48,
				.62,
				.68,
				.62
			],
			ao: [
				.88,
				.96,
				1,
				.96,
				.88
			],
			outlineScale: [
				0,
				.72,
				.74,
				.72,
				.68
			],
			profile: "muscular"
		}), headGroup);
		for (const s of [-1, 1]) {
			const nostril = stripToCoreAttrs(new THREE.SphereGeometry(.018, 6, 4));
			transformGeo(nostril, [
				s * .021,
				.024,
				.168
			], [
				0,
				s * .22,
				-s * .14
			], [
				.9,
				.74,
				1.24
			]);
			applyBodyAttrs(nostril, 0, 0, .56, 0, .88);
			addBodyGeo(nostril, headGroup);
		}
		{
			const noseRing = stripToCoreAttrs(new THREE.TorusGeometry(.011, .0038, 4, 8));
			transformGeo(noseRing, [
				0,
				-.003,
				.206
			], [
				.18,
				0,
				0
			]);
			applyBodyAttrs(noseRing, 2, 0, .94, 0, .98);
			addBodyGeo(noseRing, headGroup);
		}
		const headBoneIdx = getBoneIndex(headGroup);
		for (const s of [-1, 1]) {
			const linerGeo = stripToCoreAttrs(new THREE.SphereGeometry(1, 6, 5));
			transformGeo(linerGeo, [
				s * .06,
				.052,
				.11
			], [
				0,
				s * .18,
				s * .24
			], [
				.035,
				.023,
				.016
			]);
			tagBoneGeo(linerGeo, headBoneIdx);
			batchedSocketGeos.push(linerGeo);
			const eyeGeo = stripToCoreAttrs(new THREE.SphereGeometry(1, 6, 5));
			const eyePos = eyeGeo.attributes.position;
			const eyeLocal = new Float32Array(eyePos.count * 3);
			for (let i = 0; i < eyePos.count; i++) {
				eyeLocal[i * 3 + 0] = eyePos.getX(i);
				eyeLocal[i * 3 + 1] = eyePos.getY(i);
				eyeLocal[i * 3 + 2] = eyePos.getZ(i);
			}
			eyeGeo.setAttribute("aEyeLocal", new THREE.BufferAttribute(eyeLocal, 3));
			transformGeo(eyeGeo, [
				s * .058,
				.052,
				.118
			], [
				.04,
				s * .16,
				s * .24
			], [
				.025,
				.017,
				.017
			]);
			tagBoneGeo(eyeGeo, headBoneIdx);
			batchedEyeGeos.push(eyeGeo);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.022, .032),
			new THREE.Vector3(0, -.014, .074),
			new THREE.Vector3(0, -.014, .112),
			new THREE.Vector3(0, -.018, .128)
		], [
			.052,
			.054,
			.046,
			.032
		], [
			.022,
			.018,
			.014,
			.01
		], 6, {
			matId: 4,
			wear: .72,
			ao: [
				.4,
				.68,
				.88,
				.96
			],
			outlineScale: 0,
			profile: "round"
		}), headGroup);
		const sampleUpperGum = (theta) => new THREE.Vector3(Math.sin(theta) * .08, -.02 + Math.cos(theta) * .005, .056 + Math.cos(theta) * .08);
		for (const th of [
			-.95,
			-.58,
			-.2,
			.2,
			.58,
			.95
		]) {
			const isFang = Math.abs(Math.abs(th) - .58) < .05;
			addTeethGeo(createRootedSpikeGeo(sampleUpperGum(th), new THREE.Vector3(Math.sin(th) * .12, -1, Math.cos(th) * .18), new THREE.Vector3(0, 0, -.18), isFang ? .052 : .035, isFang ? .0115 : .0082, .006, .32, true), headGroup);
		}
		function buildGoblinEar(side, earBone) {
			const earPts = [
				new THREE.Vector3(-side * .028, 0, .006),
				new THREE.Vector3(side * .085, .02, -.018),
				new THREE.Vector3(side * .195, .058, -.052),
				new THREE.Vector3(side * .295, .108, -.095),
				new THREE.Vector3(side * .355, .145, -.13)
			];
			const earRx = [
				.026,
				.032,
				.028,
				.018,
				.005
			];
			const earRy = [
				.036,
				.042,
				.034,
				.018,
				.005
			];
			addBodyGeo(createSculptedLoft(earPts, earRx, earRy, 6, {
				matId: 0,
				wear: [
					.36,
					.44,
					.56,
					.64,
					.68
				],
				ao: [
					.74,
					.88,
					.94,
					.98,
					1
				],
				outlineScale: [
					0,
					.72,
					.76,
					.76,
					.72
				],
				profile: "blade",
				refAxis: _vFwd
			}), earBone);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(side * .018, -.018, -.004),
				new THREE.Vector3(side * .108, -.004, -.024),
				new THREE.Vector3(side * .182, .022, -.046)
			], [
				.015,
				.018,
				.007
			], [
				.02,
				.022,
				.007
			], 5, {
				matId: 0,
				wear: .58,
				ao: .86,
				outlineScale: [
					0,
					.6,
					.58
				],
				profile: "blade"
			}), earBone);
			const earCurve = new THREE.CatmullRomCurve3(earPts);
			for (const [tRing, rSize] of [[.44, .024], [.68, .02]]) {
				const p = earCurve.getPoint(tRing);
				const tan = earCurve.getTangent(tRing).normalize();
				const ryAt = sampleArr(earRy, tRing);
				const ring = stripToCoreAttrs(new THREE.TorusGeometry(rSize, .0055, 5, 8));
				const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
				const ringPos = p.clone().add(new THREE.Vector3(0, -(ryAt * .78 + rSize * .52), .004));
				_mTmp.compose(ringPos, q, _sTmp.set(1, 1, 1));
				ring.applyMatrix4(_mTmp);
				applyBodyAttrs(ring, 2, 0, .92, 0, .96);
				addBodyGeo(ring, earBone);
			}
		}
		buildGoblinEar(1, earLGroup);
		buildGoblinEar(-1, earRGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, .118, .145),
			new THREE.Vector3(0, .178, .075),
			new THREE.Vector3(0, .218, -.025),
			new THREE.Vector3(0, .205, -.11),
			new THREE.Vector3(0, .185, -.14)
		], [
			.15,
			.168,
			.162,
			.126,
			.082
		], [
			.036,
			.068,
			.088,
			.078,
			.062
		], 8, {
			matId: 3,
			wear: .7,
			ao: .9,
			outlineScale: .8,
			profile: "plate",
			refAxis: _vUp
		}), headGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.145, .108, .065),
			new THREE.Vector3(-.095, .132, .148),
			new THREE.Vector3(0, .142, .175),
			new THREE.Vector3(.095, .132, .148),
			new THREE.Vector3(.145, .108, .065)
		], [
			.018,
			.022,
			.026,
			.022,
			.018
		], [
			.016,
			.018,
			.022,
			.018,
			.016
		], 5, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: .45,
			profile: "hex"
		}), headGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.132, .11, -.045),
			new THREE.Vector3(-.112, .092, -.112),
			new THREE.Vector3(0, .088, -.142),
			new THREE.Vector3(.112, .092, -.112),
			new THREE.Vector3(.132, .11, -.045)
		], [
			.044,
			.062,
			.07,
			.062,
			.044
		], [
			.042,
			.06,
			.068,
			.06,
			.042
		], 7, {
			matId: 3,
			wear: .7,
			ao: .88,
			outlineScale: .7,
			profile: "round"
		}), headGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(.02, 0, .025),
			new THREE.Vector3(-.06, .055, -.03),
			new THREE.Vector3(-.14, .072, -.058),
			new THREE.Vector3(-.21, .025, -.045),
			new THREE.Vector3(-.23, -.022, -.015)
		], [
			.074,
			.058,
			.042,
			.024,
			.008
		], [
			.062,
			.052,
			.038,
			.022,
			.008
		], 7, {
			matId: 3,
			wear: .7,
			ao: .9,
			outlineScale: [
				0,
				.74,
				.76,
				.74,
				.7
			],
			profile: "round"
		}), hoodTailGroup);
		{
			const hoodRing = stripToCoreAttrs(new THREE.TorusGeometry(.02, .0055, 4, 7));
			transformGeo(hoodRing, [
				-.218,
				.002,
				-.032
			], [
				.25,
				.65,
				.45
			]);
			applyBodyAttrs(hoodRing, 2, 0, .92, 0, .96);
			addBodyGeo(hoodRing, hoodTailGroup);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.155, .138, -.01),
			new THREE.Vector3(-.132, .156, .105),
			new THREE.Vector3(0, .172, .165),
			new THREE.Vector3(.132, .156, .105),
			new THREE.Vector3(.155, .138, -.01)
		], [
			.022,
			.024,
			.022,
			.024,
			.022
		], [
			.012,
			.014,
			.014,
			.014,
			.012
		], 5, {
			matId: 3,
			wear: .44,
			ao: .92,
			outlineScale: .36,
			profile: "plate"
		}), headGroup);
		for (const s of [-1, 1]) {
			const rCup = s < 0 ? .044 : .038;
			const gx = s * .054, gy = .168, gz = .152;
			const cup = stripToCoreAttrs(new THREE.CylinderGeometry(rCup, rCup * 1.08, .046, 7));
			transformGeo(cup, [
				gx,
				gy,
				gz
			], [
				Math.PI * .5 - .34,
				s * .24,
				0
			]);
			applyBodyAttrs(cup, 2, 0, .92, .72, .96);
			addBodyGeo(cup, headGroup);
			const lens = stripToCoreAttrs(new THREE.SphereGeometry(rCup * .84, 7, 5));
			transformGeo(lens, [
				gx + s * .004,
				.17400000000000002,
				.16799999999999998
			], [
				-.34,
				s * .24,
				0
			], [
				1,
				1,
				.45
			]);
			applyBodyAttrs(lens, 5, 0, .92, 0, 1);
			addBodyGeo(lens, headGroup);
			addRivet([
				s * .148,
				.145,
				.052
			], .012, headGroup, 2);
		}
		addBodyGeo(createSculptedLoft([new THREE.Vector3(-.022, .168, .172), new THREE.Vector3(.022, .168, .172)], [.01, .01], [.01, .01], 4, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: 0,
			profile: "hex"
		}), headGroup);
		const sampleLowerArch = (theta) => new THREE.Vector3(Math.sin(theta) * .086, -.026 - Math.cos(theta) * .012, .04 + Math.cos(theta) * .096);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.094, .028, -.014),
			new THREE.Vector3(-.092, -.012, .022),
			sampleLowerArch(-1.12),
			sampleLowerArch(-.56),
			sampleLowerArch(0),
			sampleLowerArch(.56),
			sampleLowerArch(1.12),
			new THREE.Vector3(.092, -.012, .022),
			new THREE.Vector3(.094, .028, -.014)
		], [
			.022,
			.026,
			.028,
			.034,
			.036,
			.034,
			.028,
			.026,
			.022
		], [
			.024,
			.028,
			.032,
			.036,
			.04,
			.036,
			.032,
			.028,
			.024
		], 6, {
			matId: 0,
			wear: .44,
			ao: [
				.76,
				.84,
				.88,
				.92,
				.94,
				.92,
				.88,
				.84,
				.76
			],
			outlineScale: [
				0,
				0,
				.42,
				.68,
				.72,
				.68,
				.42,
				0,
				0
			],
			profile: "plate"
		}), jawGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.032, .016),
			new THREE.Vector3(0, -.048, .084),
			new THREE.Vector3(0, -.056, .148)
		], [
			.064,
			.056,
			.024
		], [
			.038,
			.036,
			.018
		], 6, {
			matId: 0,
			wear: .5,
			ao: .88,
			outlineScale: [
				0,
				.64,
				.72
			],
			profile: "round"
		}), jawGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.022, .024),
			new THREE.Vector3(0, -.018, .07),
			new THREE.Vector3(0, -.02, .112)
		], [
			.046,
			.04,
			.02
		], [
			.013,
			.012,
			.008
		], 5, {
			matId: 4,
			wear: .82,
			ao: .92,
			outlineScale: 0,
			profile: "round"
		}), jawGroup);
		for (const th of [
			-.9,
			-.52,
			-.18,
			.18,
			.52,
			.9
		]) {
			const isFang = Math.abs(Math.abs(th) - .52) < .05;
			const anchor = sampleLowerArch(th);
			anchor.y += .01;
			anchor.z -= .014;
			addTeethGeo(createRootedSpikeGeo(anchor, new THREE.Vector3(Math.sin(th) * .1, 1, Math.cos(th) * .12), new THREE.Vector3(0, 0, -.18), isFang ? .058 : .033, isFang ? .0115 : .0076, .008, .34, true), jawGroup);
		}
		function buildArm(side, upper, forearm, hand) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .035, 0),
				new THREE.Vector3(side * .015, -.11, -.005),
				new THREE.Vector3(side * .02, -.265, 0)
			], [
				.068,
				.056,
				.048
			], [
				.068,
				.056,
				.048
			], 7, {
				matId: 0,
				wear: .34,
				ao: [
					.8,
					.94,
					.88
				],
				outlineScale: [
					0,
					.74,
					0
				],
				profile: "muscular"
			}), upper);
			if (side > 0) {
				addBodyGeo(transformGeo(createBeveledArmorPlate(.24, .21, .066, {
					matId: 1,
					wear: .86,
					archZ: .064,
					centerRidge: .022,
					taperTop: .9,
					taperBottom: 1.18,
					outlineScale: .8
				}), [
					.076,
					.022,
					0
				], [
					0,
					Math.PI * .5,
					-.34
				]), upper);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.17, .115, .046, {
					matId: 1,
					wear: .82,
					archZ: .042,
					taperTop: 1.04,
					taperBottom: .84,
					outlineScale: .68
				}), [
					.088,
					-.072,
					0
				], [
					0,
					Math.PI * .5,
					-.22
				]), upper);
				for (const [sz, sy, dirZ] of [
					[
						-.055,
						.088,
						-.38
					],
					[
						0,
						.112,
						0
					],
					[
						.055,
						.088,
						.38
					]
				]) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(.084, sy, sz), new THREE.Vector3(.76, .58, dirZ), new THREE.Vector3(.15, .35, 0), .122, .019, .026, .3, false, {
					matId: 2,
					wear: .92,
					outlineScale: .56
				}), upper);
				addRivet([
					.116,
					.032,
					.066
				], .013, upper, 2);
				addRivet([
					.116,
					.032,
					-.066
				], .013, upper, 2);
			} else {
				addBodyGeo(transformGeo(createBeveledArmorPlate(.15, .14, .042, {
					matId: 3,
					wear: .44,
					archZ: .044,
					taperTop: .88,
					taperBottom: 1.12,
					outlineScale: .68
				}), [
					-.052,
					.012,
					0
				], [
					0,
					-Math.PI * .5,
					.32
				]), upper);
				addRivet([
					-.084,
					.015,
					.036
				], .012, upper, 2);
				addRivet([
					-.084,
					.015,
					-.036
				], .012, upper, 2);
			}
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .025, 0),
				new THREE.Vector3(0, -.1, .012),
				new THREE.Vector3(0, -.245, .025)
			], [
				.05,
				.054,
				.042
			], [
				.05,
				.054,
				.042
			], 7, {
				matId: 0,
				wear: .36,
				ao: .9,
				outlineScale: [
					0,
					.7,
					0
				],
				profile: "muscular"
			}), forearm);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, -.085, .01),
				new THREE.Vector3(0, -.165, .018),
				new THREE.Vector3(0, -.232, .024)
			], [
				.062,
				.064,
				.052
			], [
				.062,
				.064,
				.052
			], 6, {
				matId: side < 0 ? 1 : 5,
				wear: side < 0 ? .84 : .48,
				ao: .92,
				outlineScale: .74,
				profile: side < 0 ? "fluted" : "round"
			}), forearm);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(0, -.205, .022), new THREE.Vector3(0, -.235, .025)], [.058, .055], [.058, .055], 6, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .32,
				profile: "hex"
			}), forearm);
			if (side < 0) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(-.056, -.155, .018), new THREE.Vector3(-.82, .45, -.35), new THREE.Vector3(0, .3, 0), .082, .014, .016, .28, false, {
				matId: 2,
				wear: .92,
				outlineScale: .46
			}), forearm);
			if (side > 0) {
				addBodyGeo(createSculptedLoft([
					new THREE.Vector3(0, .012, -.008),
					new THREE.Vector3(0, -.036, -.016),
					new THREE.Vector3(0, -.095, -.008),
					new THREE.Vector3(0, -.145, .025)
				], [
					.042,
					.054,
					.058,
					.048
				], [
					.032,
					.026,
					.022,
					.018
				], 6, {
					matId: 0,
					wear: .48,
					ao: .9,
					outlineScale: [
						0,
						.68,
						.72,
						.72
					],
					profile: "plate"
				}), hand);
				const bCy = -.068, bCz = .088, wrapR = .112;
				for (const [fx, fSpread, aStart, aEnd] of [
					[
						-.042,
						-.072,
						-1.95,
						-.58
					],
					[
						-.014,
						-.026,
						-1.92,
						-.46
					],
					[
						.016,
						.028,
						-1.92,
						-.46
					],
					[
						.044,
						.074,
						-1.95,
						-.58
					]
				]) {
					const fPts = [];
					for (let k = 0; k <= 3; k++) {
						const u = k / 3;
						const ang = aStart + (aEnd - aStart) * u;
						const xLoc = fx + (fSpread - fx) * u;
						const rPlane = Math.sqrt(Math.max(.002, wrapR * wrapR - xLoc * xLoc * .55));
						fPts.push(new THREE.Vector3(xLoc, bCy + Math.sin(ang) * rPlane, bCz + Math.cos(ang) * rPlane));
					}
					addBodyGeo(createSculptedLoft(fPts, [
						.015,
						.013,
						.011,
						.008
					], [
						.014,
						.012,
						.01,
						.007
					], 5, {
						matId: 0,
						wear: .52,
						ao: .92,
						outlineScale: .5,
						profile: "round"
					}), hand);
					const tipP = fPts[3];
					const prevP = fPts[2];
					addBodyGeo(createRootedSpikeGeo(tipP, tipP.clone().sub(prevP).normalize(), new THREE.Vector3(0, .35, -.65), .026, .0065, .008, .26, false, {
						matId: 6,
						wear: .74,
						outlineScale: 0
					}), hand);
				}
				const thPts = [
					new THREE.Vector3(-.048, -.048, -.004),
					new THREE.Vector3(-.095, -.052, .036),
					new THREE.Vector3(-.11, -.042, .092),
					new THREE.Vector3(-.092, -.022, .132)
				];
				addBodyGeo(createSculptedLoft(thPts, [
					.017,
					.015,
					.012,
					.009
				], [
					.015,
					.014,
					.011,
					.008
				], 5, {
					matId: 0,
					wear: .54,
					ao: .92,
					outlineScale: .5,
					profile: "round"
				}), hand);
				addBodyGeo(createRootedSpikeGeo(thPts[3], new THREE.Vector3(.42, .35, .72), new THREE.Vector3(.4, 0, -.3), .024, .0065, .007, .26, false, {
					matId: 6,
					wear: .74,
					outlineScale: 0
				}), hand);
			} else {
				addBodyGeo(createSculptedLoft([
					new THREE.Vector3(0, .012, 0),
					new THREE.Vector3(-.026, -.035, .028),
					new THREE.Vector3(-.034, -.068, .052)
				], [
					.04,
					.042,
					.036
				], [
					.032,
					.032,
					.028
				], 6, {
					matId: 0,
					wear: .46,
					ao: .9,
					outlineScale: [
						0,
						.68,
						.68
					],
					profile: "plate"
				}), hand);
				for (const fy of [
					-.016,
					-.038,
					-.06,
					-.082
				]) {
					const gPts = [
						new THREE.Vector3(-.032, fy, .038),
						new THREE.Vector3(-.036, fy, .068),
						new THREE.Vector3(0, fy, .088),
						new THREE.Vector3(.034, fy, .068),
						new THREE.Vector3(.026, fy, .042)
					];
					addBodyGeo(createSculptedLoft(gPts, [
						.013,
						.012,
						.011,
						.01,
						.008
					], [
						.012,
						.011,
						.01,
						.009,
						.007
					], 5, {
						matId: 0,
						wear: .54,
						ao: .92,
						outlineScale: .46,
						profile: "round"
					}), hand);
					addBodyGeo(createRootedSpikeGeo(gPts[4], new THREE.Vector3(-.45, 0, -.88), new THREE.Vector3(-.4, 0, .2), .02, .0058, .005, .25, false, {
						matId: 6,
						wear: .72,
						outlineScale: 0
					}), hand);
				}
				addBodyGeo(createSculptedLoft([
					new THREE.Vector3(.022, -.005, .024),
					new THREE.Vector3(.036, -.014, .058),
					new THREE.Vector3(.016, -.022, .086),
					new THREE.Vector3(-.016, -.026, .088)
				], [
					.015,
					.014,
					.012,
					.009
				], [
					.014,
					.013,
					.011,
					.008
				], 5, {
					matId: 0,
					wear: .54,
					ao: .92,
					outlineScale: .46,
					profile: "round"
				}), hand);
			}
		}
		buildArm(1, upperArmL, forearmL, handL);
		buildArm(-1, upperArmR, forearmR, handR);
		{
			const bombOrb = stripToCoreAttrs(new THREE.SphereGeometry(.104, 8, 6));
			applyBodyAttrs(bombOrb, 1, 0, .9, .84, .92);
			const bPos = bombOrb.attributes.position;
			const bEm = bombOrb.attributes.aEmissive;
			for (let i = 0; i < bPos.count; i++) {
				const x = bPos.getX(i), y = bPos.getY(i), z = bPos.getZ(i);
				const crack = Math.exp(-Math.pow((y - Math.sin(Math.atan2(z, x) * 3) * .024) / .02, 2));
				if (crack > .42) bEm.setX(i, crack * .92);
			}
			addBodyGeo(bombOrb, bombLGroup);
			const bombBand = stripToCoreAttrs(new THREE.TorusGeometry(.105, .013, 3, 8));
			transformGeo(bombBand, [
				0,
				0,
				0
			], [
				Math.PI * .5,
				0,
				0
			]);
			applyBodyAttrs(bombBand, 2, 0, .92, 0, .96);
			addBodyGeo(bombBand, bombLGroup);
			for (let k = 0; k < 4; k++) {
				const a = k / 4 * Math.PI * 2 + .4;
				addRivet([
					Math.cos(a) * .108,
					0,
					Math.sin(a) * .108
				], .013, bombLGroup, 2);
			}
			addBodyGeo(createSculptedLoft([new THREE.Vector3(0, .088, 0), new THREE.Vector3(0, .138, 0)], [.042, .032], [.042, .032], 6, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .5,
				profile: "hex"
			}), bombLGroup);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .128, 0),
				new THREE.Vector3(.015, .168, .014),
				new THREE.Vector3(.032, .208, .026)
			], [
				.011,
				.009,
				.007
			], [
				.011,
				.009,
				.007
			], 5, {
				matId: 5,
				emissive: [
					0,
					.25,
					.98
				],
				wear: .48,
				ao: .94,
				outlineScale: .34,
				profile: "round"
			}), bombLGroup);
			addFlamePlume(new THREE.Vector3(.032, .205, .026), new THREE.Vector3(.28, .94, .22), .115, .21, .034, .9, 0, bombLGroup, true);
			addFlamePlume(new THREE.Vector3(.032, .205, .026), new THREE.Vector3(-.22, .96, -.16), .075, .15, .028, 2.7, 0, bombLGroup, false);
		}
		{
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, -.165, 0),
				new THREE.Vector3(0, -.06, 0),
				new THREE.Vector3(0, .075, 0)
			], [
				.025,
				.023,
				.026
			], [
				.025,
				.023,
				.026
			], 6, {
				matId: 3,
				wear: .46,
				ao: .9,
				outlineScale: .72,
				profile: "round"
			}), scimitarRGroup);
			addBodyGeo(transformGeo(createSculptedSkullGeo(.044, {
				matId: 2,
				wear: .9,
				outlineScale: .44,
				glowingEyes: true
			}), [
				0,
				-.195,
				0
			], [
				0,
				0,
				Math.PI
			], [
				.95,
				1,
				.95
			]), scimitarRGroup);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .068, -.105),
				new THREE.Vector3(0, .092, 0),
				new THREE.Vector3(0, .072, .128)
			], [
				.018,
				.034,
				.018
			], [
				.016,
				.028,
				.016
			], 5, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .68,
				profile: "hex"
			}), scimitarRGroup);
			const bladeRings = [
				{
					y: .095,
					zBack: -.028,
					zEdge: .068,
					halfW: .017,
					emEdge: .55
				},
				{
					y: .24,
					zBack: -.032,
					zEdge: .11,
					halfW: .018,
					emEdge: .85
				},
				{
					y: .415,
					zBack: -.012,
					zEdge: .172,
					halfW: .018,
					emEdge: .96
				},
				{
					y: .585,
					zBack: .042,
					zEdge: .248,
					halfW: .016,
					emEdge: 1
				},
				{
					y: .72,
					zBack: .125,
					zEdge: .285,
					halfW: .011,
					emEdge: .98
				},
				{
					y: .825,
					zBack: .228,
					zEdge: .268,
					halfW: .003,
					emEdge: .95
				}
			];
			const bPos = [], bUvs = [], bMat = [], bEm = [], bWear = [], bAo = [], bOut = [], bIdx = [];
			const profCols = 6;
			for (let i = 0; i < bladeRings.length; i++) {
				const r = bladeRings[i];
				const v = i / (bladeRings.length - 1);
				const zMid = r.zBack + (r.zEdge - r.zBack) * .46;
				const pts = [
					{
						x: 0,
						z: r.zBack,
						em: 0,
						w: .72,
						m: 1
					},
					{
						x: r.halfW,
						z: zMid,
						em: r.emEdge * .16,
						w: .82,
						m: 1
					},
					{
						x: r.halfW * .42,
						z: r.zEdge - (r.zEdge - zMid) * .3,
						em: r.emEdge * .56,
						w: .9,
						m: 1
					},
					{
						x: 0,
						z: r.zEdge,
						em: r.emEdge * .94,
						w: .96,
						m: 1
					},
					{
						x: -r.halfW * .42,
						z: r.zEdge - (r.zEdge - zMid) * .3,
						em: r.emEdge * .56,
						w: .9,
						m: 1
					},
					{
						x: -r.halfW,
						z: zMid,
						em: r.emEdge * .16,
						w: .82,
						m: 1
					},
					{
						x: 0,
						z: r.zBack,
						em: 0,
						w: .72,
						m: 1
					}
				];
				for (let j = 0; j <= profCols; j++) {
					const pt = pts[j];
					bPos.push(pt.x, r.y, pt.z);
					bUvs.push(j / profCols, v);
					bMat.push(pt.m);
					bEm.push(pt.em);
					bWear.push(pt.w);
					bAo.push(.96);
					bOut.push(.84);
				}
			}
			const bStride = 7;
			for (let i = 0; i < bladeRings.length - 1; i++) for (let j = 0; j < profCols; j++) {
				const a = i * bStride + j;
				const b = (i + 1) * bStride + j;
				const c = (i + 1) * bStride + (j + 1);
				const d = i * bStride + (j + 1);
				bIdx.push(a, b, d, b, c, d);
			}
			const tipC = bPos.length / 3;
			const lastR = bladeRings[bladeRings.length - 1];
			bPos.push(0, lastR.y + .055, lastR.zEdge - .012);
			bUvs.push(.5, 1);
			bMat.push(1);
			bEm.push(1);
			bWear.push(.98);
			bAo.push(1);
			bOut.push(.84);
			const tipBase = (bladeRings.length - 1) * bStride;
			for (let j = 0; j < profCols; j++) bIdx.push(tipC, tipBase + j, tipBase + j + 1);
			const bladeGeo = new THREE.BufferGeometry();
			bladeGeo.setAttribute("position", new THREE.Float32BufferAttribute(bPos, 3));
			bladeGeo.setAttribute("uv", new THREE.Float32BufferAttribute(bUvs, 2));
			bladeGeo.setAttribute("aMatId", new THREE.Float32BufferAttribute(bMat, 1));
			bladeGeo.setAttribute("aEmissive", new THREE.Float32BufferAttribute(bEm, 1));
			bladeGeo.setAttribute("aWear", new THREE.Float32BufferAttribute(bWear, 1));
			bladeGeo.setAttribute("aAo", new THREE.Float32BufferAttribute(bAo, 1));
			bladeGeo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(bOut, 1));
			bladeGeo.setIndex(bIdx);
			bladeGeo.computeVertexNormals();
			addBodyGeo(bladeGeo, scimitarRGroup);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.044, .13, .105, {
				matId: 2,
				wear: .94,
				archZ: .012,
				taperTop: .65,
				taperBottom: 1.1,
				outlineScale: .42
			}), [
				0,
				.145,
				.025
			], [
				.06,
				0,
				0
			]), scimitarRGroup);
			for (const [sy, sz, hSpk] of [
				[
					.23,
					-.022,
					.09
				],
				[
					.37,
					-.008,
					.102
				],
				[
					.51,
					.026,
					.1
				],
				[
					.64,
					.082,
					.084
				]
			]) addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, sy - .024, sz + .024),
				new THREE.Vector3(0, sy + .008, sz - hSpk * .42),
				new THREE.Vector3(0, sy + .044, sz - hSpk * .88)
			], [
				.013,
				.009,
				.003
			], [
				.03,
				.02,
				.004
			], 5, {
				matId: 1,
				emissive: [
					.18,
					.06,
					0
				],
				wear: .86,
				ao: .94,
				outlineScale: .64,
				profile: "blade",
				refAxis: new THREE.Vector3(1, 0, 0)
			}), scimitarRGroup);
			const aPos = [], aUv = [], aEdge = [], aIdx = [];
			for (let i = 0; i < bladeRings.length; i++) {
				const r = bladeRings[i];
				const v = i / (bladeRings.length - 1);
				const zIn = r.zBack + (r.zEdge - r.zBack) * .68;
				const zOut = r.zEdge + .026 * Math.sin(v * Math.PI * .85 + .15);
				aPos.push(0, r.y, zIn, 0, r.y, zOut);
				aUv.push(0, v, 1, v);
				aEdge.push(0, Math.sin(v * Math.PI * .92 + .08));
			}
			for (let i = 0; i < bladeRings.length - 1; i++) {
				const k = i * 2;
				aIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
			}
			const auraGeo = new THREE.BufferGeometry();
			auraGeo.setAttribute("position", new THREE.Float32BufferAttribute(aPos, 3));
			auraGeo.setAttribute("uv", new THREE.Float32BufferAttribute(aUv, 2));
			auraGeo.setAttribute("aAuraEdge", new THREE.Float32BufferAttribute(aEdge, 1));
			auraGeo.setIndex(aIdx);
			addAuraGeo(auraGeo, scimitarRGroup);
			weaponImpactSocket.position.set(0, .52, .24);
		}
		function buildLeg(side, thigh, shin, foot) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .04, 0),
				new THREE.Vector3(side * .012, -.14, .018),
				new THREE.Vector3(0, -.32, KNEE_DZ)
			], [
				.098,
				.088,
				.072
			], [
				.098,
				.088,
				.072
			], 7, {
				matId: 3,
				wear: .4,
				ao: [
					.78,
					.92,
					.84
				],
				outlineScale: [
					0,
					.78,
					0
				],
				profile: "muscular"
			}), thigh);
			if (side > 0) {
				addBodyGeo(transformGeo(createBeveledArmorPlate(.14, .14, .048, {
					matId: 1,
					wear: .86,
					archZ: .034,
					centerRidge: .016,
					taperTop: .92,
					taperBottom: .76,
					outlineScale: .72
				}), [
					0,
					.01,
					.072
				], [
					-.08,
					0,
					0
				]), shin);
				addBodyGeo(transformGeo(createSculptedSkullGeo(.048, {
					matId: 6,
					wear: .64,
					outlineScale: .36,
					glowingEyes: true
				}), [
					0,
					.012,
					.115
				], [
					-.1,
					0,
					0
				], [
					1.05,
					1,
					.78
				]), shin);
			} else {
				addBodyGeo(transformGeo(createBeveledArmorPlate(.13, .12, .042, {
					matId: 3,
					wear: .48,
					archZ: .032,
					outlineScale: .66
				}), [
					0,
					.008,
					.068
				], [
					-.08,
					0,
					0
				]), shin);
				addRivet([
					0,
					.008,
					.104
				], .012, shin, 2);
			}
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .025, 0),
				new THREE.Vector3(0, -.14, -.018),
				new THREE.Vector3(0, ANKLE_DY, ANKLE_DZ)
			], [
				.072,
				.072,
				.056
			], [
				.072,
				.076,
				.058
			], 7, {
				matId: side > 0 ? 1 : 5,
				wear: side > 0 ? .8 : .48,
				ao: .92,
				outlineScale: [
					0,
					.76,
					.76
				],
				profile: side > 0 ? "fluted" : "round"
			}), shin);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(0, -.225, -.022), new THREE.Vector3(0, -.278, -.028)], [.082, .068], [.086, .072], 7, {
				matId: 3,
				wear: .7,
				ao: .94,
				outlineScale: .68,
				profile: "plate"
			}), shin);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, -.052, -.072),
				new THREE.Vector3(0, -.054, .022),
				new THREE.Vector3(0, -.058, .118),
				new THREE.Vector3(0, -.052, .195),
				new THREE.Vector3(0, -.016, .238)
			], [
				.066,
				.072,
				.076,
				.044,
				.014
			], [
				.062,
				.064,
				.058,
				.036,
				.012
			], 6, {
				matId: 3,
				wear: .46,
				ao: .9,
				outlineScale: .78,
				profile: "boot",
				refAxis: _vUp
			}), foot);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.146, .026, .245, {
				matId: 1,
				wear: .78,
				archZ: 0,
				taperTop: 1,
				taperBottom: .96,
				outlineScale: .56,
				goldBorder: false
			}), [
				0,
				-.091,
				.045
			], [
				0,
				0,
				0
			]), foot);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.125, .054, .11, {
				matId: 2,
				wear: .92,
				archZ: .028,
				taperTop: .7,
				taperBottom: 1.06,
				outlineScale: .44
			}), [
				0,
				-.05,
				.125
			], [
				.22,
				0,
				0
			]), foot);
			addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, -.022, .225), new THREE.Vector3(0, .62, .78), new THREE.Vector3(0, .45, -.35), .062, .014, .018, .28, false, {
				matId: 2,
				wear: .92,
				outlineScale: .46
			}), foot);
			addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, -.062, -.07), new THREE.Vector3(0, .18, -.98), new THREE.Vector3(0, .2, 0), .055, .014, .012, .28, false, {
				matId: 1,
				wear: .88,
				outlineScale: .4
			}), foot);
		}
		buildLeg(1, thighL, shinL, footL);
		buildLeg(-1, thighR, shinR, footR);
		const mergedBodyGeo = trackGeo(mergeGeometriesFn(batchedBodyGeos, false));
		batchedBodyGeos.forEach((g) => g.dispose());
		const bodyMesh = new THREE.Mesh(mergedBodyGeo, bodyArmorMat);
		bodyMesh.name = "BatchedGoblinBodyArmor";
		bodyMesh.frustumCulled = false;
		root.add(bodyMesh);
		const outlineGeo = trackGeo(new THREE.BufferGeometry());
		outlineGeo.setAttribute("position", mergedBodyGeo.attributes.position);
		outlineGeo.setAttribute("normal", mergedBodyGeo.attributes.normal);
		outlineGeo.setAttribute("aOutlineScale", mergedBodyGeo.attributes.aOutlineScale);
		outlineGeo.setAttribute("aBoneIdx", mergedBodyGeo.attributes.aBoneIdx);
		{
			const srcIdx = mergedBodyGeo.index.array;
			const osArr = mergedBodyGeo.attributes.aOutlineScale.array;
			const kept = [];
			for (let i = 0; i < srcIdx.length; i += 3) {
				const a = srcIdx[i], b = srcIdx[i + 1], c = srcIdx[i + 2];
				if (osArr[a] > .68 || osArr[b] > .68 || osArr[c] > .68) kept.push(a, b, c);
			}
			const OutIdxArr = mergedBodyGeo.attributes.position.count > 65535 ? Uint32Array : Uint16Array;
			outlineGeo.setIndex(new THREE.BufferAttribute(new OutIdxArr(kept), 1));
		}
		const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
		outlineMesh.name = "BatchedGoblinOutline";
		outlineMesh.frustumCulled = false;
		outlineMesh.visible = params.outlineWidth > 5e-4;
		root.add(outlineMesh);
		const mergedTeethGeo = trackGeo(mergeGeometriesFn(batchedTeethGeos, false));
		batchedTeethGeos.forEach((g) => g.dispose());
		const teethMesh = new THREE.Mesh(mergedTeethGeo, teethMat);
		teethMesh.name = "BatchedGoblinTeeth";
		teethMesh.frustumCulled = false;
		root.add(teethMesh);
		const mergedEyeGeo = trackGeo(mergeGeometriesFn(batchedEyeGeos, false));
		batchedEyeGeos.forEach((g) => g.dispose());
		const eyeMesh = new THREE.Mesh(mergedEyeGeo, eyeMat);
		eyeMesh.name = "BatchedGoblinEyes";
		eyeMesh.frustumCulled = false;
		root.add(eyeMesh);
		const mergedSocketGeo = trackGeo(mergeGeometriesFn(batchedSocketGeos, false));
		batchedSocketGeos.forEach((g) => g.dispose());
		const socketMesh = new THREE.Mesh(mergedSocketGeo, eyeSocketMat);
		socketMesh.name = "BatchedGoblinEyeSockets";
		socketMesh.frustumCulled = false;
		root.add(socketMesh);
		const mergedFlameGeo = trackGeo(mergeGeometriesFn(batchedFlameGeos, false));
		batchedFlameGeos.forEach((g) => g.dispose());
		const flameMesh = new THREE.Mesh(mergedFlameGeo, flameMat);
		flameMesh.name = "BatchedGoblinFlames";
		flameMesh.userData.objectEffect = true;
		flameMesh.frustumCulled = false;
		root.add(flameMesh);
		const mergedAuraGeo = trackGeo(mergeGeometriesFn(batchedAuraGeos, false));
		batchedAuraGeos.forEach((g) => g.dispose());
		const auraMesh = new THREE.Mesh(mergedAuraGeo, weaponAuraMat);
		auraMesh.name = "BatchedWeaponAura";
		auraMesh.userData.objectEffect = true;
		auraMesh.frustumCulled = false;
		root.add(auraMesh);
		const boneExtremeVerts = boneList.map(() => null);
		{
			const dirs = [];
			for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
				if (dx === 0 && dy === 0 && dz === 0) continue;
				const len = Math.hypot(dx, dy, dz);
				dirs.push([
					dx / len,
					dy / len,
					dz / len
				]);
			}
			const bestDots = boneList.map(() => new Float64Array(dirs.length).fill(-Infinity));
			const bestPts = boneList.map(() => dirs.map(() => new THREE.Vector3()));
			const hasV = new Uint8Array(boneList.length);
			for (const geo of [mergedBodyGeo, mergedTeethGeo]) {
				const pos = geo.attributes.position;
				const biAttr = geo.attributes.aBoneIdx;
				for (let i = 0; i < pos.count; i++) {
					const bi = Math.round(biAttr.getX(i));
					const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
					const dots = bestDots[bi];
					const pts = bestPts[bi];
					for (let d = 0; d < dirs.length; d++) {
						const val = x * dirs[d][0] + y * dirs[d][1] + z * dirs[d][2];
						if (val > dots[d]) {
							dots[d] = val;
							pts[d].set(x, y, z);
						}
					}
					hasV[bi] = 1;
				}
			}
			for (let bi = 0; bi < boneList.length; bi++) {
				if (!hasV[bi]) continue;
				const uniq = [];
				for (const p of bestPts[bi]) if (!uniq.some((q) => q.distanceToSquared(p) < 1e-6)) uniq.push(p);
				boneExtremeVerts[bi] = uniq;
			}
		}
		const EMBER_COUNT = 44;
		const emberQuad = new THREE.PlaneGeometry(.048, .048);
		const emberGeo = trackGeo(new THREE.InstancedBufferGeometry());
		emberGeo.index = emberQuad.index;
		emberGeo.attributes.position = emberQuad.attributes.position;
		emberGeo.attributes.uv = emberQuad.attributes.uv;
		emberQuad.dispose();
		const emberSeeds = /* @__PURE__ */ new Float32Array(176);
		const emberBones = new Float32Array(EMBER_COUNT);
		const scimitarBoneIdx = getBoneIndex(scimitarRGroup);
		const bombBoneIdx = getBoneIndex(bombLGroup);
		const spineBoneIdx = getBoneIndex(spineGroup);
		for (let i = 0; i < EMBER_COUNT; i++) {
			const h1 = Math.sin(i * 127.1 + 1.3) * 43758.5453;
			const h2 = Math.sin(i * 269.5 + 4.7) * 43758.5453;
			const h3 = Math.sin(i * 419.2 + 9.1) * 43758.5453;
			emberSeeds[i * 4 + 0] = h1 - Math.floor(h1);
			emberSeeds[i * 4 + 1] = h2 - Math.floor(h2);
			emberSeeds[i * 4 + 2] = h3 - Math.floor(h3);
			emberSeeds[i * 4 + 3] = .6 + .8 * (i * .6180339 % 1);
			emberBones[i] = i < 16 ? bombBoneIdx : i < 32 ? spineBoneIdx : scimitarBoneIdx;
		}
		emberGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(emberSeeds, 4));
		emberGeo.setAttribute("aBoneIdx", new THREE.InstancedBufferAttribute(emberBones, 1));
		emberGeo.instanceCount = EMBER_COUNT;
		const emberMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uGlowCoreColor: sharedUniforms.uGlowCoreColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec4 aSeed;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vAlpha, vHot;
      void main() {
        vUv = uv;
        float life = fract(uVfxTime * (0.52 + 0.38 * aSeed.z) + aSeed.x);
        float bIdx = floor(aBoneIdx + 0.5);
        vec3 anchor = vec3(0.0);
        if (abs(bIdx - ${bombBoneIdx.toFixed(1)}) < 0.25) {
          anchor = vec3(0.034 + (aSeed.y - 0.5) * 0.05, 0.22 + aSeed.z * 0.04, 0.028 + (aSeed.x - 0.5) * 0.05);
        } else if (abs(bIdx - ${scimitarBoneIdx.toFixed(1)}) < 0.25) {
          anchor = vec3((aSeed.y - 0.5) * 0.04, 0.26 + aSeed.z * 0.52, 0.14 + aSeed.y * 0.14);
        } else {
          float bSide = aSeed.y > 0.5 ? 1.0 : -1.0;
          anchor = vec3(bSide * 0.22 + (aSeed.x - 0.5) * 0.08, 0.88 + aSeed.z * 0.06, -0.31 + (aSeed.y - 0.5) * 0.08);
        }
        mat4 bMat = uBoneMatrices[int(bIdx)];
        vec3 worldAnchor = (bMat * vec4(anchor, 1.0)).xyz;
        float rise = life * (0.38 + 0.34 * aSeed.w);
        vec3 drift = vec3(
          sin(life * 6.2 + aSeed.x * 6.2831) * 0.09 * life,
          rise,
          cos(life * 5.4 + aSeed.y * 6.2831) * 0.09 * life
        );
        float sz = (0.55 + 0.68 * aSeed.w) * sin(life * 3.14159265) * smoothstep(0.14, 0.72, uLifeGlow);
        vec4 mvCenter = modelViewMatrix * vec4(worldAnchor + drift, 1.0);
        mvCenter.xy += position.xy * sz;
        vAlpha = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.60, 1.0, life)) * smoothstep(0.14, 0.75, uLifeGlow);
        vHot = 1.0 - life;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform vec3 uGlowCoreColor, uGlowMidColor;
      varying vec2 vUv;
      varying float vAlpha, vHot;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float mask = 1.0 - smoothstep(0.18, 1.0, d);
        float a = mask * vAlpha;
        if (a < 0.02) discard;
        vec3 col = mix(uGlowMidColor * 1.25, uGlowCoreColor * 1.55, smoothstep(0.22, 0.85, vHot * mask));
        gl_FragColor = vec4(col, a * 0.92);
      }
    `,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const emberMesh = trackInst(new THREE.Mesh(emberGeo, emberMat));
		emberMesh.name = "AmbientGoblinEmbers";
		emberMesh.userData.objectEffect = true;
		emberMesh.frustumCulled = false;
		root.add(emberMesh);
		const SMOKE_COUNT = 20;
		const smokeQuad = new THREE.PlaneGeometry(.28, .28);
		const smokeGeo = trackGeo(new THREE.InstancedBufferGeometry());
		smokeGeo.index = smokeQuad.index;
		smokeGeo.attributes.position = smokeQuad.attributes.position;
		smokeGeo.attributes.uv = smokeQuad.attributes.uv;
		smokeQuad.dispose();
		const smokeSeeds = /* @__PURE__ */ new Float32Array(80);
		const smokeBones = new Float32Array(SMOKE_COUNT);
		for (let i = 0; i < SMOKE_COUNT; i++) {
			const h1 = Math.sin(i * 151.3 + 2.7) * 43758.5453;
			const h2 = Math.sin(i * 313.7 + 7.1) * 43758.5453;
			const h3 = Math.sin(i * 491.9 + 3.9) * 43758.5453;
			smokeSeeds[i * 4 + 0] = h1 - Math.floor(h1);
			smokeSeeds[i * 4 + 1] = h2 - Math.floor(h2);
			smokeSeeds[i * 4 + 2] = h3 - Math.floor(h3);
			smokeSeeds[i * 4 + 3] = i < 8 ? 1 : i < 16 ? -1 : 0;
			smokeBones[i] = i < 16 ? spineBoneIdx : bombBoneIdx;
		}
		smokeGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(smokeSeeds, 4));
		smokeGeo.setAttribute("aBoneIdx", new THREE.InstancedBufferAttribute(smokeBones, 1));
		smokeGeo.instanceCount = SMOKE_COUNT;
		const smokeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uInkColor: sharedUniforms.uInkColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec4 aSeed;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vLife, vAlpha, vPhase;
      void main() {
        vUv = uv;
        vPhase = aSeed.x * 6.2831;
        float life = fract(uVfxTime * (0.34 + 0.18 * aSeed.z) + aSeed.x);
        vLife = life;
        vec3 anchor = abs(aSeed.w) > 0.5
          ? vec3(aSeed.w * 0.22 + (aSeed.y - 0.5) * 0.06, 0.96, -0.31 + (aSeed.z - 0.5) * 0.06)
          : vec3(0.034, 0.24, 0.028);
        mat4 bMat = uBoneMatrices[int(floor(aBoneIdx + 0.5))];
        vec3 worldAnchor = (bMat * vec4(anchor, 1.0)).xyz;
        vec3 drift = vec3(
          sin(life * 4.2 + vPhase) * 0.10 * life,
          life * (0.48 + 0.26 * aSeed.y),
          -0.10 * life + cos(life * 3.6 + vPhase) * 0.08 * life
        );
        float sz = (0.45 + 0.88 * life) * (0.76 + 0.42 * aSeed.z);
        vec4 mvCenter = modelViewMatrix * vec4(worldAnchor + drift, 1.0);
        mvCenter.xy += position.xy * sz;
        vAlpha = smoothstep(0.0, 0.20, life) * (1.0 - smoothstep(0.42, 1.0, life)) * smoothstep(0.16, 0.72, uLifeGlow) * 0.42;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform sampler2D uNoiseTex;
      uniform vec3 uInkColor, uGlowMidColor;
      varying vec2 vUv;
      varying float vLife, vAlpha, vPhase;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float n = texture2D(uNoiseTex, vUv * 1.45 + vec2(sin(vPhase) * 0.2, -vLife * 0.35)).b;
        float mask = 1.0 - smoothstep(0.28, 0.96, d + (n - 0.48) * 0.44);
        float a = mask * vAlpha;
        if (a < 0.02) discard;
        vec3 soot = mix(uInkColor * 1.15, vec3(0.18, 0.16, 0.22), n);
        float underGlow = (1.0 - vUv.y) * (1.0 - vLife) * 0.52;
        gl_FragColor = vec4(soot + uGlowMidColor * underGlow, a);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const smokeMesh = trackInst(new THREE.Mesh(smokeGeo, smokeMat));
		smokeMesh.name = "GoblinAlchemicalSmoke";
		smokeMesh.userData.objectEffect = true;
		smokeMesh.frustumCulled = false;
		root.add(smokeMesh);
		const DUST_COUNT = 28;
		const dustQuad = new THREE.PlaneGeometry(.28, .28);
		const dustGeo = trackGeo(new THREE.InstancedBufferGeometry());
		dustGeo.index = dustQuad.index;
		dustGeo.attributes.position = dustQuad.attributes.position;
		dustGeo.attributes.uv = dustQuad.attributes.uv;
		dustQuad.dispose();
		const dustSeeds = /* @__PURE__ */ new Float32Array(112);
		for (let i = 0; i < DUST_COUNT; i++) {
			const ang = i / DUST_COUNT * Math.PI * 2 + Math.sin(i * 37.3) * .14;
			const spd = .55 + .95 * (Math.sin(i * 91.7) * 43758.5453 % 1 + 1) * .5;
			const h = .35 + .65 * (Math.cos(i * 53.1) * 43758.5453 % 1 + 1) * .5;
			dustSeeds[i * 4 + 0] = Math.cos(ang);
			dustSeeds[i * 4 + 1] = Math.sin(ang);
			dustSeeds[i * 4 + 2] = spd;
			dustSeeds[i * 4 + 3] = h;
		}
		dustGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(dustSeeds, 4));
		dustGeo.instanceCount = DUST_COUNT;
		const dustMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uImpactAge: sharedUniforms.uImpactAge,
				uImpactOrigin: sharedUniforms.uImpactOrigin,
				uImpactRadius: sharedUniforms.uImpactRadius,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uInkColor: sharedUniforms.uInkColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor
			},
			vertexShader: `
      attribute vec4 aSeed;
      uniform float uImpactAge, uImpactRadius;
      uniform vec3 uImpactOrigin;
      varying vec2 vUv;
      varying float vFade, vFlash;
      void main() {
        vUv = uv;
        float age = max(0.0, uImpactAge);
        float u = clamp(age / 1.05, 0.0, 1.0);
        float spread = (1.0 - pow(1.0 - u, 2.4)) * uImpactRadius * aSeed.z;
        float loft = sin(min(1.0, u * 1.45) * 3.14159265) * (0.24 + 0.30 * aSeed.w) * (1.0 - 0.35 * u);
        vec3 center = vec3(
          uImpactOrigin.x + aSeed.x * spread,
          max(0.04, 0.06 + loft),
          uImpactOrigin.z + aSeed.y * spread
        );
        float sz = (0.45 + 1.05 * u) * (0.7 + 0.6 * aSeed.w);
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        mvCenter.xy += position.xy * sz;
        vFade = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.45, 1.0, u));
        vFlash = 1.0 - smoothstep(0.0, 0.25, u);
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform sampler2D uNoiseTex;
      uniform vec3 uInkColor, uGlowMidColor;
      varying vec2 vUv;
      varying float vFade, vFlash;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float n = texture2D(uNoiseTex, vUv * 1.6).b;
        float mask = 1.0 - smoothstep(0.32, 0.96, d + (n - 0.5) * 0.45);
        float a = mask * vFade * 0.66;
        if (a < 0.02) discard;
        vec3 dustCol = mix(uInkColor * 1.55 + vec3(0.24, 0.22, 0.20), vec3(0.56, 0.50, 0.44), n);
        dustCol += uGlowMidColor * vFlash * 0.55;
        gl_FragColor = vec4(dustCol, a);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const dustMesh = trackInst(new THREE.Mesh(dustGeo, dustMat));
		dustMesh.name = "ImpactDustCloud";
		dustMesh.userData.objectEffect = true;
		dustMesh.visible = false;
		dustMesh.frustumCulled = false;
		root.add(dustMesh);
		const craterGeo = trackGeo(new THREE.PlaneGeometry(1.9, 1.9));
		craterGeo.rotateX(-Math.PI / 2);
		const craterMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uImpactAge: sharedUniforms.uImpactAge,
				uImpactOrigin: sharedUniforms.uImpactOrigin,
				uImpactRadius: sharedUniforms.uImpactRadius,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uGlowCoreColor: sharedUniforms.uGlowCoreColor,
				uGlowMidColor: sharedUniforms.uGlowMidColor,
				uInkColor: sharedUniforms.uInkColor
			},
			vertexShader: `
      uniform vec3 uImpactOrigin;
      uniform float uImpactRadius;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position * uImpactRadius;
        p.x += uImpactOrigin.x;
        p.y = 0.012;
        p.z += uImpactOrigin.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uImpactAge;
      uniform sampler2D uNoiseTex;
      uniform vec3 uGlowCoreColor, uGlowMidColor, uInkColor;
      varying vec2 vUv;
      void main() {
        float age = max(0.0, uImpactAge);
        float u = clamp(age / 1.15, 0.0, 1.0);
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float ang = atan(c.y, c.x);
        float n = texture2D(uNoiseTex, vec2(ang * 0.45 + 0.5, r * 1.4)).b;
        float waveR = 0.18 + 0.78 * (1.0 - pow(1.0 - min(1.0, u * 1.8), 2.2));
        float ring = exp(-pow((r - waveR) / 0.10, 2.0)) * (1.0 - smoothstep(0.15, 0.72, u));
        float crack = smoothstep(0.58, 0.85, n) * (1.0 - smoothstep(0.18, 0.86, r)) * (1.0 - smoothstep(0.50, 1.0, u));
        float a = clamp(ring * 0.85 + crack * 0.75, 0.0, 1.0);
        if (a < 0.02 || r > 0.98) discard;
        vec3 col = mix(uInkColor * 1.3, uGlowMidColor * 1.2, smoothstep(0.15, 0.75, crack + ring));
        col = mix(col, uGlowCoreColor * 1.35, smoothstep(0.55, 0.95, ring));
        gl_FragColor = vec4(col, a * 0.86);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const craterMesh = new THREE.Mesh(craterGeo, craterMat);
		craterMesh.name = "ImpactCraterShockwave";
		craterMesh.userData.objectEffect = true;
		craterMesh.visible = false;
		craterMesh.frustumCulled = false;
		root.add(craterMesh);
		const TWO_PI = Math.PI * 2;
		const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
		const lerp = (a, b, t) => a + (b - a) * t;
		const smoothstep01 = (t) => {
			const x = clamp(t, 0, 1);
			return x * x * (3 - 2 * x);
		};
		const smootherstep01 = (t) => {
			const x = clamp(t, 0, 1);
			return x * x * x * (x * (x * 6 - 15) + 10);
		};
		const pulseBell = (u, a, b) => {
			if (u <= a || u >= b) return 0;
			const x = (u - a) / (b - a);
			const s = Math.sin(Math.PI * x);
			return s * s;
		};
		const asymBell = (u, a, peak, b) => {
			if (u <= a || u >= b) return 0;
			if (u <= peak) return smootherstep01((u - a) / Math.max(1e-5, peak - a));
			return 1 - smootherstep01((u - peak) / Math.max(1e-5, b - peak));
		};
		const holdPulse = (u, a, b, c, d) => smootherstep01((u - a) / Math.max(1e-5, b - a)) * (1 - smootherstep01((u - c) / Math.max(1e-5, d - c)));
		const accelSlam = (u, a, b, p = 2.2, x0 = .86) => {
			if (u <= a) return 0;
			if (u >= b) return 1;
			const x = (u - a) / Math.max(1e-5, b - a);
			const d = 1 - x0;
			const x0p1 = Math.pow(x0, p - 1);
			const A = 1 / (x0p1 * x0 + .5 * p * x0p1 * d);
			if (x <= x0) return A * Math.pow(x, p);
			const B = A * p * x0p1 / (2 * d);
			const rem = 1 - x;
			return 1 - B * rem * rem;
		};
		const impactBounce = (u, hitU, freq, decay, riseW = .018) => {
			if (u <= hitU) return 0;
			const x = u - hitU;
			const env = smootherstep01(x / Math.max(1e-5, riseW)) * Math.exp(-x * decay);
			return Math.sin(x * freq) * env;
		};
		const thudRebound = (u, hitU, width) => {
			if (u <= hitU || u >= hitU + width) return 0;
			const x = (u - hitU) / width;
			const s = Math.sin(Math.PI * x);
			return s * s * Math.pow(1 - x, .65);
		};
		const _ikPelvisEul = new THREE.Euler(0, 0, 0, "XYZ");
		const _ikPelvisMat = new THREE.Matrix4();
		const _ikPelvisInv = new THREE.Matrix4();
		const _ikFootWorldEul = new THREE.Euler(0, 0, 0, "YXZ");
		const _ikFootWorldMat = new THREE.Matrix4();
		const _ikAlignMat = new THREE.Matrix4();
		const _ikRxMat = new THREE.Matrix4();
		const _ikThighMat = new THREE.Matrix4();
		const _ikShinWorldMat = new THREE.Matrix4();
		const _ikShinInvMat = new THREE.Matrix4();
		const _ikFootLocalMat = new THREE.Matrix4();
		const _ikTmpEul = new THREE.Euler(0, 0, 0, "XYZ");
		const _ikTargetLocal = new THREE.Vector3();
		const _ikDVec = new THREE.Vector3();
		const _ikUDown = new THREE.Vector3();
		const _ikPoleLocal = new THREE.Vector3();
		const _ikXAxis = new THREE.Vector3();
		const _ikYAxis = new THREE.Vector3();
		const _ikZAxis = new THREE.Vector3();
		const _ikScratchL = {
			thighX: 0,
			thighY: 0,
			thighZ: 0,
			shinX: 0,
			footX: 0,
			footY: 0,
			footZ: 0
		};
		const _ikScratchR = {
			thighX: 0,
			thighY: 0,
			thighZ: 0,
			shinX: 0,
			footX: 0,
			footY: 0,
			footZ: 0
		};
		function solveLegIK3D(side, bodyX, bodyY, bodyZ, pelvisX, pelvisY, pelvisZ, ankleX, ankleY, ankleZ, worldFootPitch, worldFootYaw, outIk) {
			_ikPelvisEul.set(pelvisX, pelvisY, pelvisZ, "XYZ");
			_ikPelvisMat.makeRotationFromEuler(_ikPelvisEul);
			_ikPelvisInv.copy(_ikPelvisMat).transpose();
			_ikTargetLocal.set(ankleX - bodyX, ankleY - bodyY, ankleZ - bodyZ).applyMatrix4(_ikPelvisInv);
			_ikDVec.set(_ikTargetLocal.x - side * HIP_X, _ikTargetLocal.y - HIP_Y, _ikTargetLocal.z - HIP_Z);
			const rawD = Math.max(1e-5, _ikDVec.length());
			const minReach = Math.abs(L1 - L2) + .04 * (L1 + L2);
			const maxReach = (L1 + L2) * .975;
			const d = clamp(rawD, minReach, maxReach);
			_ikUDown.copy(_ikDVec).multiplyScalar(1 / rawD);
			const cosGamma = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
			const shinX = Math.acos(cosGamma) - (THETA1_0 - THETA2_0);
			const cs = Math.cos(shinX), sn = Math.sin(shinX);
			const pRestY = KNEE_DY + (ANKLE_DY * cs - ANKLE_DZ * sn);
			const pRestZ = KNEE_DZ + (ANKLE_DY * sn + ANKLE_DZ * cs);
			const aRest = Math.atan2(pRestZ, -pRestY);
			_ikPoleLocal.set(Math.sin(worldFootYaw), 0, Math.cos(worldFootYaw)).applyMatrix4(_ikPelvisInv);
			_ikYAxis.copy(_ikUDown).negate();
			_ikXAxis.crossVectors(_ikYAxis, _ikPoleLocal);
			if (_ikXAxis.lengthSq() < 1e-8) _ikXAxis.set(1, 0, 0);
			else _ikXAxis.normalize();
			_ikZAxis.crossVectors(_ikXAxis, _ikYAxis).normalize();
			_ikAlignMat.makeBasis(_ikXAxis, _ikYAxis, _ikZAxis);
			_ikRxMat.makeRotationX(aRest);
			_ikThighMat.multiplyMatrices(_ikAlignMat, _ikRxMat);
			_ikTmpEul.setFromRotationMatrix(_ikThighMat, "XYZ");
			outIk.thighX = _ikTmpEul.x;
			outIk.thighY = _ikTmpEul.y;
			outIk.thighZ = _ikTmpEul.z;
			outIk.shinX = shinX;
			_ikRxMat.makeRotationX(shinX);
			_ikShinWorldMat.multiplyMatrices(_ikPelvisMat, _ikThighMat).multiply(_ikRxMat);
			_ikShinInvMat.copy(_ikShinWorldMat).transpose();
			_ikFootWorldEul.set(worldFootPitch, worldFootYaw, 0, "YXZ");
			_ikFootWorldMat.makeRotationFromEuler(_ikFootWorldEul);
			_ikFootLocalMat.multiplyMatrices(_ikShinInvMat, _ikFootWorldMat);
			_ikTmpEul.setFromRotationMatrix(_ikFootLocalMat, "XYZ");
			outIk.footX = _ikTmpEul.x;
			outIk.footY = _ikTmpEul.y;
			outIk.footZ = _ikTmpEul.z;
			return outIk;
		}
		const ANIM_CLIPS = {
			idle: {
				name: "idle",
				duration: 2.4,
				loop: true
			},
			walk: {
				name: "walk",
				duration: 1.04,
				loop: true
			},
			cackle_taunt: {
				name: "cackle_taunt",
				duration: 2.4,
				loop: false
			},
			slash_attack: {
				name: "slash_attack",
				duration: 2.1,
				loop: false
			},
			death: {
				name: "death",
				duration: 4.2,
				loop: false
			},
			demo_sequence: {
				name: "demo_sequence",
				duration: 15.2,
				loop: true
			}
		};
		const ANIM_EVENTS = {
			walk: [{
				name: "step_left",
				time: .04
			}, {
				name: "step_right",
				time: .56
			}],
			cackle_taunt: [
				{
					name: "taunt_start",
					time: .52
				},
				{
					name: "taunt_peak",
					time: .96
				},
				{
					name: "taunt_end",
					time: 1.88
				}
			],
			slash_attack: [
				{
					name: "attack_windup",
					time: .14
				},
				{
					name: "attack_impact",
					time: .96
				},
				{
					name: "attack_recover",
					time: 1.48
				}
			],
			death: [
				{
					name: "death_hiss",
					time: 1.05
				},
				{
					name: "death_ground_impact",
					time: 2.18
				},
				{
					name: "death_settled",
					time: 3.95
				}
			],
			demo_sequence: [
				{
					name: "taunt_peak",
					time: 6.28
				},
				{
					name: "attack_impact",
					time: 8.68
				},
				{
					name: "death_ground_impact",
					time: 12
				}
			]
		};
		const POSE_KEYS = [
			"bodyX",
			"bodyY",
			"bodyZ",
			"pelvisX",
			"pelvisY",
			"pelvisZ",
			"spineX",
			"spineY",
			"spineZ",
			"neckX",
			"neckY",
			"neckZ",
			"headX",
			"headY",
			"headZ",
			"jawAngle",
			"earLY",
			"earLZ",
			"earRY",
			"earRZ",
			"hoodTailX",
			"hoodTailZ",
			"scarfX",
			"scarfZ",
			"armLX",
			"armLY",
			"armLZ",
			"forearmLX",
			"forearmLY",
			"forearmLZ",
			"handLX",
			"handLZ",
			"bombX",
			"bombY",
			"bombZ",
			"armRX",
			"armRY",
			"armRZ",
			"forearmRX",
			"forearmRY",
			"forearmRZ",
			"handRX",
			"handRY",
			"handRZ",
			"scimitarX",
			"scimitarY",
			"scimitarZ",
			"thighLX",
			"thighLY",
			"thighLZ",
			"shinLX",
			"footLX",
			"footLY",
			"footLZ",
			"thighRX",
			"thighRY",
			"thighRZ",
			"shinRX",
			"footRX",
			"footRY",
			"footRZ",
			"loinFrontX",
			"lifeGlow",
			"groundStandLock",
			"deathGroundLock",
			"slashClamp",
			"impactAge",
			"impactX",
			"impactZ",
			"impactRadius"
		];
		function createPose() {
			const p = {};
			for (let i = 0; i < POSE_KEYS.length; i++) p[POSE_KEYS[i]] = 0;
			p.bodyY = .655;
			p.lifeGlow = 1;
			p.groundStandLock = 1;
			p.impactAge = -1;
			p.impactRadius = .92;
			return p;
		}
		function copyPose(src, dst) {
			for (let i = 0; i < POSE_KEYS.length; i++) {
				const k = POSE_KEYS[i];
				dst[k] = src[k];
			}
			return dst;
		}
		function blendPosesInto(a, b, t, out) {
			for (let i = 0; i < POSE_KEYS.length; i++) {
				const k = POSE_KEYS[i];
				if (k === "impactAge" || k === "impactX" || k === "impactZ" || k === "impactRadius") out[k] = t < .5 ? a[k] : b[k];
				else out[k] = a[k] + (b[k] - a[k]) * t;
			}
			return out;
		}
		function poseDistance(a, b) {
			let sum = 0;
			for (let i = 0; i < POSE_KEYS.length; i++) {
				const k = POSE_KEYS[i];
				if (k === "impactAge" || k === "impactX" || k === "impactZ" || k === "impactRadius" || k === "lifeGlow") continue;
				const d = a[k] - b[k];
				sum += d * d;
			}
			return Math.sqrt(sum);
		}
		const ANKLE_REST_Y = .108;
		const FOOT_STANCE_X = .155;
		const FOOT_STANCE_YAW = .08;
		const SWING_LIFT_H = .146;
		const WALK_STANCE_FRAC = .56;
		function evalTreadmillFoot(phase01, side) {
			const p = (phase01 % 1 + 1) % 1;
			const zFront = .27;
			const zBack = -.23;
			const delta = .5;
			let z = 0;
			let liftY = 0;
			let footPitch = 0;
			if (p <= WALK_STANCE_FRAC) z = zFront - delta * (p / WALK_STANCE_FRAC);
			else {
				const swFrac = .43999999999999995;
				const u = (p - WALK_STANCE_FRAC) / swFrac;
				const m0 = -.5 * (swFrac / WALK_STANCE_FRAC);
				const h01 = u * u * u * (10 + u * (-15 + 6 * u));
				z = zBack + m0 * u + .8928571428571428 * h01;
				const s = Math.sin(Math.PI * u);
				liftY = SWING_LIFT_H * s * s * s * (1 + .16 * (1 - 2 * u));
				footPitch = s * s * (.24 * Math.sin(TWO_PI * u) + .04);
			}
			const soleComp = Math.max(0, Math.sqrt(footPitch * footPitch + 4e-4) - .02) * .116;
			return {
				x: side * FOOT_STANCE_X,
				y: ANKLE_REST_Y + liftY + soleComp,
				z,
				footPitch,
				yaw: side * FOOT_STANCE_YAW
			};
		}
		function sampleWalkPose(localTime, out) {
			const p = (localTime / ANIM_CLIPS.walk.duration % 1 + 1) % 1;
			const ph = p * TWO_PI;
			const dPh = ph * 2 - 1.18;
			const stepDown = Math.cos(dPh) - .1 * Math.sin(2 * dPh);
			const lag1Down = Math.cos(dPh - .44) - .09 * Math.sin(2 * (dPh - .44));
			const lag2Down = Math.cos(dPh - .84) - .08 * Math.sin(2 * (dPh - .84));
			const lag3Down = Math.cos(dPh - 1.2);
			const bodyY = .61 - .031 * stepDown;
			const bodyX = .068 * Math.sin(ph - .14) + .008 * Math.sin(3 * ph - .35);
			const bodyZ = .022 * Math.sin(dPh - .2);
			const pelvisPitch = .18 + .044 * stepDown;
			const pelvisYaw = -.175 * Math.cos(ph - .06);
			const pelvisRoll = -.096 * Math.sin(ph - .12) - .01 * Math.sin(3 * ph);
			const fL = evalTreadmillFoot(p, 1);
			const fR = evalTreadmillFoot(p + .5, -1);
			const ikL = solveLegIK3D(1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, fL.x, fL.y, fL.z, fL.footPitch, fL.yaw, _ikScratchL);
			const ikR = solveLegIK3D(-1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, fR.x, fR.y, fR.z, fR.footPitch, fR.yaw, _ikScratchR);
			out.bodyX = bodyX;
			out.bodyY = bodyY;
			out.bodyZ = bodyZ;
			out.pelvisX = pelvisPitch;
			out.pelvisY = pelvisYaw;
			out.pelvisZ = pelvisRoll;
			out.spineX = .285 + .082 * lag1Down;
			out.spineY = .305 * Math.cos(ph - .24);
			out.spineZ = -pelvisRoll * .78 + .072 * Math.sin(ph - .32);
			out.neckX = -.255 - .062 * lag1Down;
			out.neckY = -.165 * Math.cos(ph - .42);
			out.neckZ = -.052 * Math.sin(ph - .45);
			out.headX = -.155 + .068 * lag2Down;
			out.headY = -.115 * Math.cos(ph - .58);
			out.headZ = -.044 * Math.sin(ph - .62);
			out.jawAngle = .09 + .05 * lag2Down;
			out.earLY = -.22 - .14 * lag3Down;
			out.earLZ = .05 - .19 * lag3Down;
			out.earRY = .22 + .14 * lag3Down;
			out.earRZ = -.05 + .19 * lag3Down;
			out.hoodTailX = .06 + .15 * lag3Down;
			out.hoodTailZ = .18 * Math.sin(ph - .95);
			out.scarfX = .28 + .14 * lag3Down;
			out.scarfZ = 0;
			out.armLX = -.24 + .34 * Math.cos(ph - .26) + .055 * lag1Down;
			out.armLY = .2 + .11 * Math.cos(ph - .38);
			out.armLZ = .34 + .08 * Math.sin(ph - .42) + .04 * lag1Down;
			out.forearmLX = -.84 + .16 * Math.cos(ph - .68) + .13 * lag2Down;
			out.forearmLY = -.16 + .07 * Math.sin(ph - .62);
			out.forearmLZ = -.06 + .05 * Math.cos(ph - .64);
			out.handLX = .28 + .11 * Math.cos(ph - 1.06) + .14 * lag2Down;
			out.handLZ = -.06 + .08 * Math.cos(ph - .82);
			out.bombX = .1 + .11 * lag3Down;
			out.bombY = .06 * Math.sin(ph - .86);
			out.bombZ = -.06 + .08 * Math.cos(ph - .86);
			out.armRX = -.16 - .34 * Math.cos(ph - .26) + .055 * lag1Down;
			out.armRY = -.24 - .12 * Math.cos(ph - .4);
			out.armRZ = -.36 - .08 * Math.sin(ph - .44) - .04 * lag1Down;
			out.forearmRX = -.64 - .15 * Math.cos(ph - .68) + .12 * lag2Down;
			out.forearmRY = .24 - .07 * Math.sin(ph - .64);
			out.forearmRZ = .08 + .05 * Math.cos(ph - .66);
			out.handRX = .82 - .13 * Math.cos(ph - 1.08) + .12 * lag2Down;
			out.handRY = .16 + .08 * Math.sin(ph - .84);
			out.handRZ = .22 + .11 * Math.sin(ph - .88);
			out.scimitarX = .06 + .09 * lag3Down;
			out.scimitarY = .04 * Math.sin(ph - .9);
			out.scimitarZ = .05 * Math.cos(ph - .9);
			out.thighLX = ikL.thighX;
			out.thighLY = ikL.thighY;
			out.thighLZ = ikL.thighZ;
			out.shinLX = ikL.shinX;
			out.footLX = ikL.footX;
			out.footLY = ikL.footY;
			out.footLZ = ikL.footZ;
			out.thighRX = ikR.thighX;
			out.thighRY = ikR.thighY;
			out.thighRZ = ikR.thighZ;
			out.shinRX = ikR.shinX;
			out.footRX = ikR.footX;
			out.footRY = ikR.footY;
			out.footRZ = ikR.footZ;
			out.loinFrontX = -.3 - .24 * (.5 + .5 * Math.cos(2 * ph - .42));
			out.lifeGlow = 1.08 + .12 * stepDown;
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			out.slashClamp = 0;
			out.impactAge = -1;
			out.impactX = 0;
			out.impactZ = .56;
			out.impactRadius = .92;
			return out;
		}
		const HUB_POSE = sampleWalkPose(0, createPose());
		const HUB_FOOT_L = evalTreadmillFoot(0, 1);
		const HUB_FOOT_R = evalTreadmillFoot(.5, -1);
		function sampleIdlePose(localTime, out) {
			copyPose(HUB_POSE, out);
			const p = (localTime / ANIM_CLIPS.idle.duration % 1 + 1) % 1;
			const ph = p * TWO_PI;
			const zeroHarm = (k, lag) => .5 - .5 * Math.cos(k * ph - lag) - (.5 - .5 * Math.cos(-lag));
			const breath = .5 - .5 * Math.cos(ph) + .24 * Math.sin(ph) * (.5 - .5 * Math.cos(ph));
			const breathLg = zeroHarm(1, .55) + .18 * (Math.sin(ph - .55) - Math.sin(-.55));
			const weightShift = Math.sin(ph) + .26 * Math.sin(2 * ph);
			const bombHeft = asymBell(p, .12, .3, .46);
			const bombCatch = asymBell(p, .35, .42, .64);
			const bladeRoll = pulseBell(p, .52, .9);
			const scanLook = Math.sin(ph) - .38 * Math.sin(2 * ph) + .12 * Math.sin(3 * ph);
			const scanLag = Math.sin(ph - .45) - Math.sin(-.45) - .3 * (Math.sin(2 * ph - .9) - Math.sin(-.9));
			const bodyY = HUB_POSE.bodyY + .036 * breath - .034 * bombCatch - .018 * bladeRoll;
			const bodyX = HUB_POSE.bodyX + .056 * weightShift;
			const bodyZ = HUB_POSE.bodyZ - .016 * breath + .022 * bombCatch;
			const pelvisPitch = HUB_POSE.pelvisX - .052 * breath + .048 * bombCatch;
			const pelvisYaw = HUB_POSE.pelvisY + .075 * weightShift;
			const pelvisRoll = HUB_POSE.pelvisZ + .052 * weightShift;
			const ikL = solveLegIK3D(1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_L.x, HUB_FOOT_L.y, HUB_FOOT_L.z, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw, _ikScratchL);
			const ikR = solveLegIK3D(-1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_R.x, HUB_FOOT_R.y, HUB_FOOT_R.z, HUB_FOOT_R.footPitch, HUB_FOOT_R.yaw, _ikScratchR);
			out.bodyX = bodyX;
			out.bodyY = bodyY;
			out.bodyZ = bodyZ;
			out.pelvisX = pelvisPitch;
			out.pelvisY = pelvisYaw;
			out.pelvisZ = pelvisRoll;
			out.thighLX = ikL.thighX;
			out.thighLY = ikL.thighY;
			out.thighLZ = ikL.thighZ;
			out.shinLX = ikL.shinX;
			out.footLX = ikL.footX;
			out.footLY = ikL.footY;
			out.footLZ = ikL.footZ;
			out.thighRX = ikR.thighX;
			out.thighRY = ikR.thighY;
			out.thighRZ = ikR.thighZ;
			out.shinRX = ikR.shinX;
			out.footRX = ikR.footX;
			out.footRY = ikR.footY;
			out.footRZ = ikR.footZ;
			out.spineX = HUB_POSE.spineX - .115 * breath + .072 * bombCatch + .045 * bladeRoll;
			out.spineY = HUB_POSE.spineY + .145 * weightShift - .09 * bladeRoll;
			out.spineZ = HUB_POSE.spineZ - .068 * weightShift + .03 * bombCatch;
			out.neckX = HUB_POSE.neckX + .085 * breath - .045 * bombCatch;
			out.neckY = HUB_POSE.neckY + .155 * scanLook;
			out.neckZ = HUB_POSE.neckZ - .055 * scanLook;
			out.headX = HUB_POSE.headX + .065 * breathLg - .048 * bombHeft + .045 * bombCatch;
			out.headY = HUB_POSE.headY + .245 * scanLook;
			out.headZ = HUB_POSE.headZ - .105 * scanLook;
			out.jawAngle = HUB_POSE.jawAngle + .095 * breath + .085 * bombHeft + .055 * bladeRoll;
			out.earLY = HUB_POSE.earLY + .16 * breath + .14 * scanLag + .12 * bombHeft;
			out.earLZ = HUB_POSE.earLZ + .22 * bombHeft - .16 * bombCatch;
			out.earRY = HUB_POSE.earRY - .16 * breath + .14 * scanLag - .1 * bladeRoll;
			out.earRZ = HUB_POSE.earRZ - .14 * breath - .18 * bladeRoll + .12 * bombCatch;
			out.hoodTailX = HUB_POSE.hoodTailX + .12 * breathLg - .1 * bombCatch;
			out.hoodTailZ = HUB_POSE.hoodTailZ - .11 * scanLag;
			out.scarfX = HUB_POSE.scarfX + .09 * breathLg + .08 * bombCatch;
			out.scarfZ = 0;
			out.armLX = HUB_POSE.armLX - .14 * breath - .26 * bombHeft + .18 * bombCatch;
			out.armLZ = HUB_POSE.armLZ + .09 * breath + .15 * bombHeft - .08 * bombCatch;
			out.forearmLX = HUB_POSE.forearmLX - .34 * bombHeft + .32 * bombCatch;
			out.handLX = HUB_POSE.handLX - .24 * bombHeft + .3 * bombCatch;
			out.handLZ = HUB_POSE.handLZ + .14 * bombHeft - .12 * bombCatch;
			out.bombX = HUB_POSE.bombX - .18 * bombHeft + .22 * bombCatch;
			out.bombZ = HUB_POSE.bombZ + .14 * weightShift;
			out.armRX = HUB_POSE.armRX - .12 * breath + .16 * bladeRoll;
			out.armRY = HUB_POSE.armRY - .14 * bladeRoll;
			out.armRZ = HUB_POSE.armRZ - .09 * breath - .14 * bladeRoll;
			out.forearmRX = HUB_POSE.forearmRX + .14 * breathLg - .28 * bladeRoll;
			out.handRX = HUB_POSE.handRX - .14 * breathLg + .28 * bladeRoll;
			out.handRY = HUB_POSE.handRY - .22 * bladeRoll;
			out.handRZ = HUB_POSE.handRZ + .18 * bladeRoll + .08 * weightShift;
			out.scimitarX = HUB_POSE.scimitarX + .12 * bladeRoll;
			out.loinFrontX = HUB_POSE.loinFrontX - .06 * breath - .08 * bombCatch;
			out.lifeGlow = HUB_POSE.lifeGlow + .22 * breath + .24 * bombHeft;
			return out;
		}
		function sampleCackleTauntPose(localTime, out) {
			copyPose(HUB_POSE, out);
			const dur = ANIM_CLIPS.cackle_taunt.duration;
			const u = clamp(localTime / dur, 0, 1);
			const crouch = holdPulse(u, 0, .13, .2, .32);
			const stompLift = pulseBell(u, .04, .2);
			const stompStep = holdPulse(u, .07, .2, .78, .94);
			const stompRec = thudRebound(u, .195, .075);
			const boastHips = holdPulse(u, .21, .33, .73, .9);
			const boastTor = holdPulse(u, .23, .36, .74, .92);
			const boastArm = holdPulse(u, .25, .41, .72, .94);
			const boastLag = holdPulse(u, .28, .45, .73, .96);
			const ha1 = asymBell(u, .29, .375, .46);
			const ha2 = asymBell(u, .43, .505, .59);
			const ha3 = asymBell(u, .56, .65, .79) * 1.42;
			const haTotal = ha1 + ha2 + ha3;
			const haLag1 = asymBell(u - .032, .29, .375, .46);
			const haLag2 = asymBell(u - .032, .43, .505, .59);
			const haLag3 = asymBell(u - .035, .56, .65, .79) * 1.42;
			const haLag = haLag1 + haLag2 + haLag3;
			const settleDip = asymBell(u, .78, .89, 1);
			const stepBackLift = pulseBell(u, .78, .96);
			const bodyY = HUB_POSE.bodyY - .118 * crouch - .022 * stompRec + .054 * boastHips - .062 * ha1 - .065 * ha2 - .058 * ha3 - .048 * settleDip;
			const bodyX = HUB_POSE.bodyX - .055 * crouch + .042 * boastHips - .058 * ha1 + .068 * ha2 - .036 * ha3;
			const bodyZ = HUB_POSE.bodyZ - .07 * crouch + .058 * boastHips + .042 * ha1 - .038 * ha2 - .046 * ha3 - .022 * settleDip;
			const pelvisPitch = HUB_POSE.pelvisX + .18 * crouch - .22 * boastHips + .12 * ha1 + .06 * ha2 - .08 * ha3 + .07 * settleDip;
			const pelvisYaw = HUB_POSE.pelvisY - .18 * crouch + .14 * boastHips + .24 * ha1 - .26 * ha2 + .06 * ha3;
			const pelvisRoll = HUB_POSE.pelvisZ + .06 * crouch - .06 * boastHips + .1 * ha1 - .12 * ha2 + .07 * ha3;
			const footRX = HUB_FOOT_R.x - .035 * stompStep;
			const footRY = HUB_FOOT_R.y + .095 * stompLift + .075 * stepBackLift;
			const footRZ = HUB_FOOT_R.z - .11 * stompStep;
			const ikL = solveLegIK3D(1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_L.x, HUB_FOOT_L.y, HUB_FOOT_L.z, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw, _ikScratchL);
			const ikR = solveLegIK3D(-1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, footRX, footRY, footRZ, HUB_FOOT_R.footPitch, HUB_FOOT_R.yaw - .1 * stompStep, _ikScratchR);
			out.bodyX = bodyX;
			out.bodyY = bodyY;
			out.bodyZ = bodyZ;
			out.pelvisX = pelvisPitch;
			out.pelvisY = pelvisYaw;
			out.pelvisZ = pelvisRoll;
			out.thighLX = ikL.thighX;
			out.thighLY = ikL.thighY;
			out.thighLZ = ikL.thighZ;
			out.shinLX = ikL.shinX;
			out.footLX = ikL.footX;
			out.footLY = ikL.footY;
			out.footLZ = ikL.footZ;
			out.thighRX = ikR.thighX;
			out.thighRY = ikR.thighY;
			out.thighRZ = ikR.thighZ;
			out.shinRX = ikR.shinX;
			out.footRX = ikR.footX;
			out.footRY = ikR.footY;
			out.footRZ = ikR.footZ;
			out.spineX = HUB_POSE.spineX + .34 * crouch - .26 * boastTor + .28 * ha1 + .14 * ha2 - .26 * ha3 + .12 * settleDip;
			out.spineY = HUB_POSE.spineY - .24 * crouch + .1 * boastTor + .32 * ha1 - .34 * ha2 + .08 * ha3;
			out.spineZ = HUB_POSE.spineZ - .08 * crouch + .16 * ha1 - .18 * ha2 + .08 * ha3;
			out.neckX = HUB_POSE.neckX + .22 * crouch - .22 * boastTor + .1 * haLag1 - .1 * haLag2 - .28 * haLag3 + .08 * settleDip;
			out.headX = HUB_POSE.headX + .16 * crouch - .2 * boastLag + .12 * haLag1 - .12 * haLag2 - .26 * haLag3 + .09 * settleDip;
			out.headY = HUB_POSE.headY + .24 * ha1 - .28 * ha2 - .08 * ha3;
			out.headZ = HUB_POSE.headZ - .18 * ha1 + .2 * ha2 + .12 * ha3;
			out.jawAngle = HUB_POSE.jawAngle + .08 * crouch + .2 * boastTor + .58 * haTotal;
			out.earLY = HUB_POSE.earLY - .22 * crouch + .28 * boastLag + .18 * haLag;
			out.earLZ = HUB_POSE.earLZ - .18 * crouch + .34 * boastLag + .28 * haLag;
			out.earRY = HUB_POSE.earRY + .22 * crouch - .28 * boastLag - .18 * haLag;
			out.earRZ = HUB_POSE.earRZ + .18 * crouch - .34 * boastLag - .28 * haLag;
			out.hoodTailX = HUB_POSE.hoodTailX - .14 * crouch - .14 * boastLag + .18 * haLag;
			out.hoodTailZ = HUB_POSE.hoodTailZ - .18 * boastLag + .18 * (ha1 - ha2);
			out.scarfX = HUB_POSE.scarfX + .18 * crouch + .36 * boastLag + .22 * haLag;
			out.scarfZ = HUB_POSE.scarfZ + .22 * (ha1 - ha2);
			out.armLX = HUB_POSE.armLX - .34 * crouch - .48 * boastArm + .18 * haLag1 - .22 * haLag2 - .28 * haLag3 + .14 * settleDip;
			out.armLY = HUB_POSE.armLY - .14 * crouch + .14 * boastArm - .14 * haLag1 + .16 * haLag2;
			out.armLZ = HUB_POSE.armLZ - .1 * crouch + .44 * boastArm - .12 * ha1 + .22 * ha2 + .26 * ha3;
			out.forearmLX = HUB_POSE.forearmLX - .3 * crouch + .16 * boastLag - .14 * haLag1 + .2 * haLag2 + .16 * settleDip;
			out.handLX = HUB_POSE.handLX - .2 * boastLag + .18 * haLag2 + .14 * settleDip;
			out.bombX = HUB_POSE.bombX + .14 * haLag2 + .1 * haLag3;
			out.armRX = HUB_POSE.armRX + .16 * crouch - .62 * boastArm - .16 * haLag1 + .24 * haLag2 - .42 * haLag3 + .14 * settleDip;
			out.armRY = HUB_POSE.armRY - .18 * crouch + .14 * boastArm + .16 * haLag1 - .12 * haLag2;
			out.armRZ = HUB_POSE.armRZ + .12 * crouch - .5 * boastArm + .12 * ha1 - .1 * ha2 - .28 * ha3;
			out.forearmRX = HUB_POSE.forearmRX - .26 * crouch + .26 * boastLag + .16 * haLag1 - .16 * haLag2 + .14 * settleDip;
			out.handRX = HUB_POSE.handRX + .12 * crouch - .34 * boastLag + .16 * haLag1 - .18 * haLag3;
			out.handRZ = HUB_POSE.handRZ + .34 * boastLag + .12 * haLag2 + .28 * haLag3;
			out.scimitarX = HUB_POSE.scimitarX + .1 * haLag1 + .1 * haLag3;
			out.loinFrontX = HUB_POSE.loinFrontX - .22 * crouch + .16 * boastTor - .12 * haTotal;
			out.lifeGlow = HUB_POSE.lifeGlow + .28 * boastTor + .76 * haTotal;
			return out;
		}
		function sampleSlashAttackPose(localTime, out) {
			copyPose(HUB_POSE, out);
			const dur = ANIM_CLIPS.slash_attack.duration;
			const u = clamp(localTime / dur, 0, 1);
			const envHips = holdPulse(u, 0, .16, .59, .91);
			const envArm = holdPulse(u, 0, .18, .65, .96);
			const whipHips = accelSlam(u, .22, .445, 1.85, .84);
			const whipSpine = accelSlam(u, .235, .454, 1.85, .84);
			const whipShld = accelSlam(u, .248, .462, 1.85, .84);
			const whipWrist = accelSlam(u, .262, .468, 1.85, .84);
			const lungeStep = holdPulse(u, .15, .35, .68, .91);
			const lungeLiftIn = pulseBell(u, .15, .36);
			const lungeLiftBk = pulseBell(u, .69, .92);
			const plantThud = thudRebound(u, .345, .07);
			const hitSquash = thudRebound(u, .454, .14);
			const hitShud = impactBounce(u, .457, 48, 14.5, .022);
			const coilTrem = pulseBell(u, .17, .29) * Math.sin(u * 92);
			const dragThru = asymBell(u, .55, .67, .82);
			const recDip = asymBell(u, .83, .92, 1);
			const bodyY = HUB_POSE.bodyY + envHips * lerp(-.08, -.112, whipHips) - .02 * plantThud - .024 * hitSquash - .036 * recDip;
			const bodyX = HUB_POSE.bodyX + envHips * lerp(-.07, .068, whipHips) + .018 * dragThru;
			const bodyZ = HUB_POSE.bodyZ + envHips * lerp(-.075, .025, whipHips) + .155 * lungeStep + .02 * dragThru;
			const pelvisPitch = HUB_POSE.pelvisX + envHips * lerp(-.12, .18, whipHips) + .04 * hitSquash + .05 * recDip;
			const pelvisYaw = HUB_POSE.pelvisY + envHips * lerp(-.28, .22, whipHips) + .04 * dragThru;
			const pelvisRoll = HUB_POSE.pelvisZ + envHips * lerp(.08, -.08, whipHips) - .03 * dragThru;
			const ikL = solveLegIK3D(1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_L.x + .045 * lungeStep, HUB_FOOT_L.y + .115 * lungeLiftIn + .085 * lungeLiftBk, HUB_FOOT_L.z + .21 * lungeStep, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw + .06 * lungeStep, _ikScratchL);
			const ikR = solveLegIK3D(-1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_R.x, HUB_FOOT_R.y, HUB_FOOT_R.z, HUB_FOOT_R.footPitch, HUB_FOOT_R.yaw, _ikScratchR);
			out.bodyX = bodyX;
			out.bodyY = bodyY;
			out.bodyZ = bodyZ;
			out.pelvisX = pelvisPitch;
			out.pelvisY = pelvisYaw;
			out.pelvisZ = pelvisRoll;
			out.thighLX = ikL.thighX;
			out.thighLY = ikL.thighY;
			out.thighLZ = ikL.thighZ;
			out.shinLX = ikL.shinX;
			out.footLX = ikL.footX;
			out.footLY = ikL.footY;
			out.footLZ = ikL.footZ;
			out.thighRX = ikR.thighX;
			out.thighRY = ikR.thighY;
			out.thighRZ = ikR.thighZ;
			out.shinRX = ikR.shinX;
			out.footRX = ikR.footX;
			out.footRY = ikR.footY;
			out.footRZ = ikR.footZ;
			out.spineX = HUB_POSE.spineX + envHips * lerp(-.22, .3, whipSpine) + .07 * hitSquash + .03 * dragThru + .07 * recDip;
			out.spineY = HUB_POSE.spineY + envHips * lerp(-.42, .3, whipSpine) + .04 * dragThru;
			out.spineZ = HUB_POSE.spineZ + envHips * lerp(.12, -.12, whipSpine) - .03 * dragThru;
			out.neckX = HUB_POSE.neckX + envHips * lerp(.11, -.14, whipSpine) + .07 * hitShud;
			out.neckY = HUB_POSE.neckY + envHips * lerp(.28, -.24, whipSpine);
			out.headX = HUB_POSE.headX + envHips * lerp(-.07, -.06, whipSpine) + .11 * hitSquash + .08 * hitShud;
			out.headY = HUB_POSE.headY + envHips * lerp(.18, -.18, whipSpine) + .025 * coilTrem;
			out.headZ = HUB_POSE.headZ + envHips * lerp(-.08, .08, whipSpine);
			out.jawAngle = HUB_POSE.jawAngle + envArm * lerp(.26, .62, whipShld) + .14 * hitSquash;
			out.earLY = HUB_POSE.earLY - .4 * envHips * whipSpine + .15 * hitShud;
			out.earLZ = HUB_POSE.earLZ - .2 * envHips * whipSpine + .18 * hitShud;
			out.earRY = HUB_POSE.earRY + .4 * envHips * whipSpine - .15 * hitShud;
			out.earRZ = HUB_POSE.earRZ + .2 * envHips * whipSpine - .18 * hitShud;
			out.hoodTailX = HUB_POSE.hoodTailX + envArm * lerp(-.14, .22, whipWrist) + .16 * hitShud;
			out.hoodTailZ = HUB_POSE.hoodTailZ - .2 * envArm * whipWrist;
			out.scarfX = HUB_POSE.scarfX + envArm * lerp(.16, .44, whipWrist) + .22 * hitShud;
			out.scarfZ = HUB_POSE.scarfZ - .22 * envArm * whipWrist;
			out.armLX = HUB_POSE.armLX + envArm * lerp(-.44, .34, whipShld) + .06 * dragThru + .08 * recDip;
			out.armLY = HUB_POSE.armLY + envArm * lerp(-.15, .22, whipShld);
			out.armLZ = HUB_POSE.armLZ + envArm * lerp(.28, .64, whipShld) + .09 * hitShud;
			out.forearmLX = HUB_POSE.forearmLX + envArm * lerp(.18, -.22, whipWrist) + .14 * hitShud;
			out.handLX = HUB_POSE.handLX + envArm * lerp(-.16, .2, whipWrist) + .12 * hitShud;
			out.armRX = HUB_POSE.armRX + envArm * lerp(-1.12, -.9, whipShld) + .018 * coilTrem + .02 * dragThru - .05 * hitShud + .08 * recDip;
			out.armRY = HUB_POSE.armRY + envArm * lerp(.24, .08, whipShld) + .04 * dragThru;
			out.armRZ = HUB_POSE.armRZ + envArm * lerp(-.56, -.14, whipShld) + .03 * dragThru;
			out.forearmRX = HUB_POSE.forearmRX + envArm * lerp(.06, .24, whipWrist) + .02 * dragThru - .06 * hitShud;
			out.handRX = HUB_POSE.handRX + envArm * lerp(.14, .72, whipWrist) + .02 * dragThru - .06 * hitShud;
			out.handRY = HUB_POSE.handRY + envArm * lerp(.08, .04, whipWrist);
			out.handRZ = HUB_POSE.handRZ + envArm * lerp(.48, -.06, whipWrist);
			out.scimitarX = HUB_POSE.scimitarX + envArm * lerp(.1, .54, whipWrist) + .05 * hitShud;
			out.loinFrontX = HUB_POSE.loinFrontX - .34 * lungeStep - .08 * dragThru;
			out.lifeGlow = HUB_POSE.lifeGlow + envArm * lerp(.45, .98, whipWrist) + .42 * hitSquash;
			out.slashClamp = holdPulse(u, .2, .32, .84, .96);
			const impactStart = .96;
			if (localTime >= impactStart && localTime < 2.11) {
				out.impactAge = localTime - impactStart;
				out.impactX = .26;
				out.impactZ = 1.48;
				out.impactRadius = 1.1;
			} else out.impactAge = -1;
			return out;
		}
		function sampleDeathPose(localTime, out) {
			copyPose(HUB_POSE, out);
			const dur = ANIM_CLIPS.death.duration;
			const u = clamp(localTime / dur, 0, 1);
			const act1Hit = asymBell(u, 0, .075, .21);
			const act1StepLift = pulseBell(u, .04, .18);
			const act1StepBack = smootherstep01((u - .04) / .14);
			const act1Stomp = thudRebound(u, .17, .06);
			const act2Buckle = accelSlam(u, .18, .345, 1.85, .84);
			const act2KneeThud = thudRebound(u, .34, .075);
			const act2Hiss = asymBell(u, .2, .29, .4);
			const act3Tip = pulseBell(u, .35, .48);
			const act3Fall = accelSlam(u, .405, .522, 1.8, .82);
			const slamBounce = thudRebound(u, .519, .095);
			const act4WeapDrop = accelSlam(u, .39, .545, 1.8, .82);
			const weapClatter = thudRebound(u, .538, .08);
			const act4Head = accelSlam(u, .44, .562, 1.8, .82);
			const headSlap = thudRebound(u, .556, .085);
			const act4Ears = accelSlam(u, .48, .585, 1.8, .82);
			const act4UpperArm = accelSlam(u, .47, .592, 1.8, .82);
			const bombThud = thudRebound(u, .586, .095);
			const act5Twitch = asymBell(u, .74, .78, .83);
			const act5Exhale = asymBell(u, .83, .88, .95);
			const act5Cool = smootherstep01((u - .5) / .44);
			const standKneelY = HUB_POSE.bodyY - .024 * act1Hit - .018 * act1Stomp - .195 * act2Buckle + .004 * act2KneeThud;
			const bodyY = lerp(standKneelY, .145, act3Fall) + .011 * slamBounce;
			const bodyX = HUB_POSE.bodyX - .06 * act1Hit - .05 * act2Buckle - .09 * act3Fall;
			const bodyZ = HUB_POSE.bodyZ - .11 * act1Hit - .06 * act2Buckle + .09 * act3Fall;
			const kneelPitch = HUB_POSE.pelvisX - .15 * act1Hit + .18 * act2Buckle;
			const pelvisPitch = lerp(kneelPitch, 1.44, act3Fall) + .08 * act3Tip - .04 * slamBounce;
			const pelvisYaw = lerp(HUB_POSE.pelvisY - .18 * act1Hit + .14 * act2Buckle, .48, act3Fall);
			const pelvisRoll = lerp(HUB_POSE.pelvisZ + .1 * act1Hit + .06 * act2Buckle, .14, act3Fall);
			const ikBlend = 1 - act3Fall;
			const standPin = 1 - smootherstep01((u - .34) / .07);
			const stumbleLiftR = .105 * act1StepLift;
			const stumbleBackR = -.19 * act1StepBack;
			const kneePitch = kneelPitch;
			const kneeYaw = HUB_POSE.pelvisY - .18 * act1Hit + .14 * act2Buckle;
			const kneeRoll = HUB_POSE.pelvisZ + .1 * act1Hit + .06 * act2Buckle;
			const kneelBodyX = HUB_POSE.bodyX - .06 * act1Hit - .05 * act2Buckle;
			const kneelBodyZ = HUB_POSE.bodyZ - .11 * act1Hit - .06 * act2Buckle;
			const ikL = solveLegIK3D(1, kneelBodyX, standKneelY, kneelBodyZ, kneePitch, kneeYaw, kneeRoll, HUB_FOOT_L.x, HUB_FOOT_L.y, HUB_FOOT_L.z, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw, _ikScratchL);
			const ikR = solveLegIK3D(-1, kneelBodyX, standKneelY, kneelBodyZ, kneePitch, kneeYaw, kneeRoll, HUB_FOOT_R.x - .02 * act1StepBack, HUB_FOOT_R.y + stumbleLiftR, HUB_FOOT_R.z + stumbleBackR, HUB_FOOT_R.footPitch, HUB_FOOT_R.yaw, _ikScratchR);
			const restThighRX = -.04;
			const restThighRZ = .06;
			const restShinRX = .18;
			const restFootRX = .22;
			const restThighLX = -.7 - .09 * act5Twitch;
			const restThighLZ = -.35;
			const restShinLX = 1.06 + .12 * act5Twitch;
			const restFootLX = .26;
			out.bodyX = bodyX;
			out.bodyY = bodyY;
			out.bodyZ = bodyZ;
			out.pelvisX = pelvisPitch;
			out.pelvisY = pelvisYaw;
			out.pelvisZ = pelvisRoll;
			const fallMid = 4 * act3Fall * (1 - act3Fall);
			out.thighLX = lerp(restThighLX, ikL.thighX, ikBlend) - .62 * fallMid;
			out.thighLY = lerp(-.14, ikL.thighY, ikBlend);
			out.thighLZ = lerp(restThighLZ, ikL.thighZ, ikBlend) - .56 * fallMid;
			out.shinLX = lerp(restShinLX, ikL.shinX, ikBlend) + .84 * fallMid;
			out.footLX = lerp(restFootLX, ikL.footX, ikBlend);
			out.footLY = lerp(0, ikL.footY, ikBlend);
			out.footLZ = lerp(-.24, ikL.footZ, ikBlend);
			out.thighRX = lerp(restThighRX, ikR.thighX, ikBlend) - .2 * fallMid;
			out.thighRY = lerp(.18, ikR.thighY, ikBlend);
			out.thighRZ = lerp(restThighRZ, ikR.thighZ, ikBlend) + .26 * fallMid;
			out.shinRX = lerp(restShinRX, ikR.shinX, ikBlend) + .36 * fallMid;
			out.footRX = lerp(restFootRX, ikR.footX, ikBlend);
			out.footRY = lerp(0, ikR.footY, ikBlend);
			out.footRZ = lerp(.18, ikR.footZ, ikBlend);
			out.spineX = HUB_POSE.spineX - .32 * act1Hit + .24 * act2Buckle - .16 * act2Hiss - .36 * act3Fall + .09 * slamBounce - .04 * act5Exhale;
			out.spineY = HUB_POSE.spineY - .26 * act1Hit + .16 * act2Hiss + .1 * act3Fall;
			out.spineZ = HUB_POSE.spineZ + .12 * act1Hit + .06 * act3Fall - .05 * slamBounce;
			out.neckX = lerp(HUB_POSE.neckX - .24 * act1Hit + .16 * act2Buckle - .2 * act2Hiss, .78, act4Head) - .14 * headSlap;
			out.neckY = lerp(HUB_POSE.neckY + .22 * act1Hit, .2, act4Head);
			out.neckZ = lerp(HUB_POSE.neckZ + .12 * act1Hit, -.14, act4Head) + .06 * headSlap;
			out.headX = lerp(HUB_POSE.headX - .26 * act1Hit + .18 * act2Buckle - .16 * act2Hiss, -.38, act4Head) - .16 * headSlap;
			out.headY = lerp(HUB_POSE.headY + .18 * act1Hit, .56, act4Head);
			out.headZ = lerp(HUB_POSE.headZ, -.34, act4Head) + .1 * headSlap;
			out.jawAngle = HUB_POSE.jawAngle + .38 * act1Hit + .52 * act2Hiss + .24 * act4Head + .12 * headSlap + .05 * act5Exhale;
			out.earLY = lerp(HUB_POSE.earLY - .3 * act1Hit, -.45, act4Ears);
			out.earLZ = lerp(HUB_POSE.earLZ - .28 * act1Hit, -.78 - .15 * act5Twitch, act4Ears) + .22 * headSlap;
			out.earRY = lerp(HUB_POSE.earRY + .3 * act1Hit, -1.12, act3Fall);
			out.earRZ = lerp(HUB_POSE.earRZ - .28 * act1Hit, -.7, act3Fall) + .08 * headSlap;
			out.hoodTailX = lerp(HUB_POSE.hoodTailX - .14 * act1Hit, .18, act4Head) + .14 * headSlap;
			out.hoodTailZ = lerp(HUB_POSE.hoodTailZ, -.92, act4Head) + .12 * headSlap;
			out.scarfX = HUB_POSE.scarfX + .24 * act1Hit - .08 * act3Fall + .24 * slamBounce;
			out.scarfZ = HUB_POSE.scarfZ - .16 * act3Fall;
			out.armLX = lerp(HUB_POSE.armLX - .22 * act1Hit - .14 * act2Buckle, -.84, act4UpperArm) - .14 * bombThud - .05 * act5Twitch;
			out.armLY = lerp(HUB_POSE.armLY + .16 * act1Hit - .12 * act2Buckle, -.22, act4UpperArm);
			out.armLZ = lerp(HUB_POSE.armLZ + .48 * act1Hit - .05 * act3Fall, -.06, act4UpperArm) + .12 * bombThud + .06 * act5Twitch;
			out.forearmLX = lerp(HUB_POSE.forearmLX + .12 * act1Hit, -.42, act4UpperArm) - .12 * bombThud;
			out.forearmLY = lerp(HUB_POSE.forearmLY, -.14, act4UpperArm);
			out.forearmLZ = lerp(HUB_POSE.forearmLZ, .12, act4UpperArm);
			out.handLX = lerp(HUB_POSE.handLX, .02, act4UpperArm) - .12 * bombThud;
			out.bombX = lerp(HUB_POSE.bombX, .02, act4UpperArm) + .12 * bombThud;
			out.bombZ = lerp(HUB_POSE.bombZ, .04, act4UpperArm);
			out.armRX = lerp(HUB_POSE.armRX + .22 * act1Hit - .12 * act2Buckle, -3.22, act3Fall) + .1 * weapClatter;
			out.armRY = lerp(HUB_POSE.armRY - .24 * act2Buckle, .72, act3Fall);
			out.armRZ = lerp(HUB_POSE.armRZ - .24 * act1Hit - .42 * act2Buckle, -.28, act3Fall) - .08 * weapClatter;
			out.forearmRX = lerp(HUB_POSE.forearmRX + .06 * act2Buckle, -.14, act3Fall);
			out.forearmRY = lerp(HUB_POSE.forearmRY, .1, act3Fall);
			out.handRX = lerp(HUB_POSE.handRX + .12 * act2Buckle, 1.24, act4WeapDrop) - .08 * weapClatter;
			out.handRY = lerp(HUB_POSE.handRY, .12, act4WeapDrop);
			out.handRZ = lerp(HUB_POSE.handRZ + .56 * act2Buckle, 1.18, act4WeapDrop) + .12 * weapClatter;
			out.scimitarX = lerp(HUB_POSE.scimitarX + .04 * act2Buckle, .08, act4WeapDrop) + .1 * weapClatter;
			out.scimitarY = lerp(HUB_POSE.scimitarY, 0, act4WeapDrop) - .08 * weapClatter;
			out.scimitarZ = lerp(HUB_POSE.scimitarZ, 0, act4WeapDrop) + .1 * weapClatter;
			out.loinFrontX = HUB_POSE.loinFrontX - .18 * act2Buckle + .64 * act3Fall;
			out.lifeGlow = lerp(HUB_POSE.lifeGlow + .54 * act2Hiss, .08, act5Cool);
			out.groundStandLock = standPin;
			out.deathGroundLock = smootherstep01((u - .18) / .2);
			out.slashClamp = 0;
			const impactStart = 2.18;
			if (localTime >= impactStart && localTime < 3.33) {
				out.impactAge = localTime - impactStart;
				out.impactX = -.1;
				out.impactZ = .34;
				out.impactRadius = 1.24;
			} else out.impactAge = -1;
			return out;
		}
		const _seqA = createPose();
		function sampleDemoSequencePose(localTime, out) {
			const dur = ANIM_CLIPS.demo_sequence.duration;
			const t = (localTime % dur + dur) % dur;
			if (t < 2.2) return sampleIdlePose(t / 2.2 * ANIM_CLIPS.idle.duration, out);
			if (t < 5.32) return sampleWalkPose(t - 2.2, out);
			if (t < 7.72) return sampleCackleTauntPose(t - 5.32, out);
			if (t < 9.82) return sampleSlashAttackPose(t - 7.72, out);
			if (t < 14.02) return sampleDeathPose(t - 9.82, out);
			const recU = smootherstep01((t - 14.02) / 1.18);
			sampleDeathPose(ANIM_CLIPS.death.duration, _seqA);
			blendPosesInto(_seqA, HUB_POSE, recU, out);
			out.deathGroundLock = 1 - smoothstep01((recU - .85) / .15);
			return out;
		}
		function sampleClipByName(name, localTime, out) {
			if (name === "walk") return sampleWalkPose(localTime, out);
			if (name === "cackle_taunt") return sampleCackleTauntPose(localTime, out);
			if (name === "slash_attack") return sampleSlashAttackPose(localTime, out);
			if (name === "death") return sampleDeathPose(localTime, out);
			if (name === "demo_sequence") return sampleDemoSequencePose(localTime, out);
			return sampleIdlePose(localTime, out);
		}
		const _localTestV = new THREE.Vector3();
		const _rootInvTmp = new THREE.Matrix4();
		const bootContactPts = [
			new THREE.Vector3(-.072, BOOT_SOLE_Y, -.072),
			new THREE.Vector3(.072, BOOT_SOLE_Y, -.072),
			new THREE.Vector3(-.072, BOOT_SOLE_Y, .165),
			new THREE.Vector3(.072, BOOT_SOLE_Y, .165),
			new THREE.Vector3(0, BOOT_SOLE_Y, .045)
		];
		const scimitarContactPts = [
			new THREE.Vector3(0, .42, .18),
			new THREE.Vector3(0, .62, .25),
			new THREE.Vector3(0, .84, .27),
			new THREE.Vector3(0, .88, .26),
			new THREE.Vector3(0, -.22, 0)
		];
		function localToRootY(node, localPt) {
			_localTestV.copy(localPt).applyMatrix4(node.matrixWorld).applyMatrix4(_rootInvTmp);
			return _localTestV.y;
		}
		const _poseOut = createPose();
		const _poseFadeFrom = createPose();
		const _poseFadeTarget = createPose();
		const _poseFadeOut = createPose();
		const _lastAppliedPose = createPose();
		let _hasLastPose = false;
		let _fadeActive = false;
		let _fadeNeedsAnchor = false;
		let _fadeStartVfxTime = 0;
		let _fadeDuration = .24;
		function applyPose(pose) {
			rootBody.position.set(pose.bodyX, pose.bodyY, pose.bodyZ);
			pelvisGroup.rotation.set(pose.pelvisX, pose.pelvisY, pose.pelvisZ);
			spineGroup.rotation.set(pose.spineX, pose.spineY, pose.spineZ);
			neckGroup.rotation.set(pose.neckX, pose.neckY, pose.neckZ);
			headGroup.rotation.set(pose.headX, pose.headY, pose.headZ);
			jawGroup.rotation.set(pose.jawAngle, 0, 0);
			const ja = Math.max(0, pose.jawAngle);
			tauntSocket.position.set(0, JAW_HINGE_Y - .5 * JAW_MOUTH_R * Math.sin(ja), JAW_HINGE_Z + JAW_MOUTH_R * (.5 + .5 * Math.cos(ja)));
			earLGroup.rotation.set(0, pose.earLY, pose.earLZ);
			earRGroup.rotation.set(0, pose.earRY, pose.earRZ);
			hoodTailGroup.rotation.set(pose.hoodTailX, 0, pose.hoodTailZ);
			scarfTailGroup.rotation.set(pose.scarfX, 0, 0);
			upperArmL.rotation.set(pose.armLX, pose.armLY, pose.armLZ);
			forearmL.rotation.set(pose.forearmLX, pose.forearmLY, pose.forearmLZ);
			handL.rotation.set(pose.handLX, 0, pose.handLZ);
			bombLGroup.rotation.set(pose.bombX, pose.bombY, pose.bombZ);
			upperArmR.rotation.set(pose.armRX, pose.armRY, pose.armRZ);
			forearmR.rotation.set(pose.forearmRX, pose.forearmRY, pose.forearmRZ);
			handR.rotation.set(pose.handRX, pose.handRY, pose.handRZ);
			scimitarRGroup.rotation.set(pose.scimitarX, pose.scimitarY, pose.scimitarZ);
			thighL.rotation.set(pose.thighLX, pose.thighLY, pose.thighLZ);
			shinL.rotation.set(pose.shinLX, 0, 0);
			footL.rotation.set(pose.footLX, pose.footLY, pose.footLZ);
			thighR.rotation.set(pose.thighRX, pose.thighRY, pose.thighRZ);
			shinR.rotation.set(pose.shinRX, 0, 0);
			footR.rotation.set(pose.footRX, pose.footRY, pose.footRZ);
			loinFrontGroup.rotation.set(pose.loinFrontX, 0, 0);
			sharedUniforms.uLifeGlow.value = pose.lifeGlow;
			const showImpact = pose.impactAge >= 0 && pose.impactAge < 1.15 && params.emberIntensity > .01;
			dustMesh.visible = showImpact;
			craterMesh.visible = showImpact;
			if (showImpact) {
				sharedUniforms.uImpactAge.value = pose.impactAge;
				sharedUniforms.uImpactOrigin.value.set(pose.impactX, 0, pose.impactZ);
				sharedUniforms.uImpactRadius.value = pose.impactRadius;
			} else sharedUniforms.uImpactAge.value = -1;
			root.updateMatrixWorld(true);
			_rootInvTmp.copy(root.matrixWorld).invert();
			if (pose.groundStandLock > .001 && pose.deathGroundLock < .5) {
				const standW = smoothstep01(pose.groundStandLock) * (1 - smoothstep01(pose.deathGroundLock * 2));
				let minBootY = Infinity;
				for (let i = 0; i < bootContactPts.length; i++) {
					const yL = localToRootY(footL, bootContactPts[i]);
					const yR = localToRootY(footR, bootContactPts[i]);
					if (yL < minBootY) minBootY = yL;
					if (yR < minBootY) minBootY = yR;
				}
				const targetSoleY = .003;
				rootBody.position.y += (targetSoleY - minBootY) * standW;
				root.updateMatrixWorld(true);
			}
			if (pose.slashClamp > .001) {
				let minBladeY = Infinity;
				for (let i = 0; i < scimitarContactPts.length; i++) {
					const by = localToRootY(scimitarRGroup, scimitarContactPts[i]);
					if (by < minBladeY) minBladeY = by;
				}
				if (minBladeY < .025) {
					const lift = (.025 - minBladeY) * pose.slashClamp;
					scimitarRGroup.rotation.x -= lift * .72;
					upperArmR.rotation.x -= lift * .34;
					root.updateMatrixWorld(true);
				}
			}
			if (pose.deathGroundLock > .001) {
				const dLock = smoothstep01(pose.deathGroundLock * 4);
				let minBodyY = Infinity;
				for (let bi = 0; bi < boneList.length; bi++) {
					const verts = boneExtremeVerts[bi];
					if (!verts) continue;
					const b = boneList[bi];
					for (let k = 0; k < verts.length; k++) {
						const py = localToRootY(b, verts[k]);
						if (py < minBodyY) minBodyY = py;
					}
				}
				if (minBodyY < .016) {
					rootBody.position.y += (.016 - minBodyY) * dLock;
					root.updateMatrixWorld(true);
				}
			}
			copyPose(pose, _lastAppliedPose);
			_hasLastPose = true;
			_rootInv.copy(root.matrixWorld).invert();
			for (let i = 0; i < boneList.length; i++) boneMatrices[i].multiplyMatrices(_rootInv, boneList[i].matrixWorld);
		}
		let currentAnimation = "idle";
		let currentQuality = "high";
		const eventListeners = /* @__PURE__ */ new Set();
		const firedEvents = /* @__PURE__ */ new Set();
		let lastEventTime = -1;
		const _spawnPos = new THREE.Vector3();
		const _spawnQuat = new THREE.Quaternion();
		const _spawnDir = new THREE.Vector3();
		function getSpawnTransform(socketName) {
			root.updateMatrixWorld(true);
			const resolvedName = socketName || (currentAnimation === "cackle_taunt" ? "taunt" : "weaponImpact");
			const sock = resolvedName === "taunt" ? tauntSocket : resolvedName === "bombThrow" ? bombThrowSocket : weaponImpactSocket;
			sock.getWorldPosition(_spawnPos);
			sock.getWorldQuaternion(_spawnQuat);
			_spawnDir.set(0, 0, 1).applyQuaternion(_spawnQuat).normalize();
			return {
				position: _spawnPos.clone(),
				quaternion: _spawnQuat.clone(),
				direction: _spawnDir.clone()
			};
		}
		function dispatchAnimationEvents(clipName, localTime) {
			const evList = ANIM_EVENTS[clipName];
			if (localTime < lastEventTime) firedEvents.clear();
			lastEventTime = localTime;
			if (!evList || eventListeners.size === 0) return;
			for (let i = 0; i < evList.length; i++) {
				const ev = evList[i];
				const key = `${clipName}:${ev.name}`;
				if (localTime >= ev.time && !firedEvents.has(key)) {
					firedEvents.add(key);
					const isTaunt = ev.name.includes("taunt") || ev.name.includes("hiss");
					const isWeapon = ev.name.startsWith("attack_");
					const sock = isTaunt ? tauntSocket : isWeapon ? weaponImpactSocket : null;
					const spawn = isTaunt ? getSpawnTransform("taunt") : isWeapon ? getSpawnTransform("weaponImpact") : null;
					const payload = {
						name: ev.name,
						type: ev.name,
						event: ev.name,
						animation: clipName,
						time: ev.time,
						socket: sock,
						spawn
					};
					eventListeners.forEach((fn) => fn(payload, spawn));
				}
			}
		}
		function applyParticleCounts() {
			const qMult = currentQuality === "low" ? .45 : currentQuality === "medium" ? .72 : 1;
			const eMult = clamp(params.emberIntensity, 0, 2);
			emberGeo.instanceCount = Math.min(EMBER_COUNT, Math.round(EMBER_COUNT * Math.min(1, eMult) * qMult));
			smokeGeo.instanceCount = Math.min(SMOKE_COUNT, Math.round(SMOKE_COUNT * Math.min(1, eMult) * qMult));
			dustGeo.instanceCount = Math.min(DUST_COUNT, Math.round(DUST_COUNT * Math.min(1, eMult) * qMult));
			emberMesh.visible = eMult > .01 && emberGeo.instanceCount > 0;
			smokeMesh.visible = eMult > .01 && smokeGeo.instanceCount > 0;
		}
		function update(timeSec, vfxTimeSec) {
			const clip = ANIM_CLIPS[currentAnimation] || ANIM_CLIPS.idle;
			const rawT = Number.isFinite(timeSec) ? timeSec : 0;
			const localTime = clip.loop ? (rawT % clip.duration + clip.duration) % clip.duration : clamp(rawT, 0, clip.duration);
			const shaderT = Number.isFinite(vfxTimeSec) ? vfxTimeSec : rawT;
			sharedUniforms.uTime.value = localTime;
			sharedUniforms.uVfxTime.value = shaderT;
			let pose = sampleClipByName(currentAnimation, localTime, _poseOut);
			if (_fadeActive) {
				if (_fadeNeedsAnchor) {
					_fadeStartVfxTime = shaderT;
					_fadeNeedsAnchor = false;
				}
				if (shaderT < _fadeStartVfxTime - 1e-6) _fadeActive = false;
				else {
					const fadeU = _fadeDuration > 1e-5 ? (shaderT - _fadeStartVfxTime) / _fadeDuration : 1;
					if (fadeU >= 1) _fadeActive = false;
					else pose = blendPosesInto(_poseFadeFrom, pose, smootherstep01(fadeU), _poseFadeOut);
				}
			}
			applyPose(pose);
			dispatchAnimationEvents(currentAnimation, localTime);
		}
		function cancelFade() {
			_fadeActive = false;
			_fadeNeedsAnchor = false;
		}
		function setAnimation(name, opts) {
			if (!ANIM_CLIPS[name]) return ANIM_CLIPS[currentAnimation];
			if ((!opts || opts.fade !== false) && _hasLastPose) {
				copyPose(_lastAppliedPose, _poseFadeFrom);
				sampleClipByName(name, 0, _poseFadeTarget);
				const dist = poseDistance(_poseFadeFrom, _poseFadeTarget);
				if (dist >= 1e-7) {
					const customDur = opts && Number.isFinite(opts.fadeDuration) ? opts.fadeDuration : null;
					const autoDur = Math.min(.62, Math.max(.18, .16 + dist * .11));
					_fadeDuration = customDur !== null ? Math.max(0, customDur) : autoDur;
					_fadeActive = _fadeDuration > 1e-5;
					_fadeNeedsAnchor = _fadeActive;
				} else {
					_fadeActive = false;
					_fadeNeedsAnchor = false;
				}
			} else {
				_fadeActive = false;
				_fadeNeedsAnchor = false;
			}
			currentAnimation = name;
			firedEvents.clear();
			lastEventTime = -1;
			return ANIM_CLIPS[currentAnimation];
		}
		function setParams(next = {}) {
			Object.assign(params, next);
			if (next.skinColor !== void 0) sharedUniforms.uSkinColor.value.set(params.skinColor);
			if (next.armorColor !== void 0) sharedUniforms.uArmorColor.value.set(params.armorColor);
			if (next.clothColor !== void 0) sharedUniforms.uClothColor.value.set(params.clothColor);
			if (next.glowCoreColor !== void 0) sharedUniforms.uGlowCoreColor.value.set(params.glowCoreColor);
			if (next.glowMidColor !== void 0) sharedUniforms.uGlowMidColor.value.set(params.glowMidColor);
			if (next.inkColor !== void 0) sharedUniforms.uInkColor.value.set(params.inkColor);
			if (next.glowIntensity !== void 0) sharedUniforms.uGlowIntensity.value = params.glowIntensity;
			if (next.emberIntensity !== void 0) applyParticleCounts();
			if (next.outlineWidth !== void 0) {
				sharedUniforms.uOutlineWidth.value = params.outlineWidth;
				outlineMesh.visible = params.outlineWidth > 5e-4;
			}
			if (next.scale !== void 0) root.scale.setScalar(params.scale);
		}
		function setQuality(level) {
			if (level !== "high" && level !== "medium" && level !== "low") return;
			currentQuality = level;
			applyParticleCounts();
		}
		applyParticleCounts();
		root.scale.setScalar(params.scale);
		update(0, 0);
		let disposed = false;
		function dispose() {
			if (disposed) return;
			disposed = true;
			eventListeners.clear();
			disposables.geometries.forEach((g) => g.dispose());
			disposables.materials.forEach((m) => m.dispose());
			_GoblinSharedTextures.release();
			root.clear();
		}
		return {
			group: root,
			sockets: {
				weaponImpact: weaponImpactSocket,
				bombThrow: bombThrowSocket,
				taunt: tauntSocket
			},
			get currentAnimation() {
				return currentAnimation;
			},
			get cycleDuration() {
				return (ANIM_CLIPS[currentAnimation] || ANIM_CLIPS.idle).duration;
			},
			getAnimations: () => Object.values(ANIM_CLIPS).map((c) => ({ ...c })),
			getAnimationEvents: (name) => ANIM_EVENTS[name] ? ANIM_EVENTS[name].map((e) => ({ ...e })) : [],
			onAnimationEvent(cb) {
				if (typeof cb === "function") eventListeners.add(cb);
				return () => eventListeners.delete(cb);
			},
			getSpawnTransform,
			setAnimation,
			cancelFade,
			setParams,
			setQuality,
			update,
			dispose
		};
	}

//#endregion
//#region src/objects/goblin-raider-spec.js
/** @typedef {{key:string,label:string,en:string,type?:string,min?:number,max?:number,step?:number,default:number|string}} Control */
	/** @returns {Control} */
	const color = (key, label, en, value) => ({
		key,
		label,
		en,
		type: "color",
		default: value
	});
	/** @returns {Control} */
	const range = (key, label, en, min, max, step, value) => ({
		key,
		label,
		en,
		min,
		max,
		step,
		default: value
	});
	const goblinRaiderSpec = {
		model: "goblin-raider",
		zh: "哥布林掠奪者",
		english: "Goblin Raider",
		category: "creatures",
		description: {
			zh: "戴兜帽與噴火背包的哥布林掠奪者，手持彎刀和火彈，內含待機、疾走、狂笑、斬擊與倒地 6 種動作。",
			en: "A hooded goblin raider with a flame pack, saw-scimitar and fire-bomb, featuring 6 animations from sneaky run and cackle to slash and collapse."
		},
		colors: [
			"#4c6e2f",
			"#2d2f36",
			"#ff6814"
		],
		weapon: false,
		plant: false,
		animated: true,
		materialFamily: "goblin-raider",
		builderSource: "goblin-raider",
		animations: [
			{
				id: "idle",
				zh: "警戒待機",
				en: "Alert idle"
			},
			{
				id: "walk",
				zh: "狡猾疾走",
				en: "Sneaky run"
			},
			{
				id: "cackle_taunt",
				zh: "狂笑挑釁",
				en: "Manic cackle"
			},
			{
				id: "slash_attack",
				zh: "彎刀突襲",
				en: "Scimitar slash"
			},
			{
				id: "death",
				zh: "狼狽倒地",
				en: "Defeat sprawl"
			},
			{
				id: "demo_sequence",
				zh: "完整展示",
				en: "Full showcase"
			}
		],
		controls: [
			color("skinColor", "哥布林膚色", "Goblin skin color", "#4c6e2f"),
			color("armorColor", "黑鐵裝備", "Scrap iron color", "#2d2f36"),
			color("clothColor", "兜帽戰巾", "Hood & scarf color", "#752028"),
			color("glowCoreColor", "焰心亮色", "Flame core glow", "#fff3b0"),
			color("glowMidColor", "爆焰光色", "Pyro ember color", "#ff6814"),
			color("inkColor", "墨線輪廓", "Ink outline color", "#100c16"),
			range("glowIntensity", "火光與目光亮度", "Flame & eye glow", 0, 2.2, .05, 1.35),
			range("emberIntensity", "火星與煙霧量", "Embers & smoke", 0, 2, .05, 1.15),
			range("outlineWidth", "描邊粗細", "Outline width", 0, .04, .001, .01)
		]
	};

//#endregion
//#region src/objects/stats.js
	function countObjectTriangles(group) {
		let total = 0;
		group.traverse((o) => {
			if (!o.isMesh || o.userData.previewHelper || o.userData.objectEffect) return;
			const g = o.geometry, available = g.index?.count ?? g.attributes.position.count;
			const start = Math.min(available, g.drawRange.start), count = Math.min(available - start, g.drawRange.count);
			total += Math.floor(count / 3) * (o.isInstancedMesh ? o.count : 1);
		});
		return total;
	}

//#endregion
//#region src/objects/goblin-raider.js
	function mergeGeometries(geometries) {
		if (!geometries.length) return null;
		const isIndexed = geometries[0].index !== null;
		const attrMeta = Object.keys(geometries[0].attributes).map((name) => {
			const a = geometries[0].attributes[name];
			let totalCount = 0;
			for (let i = 0; i < geometries.length; i++) totalCount += geometries[i].attributes[name].count;
			return {
				name,
				itemSize: a.itemSize,
				normalized: a.normalized,
				ArrayType: a.array.constructor,
				out: new a.array.constructor(totalCount * a.itemSize),
				offset: 0
			};
		});
		let indexTotal = 0;
		let totalVertices = 0;
		for (let i = 0; i < geometries.length; i++) {
			const g = geometries[i];
			if (g.index !== null !== isIndexed) throw new Error("mergeGeometries: cannot mix indexed and non-indexed geometries");
			totalVertices += g.attributes.position.count;
			if (isIndexed) indexTotal += g.index.count;
		}
		const indexOut = isIndexed ? new (totalVertices > 65535 ? Uint32Array : Uint16Array)(indexTotal) : null;
		let vertexOffset = 0;
		let indexOffset = 0;
		for (let i = 0; i < geometries.length; i++) {
			const g = geometries[i];
			const vCount = g.attributes.position.count;
			for (let j = 0; j < attrMeta.length; j++) {
				const m = attrMeta[j];
				const attr = g.attributes[m.name];
				m.out.set(attr.array, m.offset);
				m.offset += attr.array.length;
			}
			if (isIndexed) {
				const idx = g.index.array;
				for (let k = 0; k < idx.length; k++) indexOut[indexOffset + k] = idx[k] + vertexOffset;
				indexOffset += idx.length;
			}
			vertexOffset += vCount;
		}
		const merged = new three.BufferGeometry();
		for (let j = 0; j < attrMeta.length; j++) {
			const m = attrMeta[j];
			merged.setAttribute(m.name, new three.BufferAttribute(m.out, m.itemSize, m.normalized));
		}
		if (isIndexed) merged.setIndex(new three.BufferAttribute(indexOut, 1));
		return merged;
	}
	const defaultOptions = Object.fromEntries(goblinRaiderSpec.controls.map((c) => [c.key, c.default]));
	const startTime = 0;
	function createGoblinRaider(options = {}) {
		const settings = { ...defaultOptions };
		function apply(values) {
			for (const control of goblinRaiderSpec.controls) {
				const value = values[control.key];
				if (control.type === "color") {
					if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) settings[control.key] = value;
				} else if (Number.isFinite(value)) settings[control.key] = Math.min(control.max, Math.max(control.min, value));
			}
		}
		apply(options);
		const initial = { ...settings };
		const asset = createGoblinRaider$1(three, mergeGeometries, {
			...settings,
			scale: 1
		});
		const group = new three.Group();
		group.name = goblinRaiderSpec.model;
		group.userData = {
			units: "meters",
			origin: "base-center"
		};
		const materialSet = /* @__PURE__ */ new Set();
		asset.group.traverse((o) => {
			if (!o.isMesh) return;
			if (o.material) materialSet.add(o.material);
			if (o.isInstancedMesh || o.material?.transparent) o.userData.objectEffect = true;
		});
		const materials = [...materialSet];
		group.add(asset.group);
		let time = startTime;
		let vfxTime = startTime;
		let disposed = false;
		const clipMeta = new Map(asset.getAnimations().map((c) => [c.name, c]));
		function setTime(seconds) {
			if (disposed || !Number.isFinite(seconds)) return;
			const clip = clipMeta.get(asset.currentAnimation) || {
				duration: asset.cycleDuration,
				loop: true
			};
			const dur = clip.duration || 2.4;
			time = clip.loop ? (seconds % dur + dur) % dur : Math.max(0, Math.min(dur, seconds));
			vfxTime = seconds;
			asset.cancelFade();
			asset.update(time, vfxTime);
		}
		setTime(startTime);
		group.updateMatrixWorld(true);
		const modelBounds = new three.Box3();
		const tmpV = new three.Vector3();
		asset.group.traverse((o) => {
			if (!o.isMesh || o.userData.objectEffect) return;
			const pos = o.geometry.attributes.position;
			const boneIdx = o.geometry.attributes.aBoneIdx;
			const boneMats = o.material?.uniforms?.uBoneMatrices?.value;
			if (boneIdx && boneMats) for (let i = 0; i < pos.count; i++) {
				const b = boneMats[Math.round(boneIdx.getX(i))];
				tmpV.fromBufferAttribute(pos, i).applyMatrix4(b).applyMatrix4(asset.group.matrixWorld);
				modelBounds.expandByPoint(tmpV);
			}
			else for (let i = 0; i < pos.count; i++) {
				tmpV.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
				modelBounds.expandByPoint(tmpV);
			}
		});
		const animationBounds = modelBounds.clone().expandByScalar(.32);
		animationBounds.max.y += .36;
		const stats = Object.freeze({ triangles: countObjectTriangles(group) });
		function setOptions(values = {}) {
			if (disposed) return;
			apply(values);
			asset.setParams({
				...settings,
				scale: 1
			});
			asset.update(time, vfxTime);
		}
		function setAnimation(name, opts) {
			if (disposed) return asset.getAnimations().find((c) => c.name === asset.currentAnimation);
			const clip = asset.setAnimation(name, opts);
			time = 0;
			asset.update(0, vfxTime);
			return clip;
		}
		return {
			group,
			materials,
			modelBounds,
			animationBounds,
			stats,
			sockets: asset.sockets,
			get currentAnimation() {
				return asset.currentAnimation;
			},
			get cycleDuration() {
				return asset.cycleDuration;
			},
			get currentTime() {
				return time;
			},
			get settings() {
				return { ...settings };
			},
			setTime,
			setOptions,
			setAnimation,
			getAnimations: () => asset.getAnimations(),
			getAnimationEvents: (name) => asset.getAnimationEvents(name),
			onAnimationEvent: (cb) => asset.onAnimationEvent(cb),
			getSpawnTransform: (socketName) => asset.getSpawnTransform(socketName),
			setQuality: (level) => asset.setQuality(level),
			update(dt) {
				if (disposed || !Number.isFinite(dt) || dt <= 0) return;
				const clip = clipMeta.get(asset.currentAnimation) || {
					duration: asset.cycleDuration,
					loop: true
				};
				const dur = clip.duration || 2.4;
				vfxTime += dt;
				time = clip.loop ? ((time + dt) % dur + dur) % dur : Math.max(0, Math.min(dur, time + dt));
				asset.update(time, vfxTime);
			},
			reset() {
				if (disposed) return;
				setOptions(initial);
				asset.cancelFade();
				asset.setAnimation("idle", { fade: false });
				setTime(startTime);
			},
			dispose() {
				if (disposed) return;
				disposed = true;
				group.removeFromParent();
				asset.dispose();
				group.clear();
			}
		};
	}

//#endregion
//#region src/objects/scifi-material.js
	const sciFiEnvironments = /* @__PURE__ */ new WeakMap();
	function createSciFiEnvironment(renderer) {
		let entry = sciFiEnvironments.get(renderer);
		if (!entry) {
			const width = 256, height = 128, data = new Float32Array(width * height * 4);
			for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
				const u = (x + .5) / width, v = (y + .5) / height, sky = .16 + .28 * Math.sin(v * Math.PI), i = (y * width + x) * 4;
				const softbox = (cx, cy, w, h) => Math.max(0, 1 - Math.pow(Math.abs(u - cx) / w, 10)) * Math.max(0, 1 - Math.pow(Math.abs(v - cy) / h, 10));
				const key = softbox(.2, .34, .07, .21) * 3.8, fill = softbox(.69, .4, .12, .13) * 2.1, rim = softbox(.92, .37, .025, .24) * 3;
				data[i] = sky + key + fill * .82 + rim;
				data[i + 1] = sky + key * .97 + fill * .92 + rim * .91;
				data[i + 2] = sky + key * .9 + fill + rim * .78;
				data[i + 3] = 1;
			}
			const source = new three.DataTexture(data, width, height, three.RGBAFormat, three.FloatType);
			source.mapping = three.EquirectangularReflectionMapping;
			source.needsUpdate = true;
			const saved = {
				target: renderer.getRenderTarget(),
				face: renderer.getActiveCubeFace(),
				mip: renderer.getActiveMipmapLevel(),
				viewport: renderer.getViewport(new three.Vector4()),
				scissor: renderer.getScissor(new three.Vector4()),
				test: renderer.getScissorTest(),
				auto: renderer.autoClear
			};
			const pmrem = new three.PMREMGenerator(renderer);
			let target;
			try {
				target = pmrem.fromEquirectangular(source);
			} finally {
				source.dispose();
				pmrem.dispose();
				renderer.setRenderTarget(saved.target, saved.face, saved.mip);
				renderer.setViewport(saved.viewport);
				renderer.setScissor(saved.scissor);
				renderer.setScissorTest(saved.test);
				renderer.autoClear = saved.auto;
			}
			entry = {
				target,
				refs: 0
			};
			sciFiEnvironments.set(renderer, entry);
		}
		entry.refs++;
		let released = false;
		return {
			texture: entry.target.texture,
			dispose() {
				if (released) return;
				released = true;
				if (--entry.refs === 0) {
					entry.target.dispose();
					sciFiEnvironments.delete(renderer);
				}
			}
		};
	}

//#endregion
//#region src/objects/demo.js
	function buildObjectDemo(T, spec, renderer, options, createObject) {
		const object = createObject(spec, options), scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .01, 100);
		const authoredTree = spec.materialFamily === "watercolor-tree", spreadingTree = spec.model === "watercolor-tree-v4", divineFlameDragon = spec.model === "divine-flame-dragon", fireDragon = spec.model === "fire-dragon", orcWarlord = spec.model === "orc-warlord", goblinRaider = spec.model === "goblin-raider", stylizedCreature = divineFlameDragon || fireDragon || orcWarlord || goblinRaider;
		scene.background = new T.Color(stylizedCreature ? "#232732" : authoredTree ? "#1b2320" : "#e4e0d6");
		scene.add(object.group);
		const environment = spec.materialFamily === "scifi" ? createSciFiEnvironment(renderer) : null;
		if (environment) scene.environment = environment.texture;
		const light = new T.DirectionalLight("#fff4df", 2.5);
		light.position.set(-3, 6, 5);
		scene.add(light, light.target);
		scene.add(new T.HemisphereLight("#eff6ff", "#a19383", 2));
		const baseline = authoredTree || stylizedCreature ? [] : object.createBaseline?.() ?? object.materials.map((m) => new T.MeshStandardMaterial({
			color: m.color,
			roughness: 1,
			vertexColors: m.vertexColors
		}));
		let width = 640, height = 440, time = 0, turn = 0, disposed = false;
		let motion = {
			rotate: true,
			wind: !!spec.plant || !!spec.animated,
			fire: true
		};
		const settings = {
			...object.settings,
			...Object.fromEntries((spec.controls ?? []).filter((c) => c.type !== "color").map((c) => [c.key, options?.[c.key] ?? c.default]))
		};
		object.group.updateMatrixWorld(true);
		const bounds = object.animationBounds?.clone() ?? object.modelBounds?.clone() ?? new T.Box3().setFromObject(object.group), center = bounds.getCenter(new T.Vector3());
		let radius = 0;
		const point = new T.Vector3();
		if (stylizedCreature && object.animationBounds) radius = bounds.getBoundingSphere(new T.Sphere()).radius;
		else {
			object.group.traverse((o) => {
				if (!o.isMesh || o.userData.objectEffect || o.userData.previewHelper) return;
				const p = o.geometry.attributes.position;
				for (let i = 0; i < p.count; i++) {
					point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
					radius = Math.max(radius, point.distanceTo(center));
				}
			});
			radius += spec.plant ? .18 : 0;
			if (object.animationBounds) radius = Math.max(radius, bounds.getBoundingSphere(new T.Sphere()).radius);
		}
		const baseCenter = center.clone().add(new T.Vector3(0, divineFlameDragon ? .35 : orcWarlord ? .16 : goblinRaider ? .16 : 0, 0)), orbitTarget = baseCenter.clone();
		const initialDirection = new T.Vector3(fireDragon || divineFlameDragon ? 3.4 : orcWarlord || goblinRaider ? 2.5 : 3, divineFlameDragon ? 1.35 : fireDragon ? 1.2 : orcWarlord || goblinRaider ? 1.05 : spreadingTree ? 1.15 : 2, orcWarlord || goblinRaider ? 4.4 : divineFlameDragon ? 4.2 : 4).normalize(), framingDirection = initialDirection.clone();
		let distance = 1, fireFraming = false;
		const markerResources = [], markers = [];
		if (object.firePoints) {
			const dot = new T.SphereGeometry(.033, 10, 6), tip = new T.ConeGeometry(.035, .09, 8), line = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, .2)]), material = new T.MeshBasicMaterial({
				color: "#f09034",
				depthWrite: false
			}), lineMaterial = new T.LineBasicMaterial({
				color: "#db7428",
				depthWrite: false
			});
			markerResources.push(dot, tip, line, material, lineMaterial);
			for (const anchor of object.firePoints) {
				const marker = new T.Group();
				marker.name = "preview-marker-" + anchor.name;
				marker.visible = false;
				if (spec.weapon) marker.scale.setScalar(.4);
				const sphere = new T.Mesh(dot, material), cone = new T.Mesh(tip, material);
				cone.rotation.x = Math.PI / 2;
				cone.position.z = .2;
				marker.add(sphere, cone, new T.Line(line, lineMaterial));
				marker.traverse((o) => o.userData.previewHelper = true);
				anchor.add(marker);
				markers.push({
					anchor,
					marker
				});
			}
		}
		function setFirePointMarkers(show, id = "auto") {
			for (const { anchor, marker } of markers) marker.visible = show && (id === "auto" || anchor.name === id);
		}
		function fit() {
			object.group.updateMatrixWorld(true);
			const framed = fireFraming && object.fireBounds ? bounds.clone().union(object.fireBounds).applyMatrix4(object.group.matrixWorld) : null, fitPoints = [];
			if (framed) {
				for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) fitPoints.push(new T.Vector3(x, y, z).applyMatrix4(object.group.matrixWorld));
				for (const anchor of object.firePoints) {
					const start = anchor.getWorldPosition(new T.Vector3()), direction = new T.Vector3(0, 0, 1).applyQuaternion(anchor.getWorldQuaternion(new T.Quaternion()));
					for (const d of [0, object.fireDistance]) {
						const p = start.clone().addScaledVector(direction, d), pad = spec.model === "arc-turret" ? .95 : spec.model === "missile-turret" ? .28 : .21;
						for (const x of [-pad, pad]) for (const y of [-pad, pad]) for (const z of [-pad, pad]) fitPoints.push(p.clone().add(new T.Vector3(x, y, z)));
					}
				}
				framed.setFromPoints(fitPoints);
			}
			const focus = framed ? framed.getCenter(new T.Vector3()) : baseCenter, extent = framed ? framed.getBoundingSphere(new T.Sphere()).radius : radius;
			orbitTarget.copy(focus).multiplyScalar(settings.scale ?? 1);
			distance = extent * (settings.scale === void 0 ? divineFlameDragon ? 1.78 : fireDragon ? 1.68 : orcWarlord ? 2.28 : goblinRaider ? 2.58 : spreadingTree ? 2.05 : 3.3 : 3.8 * Math.max(1, settings.scale / 1.2)) / Math.min(1, camera.aspect);
			if (framed) {
				const right = new T.Vector3().crossVectors(camera.up, framingDirection).normalize(), up = new T.Vector3().crossVectors(framingDirection, right).normalize(), tanV = Math.tan(camera.fov * Math.PI / 360), tanH = tanV * camera.aspect;
				distance = 0;
				for (const point of fitPoints) {
					const v = point.clone().sub(focus);
					distance = Math.max(distance, v.dot(framingDirection) + Math.max(Math.abs(v.dot(up)) / tanV, Math.abs(v.dot(right)) / tanH));
				}
				distance *= 1.08;
			}
			camera.position.copy(orbitTarget).addScaledVector(framed ? framingDirection : initialDirection, distance);
			camera.near = Math.max(.002, radius * .015);
			camera.far = Math.max(radius, extent) * 40 + 10;
			camera.lookAt(orbitTarget);
			camera.updateProjectionMatrix();
			camera.updateMatrixWorld();
		}
		function resize(w, h, ratio = 1) {
			width = Math.max(1, Math.round(w * ratio));
			height = Math.max(1, Math.round(h * ratio));
			const oldAspect = camera.aspect;
			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			if (oldAspect !== camera.aspect) fit();
		}
		function render({ view = "after" } = {}) {
			if (disposed) return;
			const saved = {
				size: renderer.getSize(new T.Vector2()),
				ratio: renderer.getPixelRatio(),
				target: renderer.getRenderTarget(),
				viewport: renderer.getViewport(new T.Vector4()),
				scissor: renderer.getScissor(new T.Vector4()),
				test: renderer.getScissorTest(),
				auto: renderer.autoClear,
				color: renderer.getClearColor(new T.Color()),
				alpha: renderer.getClearAlpha(),
				space: renderer.outputColorSpace,
				tone: renderer.toneMapping,
				exposure: renderer.toneMappingExposure,
				shadow: renderer.shadowMap.enabled
			};
			const assign = (plain) => object.group.traverse((o) => {
				if (o.isMesh) {
					const i = (plain ? object.materials : baseline).indexOf(o.material);
					if (i >= 0) o.material = (plain ? baseline : object.materials)[i];
				}
			});
			baseline.forEach((m, i) => {
				const source = object.materials[i];
				if (m.uniforms) {
					for (const key of ["uTime", "uBrush"]) m.uniforms[key].value = source.uniforms[key].value;
					for (const key of [
						"uPrimary",
						"uSecondary",
						"uAccent"
					]) m.uniforms[key].value.copy(source.uniforms[key].value);
				} else m.color.copy(source.color);
			});
			try {
				renderer.setPixelRatio(1);
				renderer.setSize(width, height, false);
				renderer.setRenderTarget(null);
				renderer.setViewport(0, 0, width, height);
				renderer.setScissorTest(false);
				renderer.autoClear = true;
				renderer.outputColorSpace = T.SRGBColorSpace;
				renderer.toneMapping = spec.materialFamily === "scifi" ? T.ACESFilmicToneMapping : T.NoToneMapping;
				renderer.toneMappingExposure = 1;
				renderer.shadowMap.enabled = false;
				if (baseline.length && view === "before") {
					assign(true);
					renderer.render(scene, camera);
				} else if (baseline.length && view === "split") {
					renderer.setScissorTest(true);
					renderer.setScissor(0, 0, Math.floor(width / 2), height);
					assign(true);
					renderer.render(scene, camera);
					assign(false);
					renderer.setScissor(Math.floor(width / 2), 0, width - Math.floor(width / 2), height);
					renderer.render(scene, camera);
				} else renderer.render(scene, camera);
			} finally {
				assign(false);
				renderer.setRenderTarget(saved.target);
				renderer.setViewport(saved.viewport);
				renderer.setScissor(saved.scissor);
				renderer.setScissorTest(saved.test);
				renderer.autoClear = saved.auto;
				renderer.setClearColor(saved.color, saved.alpha);
				renderer.outputColorSpace = saved.space;
				renderer.toneMapping = saved.tone;
				renderer.toneMappingExposure = saved.exposure;
				renderer.shadowMap.enabled = saved.shadow;
			}
		}
		function setOptions(values = {}) {
			const v = { ...values };
			const oldScale = settings.scale;
			object.setOptions(v);
			Object.assign(settings, object.settings);
			for (const c of spec.controls ?? []) {
				if (c.type === "color" || !Number.isFinite(v[c.key])) continue;
				settings[c.key] = Math.min(c.max, Math.max(c.min, v[c.key]));
			}
			object.group.scale.setScalar(settings.scale ?? 1);
			for (const m of object.materials) {
				if (m.userData.watercolor) {
					for (const [u, k] of [
						["wcWash", "wash"],
						["wcPaper", "paper"],
						["wcPigment", "pigment"]
					]) if (settings[k] !== void 0) m.userData.watercolor[u].value = settings[k];
				}
				if (m.uniforms?.uBrush && settings.brush !== void 0) m.uniforms.uBrush.value = settings.brush;
			}
			if (oldScale !== settings.scale) fit();
		}
		function reset() {
			time = turn = 0;
			object.reset();
			setOptions(settings);
			object.group.rotation.y = 0;
			fireFraming = false;
			fit();
		}
		function fire(pointId) {
			if (!object.fire) return;
			framingDirection.copy(camera.position).sub(orbitTarget).normalize();
			motion.fire = true;
			fireFraming = true;
			object.fire(pointId && pointId !== "auto" ? { pointId } : {});
			fit();
		}
		function seek(seconds) {
			if (disposed || !Number.isFinite(seconds)) return;
			object.setTime?.(seconds);
			time = object.currentTime ?? seconds;
		}
		function timeline() {
			const duration = object.cycleDuration ?? 0;
			const current = object.currentTime ?? (duration ? (time % duration + duration) % duration : time);
			const clip = typeof object.getAnimations === "function" ? object.getAnimations().find((a) => a.name === object.currentAnimation) : null;
			return {
				time: current,
				duration,
				loop: clip ? clip.loop !== false : true
			};
		}
		setOptions(options);
		fit();
		resize(width, height);
		return {
			scene,
			camera,
			object,
			orbitTarget,
			orbitMin: radius * .7,
			orbitMax: radius * (spec.firing ? 20 : 12),
			render,
			resize,
			reset,
			seek,
			fire,
			stopFire() {
				object.stopFire?.();
			},
			setFirePointMarkers,
			setAnimation(name) {
				object.setAnimation?.(name);
			},
			setMotion(v) {
				motion = {
					...motion,
					...v
				};
			},
			update(dt) {
				const delta = Math.max(0, Math.min(.1, dt || 0));
				time += delta;
				if (motion.wind || motion.fire && object.firing?.active) object.update(delta);
				if (motion.rotate) {
					turn += delta;
					object.group.rotation.y = turn * .3;
				}
			},
			setOptions,
			dispose() {
				if (disposed) return;
				disposed = true;
				for (const { marker } of markers) marker.removeFromParent();
				markerResources.forEach((r) => r.dispose());
				object.dispose();
				baseline.forEach((m) => m.dispose());
				scene.environment = null;
				environment?.dispose();
				scene.clear();
			},
			get isAnimating() {
				return motion.rotate || motion.wind || !!(motion.fire && object.firing?.active);
			},
			get timeline() {
				return timeline();
			},
			get settings() {
				return { ...settings };
			},
			get dimensions() {
				return {
					width,
					height
				};
			},
			get elapsed() {
				return time;
			}
		};
	}

//#endregion
exports.buildObjectDemo = buildObjectDemo;
exports.createRuntimeObject = createGoblinRaider;
return exports;
})({}, THREE);
const buildObjectDemo = __vfxModule.buildObjectDemo;
const createRuntimeObject = __vfxModule.createRuntimeObject;

export const defaultOptions={"skinColor":"#4c6e2f","armorColor":"#2d2f36","clothColor":"#752028","glowCoreColor":"#fff3b0","glowMidColor":"#ff6814","inkColor":"#100c16","glowIntensity":1.35,"emberIntensity":1.15,"outlineWidth":0.01};
export function createGameObject(options={}){return createRuntimeObject({...defaultOptions,...options});}
export default createGameObject;
