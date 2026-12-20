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
// 00GameDevs — Orc Warlord / 獸人戰將; three@0.187.0.
// const orc = createGameObject(); scene.add(orc.group);
// Switch animations: orc.setAnimation('idle' | 'walk' | 'war_roar' | 'cleave_attack' | 'death' | 'demo_sequence');
// Sockets & events: orc.onAnimationEvent((ev, spawn) => { ... }); or orc.sockets.weaponImpact / orc.sockets.roar / orc.getSpawnTransform().
// In your render loop: orc.update(deltaSeconds). Or use orc.setTime(seconds) / orc.setQuality('high' | 'medium' | 'low').
// Units: meters; Y up; origin at base center. Call orc.dispose() when finished.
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

//#region src/objects/orc-warlord-core.js
	const _OrcSharedTextures = {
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
					nData[idx + 3] = tileFbm(u * 2 + .31, v * .5 + .67, 6, 3) * 255 | 0;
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
				jitterX[k] = hash2(cx, cy, 101) * .74;
				jitterY[k] = hash2(cx + 17, cy + 41, 107) * .74;
				cellIds[k] = hash2(cx + 59, cy + 73, 131);
			}
			const pData = new Uint8Array(pSize * pSize * 4);
			for (let y = 0; y < pSize; y++) {
				const v = y / pSize;
				for (let x = 0; x < pSize; x++) {
					const u = x / pSize;
					const wx = (tileFbm(u + .11, v + .39, 4, 2) - .5) * .28;
					const wy = (tileFbm(u + .63, v + .21, 4, 2) - .5) * .28;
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
					const scar = tileFbm(u * 1.5 + .29, v * 3 + .47, 4, 3);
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
	function createOrcWarlord$1(THREE, mergeGeometriesFn, userOptions = {}) {
		const params = Object.assign({
			skinColor: "#3f5e32",
			armorColor: "#2c3340",
			leatherColor: "#4d261c",
			runeCoreColor: "#fff2ba",
			runeMidColor: "#ff6a12",
			inkColor: "#100d16",
			runeIntensity: 1.35,
			emberIntensity: 1.15,
			outlineWidth: .011,
			scale: 1
		}, userOptions);
		const root = new THREE.Group();
		root.name = "OrcWarlordRoot";
		const { noiseTex, plateTex } = _OrcSharedTextures.acquire(THREE);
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
		const MAX_BONES = 22;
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
		const batchedTuskGeos = [];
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
			uLeatherColor: { value: new THREE.Color(params.leatherColor) },
			uRuneCoreColor: { value: new THREE.Color(params.runeCoreColor) },
			uRuneMidColor: { value: new THREE.Color(params.runeMidColor) },
			uInkColor: { value: new THREE.Color(params.inkColor) },
			uRuneIntensity: { value: params.runeIntensity },
			uOutlineWidth: { value: params.outlineWidth },
			uLinearOutput: { value: 0 },
			uBoneMatrices: { value: boneMatrices },
			uLifeGlow: { value: 1 },
			uImpactAge: { value: -1 },
			uImpactOrigin: { value: new THREE.Vector3(0, 0, .72) },
			uImpactRadius: { value: 1.25 }
		};
		const bodyArmorMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uPlateTex: sharedUniforms.uPlateTex,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uSkinColor: sharedUniforms.uSkinColor,
				uArmorColor: sharedUniforms.uArmorColor,
				uLeatherColor: sharedUniforms.uLeatherColor,
				uRuneCoreColor: sharedUniforms.uRuneCoreColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uRuneIntensity: sharedUniforms.uRuneIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aMatId;
      attribute float aEmissive;
      attribute float aWear;
      attribute float aAo;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[22];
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
      uniform float uVfxTime, uRuneIntensity, uLifeGlow;
      uniform sampler2D uPlateTex, uNoiseTex;
      uniform vec3 uSkinColor, uArmorColor, uLeatherColor, uRuneCoreColor, uRuneMidColor, uInkColor;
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
        vec3 sc = vObjPos * vec3(1.85, 1.65, 1.85);
        vec4 pSample = texture2D(uPlateTex, sc.yz) * wn.x
                     + texture2D(uPlateTex, sc.xz) * wn.y
                     + texture2D(uPlateTex, sc.xy) * wn.z;
        vec4 nSample = texture2D(uNoiseTex, sc.yz * 1.35) * wn.x
                     + texture2D(uNoiseTex, sc.xz * 1.35) * wn.y
                     + texture2D(uNoiseTex, sc.xy * 1.35) * wn.z;

        float edgeDist = pSample.r * 0.65;
        float cellId = pSample.g;
        float brush = pSample.b;
        float grain = nSample.b;
        float streak = nSample.a;

        int matKind = int(floor(vMatId + 0.5));
        float life = clamp(uLifeGlow, 0.08, 2.2);
        float ao = clamp(vAo, 0.14, 1.0);
        vec3 col = vec3(0.0);

        if (matKind == 0) {
          // CHANNEL 0: AAA Thick-Painted Battle-Scarred Orc Flesh (chiseled planes + painterly brush grain + zero clay sheen!)
          vec3 n = normalize(mix(smoothN, faceN, 0.20));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float grainTex = (brush - 0.5) * 0.24 + (grain - 0.5) * 0.16;
          float painterly = smoothstep(-0.36, 0.62, ndl + grainTex) * mix(0.36, 1.08, ao);
          float cel = ndl > 0.36 ? 1.24 : (ndl > -0.04 ? 0.94 : 0.60);
          vec3 deepShadow = mix(vec3(0.035, 0.045, 0.095), uSkinColor * vec3(0.24, 0.32, 0.42), 0.54);
          vec3 midSkin = uSkinColor * vec3(0.98, 1.04, 0.78);
          vec3 hiSkin = uSkinColor * vec3(1.44, 1.48, 0.94) + vec3(0.08, 0.09, 0.02);
          col = mix(deepShadow, midSkin, smoothstep(0.05, 0.52, painterly * cel));
          col = mix(col, hiSkin, smoothstep(0.54, 0.96, painterly * cel));
          // Crisp painterly brushstroke & battle-weathered pore texture
          col *= (0.82 + 0.30 * brush) * (0.90 + 0.18 * streak);
          // Warm subsurface bounce along muscle terminator + fiery forge reflection
          float sss = smoothstep(-0.22, 0.08, ndl) * (1.0 - smoothstep(0.08, 0.36, ndl)) * ao;
          col += vec3(0.085, 0.046, 0.014) * sss * (0.65 + 0.50 * grain);
          col += mix(vec3(0.08, 0.15, 0.22), uSkinColor * 0.52, 0.42) * ndf * 0.42 * ao;
          // Tight matte-oil highlight (eliminates plastic toy look!)
          float skinSpec = smoothstep(0.78, 0.95, dot(reflect(-KEY_DIR, n), viewDir)) * ao;
          col += vec3(0.24, 0.30, 0.16) * skinSpec * (0.48 + 0.52 * brush);
          // Bold dark-crimson tribal war-paint streaks (vWear > 0.74) & chiseled pale battle scars (0.50..0.72)
          float paintMask = smoothstep(0.74, 0.90, vWear) * smoothstep(0.36, 0.64, brush + (grain - 0.5) * 0.30);
          vec3 warPaint = mix(vec3(0.16, 0.018, 0.026), vec3(0.72, 0.085, 0.055), clamp(painterly + 0.16, 0.0, 1.0));
          col = mix(col, warPaint, paintMask * 0.92);
          float scarMask = (1.0 - smoothstep(0.70, 0.76, vWear)) * smoothstep(0.50, 0.68, vWear) * smoothstep(0.68, 0.86, pSample.a);
          col = mix(col, col * vec3(1.28, 0.96, 0.84) + vec3(0.07, 0.035, 0.02), scarMask * 0.68);
          col *= mix(0.26, 1.0, ao);
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.3);
          col += vec3(0.26, 0.42, 0.40) * fres * smoothstep(-0.15, 0.78, n.y) * 0.64 * ao;
          col += uRuneMidColor * max(0.0, dot(n, UNDER_DIR)) * 0.22 * min(1.5, life) * ao;
        } else if (matKind == 1 || matKind == 7) {
          // CHANNEL 1 / 7: Pitch-Dark Molten-Cracked Obsidian Siege Steel (Channel 7 adds crisp zero-tri Baroque Gold Trim Border!)
          vec3 facetTilt = vec3(
            fract(cellId * 13.7) - 0.5,
            fract(cellId * 29.3) - 0.5,
            fract(cellId * 41.1) - 0.5
          ) * 0.22;
          vec3 n = normalize(mix(smoothN, faceN, 0.52) + facetTilt);
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float ramp = smoothstep(-0.34, 0.70, ndl + (brush - 0.5) * 0.22);
          float cel = ndl > 0.42 ? 1.36 : (ndl > 0.02 ? 0.90 : 0.46);
          vec3 darkIron = mix(vec3(0.020, 0.026, 0.055), uArmorColor * vec3(0.24, 0.30, 0.46), 0.52);
          vec3 midSteel = uArmorColor * vec3(0.92, 1.04, 1.30) + vec3(0.02, 0.038, 0.075);
          vec3 brightEdge = uArmorColor * vec3(1.65, 1.82, 2.15) + vec3(0.20, 0.26, 0.38);
          col = mix(darkIron, midSteel, clamp((ramp * cel - 0.14) * 0.96, 0.0, 1.0)) * (0.76 + 0.32 * cellId);
          float bevel = smoothstep(0.030, 0.072, edgeDist) * (1.0 - smoothstep(0.072, 0.155, edgeDist));
          col += vec3(0.24, 0.32, 0.48) * bevel * smoothstep(-0.14, 0.68, ndl + 0.26);
          float edgeWear = smoothstep(0.54, 0.96, vWear) * (0.48 + 0.52 * brush);
          col = mix(col, brightEdge, edgeWear * smoothstep(-0.12, 0.68, ndl + 0.22) * 0.48);
          float spec = smoothstep(0.66, 0.86, dot(reflect(-KEY_DIR, n), viewDir));
          col += vec3(0.76, 0.86, 1.05) * spec * (0.68 + 0.38 * brush);
          col += vec3(0.09, 0.15, 0.28) * ndf * 0.65;
          float aa = max(0.011, fwidth(edgeDist) * 1.05);
          float seam = 1.0 - smoothstep(0.008 - aa, 0.034 + aa, edgeDist);
          float tightHalo = 1.0 - smoothstep(0.014, 0.056, edgeDist);
          float lavaPulse = 0.82 + 0.18 * sin(uVfxTime * 3.8 + cellId * 12.56 + vObjPos.y * 5.0);
          float lavaPocket = smoothstep(0.56, 0.86, grain * 0.62 + vWear * 0.42) * smoothstep(0.68, 0.92, vWear);
          float lavaStrength = lavaPocket * clamp(uRuneIntensity * 0.78, 0.0, 1.6) * lavaPulse * smoothstep(0.16, 0.86, life);
          vec3 coldSeam = mix(col, uInkColor * 0.35, seam * 0.82);
          vec3 magmaSeam = mix(uRuneMidColor * 1.40, uRuneCoreColor * 1.65, smoothstep(0.50, 0.95, seam * lavaPulse));
          col = mix(coldSeam, magmaSeam, seam * lavaStrength);
          col += uRuneMidColor * tightHalo * lavaStrength * 0.18;
          // Built-in Baroque Engraved Gold Filigree Border Frame on Channel 7 Plates (ZERO extra trim geometry!)
          if (matKind == 7) {
            float uHalf = abs(fract(vUv.x * 2.0) - 0.5) * 2.0; // 0 at center ridge, 1 at side edges
            float vDist = abs(vUv.y - 0.5) * 2.0;              // 0 at center, 1 at top/bottom bevel
            float edgeD = max(uHalf, vDist);
            float inGold = smoothstep(0.74, 0.80, edgeD);
            float inkLine = smoothstep(0.68, 0.73, edgeD) * (1.0 - smoothstep(0.75, 0.80, edgeD));
            if (inGold > 0.01 || inkLine > 0.01) {
              float gScroll = smoothstep(-0.26, 0.44, sin(vObjPos.x * 62.0 + vObjPos.y * 48.0 + brush * 5.0) * cos(vObjPos.z * 62.0 - vObjPos.y * 54.0 + grain * 4.5));
              float gRamp = smoothstep(-0.34, 0.68, ndl + (brush - 0.5) * 0.18 + (gScroll - 0.5) * 0.22);
              vec3 gCol = mix(vec3(0.085, 0.042, 0.018), vec3(0.52, 0.34, 0.12), smoothstep(0.04, 0.54, gRamp));
              gCol = mix(gCol, vec3(1.00, 0.82, 0.42), smoothstep(0.52, 0.94, gRamp));
              gCol = mix(vec3(0.08, 0.04, 0.02), gCol * 1.15, mix(0.46, 1.0, gScroll));
              gCol += vec3(1.0, 0.90, 0.58) * smoothstep(0.60, 0.84, dot(reflect(-KEY_DIR, n), viewDir)) * 0.72;
              col = mix(col, uInkColor * 0.45, inkLine * 0.82);
              col = mix(col, gCol, inGold);
            }
          }
          col *= mix(0.26, 1.0, ao);
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.1);
          col += vec3(0.46, 0.64, 0.94) * fres * smoothstep(-0.18, 0.85, n.y) * 0.90;
          col += uRuneMidColor * pow(max(0.0, dot(n, UNDER_DIR)), 1.8) * 0.34 * min(1.5, life);
        } else if (matKind == 2) {
          // CHANNEL 2: Antique Engraved Baroque War-Bronze & Forged Filigree Gold (zero smooth yellow plastic!)
          vec3 n = normalize(mix(smoothN, faceN, 0.42));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          // Procedural baroque filigree scrollwork & hammered metallic relief!
          float scrollA = sin(vObjPos.x * 62.0 + vObjPos.y * 48.0 + brush * 5.2);
          float scrollB = cos(vObjPos.z * 62.0 - vObjPos.y * 54.0 + grain * 4.8);
          float filigree = smoothstep(-0.28, 0.46, scrollA * scrollB);
          float groove = 1.0 - smoothstep(0.015, 0.052, edgeDist);
          float relief = clamp(filigree * 0.72 + (1.0 - groove) * 0.28, 0.0, 1.0);
          float ramp = smoothstep(-0.34, 0.68, ndl + (brush - 0.5) * 0.20 + (relief - 0.5) * 0.22);
          vec3 antiqueCrevice = vec3(0.085, 0.042, 0.018);
          vec3 bronzeMid = vec3(0.50, 0.32, 0.12);
          vec3 goldHi = vec3(1.00, 0.82, 0.42);
          col = mix(antiqueCrevice, bronzeMid, smoothstep(0.04, 0.54, ramp));
          col = mix(col, goldHi, smoothstep(0.52, 0.94, ramp) * (0.64 + 0.36 * vWear));
          // Deep darkened filigree engravings + raised gleaming gold relief edges
          col = mix(antiqueCrevice * 0.9, col * 1.14, mix(0.44, 1.0, relief));
          float spec = smoothstep(0.60, 0.84, dot(reflect(-KEY_DIR, n), viewDir));
          col += vec3(1.0, 0.90, 0.58) * spec * (0.55 + 0.45 * relief);
          col += vec3(0.22, 0.16, 0.08) * ndf * 0.52;
          col *= (0.86 + 0.24 * brush) * mix(0.32, 1.0, ao);
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.1);
          col += vec3(0.95, 0.72, 0.36) * fres * 0.64;
          col += uRuneMidColor * max(0.0, dot(n, UNDER_DIR)) * 0.34 * min(1.6, life);
        } else if (matKind == 3) {
          // CHANNEL 3: Stitched Oxblood Battle-Leather (<0.65) OR Gold-Embroidered Royal-Crimson War-Cloth (>=0.65)
          vec3 n = normalize(mix(smoothN, faceN, 0.24));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float ramp = smoothstep(-0.34, 0.70, ndl + (streak - 0.5) * 0.26);
          float isCloth = smoothstep(0.60, 0.72, vWear);
          vec3 leatherBase = mix(uInkColor * 1.15, uLeatherColor * vec3(0.48, 0.40, 0.46), 0.58);
          vec3 leatherLit = uLeatherColor * vec3(1.36, 1.14, 0.94) + vec3(0.05, 0.022, 0.012);
          float leatherCrack = 1.0 - (1.0 - smoothstep(0.012, 0.048, edgeDist)) * 0.40;
          vec3 cL = mix(leatherBase, leatherLit, ramp) * leatherCrack * (0.80 + 0.34 * mix(brush, streak, 0.5));
          vec3 clothShadow = vec3(0.085, 0.014, 0.026);
          vec3 clothLit = vec3(0.66, 0.075, 0.095) * (0.84 + 0.32 * brush);
          vec3 cC = mix(clothShadow, clothLit, ramp);
          // Damask royal brocade weave + gleaming antique-gold border embroidery + scorched battle-soot hem!
          float weave = 0.5 + 0.5 * sin(vUv.x * 84.0 + vUv.y * 24.0) * sin(vUv.y * 84.0 - vUv.x * 24.0);
          cC *= (0.88 + 0.20 * weave);
          float borderSide = (1.0 - smoothstep(0.035, 0.075, vUv.x)) + smoothstep(0.925, 0.965, vUv.x);
          float borderHem = smoothstep(0.74, 0.78, vUv.y) * (1.0 - smoothstep(0.81, 0.85, vUv.y));
          float goldFiligree = clamp(borderSide + borderHem, 0.0, 1.0) * (0.72 + 0.28 * sin(vUv.y * 28.0 + vUv.x * 20.0));
          vec3 goldTrim = mix(vec3(0.42, 0.26, 0.09), vec3(0.98, 0.78, 0.36), clamp(ramp + 0.15, 0.0, 1.0));
          cC = mix(cC, goldTrim, goldFiligree * 0.86);
          float sootHem = smoothstep(0.83, 0.98, vUv.y);
          cC = mix(cC, uInkColor * 0.72, sootHem * 0.65);
          col = mix(cL, cC, isCloth) * mix(0.32, 1.0, ao);
          col += mix(uLeatherColor * 0.30, vec3(0.28, 0.06, 0.08), isCloth) * ndf * 0.48;
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
          col += mix(vec3(0.28, 0.22, 0.18), vec3(0.56, 0.16, 0.14), isCloth) * fres * 0.52;
        } else if (matKind == 4) {
          // CHANNEL 4: Distinct Wet Seared-Crimson Inner Mouth Palate, Gums & Sculpted Tongue
          vec3 n = normalize(mix(smoothN, faceN, 0.18));
          float ndl = max(0.0, dot(n, KEY_DIR));
          float ndf = max(0.0, dot(n, FILL_DIR));
          float ridge = 0.5 + 0.5 * sin(vObjPos.z * 52.0 + abs(vObjPos.x) * 28.0 + (brush - 0.5) * 3.0);
          float lit = (0.48 + 0.60 * ndl + 0.36 * ndf) * mix(0.45, 1.0, ao);
          vec3 deepCrimson = vec3(0.18, 0.022, 0.032);
          vec3 wetFlesh = vec3(0.76, 0.11, 0.11) * (0.84 + 0.30 * brush);
          col = mix(deepCrimson, wetFlesh, smoothstep(0.18, 0.82, ridge * 0.60 + vWear * 0.45)) * lit;
          float wetSpec = pow(max(0.0001, dot(reflect(-KEY_DIR, n), viewDir)), 14.0);
          col += vec3(1.0, 0.74, 0.66) * wetSpec * 0.62;
        } else if (matKind == 5) {
          // CHANNEL 5: Rich Multi-Tone Charcoal Dire-Wolf Fur Mantle & Braided War-Hair (crisp painted fur locks!)
          vec3 n = normalize(mix(smoothN, faceN, 0.26));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float strand = 0.5 + 0.5 * sin(vUv.x * 64.0 + streak * 7.5 + vObjPos.y * 28.0);
          float fineStrand = 0.5 + 0.5 * sin(vUv.x * 128.0 - vObjPos.z * 32.0 + brush * 6.0);
          float lock = strand * 0.65 + fineStrand * 0.35;
          vec3 furRoot = vec3(0.045, 0.040, 0.058);
          vec3 furMid = vec3(0.22, 0.18, 0.16);
          vec3 furTip = vec3(0.54, 0.48, 0.44);
          vec3 baseFur = mix(furRoot, mix(furMid, furTip, smoothstep(0.32, 0.90, vWear)), smoothstep(-0.30, 0.64, ndl) * (0.42 + 0.58 * lock));
          col = baseFur * mix(0.28, 1.0, ao) + vec3(0.09, 0.085, 0.105) * ndf * 0.48;
          float sheen = pow(max(0.0001, dot(reflect(-KEY_DIR, n), viewDir)), 10.0);
          col += vec3(0.46, 0.44, 0.50) * sheen * (0.30 + 0.70 * lock) * ao;
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
          col += vec3(0.38, 0.36, 0.42) * fres * 0.56;
          col += uRuneMidColor * max(0.0, dot(n, UNDER_DIR)) * 0.22 * min(1.5, life);
        } else {
          // CHANNEL 6: Ancient Cracked Demon-Bone, Trophy Skulls & Ribbed War-Horns (weathered ivory/umber, razor contrast!)
          vec3 n = normalize(mix(smoothN, faceN, 0.42));
          float ndl = dot(n, KEY_DIR);
          float ndf = max(0.0, dot(n, FILL_DIR));
          float rib = 0.82 + 0.24 * sin(vUv.y * 48.0 + grain * 3.5);
          float crack = 1.0 - (1.0 - smoothstep(0.015, 0.055, edgeDist)) * 0.52;
          vec3 boneRoot = vec3(0.14, 0.095, 0.062);
          vec3 boneMid = vec3(0.58, 0.47, 0.33);
          vec3 boneTip = vec3(0.90, 0.82, 0.65);
          vec3 baseBone = mix(boneRoot, mix(boneMid, boneTip, smoothstep(0.30, 0.90, vWear)), smoothstep(0.04, 0.70, vWear + 0.14));
          vec3 shBone = mix(vec3(0.05, 0.04, 0.068), baseBone * 0.34, 0.50);
          col = mix(shBone, baseBone * 1.08, smoothstep(-0.24, 0.60, ndl + (brush - 0.5) * 0.22));
          col *= rib * crack * (0.84 + 0.26 * brush) * mix(0.08, 1.0, ao * ao);
          col += baseBone * 0.20 * ndf * ao;
          float spec = smoothstep(0.72, 0.90, dot(reflect(-KEY_DIR, n), viewDir));
          col += vec3(0.38, 0.33, 0.24) * spec * ao;
          float fres = pow(max(0.0001, 1.0 - max(0.0, dot(n, viewDir))), 2.4);
          col += vec3(0.48, 0.42, 0.32) * fres * 0.44 * ao;
          col += uRuneMidColor * max(0.0, dot(n, UNDER_DIR)) * 0.24 * min(1.5, life) * ao;
        }

        // Blazing Molten War-Runes, Superheated Axe Cutting Edge, Molten Horn Tips & Trophy-Skull Furnace Eyes
        if (vEmissive > 0.02) {
          float pulse = 0.86 + 0.14 * sin(uVfxTime * 4.5 + vObjPos.y * 6.5 + cellId * 6.2831);
          float runeNoise = smoothstep(0.12, 0.84, vEmissive + (grain - 0.44) * 0.28);
          float coreHot = smoothstep(0.50, 0.95, vEmissive * (0.86 + 0.34 * grain));
          vec3 hotCol = mix(vec3(0.98, 0.18, 0.03), uRuneMidColor * 1.32, smoothstep(0.08, 0.54, vEmissive));
          vec3 glowCol = mix(hotCol, uRuneCoreColor * 1.56, coreHot);
          float gain = uRuneIntensity * pulse * clamp(life, 0.08, 2.2);
          col = mix(col, glowCol * (1.02 + 0.42 * gain), runeNoise * clamp(0.18 + 0.82 * life, 0.0, 1.0));
          col += uRuneMidColor * vEmissive * 0.40 * gain;
        }

        // Dramatic silhouette rim so blackened iron, fur & dark-olive skin pop off dark arena
        float backRim = pow(max(0.0001, 1.0 - max(0.0, dot(smoothN, viewDir))), 2.6)
                      * max(0.0, dot(smoothN, RIM_DIR) + 0.42);
        col += vec3(0.32, 0.42, 0.58) * backRim * 0.62 * mix(0.45, 1.0, ao);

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
      uniform mat4 uBoneMatrices[22];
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
		const tuskMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute float aTuskGrad;
      uniform mat4 uBoneMatrices[22];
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
      uniform vec3 uInkColor, uRuneMidColor;
      uniform float uLifeGlow;
      varying vec3 vViewNormal, vViewDir;
      varying float vGrad;
      void main() {
        vec3 n = normalize(vViewNormal);
        vec3 lightDir = normalize(vec3(0.44, 0.76, 0.47));
        float ndl = dot(n, lightDir);
        float rib = 0.90 + 0.14 * sin(vGrad * 34.0);
        vec3 baseRoot = vec3(0.32, 0.24, 0.16);
        vec3 midIvory = vec3(0.76, 0.68, 0.52);
        vec3 ivoryTip = vec3(0.97, 0.93, 0.82);
        vec3 ivory = mix(baseRoot, mix(midIvory, ivoryTip, smoothstep(0.28, 0.88, vGrad)), smoothstep(0.02, 0.45, vGrad)) * rib;
        vec3 shaded = mix(mix(uInkColor * 1.3, ivory * 0.46, 0.58), ivory * 1.10, smoothstep(-0.24, 0.56, ndl));
        float spec = smoothstep(0.74, 0.92, dot(reflect(-lightDir, n), normalize(vViewDir)));
        shaded += vec3(0.40, 0.36, 0.28) * spec;
        float rim = pow(max(0.0001, 1.0 - max(0.0, dot(n, normalize(vViewDir)))), 2.3);
        shaded += mix(vec3(0.50, 0.46, 0.38), uRuneMidColor, 0.30) * rim * 0.45 * clamp(uLifeGlow, 0.15, 1.6);
        gl_FragColor = vec4(shaded, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uRuneCoreColor: sharedUniforms.uRuneCoreColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uRuneIntensity: sharedUniforms.uRuneIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec3 aEyeLocal;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[22];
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
      uniform float uVfxTime, uRuneIntensity, uLifeGlow;
      uniform vec3 uRuneCoreColor, uRuneMidColor, uInkColor;
      varying vec3 vEyeLocal, vViewNormal, vViewDir;
      void main() {
        vec3 p = normalize(vEyeLocal);
        float front = smoothstep(-0.10, 0.32, p.z);
        // Narrow fierce predator gaze with vertical slit pupil and hooded upper shadow!
        float radial = length(vec2(p.x * 1.05, p.y * 1.45));
        float slit = (1.0 - smoothstep(0.11, 0.19, length(vec2(p.x * 2.45, p.y * 0.72)))) * front;
        float browHood = 1.0 - smoothstep(0.14, 0.62, p.y) * 0.82;
        float lowerRim = 1.0 - smoothstep(-0.78, -0.34, -p.y) * 0.45;
        float rimOcc = 1.0 - smoothstep(0.50, 0.94, radial) * 0.62;
        float pulse = 0.92 + 0.08 * sin(uVfxTime * 5.2);
        float life = clamp(uLifeGlow, 0.08, 2.0);
        float gain = (0.82 + 0.42 * uRuneIntensity) * pulse * mix(0.16, 1.25, clamp(life, 0.0, 1.0));
        vec3 iris = mix(uRuneCoreColor * 1.55, uRuneMidColor * 1.32, smoothstep(0.14, 0.56, radial));
        iris = mix(iris, vec3(0.65, 0.06, 0.02), smoothstep(0.54, 0.88, radial));
        vec3 col = mix(iris * browHood * lowerRim * rimOcc * gain, uInkColor * 0.30, slit * 0.98);
        float glint = smoothstep(0.84, 0.95, dot(normalize(vViewNormal), normalize(vec3(0.32, 0.72, 0.61))));
        col += vec3(1.0, 0.98, 0.90) * glint * 0.72 * clamp(life, 0.1, 1.0);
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
      uniform mat4 uBoneMatrices[22];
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
		const brazierFlameMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uRuneCoreColor: sharedUniforms.uRuneCoreColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uRuneIntensity: sharedUniforms.uRuneIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute vec3 aFlameMeta; // x: phase, y: swayAmp, z: kind (0=brazier flame, 1=eye-streak)
      uniform mat4 uBoneMatrices[22];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vPhase;
      varying float vKind;
      varying float vLife;
      void main() {
        vUv = uv;
        vPhase = aFlameMeta.x;
        vKind = aFlameMeta.z;
        float life = smoothstep(0.14, 0.72, uLifeGlow);
        vLife = life;
        vec3 p = position;
        float h = uv.y;
        float t = uVfxTime * (vKind > 0.5 ? 9.5 : 6.4) + vPhase;
        // Shrink flame cleanly into coals on death so zero stale fire floats over dead corpse!
        float sway = aFlameMeta.y * h * h;
        p.x += sin(t + h * 4.8) * sway;
        p.z += cos(t * 0.86 + h * 4.2 + vPhase) * sway * 0.82;
        p.y += sin(t * 1.45 + vPhase) * sway * 0.28;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(p, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uRuneIntensity, uLifeGlow;
      uniform sampler2D uNoiseTex;
      uniform vec3 uRuneCoreColor, uRuneMidColor, uInkColor;
      varying vec2 vUv;
      varying float vPhase, vKind, vLife;
      void main() {
        if (vLife < 0.02) discard;
        float speed = vKind > 0.5 ? 2.6 : 1.75;
        vec2 nuv = vec2(vUv.x * 1.4 + sin(vPhase) * 0.37, vUv.y * 1.15 - uVfxTime * speed);
        float n1 = texture2D(uNoiseTex, nuv).b;
        float n2 = texture2D(uNoiseTex, nuv * 2.1 + vec2(0.31, -uVfxTime * 0.8)).g;
        float turb = n1 * 0.65 + n2 * 0.35;
        float xDist = abs(vUv.x * 2.0 - 1.0);
        float taper = mix(0.92, 0.04, pow(vUv.y, 1.18));
        float shape = (taper - xDist) + (turb - 0.45) * 0.48 * smoothstep(0.05, 0.75, vUv.y);
        float alpha = smoothstep(0.0, 0.16, shape) * (1.0 - smoothstep(0.74, 1.0, vUv.y)) * smoothstep(0.0, 0.10, vUv.y);
        alpha *= vLife * clamp(0.45 + 0.55 * uRuneIntensity, 0.0, 1.35);
        if (alpha < 0.04) discard;
        float hot = clamp((1.0 - vUv.y * 0.82) * 0.72 + (1.0 - xDist) * 0.38 + (turb - 0.5) * 0.25, 0.0, 1.0);
        vec3 deepRed = vec3(0.68, 0.06, 0.02);
        vec3 midFire = uRuneMidColor * 1.32;
        vec3 coreFire = uRuneCoreColor * 1.62;
        vec3 col = mix(deepRed, midFire, smoothstep(0.18, 0.58, hot));
        col = mix(col, coreFire, smoothstep(0.56, 0.88, hot));
        // Thick-painted dark crimson-ink outer tongue edge for crisp stylized silhouette!
        float edgeRim = 1.0 - smoothstep(0.02, 0.22, shape);
        col = mix(col, mix(uInkColor, vec3(0.45, 0.03, 0.01), 0.55), edgeRim * 0.52 * (1.0 - vKind * 0.7));
        gl_FragColor = vec4(col * clamp(0.75 + 0.35 * uRuneIntensity, 0.4, 1.8), clamp(alpha * 0.94, 0.0, 1.0));
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const axeAuraMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uRuneCoreColor: sharedUniforms.uRuneCoreColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uRuneIntensity: sharedUniforms.uRuneIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute float aAuraEdge;
      uniform mat4 uBoneMatrices[22];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vEdge;
      varying float vLife;
      void main() {
        vUv = uv;
        vEdge = aAuraEdge;
        vLife = smoothstep(0.16, 0.78, uLifeGlow);
        vec3 p = position;
        float w = sin(uVfxTime * 8.5 + position.y * 9.0) * 0.014 * aAuraEdge;
        p.x += w;
        p.z += cos(uVfxTime * 7.2 + position.y * 7.5) * 0.016 * aAuraEdge;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(p, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uRuneIntensity, uLifeGlow;
      uniform sampler2D uNoiseTex;
      uniform vec3 uRuneCoreColor, uRuneMidColor;
      varying vec2 vUv;
      varying float vEdge, vLife;
      void main() {
        if (vLife < 0.02 || vEdge < 0.02) discard;
        float n = texture2D(uNoiseTex, vec2(vUv.x * 2.2, vUv.y * 2.0 - uVfxTime * 2.1)).b;
        float n2 = texture2D(uNoiseTex, vec2(vUv.x * 3.8 + 0.4, vUv.y * 3.1 - uVfxTime * 3.2)).g;
        float flicker = 0.65 + 0.55 * (n * 0.6 + n2 * 0.4);
        float a = vEdge * flicker * vLife * clamp(uRuneIntensity * 0.52, 0.0, 0.95);
        if (a < 0.02) discard;
        vec3 col = mix(uRuneMidColor * 1.25, uRuneCoreColor * 1.55, smoothstep(0.45, 0.92, vEdge * flicker));
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.85));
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
		function createSculptedLoft(points, rxArr, ryArr, segsPerSpan = 6, radSegs = 12, opts = {}) {
			const { matId = 0, emissive = 0, wear = .25, ao = .96, outlineScale = .85, profile = "round", capStart = true, capEnd = true, refAxis = null } = opts;
			const effSegs = 1;
			const maxR = Array.isArray(rxArr) ? Math.max(...rxArr) : rxArr;
			const effRad = maxR >= .14 ? Math.min(radSegs, 6) : maxR >= .062 ? Math.min(radSegs, 5) : 4;
			const effCapStart = capStart && (matId === 0 || profile !== "hex" && profile !== "plate");
			const effCapEnd = capEnd && (matId === 0 || profile !== "hex" && profile !== "plate");
			const curve = new THREE.CatmullRomCurve3(points);
			const totalRings = Math.max(1, (points.length - 1) * effSegs);
			const positions = [];
			const uvs = [];
			const matIds = [];
			const emissives = [];
			const wears = [];
			const aos = [];
			const outScales = [];
			const indices = [];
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
						const lobe = 1 + .1 * Math.cos(2 * a) + .06 * Math.cos(3 * a);
						ca *= lobe;
						sa *= 1 + .08 * Math.sin(2 * a);
						localAo *= .86 + .14 * Math.max(0, lobe - .92);
					} else if (profile === "plate") {
						const p = .68;
						ca = Math.sign(ca) * Math.pow(Math.abs(ca), p);
						sa = Math.sign(sa) * Math.pow(Math.abs(sa), p);
					} else if (profile === "fluted") {
						const flute = 1 + .08 * Math.cos(6 * a);
						ca *= flute;
						sa *= flute;
						localAo *= .82 + .18 * (flute - .92) / .16;
					} else if (profile === "hex") {
						const r = 1 / Math.max(.84, Math.cos(a % (Math.PI / 3) - Math.PI / 6));
						ca *= Math.min(1.12, r * .94);
						sa *= Math.min(1.12, r * .94);
					} else if (profile === "boot") {
						if (ca < 0) ca = Math.max(-.52, ca * .54);
						sa *= 1.06;
					} else if (profile === "blade") sa *= ca > 0 ? Math.max(.08, 1 - ca * .92) : 1.05;
					else if (profile === "fur") {
						ca *= ca > 0 ? 1.15 : .45;
						sa *= 1 - .15 * Math.abs(ca);
					} else if (profile === "horn") {
						const rib = 1 + .09 * Math.sin(fr.t * 36);
						ca *= rib * 1.06;
						sa *= rib * .94;
						localAo *= .84 + .16 * (.5 + .5 * Math.sin(fr.t * 36));
					}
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
			if (effCapStart) {
				const f0 = frames[0];
				const cIdx = positions.length / 3;
				pushVert(f0.pos.x, f0.pos.y, f0.pos.z, .5, 0, matId, sampleArr(emissive, 0), sampleArr(wear, 0), sampleArr(ao, 0), sampleArr(outlineScale, 0));
				for (let j = 0; j < effRad; j++) indices.push(cIdx, j + 1, j);
			}
			if (effCapEnd) {
				const f1 = frames[totalRings];
				const cIdx = positions.length / 3;
				const base = totalRings * stride;
				pushVert(f1.pos.x, f1.pos.y, f1.pos.z, .5, 1, matId, sampleArr(emissive, 1), sampleArr(wear, 1), sampleArr(ao, 1), sampleArr(outlineScale, 1));
				for (let j = 0; j < effRad; j++) indices.push(cIdx, base + j, base + j + 1);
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
			const { matId = 1, emissive = 0, wear = .55, ao = .96, outlineScale = .85, taperTop = 1, taperBottom = .88, archZ = .04, centerRidge = 0, goldBorder = true } = opts;
			const segX = Math.abs(archZ) > .13 ? 3 : 2;
			const rings = [];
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
			const positions = [];
			const uvs = [];
			const wears = [];
			const aos = [];
			const indices = [];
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
			for (let j = 0; j < rLen; j++) indices.push(botCenter, j + 1, j);
			const topCenter = positions.length / 3;
			const topBase = (rings.length - 1) * stride;
			positions.push(0, ySteps[ySteps.length - 1].y, archZ * .5);
			uvs.push(.5, 1);
			wears.push(wear);
			aos.push(ao * .88);
			for (let j = 0; j < rLen; j++) indices.push(topCenter, topBase + j, topBase + j + 1);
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
		function createSculptedSkullGeo(scale = .14, opts = {}) {
			const { matId = 6, wear = .62, outlineScale = .58, glowingEyes = true } = opts;
			const isHero = scale >= .1;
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
			const phis = isHero ? [
				0,
				.56,
				1.12,
				1.52,
				1.92,
				2.48,
				Math.PI
			] : [
				0,
				.72,
				1.48,
				1.98,
				2.55,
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
						if (ct > .3 && y < -.22) {
							const toothRidge = Math.sin(x * 28) * .075 * Math.max(0, ct - .3);
							z += toothRidge;
							aoVal *= .52 + .46 * Math.max(0, Math.sign(toothRidge));
						}
					}
					if (ct > .1) {
						const brow = Math.exp(-Math.pow((y - (.28 + Math.abs(x) * .18)) / .18, 2)) * Math.exp(-Math.pow(x / .78, 2)) * ct;
						z += .24 * brow;
						for (const s of [-1, 1]) {
							const dEye = Math.hypot((x - s * .32) / .24, (y - .04) / .22);
							const pit = Math.exp(-dEye * dEye * 2) * Math.max(0, ct - .2);
							z -= .42 * pit;
							aoVal *= 1 - .92 * pit;
							if (glowingEyes && dEye < .88 && ct > .48) emVal = Math.max(emVal, (1 - dEye / .88) * 1);
						}
						const dNose = Math.hypot(x / .18, (y + .24) / .22);
						const nPit = Math.exp(-dNose * dNose * 2.2) * Math.max(0, ct - .35);
						z -= .34 * nPit;
						aoVal *= 1 - .88 * nPit;
						for (const s of [-1, 1]) {
							const dCheek = Math.hypot((x - s * .56) / .24, (y + .16) / .22);
							const flare = Math.exp(-dCheek * dCheek * 1.6) * Math.max(0, ct + .25);
							x += s * .18 * flare;
							z += .14 * flare;
						}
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
		function addChainArc(p0, p1, sagVec, linkCount, linkR, bone, matId = 2) {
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
			const { matId = 3, wear = .86, ao = .92, outlineScale = .65, archZ = .04, curveZ = .06, notchDepth = .14, notchFreq = 2, notchPhase = 0 } = opts;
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
						const saw = ix % 2 === 1 ? 1 : .18 * Math.sin(ix * 2.3 + notchPhase);
						const notch = Math.pow(v, 1.8) * notchDepth * saw;
						const y = -(v * length - notch);
						const z = (1 - xNorm * xNorm) * archZ + Math.sin(v * Math.PI) * curveZ + Math.sin(xNorm * Math.PI * 2 + v * 2.5) * .018 * v + frontSign * thickness * .5 * (1 - .4 * v);
						positions.push(xNorm * w * .5, y, z);
						uvs.push(u, v);
						matIds.push(matId);
						emissives.push(0);
						wears.push(wear);
						aos.push(ao * (1 - .18 * v));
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
		function createRootedSpikeGeo(anchorPos, outDir, curveDir, height, baseR, curveAmt, embedFrac = .24, radSegs = 8, segs = 6, asTusk = false, opts = {}) {
			const effRad = 4;
			const effSegs = asTusk ? Math.min(2, segs) : 2;
			const dir = outDir.clone().normalize();
			const cDir = curveDir ? curveDir.clone().normalize() : new THREE.Vector3(0, 0, 1);
			const embed = height * Math.max(.15, embedFrac);
			const basePt = anchorPos.clone().addScaledVector(dir, -embed);
			const spinePts = [];
			const radii = [];
			for (let i = 0; i <= effSegs; i++) {
				const u = i / effSegs;
				const along = u * height;
				const bend = curveAmt * u * u;
				const pt = basePt.clone().addScaledVector(dir, along).addScaledVector(cDir, bend);
				spinePts.push(pt);
				const r = baseR * Math.pow(Math.max(.015, 1 - u * .95), .7);
				radii.push(r);
			}
			if (asTusk) {
				const curve = new THREE.CatmullRomCurve3(spinePts);
				const positions = [];
				const uvs = [];
				const grads = [];
				const indices = [];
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
				for (let j = 0; j < effRad; j++) indices.push(baseC, j + 1, j);
				const tipC = positions.length / 3;
				const tipB = effSegs * stride;
				positions.push(spinePts[effSegs].x, spinePts[effSegs].y, spinePts[effSegs].z);
				uvs.push(.5, 1);
				grads.push(1);
				for (let j = 0; j < effRad; j++) indices.push(tipC, tipB + j, tipB + j + 1);
				const geo = new THREE.BufferGeometry();
				geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
				geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
				geo.setAttribute("aTuskGrad", new THREE.Float32BufferAttribute(grads, 1));
				geo.setIndex(indices);
				geo.computeVertexNormals();
				return geo;
			}
			return createSculptedLoft(spinePts, radii, radii, 1, effRad, {
				matId: opts.matId ?? 1,
				emissive: opts.emissive ?? 0,
				wear: opts.wear ?? .68,
				ao: opts.ao ?? .94,
				outlineScale: opts.outlineScale ?? .68,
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
		function addTuskGeo(geo, bone) {
			tagBoneGeo(geo, getBoneIndex(bone));
			batchedTuskGeos.push(geo);
		}
		function addFlamePlume(basePos, dirVec, width, height, swayAmp, phase, kind, bone, crossed = true) {
			const dir = dirVec.clone().normalize();
			const ref = Math.abs(dir.dot(_vFwd)) > .88 ? _vUp : _vFwd;
			const sideA = new THREE.Vector3().crossVectors(dir, ref).normalize();
			const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize();
			const planes = crossed ? [sideA, sideB] : [sideA];
			const segY = 6, segX = 2;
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
		spineGroup.position.set(0, .16, 0);
		pelvisGroup.add(spineGroup);
		getBoneIndex(spineGroup);
		const neckGroup = new THREE.Group();
		neckGroup.name = "Neck";
		neckGroup.position.set(0, .99, .13);
		spineGroup.add(neckGroup);
		getBoneIndex(neckGroup);
		const headGroup = new THREE.Group();
		headGroup.name = "Head";
		headGroup.position.set(0, .21, .08);
		neckGroup.add(headGroup);
		getBoneIndex(headGroup);
		const JAW_HINGE_Y = -.052;
		const JAW_HINGE_Z = .012;
		const JAW_MOUTH_R = .162;
		const jawGroup = new THREE.Group();
		jawGroup.name = "LowerJaw";
		jawGroup.position.set(0, JAW_HINGE_Y, JAW_HINGE_Z);
		headGroup.add(jawGroup);
		getBoneIndex(jawGroup);
		const upperArmL = new THREE.Group();
		upperArmL.name = "UpperArmL";
		upperArmL.position.set(.58, .8, .04);
		spineGroup.add(upperArmL);
		getBoneIndex(upperArmL);
		const forearmL = new THREE.Group();
		forearmL.name = "ForearmL";
		forearmL.position.set(.05, -.45, 0);
		upperArmL.add(forearmL);
		getBoneIndex(forearmL);
		const handL = new THREE.Group();
		handL.name = "HandL";
		handL.position.set(0, -.4, .04);
		forearmL.add(handL);
		getBoneIndex(handL);
		const upperArmR = new THREE.Group();
		upperArmR.name = "UpperArmR";
		upperArmR.position.set(-.58, .8, .04);
		spineGroup.add(upperArmR);
		getBoneIndex(upperArmR);
		const forearmR = new THREE.Group();
		forearmR.name = "ForearmR";
		forearmR.position.set(-.05, -.45, 0);
		upperArmR.add(forearmR);
		getBoneIndex(forearmR);
		const handR = new THREE.Group();
		handR.name = "HandR";
		handR.position.set(0, -.4, .04);
		forearmR.add(handR);
		getBoneIndex(handR);
		const weaponGroup = new THREE.Group();
		weaponGroup.name = "WarAxe";
		weaponGroup.position.set(0, -.06, .07);
		handR.add(weaponGroup);
		getBoneIndex(weaponGroup);
		const HIP_X = .255;
		const HIP_Y = -.04;
		const HIP_Z = -.01;
		const KNEE_DY = -.485;
		const KNEE_DZ = .032;
		const ANKLE_DY = -.465;
		const ANKLE_DZ = -.028;
		const L1 = Math.hypot(KNEE_DY, KNEE_DZ);
		const L2 = Math.hypot(ANKLE_DY, ANKLE_DZ);
		const THETA1_0 = Math.atan2(KNEE_DZ, .485);
		const THETA2_0 = Math.atan2(ANKLE_DZ, .465);
		const BOOT_SOLE_Y = -.145;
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
		thighR.position.set(-.255, HIP_Y, HIP_Z);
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
		const topknotGroup = new THREE.Group();
		topknotGroup.name = "Topknot";
		topknotGroup.position.set(0, .245, -.075);
		headGroup.add(topknotGroup);
		getBoneIndex(topknotGroup);
		const kiltFrontGroup = new THREE.Group();
		kiltFrontGroup.name = "KiltFront";
		kiltFrontGroup.position.set(0, -.04, .25);
		pelvisGroup.add(kiltFrontGroup);
		getBoneIndex(kiltFrontGroup);
		const kiltBackGroup = new THREE.Group();
		kiltBackGroup.name = "KiltBack";
		kiltBackGroup.position.set(0, 0, -.25);
		pelvisGroup.add(kiltBackGroup);
		getBoneIndex(kiltBackGroup);
		const roarSocket = new THREE.Object3D();
		roarSocket.name = "Socket_Roar";
		roarSocket.position.set(0, JAW_HINGE_Y, .17400000000000002);
		headGroup.add(roarSocket);
		const weaponImpactSocket = new THREE.Object3D();
		weaponImpactSocket.name = "Socket_WeaponImpact";
		weaponImpactSocket.position.set(0, 1.18, .42);
		weaponGroup.add(weaponImpactSocket);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.18, -.01),
			new THREE.Vector3(0, -.04, .01),
			new THREE.Vector3(0, .14, .02),
			new THREE.Vector3(0, .23, .01)
		], [
			.35,
			.42,
			.4,
			.37
		], [
			.24,
			.29,
			.28,
			.26
		], 4, 14, {
			matId: 3,
			wear: .38,
			ao: .88,
			outlineScale: .72,
			profile: "plate"
		}), pelvisGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.02, .01),
			new THREE.Vector3(0, .075, .025),
			new THREE.Vector3(0, .17, .02)
		], [
			.45,
			.48,
			.44
		], [
			.31,
			.34,
			.31
		], 3, 16, {
			matId: 1,
			wear: .64,
			ao: .92,
			outlineScale: .88,
			profile: "plate"
		}), pelvisGroup);
		for (const ty of [-.012, .162]) addBodyGeo(createSculptedLoft([new THREE.Vector3(0, ty - .018, .015), new THREE.Vector3(0, ty + .018, .018)], [.465, .465], [.332, .332], 2, 16, {
			matId: 2,
			wear: .82,
			ao: .95,
			outlineScale: .45,
			profile: "plate"
		}), pelvisGroup);
		for (let i = 0; i < 10; i++) {
			const a = i / 10 * Math.PI * 2;
			if (Math.cos(a) > .72) continue;
			addRivet([
				Math.sin(a) * .475,
				.075,
				.02 + Math.cos(a) * .342
			], .02, pelvisGroup, 2);
		}
		addBodyGeo(transformGeo(createBeveledArmorPlate(.32, .27, .105, {
			matId: 1,
			wear: .84,
			archZ: .045,
			outlineScale: .55
		}), [
			0,
			.075,
			.325
		], [
			.06,
			0,
			0
		]), pelvisGroup);
		addBodyGeo(transformGeo(createSculptedSkullGeo(.115, {
			matId: 1,
			wear: .85,
			outlineScale: .48,
			glowingEyes: true
		}), [
			0,
			.088,
			.398
		], [
			.08,
			0,
			0
		], [
			1.05,
			1,
			.78
		]), pelvisGroup);
		for (const s of [-1, 1]) {
			addTuskGeo(createRootedSpikeGeo(new THREE.Vector3(s * .105, .125, .355), new THREE.Vector3(s * .76, .54, .34), new THREE.Vector3(-s * .22, .7, .18), .21, .032, .065, .28, 8, 6, true), pelvisGroup);
			const hr = stripToCoreAttrs(new THREE.TorusGeometry(.03, .009, 3, 6));
			transformGeo(hr, [
				s * .115,
				.132,
				.36
			], [
				.4,
				s * .4,
				-s * .85
			]);
			applyBodyAttrs(hr, 2, 0, .88, 0, .96);
			addBodyGeo(hr, pelvisGroup);
		}
		addBodyGeo(transformGeo(createTatteredBannerGeo(.36, .29, .56, .032, {
			matId: 3,
			wear: .88,
			ao: .9,
			outlineScale: .65,
			archZ: .035,
			curveZ: .035,
			notchDepth: .12,
			notchFreq: 1.5,
			notchPhase: 0
		}), [
			0,
			0,
			.04
		], [
			-.06,
			0,
			0
		]), kiltFrontGroup);
		for (const s of [-1, 1]) addBodyGeo(createSculptedLoft([
			new THREE.Vector3(s * .165, -.02, .055),
			new THREE.Vector3(s * .15, -.24, .072),
			new THREE.Vector3(s * .135, -.45, .068)
		], [
			.018,
			.016,
			.013
		], [
			.016,
			.015,
			.012
		], 3, 6, {
			matId: 2,
			wear: .86,
			ao: .96,
			outlineScale: .32,
			profile: "plate"
		}), kiltFrontGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.2, .2, .048, {
			matId: 1,
			emissive: .65,
			wear: .84,
			archZ: .025,
			outlineScale: .42
		}), [
			0,
			-.25,
			.074
		], [
			-.06,
			0,
			0
		], [
			1,
			1,
			1
		]), kiltFrontGroup);
		for (const cd of [
			{
				x: 0,
				wTop: .42,
				wBot: .56,
				len: .78,
				z: -.05,
				rotY: 0,
				rotX: .16,
				notch: .16,
				freq: 2,
				phase: .4,
				mat: 3,
				wear: .9
			},
			{
				x: .24,
				wTop: .3,
				wBot: .4,
				len: .72,
				z: -.02,
				rotY: .34,
				rotX: .14,
				notch: .15,
				freq: 1.5,
				phase: 1.1,
				mat: 3,
				wear: .88
			},
			{
				x: -.24,
				wTop: .3,
				wBot: .4,
				len: .72,
				z: -.02,
				rotY: -.34,
				rotX: .14,
				notch: .15,
				freq: 1.5,
				phase: 2,
				mat: 3,
				wear: .88
			},
			{
				x: .15,
				wTop: .24,
				wBot: .3,
				len: .64,
				z: -.09,
				rotY: .16,
				rotX: .2,
				notch: .14,
				freq: 2.5,
				phase: .9,
				mat: 3,
				wear: .38
			},
			{
				x: -.15,
				wTop: .24,
				wBot: .3,
				len: .64,
				z: -.09,
				rotY: -.16,
				rotX: .2,
				notch: .14,
				freq: 2.5,
				phase: 2.4,
				mat: 3,
				wear: .38
			}
		]) addBodyGeo(transformGeo(createTatteredBannerGeo(cd.wTop, cd.wBot, cd.len, .028, {
			matId: cd.mat,
			wear: cd.wear,
			ao: .88,
			outlineScale: .56,
			archZ: -.035,
			curveZ: -.065,
			notchDepth: cd.notch,
			notchFreq: cd.freq,
			notchPhase: cd.phase
		}), [
			cd.x,
			.03,
			cd.z
		], [
			cd.rotX,
			cd.rotY,
			0
		]), kiltBackGroup);
		for (const cx of [
			-.28,
			0,
			.28
		]) addRivet([
			cx,
			.04,
			-.04
		], .022, kiltBackGroup, 2);
		function createSculptedOrcTorsoGeo() {
			const segY = 9, segT = 12;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			for (let iy = 0; iy <= segY; iy++) {
				const v = iy / segY;
				const y = -.05 + v * 1.07;
				const rxBase = v < .28 ? .36 + v / .28 * .095 : v < .72 ? .455 + Math.sin((v - .28) / .44 * Math.PI * .58) * .195 : .64 * (1 - Math.pow((v - .72) / .28, 1.45) * .54);
				const rzBase = v < .25 ? .24 + v / .25 * .068 : v < .74 ? .308 + Math.sin((v - .25) / .49 * Math.PI * .62) * .108 : .405 * (1 - Math.pow((v - .74) / .26, 1.45) * .44);
				const zCenter = .01 + Math.sin(v * Math.PI * .85) * .088 - Math.max(0, v - .72) * .16;
				for (let it = 0; it <= segT; it++) {
					const u = it / segT;
					const theta = u * Math.PI * 2;
					const st = Math.sin(theta), ct = Math.cos(theta);
					let x = rxBase * st;
					let z = zCenter + rzBase * ct;
					let yOut = y;
					let aoVal = .96;
					let wearVal = .35;
					let emVal = 0;
					if (ct > .05) {
						const pecY = Math.exp(-Math.pow((y - .69) / .145, 2));
						const pecSplit = 1 - Math.exp(-Math.pow(st / .17, 2)) * .88;
						const pecOut = Math.exp(-Math.pow((Math.abs(st) - .44) / .34, 2));
						const pecVol = pecY * pecSplit * pecOut * Math.pow(ct, .75);
						z += .076 * pecVol;
						const underPec = Math.exp(-Math.pow((y - .535) / .036, 2)) * pecOut * ct;
						z -= .024 * underPec;
						aoVal *= 1 - .62 * underPec;
						const sternum = pecY * Math.exp(-Math.pow(st / .11, 2)) * ct;
						z -= .032 * sternum;
						aoVal *= 1 - .58 * sternum;
						const paintBand1 = Math.exp(-Math.pow((y - .76 - x * .48) / .042, 2)) * Math.max(0, ct - .22);
						const paintBand2 = Math.exp(-Math.pow((y - .84 + x * .44) / .03, 2)) * Math.max(0, ct - .22);
						if (Math.abs(x) > .14 && (paintBand1 > .45 || paintBand2 > .48)) wearVal = .88;
						if (Math.abs(x) > .26 && Math.abs(x) < .46 && Math.abs(y - .76 - Math.abs(x) * .25) < .018 && ct > .36) emVal = .72;
					}
					const flank = Math.exp(-Math.pow((Math.abs(st) - .82) / .22, 2));
					const ribWave = Math.sin((y - .24) * 46) * Math.exp(-Math.pow((y - .4) / .14, 2)) * flank;
					x += Math.sign(st) * .022 * Math.max(0, ribWave);
					aoVal *= 1 - .32 * Math.max(0, -ribWave);
					const latFlare = Math.exp(-Math.pow((y - .64) / .18, 2)) * flank * (ct < .25 ? 1 : .45);
					x += Math.sign(st) * .052 * latFlare;
					z -= .032 * latFlare;
					const trap = Math.exp(-Math.pow((y - .88) / .15, 2)) * Math.exp(-Math.pow((Math.abs(st) - .36) / .38, 2)) * Math.max(0, .25 - ct);
					yOut += .072 * trap;
					z -= .078 * trap;
					if (ct < -.15) {
						const backFactor = Math.max(0, -ct - .15) / .85;
						const spineGroove = Math.exp(-Math.pow(st / .12, 2)) * Math.exp(-Math.pow((y - .48) / .38, 2)) * backFactor;
						z += .048 * spineGroove;
						aoVal *= 1 - .6 * spineGroove;
						const erector = Math.exp(-Math.pow((Math.abs(st) - .28) / .2, 2)) * Math.exp(-Math.pow((y - .54) / .34, 2)) * backFactor;
						z -= .044 * erector;
					}
					const neckCollar = Math.exp(-Math.pow((y - .94) / .06, 2)) * Math.exp(-Math.pow(st / .28, 2)) * Math.max(0, ct);
					aoVal *= 1 - .45 * neckCollar;
					positions.push(x, yOut, z);
					uvs.push(u, v);
					matIds.push(0);
					emissives.push(emVal);
					wears.push(wearVal);
					aos.push(aoVal);
					outScales.push(.76);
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
			positions.push(0, -.05, .01);
			uvs.push(.5, 0);
			matIds.push(0);
			emissives.push(0);
			wears.push(.3);
			aos.push(.6);
			outScales.push(0);
			for (let it = 0; it < segT; it++) indices.push(botC, it + 1, it);
			const topC = positions.length / 3;
			const topB = 117;
			positions.push(0, 1.02, -.02);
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
		addBodyGeo(createSculptedOrcTorsoGeo(), spineGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.24, .28, .08, {
			matId: 1,
			emissive: .98,
			wear: .92,
			archZ: .04,
			outlineScale: .2
		}), [
			0,
			.56,
			.452
		], [
			-.12,
			0,
			0
		]), spineGroup);
		addFlamePlume(new THREE.Vector3(0, .5, .515), new THREE.Vector3(0, .42, .9), .085, .105, .014, .4, 0, spineGroup, true);
		addFlamePlume(new THREE.Vector3(.055, .49, .502), new THREE.Vector3(.24, .4, .88), .065, .09, .012, 2.1, 0, spineGroup, false);
		addFlamePlume(new THREE.Vector3(-.055, .49, .502), new THREE.Vector3(-.24, .4, .88), .065, .09, .012, 4, 0, spineGroup, false);
		for (const s of [-1, 1]) {
			addBodyGeo(transformGeo(createBeveledArmorPlate(.38, .26, .075, {
				matId: 1,
				wear: .86,
				archZ: .078,
				centerRidge: .03,
				taperTop: 1.18,
				taperBottom: .78,
				outlineScale: .65
			}), [
				s * .27,
				.62,
				.42
			], [
				-.14,
				s * .4,
				-s * .22
			]), spineGroup);
			for (let r = 0; r < 2; r++) {
				const ry = .49 + r * .115;
				const rxMid = .44 + r * .05;
				const rzFront = .455 + r * .022;
				addBodyGeo(createSculptedLoft([
					new THREE.Vector3(s * .12, ry + .01, rzFront),
					new THREE.Vector3(s * (rxMid * .68), ry - .01, rzFront - .06),
					new THREE.Vector3(s * rxMid, ry - .02, .14),
					new THREE.Vector3(s * (rxMid * .88), ry, -.22)
				], [
					.024,
					.026,
					.025,
					.022
				], [
					.018,
					.02,
					.02,
					.016
				], 1, 5, {
					matId: r === 0 ? 2 : 1,
					wear: .88,
					ao: .94,
					outlineScale: .36,
					profile: "plate"
				}), spineGroup);
				addRivet([
					s * (rxMid * .68),
					ry - .01,
					rzFront - .04
				], .018, spineGroup, 2);
			}
			addBodyGeo(transformGeo(createBeveledArmorPlate(.17, .31, .056, {
				matId: 1,
				wear: .84,
				archZ: .042,
				centerRidge: .018,
				taperTop: .92,
				taperBottom: 1.08,
				outlineScale: .52
			}), [
				s * .26,
				.81,
				.395
			], [
				-.46,
				s * .34,
				-s * .24
			]), spineGroup);
			addRivet([
				s * .27,
				.84,
				.42
			], .022, spineGroup, 2);
			addRivet([
				s * .23,
				.72,
				.465
			], .02, spineGroup, 2);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.2, .26, .065, {
				matId: 1,
				wear: .76,
				archZ: .055,
				taperTop: 1.12,
				taperBottom: .8,
				outlineScale: .56
			}), [
				s * .5,
				.64,
				.14
			], [
				.06,
				s * 1.25,
				-s * .14
			]), spineGroup);
		}
		for (let tier = 0; tier < 3; tier++) {
			const ty = .16 + tier * .115;
			const tw = .46 + tier * .055;
			const tz = .358 + tier * .032;
			addBodyGeo(transformGeo(createBeveledArmorPlate(tw, .145, .068, {
				matId: 1,
				wear: .8,
				archZ: .092,
				centerRidge: .028,
				taperTop: 1.06,
				taperBottom: .88,
				outlineScale: .62
			}), [
				0,
				ty,
				tz
			], [
				.04 - tier * .06,
				0,
				0
			]), spineGroup);
			for (const s of [-1, 1]) addRivet([
				s * (tw * .36),
				ty,
				tz + .048
			], .016, spineGroup, 2);
		}
		for (const s of [-1, 1]) {
			addRivet([
				s * .14,
				.58,
				.51
			], .024, spineGroup, 2);
			addChainArc(new THREE.Vector3(s * .14, .58, .51), new THREE.Vector3(s * .27, .84, .42), new THREE.Vector3(s * .02, -.055, .03), 5, .012, spineGroup, 2);
			addRivet([
				s * .36,
				.42,
				.34
			], .02, spineGroup, 2);
			addChainArc(new THREE.Vector3(s * .13, .49, .49), new THREE.Vector3(s * .36, .42, .34), new THREE.Vector3(s * .02, -.045, .03), 5, .011, spineGroup, 2);
		}
		addBodyGeo(transformGeo(createBeveledArmorPlate(.3, .3, .085, {
			matId: 1,
			wear: .88,
			archZ: .045,
			outlineScale: .5
		}), [
			0,
			.56,
			.506
		], [
			-.14,
			0,
			0
		]), spineGroup);
		addBodyGeo(transformGeo(createSculptedSkullGeo(.125, {
			matId: 6,
			wear: .62,
			outlineScale: .48,
			glowingEyes: true
		}), [
			0,
			.575,
			.578
		], [
			-.12,
			0,
			0
		], [
			1.06,
			1.04,
			.84
		]), spineGroup);
		for (const s of [-1, 1]) addTuskGeo(createRootedSpikeGeo(new THREE.Vector3(s * .095, .54, .54), new THREE.Vector3(s * .72, .58, .38), new THREE.Vector3(-s * .18, .6, .15), .16, .024, .045, .28, 7, 5, true), spineGroup);
		for (const pm of [
			{
				x: 0,
				y: 1.03,
				z: -.23,
				wTop: .72,
				wBot: .96,
				len: .36,
				rotX: .24,
				rotY: 0,
				rotZ: 0,
				notch: .08,
				freq: 3.5,
				phase: .2
			},
			{
				x: .3,
				y: .99,
				z: -.14,
				wTop: .48,
				wBot: .62,
				len: .36,
				rotX: .24,
				rotY: .66,
				rotZ: -.22,
				notch: .08,
				freq: 2.5,
				phase: 1
			},
			{
				x: -.3,
				y: .99,
				z: -.14,
				wTop: .48,
				wBot: .62,
				len: .36,
				rotX: .24,
				rotY: -.66,
				rotZ: .22,
				notch: .08,
				freq: 2.5,
				phase: 2.1
			}
		]) addBodyGeo(transformGeo(createTatteredBannerGeo(pm.wTop, pm.wBot, pm.len, .056, {
			matId: 5,
			wear: .72,
			ao: .88,
			outlineScale: .52,
			archZ: -.04,
			curveZ: -.025,
			notchDepth: pm.notch,
			notchFreq: pm.freq,
			notchPhase: pm.phase
		}), [
			pm.x,
			pm.y,
			pm.z
		], [
			pm.rotX,
			pm.rotY,
			pm.rotZ
		]), spineGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(-.5, .9, .08),
			new THREE.Vector3(-.4, 1, -.15),
			new THREE.Vector3(0, 1.09, -.28),
			new THREE.Vector3(.4, 1, -.15),
			new THREE.Vector3(.5, .9, .08)
		], [
			.098,
			.148,
			.172,
			.148,
			.098
		], [
			.075,
			.115,
			.132,
			.115,
			.075
		], 2, 6, {
			matId: 5,
			wear: [
				.42,
				.74,
				.9,
				.74,
				.42
			],
			ao: .88,
			outlineScale: .54,
			profile: "muscular"
		}), spineGroup);
		addBodyGeo(transformGeo(createTatteredBannerGeo(.74, .86, .88, .024, {
			matId: 3,
			wear: .92,
			ao: .88,
			outlineScale: .52,
			archZ: -.022,
			curveZ: -.022,
			notchDepth: .14,
			notchFreq: 2.5,
			notchPhase: 1.2
		}), [
			0,
			.92,
			-.315
		], [
			.04,
			0,
			0
		]), spineGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.6, .29, .085, {
			matId: 1,
			wear: .78,
			archZ: -.075,
			taperTop: 1.08,
			taperBottom: .94,
			outlineScale: .62
		}), [
			0,
			.16,
			-.3
		], [
			.06,
			0,
			0
		]), spineGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.56, .7, .135, {
			matId: 1,
			wear: .84,
			taperTop: 1.18,
			taperBottom: .68,
			archZ: -.055,
			centerRidge: -.048,
			outlineScale: .8
		}), [
			0,
			.58,
			-.405
		], [
			.1,
			0,
			0
		]), spineGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.12, .48, .07, {
			matId: 1,
			emissive: .96,
			wear: .88,
			archZ: -.02,
			outlineScale: .22
		}), [
			0,
			.58,
			-.465
		], [
			.1,
			0,
			0
		]), spineGroup);
		for (let i = 0; i < 3; i++) {
			const sy = .38 + i * .18;
			for (const s of [-1, 1]) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(s * .13, sy, -.455), new THREE.Vector3(s * .48, .34, -.82), new THREE.Vector3(0, .4, -.25), .21 + i * .028, .034, .035, .28, 4, 2, false, {
				matId: 1,
				emissive: [
					.55,
					.35,
					.1,
					0,
					0,
					0
				],
				wear: .88,
				outlineScale: .5
			}), spineGroup);
		}
		for (const s of [-1, 1]) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .24, .72, -.38),
				new THREE.Vector3(s * .42, .98, -.42),
				new THREE.Vector3(s * .56, 1.28, -.43),
				new THREE.Vector3(s * .62, 1.56, -.4)
			], [
				.044,
				.038,
				.034,
				.042
			], [
				.044,
				.038,
				.034,
				.042
			], 4, 10, {
				matId: 1,
				wear: .84,
				ao: .92,
				outlineScale: .65,
				profile: "fluted"
			}), spineGroup);
			for (const [cx, cy, cz, cr] of [
				[
					s * .34,
					.86,
					-.4,
					.056
				],
				[
					s * .51,
					1.15,
					-.43,
					.048
				],
				[
					s * .6,
					1.46,
					-.41,
					.056
				]
			]) addBodyGeo(createSculptedLoft([new THREE.Vector3(cx - s * .01, cy - .024, cz), new THREE.Vector3(cx + s * .01, cy + .024, cz)], [cr, cr], [cr, cr], 2, 10, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .36,
				profile: "hex"
			}), spineGroup);
			addBodyGeo(transformGeo(createSculptedSkullGeo(.115, {
				matId: 6,
				wear: .6,
				outlineScale: .48,
				glowingEyes: true
			}), [
				s * .54,
				1.24,
				-.37
			], [
				-.1,
				s * .28,
				-s * .12
			], [
				1,
				1,
				.88
			]), spineGroup);
			const bx = s * .62, bz = -.4;
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(bx, 1.52, bz),
				new THREE.Vector3(bx, 1.59, bz),
				new THREE.Vector3(bx, 1.69, bz),
				new THREE.Vector3(bx, 1.72, bz)
			], [
				.055,
				.132,
				.175,
				.155
			], [
				.055,
				.132,
				.175,
				.155
			], 3, 12, {
				matId: 1,
				wear: .88,
				ao: .92,
				outlineScale: .62,
				profile: "fluted"
			}), spineGroup);
			const bRim = stripToCoreAttrs(new THREE.TorusGeometry(.166, .02, 3, 6));
			transformGeo(bRim, [
				bx,
				1.705,
				bz
			], [
				Math.PI * .5,
				0,
				0
			]);
			applyBodyAttrs(bRim, 2, 0, .92, 0, .96);
			addBodyGeo(bRim, spineGroup);
			for (let k = 0; k < 4; k++) {
				const a = k / 4 * Math.PI * 2 + .4;
				const ca = Math.cos(a), sa = Math.sin(a);
				addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(bx + ca * .148, 1.695, bz + sa * .148), new THREE.Vector3(ca * .48, .88, sa * .48), new THREE.Vector3(-ca * .32, .35, -sa * .32), .22, .026, .042, .25, 4, 2, false, {
					matId: 1,
					emissive: [
						.45,
						.25,
						.05,
						0,
						0,
						0
					],
					wear: .9,
					outlineScale: .46
				}), spineGroup);
			}
			const coalGeo = stripToCoreAttrs(new THREE.SphereGeometry(.135, 6, 4));
			const cPos = coalGeo.attributes.position;
			for (let ci = 0; ci < cPos.count; ci++) {
				const cx = cPos.getX(ci), cy = cPos.getY(ci), cz = cPos.getZ(ci);
				const lump = .86 + .26 * Math.sin(cx * 36 + cy * 28 + s) * Math.cos(cz * 32 - cy * 24);
				cPos.setXYZ(ci, cx * lump, cy * .72 * lump, cz * lump);
			}
			coalGeo.computeVertexNormals();
			transformGeo(coalGeo, [
				bx,
				1.695,
				bz
			], [
				.2,
				s * .7,
				.1
			]);
			applyBodyAttrs(coalGeo, 1, 1, .95, 0, 1);
			addBodyGeo(coalGeo, spineGroup);
			addFlamePlume(new THREE.Vector3(bx, 1.7000000000000002, bz), new THREE.Vector3(s * .06, 1, -.08), .3, .56, .085, s * 1.4 + .5, 0, spineGroup, true);
			addFlamePlume(new THREE.Vector3(bx + .05, 1.7000000000000002, -.36000000000000004), new THREE.Vector3(s * .22, .96, .15), .2, .42, .075, s * 2.1 + 1.8, 0, spineGroup, true);
			addFlamePlume(new THREE.Vector3(bx - .05, 1.7000000000000002, -.44), new THREE.Vector3(-s * .16, .95, -.22), .2, .4, .07, s * .8 + 3.2, 0, spineGroup, true);
			addFlamePlume(new THREE.Vector3(bx, 1.72, bz), new THREE.Vector3(0, 1, 0), .16, .34, .05, s * 3 + 4.5, 0, spineGroup, true);
			const barY = 1.44, barZ = -.41000000000000003;
			addBodyGeo(createSculptedLoft([new THREE.Vector3(bx - s * .15, barY, barZ), new THREE.Vector3(bx + s * .17, barY, barZ)], [.02, .02], [.02, .02], 2, 8, {
				matId: 2,
				wear: .9,
				ao: .96,
				outlineScale: .34,
				profile: "hex"
			}), spineGroup);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(bx + s * .01 - .12, barY, barZ), new THREE.Vector3(bx + s * .01 + .12, barY, barZ)], [.028, .028], [.028, .028], 2, 6, {
				matId: 3,
				wear: .88,
				ao: .92,
				outlineScale: .36,
				profile: "round"
			}), spineGroup);
			for (const rs of [-1, 1]) {
				const rx = bx + s * .01 + rs * .095;
				addBodyGeo(createSculptedLoft([new THREE.Vector3(rx - .011, barY, barZ), new THREE.Vector3(rx + .011, barY, barZ)], [.031, .031], [.031, .031], 1, 5, {
					matId: 2,
					wear: .94,
					ao: .96,
					outlineScale: .22,
					profile: "hex"
				}), spineGroup);
			}
			addBodyGeo(transformGeo(createTatteredBannerGeo(.24, .19, .56, .02, {
				matId: 3,
				wear: .92,
				ao: .9,
				outlineScale: .48,
				archZ: 0,
				curveZ: -.042,
				notchDepth: .16,
				notchFreq: 1.5,
				notchPhase: s > 0 ? .3 : 1.7
			}), [
				bx + s * .01,
				barY,
				barZ
			], [
				.1,
				0,
				0
			]), spineGroup);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.07, -.04),
			new THREE.Vector3(0, .09, .02),
			new THREE.Vector3(0, .24, .07)
		], [
			.24,
			.205,
			.175
		], [
			.22,
			.185,
			.162
		], 4, 14, {
			matId: 0,
			wear: .35,
			ao: [
				.68,
				.88,
				.82
			],
			outlineScale: .6,
			profile: "muscular"
		}), neckGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.38, .17, .062, {
			matId: 1,
			wear: .86,
			archZ: .055,
			centerRidge: .036,
			taperTop: 1.14,
			taperBottom: .64,
			outlineScale: .6
		}), [
			0,
			-.075,
			.24
		], [
			-.62,
			0,
			0
		]), neckGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(transformGeo(createBeveledArmorPlate(.28, .15, .055, {
				matId: 1,
				wear: .82,
				archZ: .04,
				taperTop: 1.06,
				taperBottom: .78,
				outlineScale: .55
			}), [
				s * .23,
				-.045,
				.11
			], [
				-.45,
				s * .82,
				-s * .22
			]), neckGroup);
			addRivet([
				s * .11,
				-.068,
				.275
			], .016, neckGroup, 2);
			addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(s * .19, -.052, .225), new THREE.Vector3(s * .55, .45, .7), new THREE.Vector3(0, .3, 0), .095, .018, .015, .28, 4, 2, false, {
				matId: 2,
				wear: .92,
				outlineScale: .36
			}), neckGroup);
		}
		addRivet([
			0,
			-.11,
			.292
		], .02, neckGroup, 2);
		function createSculptedOrcHeadGeo() {
			const segU = 20, segV = 15;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			for (let iv = 0; iv <= segV; iv++) {
				const v = iv / segV;
				const phi = v * Math.PI;
				const sp = Math.sin(phi), cp = Math.cos(phi);
				for (let iu = 0; iu <= segU; iu++) {
					const u = iu / segU;
					const theta = u * Math.PI * 2;
					const st = Math.sin(theta), ct = Math.cos(theta);
					const crownFlat = cp > .65 ? 1 - (cp - .65) * .32 : 1;
					let x = sp * st * .204;
					let y = .088 + cp * .188 * crownFlat;
					let z = -.008 + sp * ct * .206;
					let aoVal = .96;
					let wearVal = .36;
					let emVal = 0;
					if (y < .06 && ct > -.1) {
						const low = Math.max(0, Math.min(1, (.06 - y) / .12));
						x *= 1 + .09 * low * Math.max(0, ct);
						z += .034 * low * Math.pow(Math.max(0, ct), 1.3);
					}
					if (ct > .02) {
						const browCenterY = .114 + Math.min(.036, Math.abs(x) * .28);
						const browMask = Math.exp(-Math.pow((y - browCenterY) / .024, 2)) * Math.exp(-Math.pow(x / .195, 2)) * Math.pow(ct, .85);
						z += .064 * browMask;
						y += .008 * browMask;
						const glabella = Math.exp(-Math.pow(x / .018, 2)) * Math.exp(-Math.pow((y - .116) / .036, 2)) * ct;
						z -= .024 * glabella;
						aoVal *= 1 - .74 * glabella;
						for (const s of [-1, 1]) {
							const frown = Math.exp(-Math.pow((x - s * .028) / .01, 2)) * Math.exp(-Math.pow((y - .128) / .022, 2)) * ct;
							z += .014 * frown;
						}
						for (const s of [-1, 1]) {
							const eyeY = .072 + Math.max(0, s * x - .072) * .22;
							const ex = (x - s * .084) / .044;
							const ey = (y - eyeY) / .026;
							const dEye = Math.hypot(ex, ey);
							const socketPit = Math.exp(-dEye * dEye * 2.15) * Math.pow(Math.max(0, ct - .12), .75);
							z -= .056 * socketPit;
							aoVal *= 1 - .56 * socketPit;
							const upLid = Math.exp(-Math.pow((y - (eyeY + .019)) / .009, 2)) * Math.exp(-Math.pow((x - s * .084) / .04, 2)) * Math.max(0, ct - .35);
							const loLid = Math.exp(-Math.pow((y - (eyeY - .018)) / .008, 2)) * Math.exp(-Math.pow((x - s * .084) / .038, 2)) * Math.max(0, ct - .35);
							z += .022 * upLid + .016 * loLid;
							aoVal *= 1 - .42 * upLid;
						}
						for (const s of [-1, 1]) {
							const cx = (x - s * .13) / .052;
							const cy = (y - .032) / .024;
							const cheek = Math.exp(-(cx * cx + cy * cy) * 1.65) * Math.max(0, ct + .15);
							x += s * .03 * cheek;
							z += .036 * cheek;
							const hcx = (x - s * .126) / .042;
							const hcy = (y + .015) / .025;
							const hollow = Math.exp(-(hcx * hcx + hcy * hcy) * 1.85) * ct;
							x -= s * .022 * hollow;
							aoVal *= 1 - .56 * hollow;
							const foldDist = Math.abs((x - s * .052) * .78 + (y - .015) * s * .62);
							const foldMask = Math.exp(-Math.pow(foldDist / .01, 2)) * Math.exp(-Math.pow((y - .004) / .03, 2)) * Math.max(0, ct - .45);
							z -= .014 * foldMask;
							aoVal *= 1 - .6 * foldMask;
						}
						const noseBridge = Math.exp(-Math.pow(x / .028, 2)) * Math.exp(-Math.pow((y - .058) / .04, 2)) * Math.pow(ct, 1.4);
						const noseWrinkle = Math.sin((y - .045) * 145) * .005 * noseBridge;
						z += .042 * noseBridge + noseWrinkle;
						const snoutTip = Math.exp(-Math.pow(x / .046, 2)) * Math.exp(-Math.pow((y - .028) / .022, 2)) * Math.pow(ct, 1.5);
						z += .048 * snoutTip;
						y += .01 * snoutTip;
						for (const s of [-1, 1]) {
							const wing = Math.exp(-Math.pow((x - s * .044) / .016, 2)) * Math.exp(-Math.pow((y - .022) / .013, 2)) * Math.max(0, ct - .45);
							x += s * .012 * wing;
							z += .016 * wing;
							const dn = Math.hypot((x - s * .027) / .014, (y - .018) / .011);
							const nPit = Math.exp(-dn * dn * 2.8) * Math.max(0, ct - .5);
							z -= .028 * nPit;
							aoVal *= 1 - .88 * nPit;
						}
						const lipArch = Math.exp(-Math.pow((y + .016 - Math.abs(x) * .12) / .02, 2)) * Math.exp(-Math.pow(x / .128, 2)) * Math.pow(ct, 1.1);
						z += .038 * lipArch;
						if (y < -.028 && Math.abs(x) < .12 && ct > .35) {
							const cave = Math.min(1, (-.028 - y) / .045) * (1 - Math.abs(x) / .124);
							z -= .078 * cave;
							aoVal *= 1 - .68 * cave;
						}
						if (Math.exp(-Math.pow((y - .026) / .02, 2)) * Math.exp(-Math.pow((Math.abs(x) - .115) / .046, 2)) * Math.max(0, ct - .25) > .42) wearVal = .88;
						if (x > .042 && x < .125 && Math.abs(y - .074 - (x - .084) * 1.35) < .01 && ct > .55) {
							wearVal = .62;
							z -= .01;
							aoVal *= .65;
						}
						if (x < -.088 && x > -.145 && Math.abs(y - .028 + (x + .115) * .45) < .008 && ct > .48) emVal = .82;
					}
					if (ct < -.3 && y < .03) aoVal *= .72;
					positions.push(x, y, z);
					uvs.push(u, v);
					matIds.push(0);
					emissives.push(emVal);
					wears.push(wearVal);
					aos.push(aoVal);
					outScales.push(ct > .45 && y > -.03 && y < .15 ? 0 : .64);
				}
			}
			const stride = 21;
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
		addBodyGeo(createSculptedOrcHeadGeo(), headGroup);
		{
			const noseRing = stripToCoreAttrs(new THREE.TorusGeometry(.024, .0068, 3, 6));
			transformGeo(noseRing, [
				0,
				.002,
				.236
			], [
				.22,
				0,
				0
			]);
			applyBodyAttrs(noseRing, 2, 0, .94, 0, .98);
			addBodyGeo(noseRing, headGroup);
		}
		const headBoneIdx = getBoneIndex(headGroup);
		for (const s of [-1, 1]) {
			const linerGeo = stripToCoreAttrs(new THREE.SphereGeometry(1, 5, 4));
			transformGeo(linerGeo, [
				s * .084,
				.072,
				.15
			], [
				0,
				s * .18,
				s * .22
			], [
				.045,
				.025,
				.026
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
				s * .082,
				.072,
				.165
			], [
				.04,
				s * .16,
				s * .2
			], [
				.032,
				.016,
				.026
			]);
			tagBoneGeo(eyeGeo, headBoneIdx);
			batchedEyeGeos.push(eyeGeo);
			addFlamePlume(new THREE.Vector3(s * .105, .076, .168), new THREE.Vector3(s * .62, .26, -.74), .042, .24, .02, s * 1.7 + .8, 1, headGroup, true);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.072, .024),
			new THREE.Vector3(0, -.04, .092),
			new THREE.Vector3(0, -.024, .15),
			new THREE.Vector3(0, -.03, .178)
		], [
			.102,
			.106,
			.092,
			.072
		], [
			.078,
			.064,
			.04,
			.022
		], 3, 12, {
			matId: 4,
			wear: .72,
			ao: [
				.35,
				.65,
				.88,
				.95
			],
			outlineScale: 0,
			profile: "round"
		}), headGroup);
		const sampleUpperArch = (theta) => new THREE.Vector3(Math.sin(theta) * .104, -.028 + Math.cos(theta) * .005, .082 + Math.cos(theta) * .102);
		for (const th of [
			-.86,
			-.32,
			.32,
			.86
		]) {
			const isFang = Math.abs(th) > .65;
			addTuskGeo(createRootedSpikeGeo(sampleUpperArch(th), new THREE.Vector3(Math.sin(th) * .1, -1, Math.cos(th) * .14), new THREE.Vector3(0, 0, -.22), isFang ? .072 : .046, isFang ? .016 : .011, .009, .3, 7, 4, true), headGroup);
		}
		for (const s of [-1, 1]) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .185, .056, -.01),
				new THREE.Vector3(s * .262, .084, -.05),
				new THREE.Vector3(s * .335, .13, -.108)
			], [
				.036,
				.026,
				.008
			], [
				.046,
				.03,
				.009
			], 3, 8, {
				matId: 0,
				wear: .55,
				ao: [
					.7,
					.92,
					1
				],
				outlineScale: .45,
				profile: "blade"
			}), headGroup);
			const er = stripToCoreAttrs(new THREE.TorusGeometry(.024, .0062, 3, 6));
			transformGeo(er, [
				s * .258,
				.068,
				-.048
			], [
				.25,
				s * .55,
				.15
			]);
			applyBodyAttrs(er, 2, 0, .92, 0, .96);
			addBodyGeo(er, headGroup);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, .15, -.03),
			new THREE.Vector3(0, .222, -.016),
			new THREE.Vector3(0, .282, -.03),
			new THREE.Vector3(0, .312, -.062)
		], [
			.222,
			.22,
			.178,
			.106
		], [
			.222,
			.214,
			.172,
			.102
		], 4, 16, {
			matId: 1,
			wear: .82,
			ao: .92,
			outlineScale: .65,
			profile: "fluted"
		}), headGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(transformGeo(createBeveledArmorPlate(.23, .105, .048, {
				matId: 1,
				wear: .88,
				archZ: .036,
				centerRidge: .018,
				taperTop: 1.18,
				taperBottom: .74,
				outlineScale: .5
			}), [
				s * .118,
				.172,
				.188
			], [
				-.18,
				s * .52,
				s * .26
			]), headGroup);
			addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(s * .165, .215, .145), new THREE.Vector3(s * .55, .78, -.28), new THREE.Vector3(0, .2, -.5), .19, .032, .038, .26, 4, 3, false, {
				matId: 1,
				emissive: [
					.35,
					.2,
					0,
					0,
					0,
					0
				],
				wear: .9,
				outlineScale: .48
			}), headGroup);
			addRivet([
				s * .15,
				.168,
				.185
			], .014, headGroup, 2);
		}
		addBodyGeo(transformGeo(createSculptedSkullGeo(.068, {
			matId: 2,
			wear: .9,
			outlineScale: .36,
			glowingEyes: true
		}), [
			0,
			.176,
			.232
		], [
			-.1,
			0,
			0
		], [
			1.05,
			1,
			.74
		]), headGroup);
		addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, .22, .215), new THREE.Vector3(0, .88, .46), new THREE.Vector3(0, .25, -.5), .2, .042, .04, .28, 7, 6, false, {
			matId: 1,
			emissive: [
				.35,
				.88,
				.95,
				.45,
				0,
				0
			],
			wear: .92,
			outlineScale: .54
		}), headGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, .235, .165),
			new THREE.Vector3(0, .328, .042),
			new THREE.Vector3(0, .338, -.08),
			new THREE.Vector3(0, .268, -.19)
		], [
			.02,
			.026,
			.022,
			.016
		], [
			.048,
			.066,
			.056,
			.036
		], 3, 8, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: .5,
			profile: "blade"
		}), headGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(transformGeo(createBeveledArmorPlate(.125, .22, .042, {
				matId: 1,
				wear: .84,
				taperTop: 1.06,
				taperBottom: .36,
				archZ: .024,
				centerRidge: .014,
				outlineScale: .42
			}), [
				s * .194,
				.056,
				.046
			], [
				.14,
				s * 1.24,
				-s * .2
			]), headGroup);
			addRivet([
				s * .204,
				.098,
				.058
			], .013, headGroup, 2);
			addRivet([
				s * .198,
				.018,
				.068
			], .013, headGroup, 2);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .168, .215, .038),
				new THREE.Vector3(s * .305, .255, .075),
				new THREE.Vector3(s * .435, .345, .155),
				new THREE.Vector3(s * .485, .485, .23),
				new THREE.Vector3(s * .44, .625, .275)
			], [
				.058,
				.049,
				.038,
				.025,
				.007
			], [
				.058,
				.049,
				.038,
				.025,
				.007
			], 4, 12, {
				matId: 6,
				emissive: [
					0,
					0,
					.14,
					.58,
					.95
				],
				wear: [
					.14,
					.38,
					.68,
					.9,
					.98
				],
				ao: [
					.68,
					.88,
					.96,
					1,
					1
				],
				outlineScale: .62,
				profile: "horn"
			}), headGroup);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(s * .172, .216, .04), new THREE.Vector3(s * .236, .235, .056)], [.068, .062], [.068, .062], 2, 10, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .44,
				profile: "hex"
			}), headGroup);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(s * .315, .262, .082), new THREE.Vector3(s * .362, .292, .108)], [.052, .047], [.052, .047], 2, 10, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .36,
				profile: "hex"
			}), headGroup);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .178, .178, -.042),
				new THREE.Vector3(s * .275, .195, -.095),
				new THREE.Vector3(s * .355, .265, -.125),
				new THREE.Vector3(s * .37, .365, -.105)
			], [
				.036,
				.028,
				.019,
				.005
			], [
				.036,
				.028,
				.019,
				.005
			], 3, 10, {
				matId: 6,
				emissive: [
					0,
					0,
					.25,
					.72
				],
				wear: [
					.18,
					.48,
					.78,
					.96
				],
				ao: [
					.7,
					.92,
					1,
					1
				],
				outlineScale: .5,
				profile: "horn"
			}), headGroup);
		}
		for (const br of [
			{
				x: 0,
				dy: 0,
				dz: 0,
				len: 1.08,
				r: .052
			},
			{
				x: .08,
				dy: -.02,
				dz: -.01,
				len: .92,
				r: .04
			},
			{
				x: -.08,
				dy: -.02,
				dz: -.01,
				len: .92,
				r: .04
			}
		]) addBodyGeo(createSculptedLoft([
			new THREE.Vector3(br.x * .4, -.02 + br.dy, .01 + br.dz),
			new THREE.Vector3(br.x * .9, .07 + br.dy, -.06 + br.dz),
			new THREE.Vector3(br.x * 1.4, .03 + br.dy, -.19 * br.len),
			new THREE.Vector3(br.x * 1.7, -.12 * br.len + br.dy, -.32 * br.len),
			new THREE.Vector3(br.x * 1.9, -.34 * br.len + br.dy, -.4 * br.len)
		], [
			br.r,
			br.r * .92,
			br.r * 1.05,
			br.r * .78,
			.01
		], [
			br.r,
			br.r * .92,
			br.r * 1.05,
			br.r * .78,
			.01
		], 3, 8, {
			matId: 5,
			wear: [
				.35,
				.55,
				.72,
				.85,
				.95
			],
			ao: .88,
			outlineScale: .56,
			profile: "muscular"
		}), topknotGroup);
		addBodyGeo(createSculptedLoft([new THREE.Vector3(0, .02, -.02), new THREE.Vector3(0, .095, -.05)], [.068, .06], [.068, .06], 2, 10, {
			matId: 2,
			wear: .92,
			ao: .96,
			outlineScale: .46,
			profile: "hex"
		}), topknotGroup);
		const sampleMandibleRim = (theta) => new THREE.Vector3(Math.sin(theta) * .13, -.044 - Math.cos(theta) * .012, .054 + Math.cos(theta) * .134);
		const jawPts = [];
		for (let i = 0; i <= 10; i++) jawPts.push(sampleMandibleRim(-1.38 + i / 10 * 2.76));
		addBodyGeo(createSculptedLoft(jawPts, [
			.036,
			.046,
			.052,
			.056,
			.058,
			.06,
			.058,
			.056,
			.052,
			.046,
			.036
		], [
			.04,
			.048,
			.054,
			.058,
			.06,
			.062,
			.06,
			.058,
			.054,
			.048,
			.04
		], 2, 12, {
			matId: 0,
			wear: .46,
			ao: .86,
			outlineScale: .42,
			profile: "plate"
		}), jawGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.05, .012),
			new THREE.Vector3(0, -.072, .092),
			new THREE.Vector3(0, -.068, .168)
		], [
			.106,
			.11,
			.078
		], [
			.038,
			.04,
			.036
		], 3, 10, {
			matId: 0,
			wear: .35,
			ao: .72,
			outlineScale: .36,
			profile: "round"
		}), jawGroup);
		addBodyGeo(transformGeo(createBeveledArmorPlate(.155, .094, .044, {
			matId: 1,
			wear: .88,
			archZ: .032,
			centerRidge: .016,
			taperTop: 1.12,
			taperBottom: .66,
			outlineScale: .42
		}), [
			0,
			-.07,
			.194
		], [
			.24,
			0,
			0
		]), jawGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.074, .2),
			new THREE.Vector3(0, -.135, .232),
			new THREE.Vector3(0, -.195, .236),
			new THREE.Vector3(0, -.245, .228)
		], [
			.056,
			.048,
			.036,
			.008
		], [
			.044,
			.038,
			.03,
			.008
		], 3, 10, {
			matId: 5,
			wear: [
				.28,
				.56,
				.82,
				.96
			],
			ao: .86,
			outlineScale: .42,
			profile: "muscular"
		}), jawGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .06, -.072, .184),
				new THREE.Vector3(s * .066, -.138, .204),
				new THREE.Vector3(s * .046, -.208, .198),
				new THREE.Vector3(s * .022, -.258, .184)
			], [
				.028,
				.025,
				.018,
				.006
			], [
				.026,
				.022,
				.016,
				.006
			], 3, 8, {
				matId: 5,
				wear: [
					.3,
					.6,
					.86,
					.96
				],
				ao: .86,
				outlineScale: .36,
				profile: "fur"
			}), jawGroup);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(s * .056, -.162, .202), new THREE.Vector3(s * .05, -.186, .2)], [.025, .023], [.024, .022], 2, 8, {
				matId: 2,
				wear: .94,
				ao: .98,
				outlineScale: .22,
				profile: "hex"
			}), jawGroup);
		}
		addBodyGeo(createSculptedLoft([new THREE.Vector3(0, -.145, .224), new THREE.Vector3(0, -.192, .222)], [.052, .044], [.044, .038], 2, 10, {
			matId: 2,
			wear: .94,
			ao: .98,
			outlineScale: .28,
			profile: "hex"
		}), jawGroup);
		addBodyGeo(transformGeo(createSculptedSkullGeo(.04, {
			matId: 6,
			wear: .65,
			outlineScale: .24,
			glowingEyes: true
		}), [
			0,
			-.168,
			.256
		], [
			.15,
			0,
			0
		]), jawGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.032, .024),
			new THREE.Vector3(0, -.02, .1),
			new THREE.Vector3(0, -.03, .168)
		], [
			.096,
			.098,
			.072
		], [
			.03,
			.028,
			.022
		], 3, 10, {
			matId: 4,
			wear: .5,
			ao: [
				.4,
				.72,
				.92
			],
			outlineScale: 0,
			profile: "round"
		}), jawGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.016, .034),
			new THREE.Vector3(0, .008, .1),
			new THREE.Vector3(0, -.004, .154),
			new THREE.Vector3(0, -.018, .18)
		], [
			.06,
			.058,
			.046,
			.024
		], [
			.034,
			.032,
			.026,
			.014
		], 3, 10, {
			matId: 4,
			wear: .88,
			ao: [
				.55,
				.88,
				.96,
				1
			],
			outlineScale: 0,
			profile: "muscular"
		}), jawGroup);
		for (const s of [-1, 1]) {
			const anchor = sampleMandibleRim(s * .74);
			anchor.y += .016;
			anchor.z += .018;
			const outDir = new THREE.Vector3(s * .36, .82, .44).normalize();
			const curveDir = new THREE.Vector3(-s * .06, .36, -.18).normalize(), tH = .245, tR = .036, tCurve = .058;
			addTuskGeo(createRootedSpikeGeo(anchor, outDir, curveDir, tH, tR, tCurve, .3, 10, 7, true), jawGroup);
			const basePt = anchor.clone().addScaledVector(outDir, -.0735);
			for (const uBand of [.44, .58]) {
				const p0 = basePt.clone().addScaledVector(outDir, (uBand - .04) * tH).addScaledVector(curveDir, tCurve * (uBand - .04) * (uBand - .04));
				const p1 = basePt.clone().addScaledVector(outDir, (uBand + .04) * tH).addScaledVector(curveDir, tCurve * (uBand + .04) * (uBand + .04));
				const rBand = tR * Math.pow(Math.max(.05, 1 - uBand * .95), .7) + .0055;
				addBodyGeo(createSculptedLoft([p0, p1], [rBand, rBand * .96], [rBand, rBand * .96], 2, 10, {
					matId: 2,
					wear: .94,
					ao: .98,
					outlineScale: .22,
					profile: "hex"
				}), jawGroup);
			}
			const inAnchor = sampleMandibleRim(s * .44);
			inAnchor.y += .022;
			inAnchor.z += .012;
			addTuskGeo(createRootedSpikeGeo(inAnchor, new THREE.Vector3(s * .18, .92, .34), new THREE.Vector3(0, .2, -.25), .105, .02, .022, .3, 8, 5, true), jawGroup);
		}
		for (const th of [-.16, .16]) {
			const anchor = sampleMandibleRim(th);
			anchor.y += .028;
			anchor.x *= .85;
			anchor.z = .054 + Math.cos(th) * .12;
			addTuskGeo(createRootedSpikeGeo(anchor, new THREE.Vector3(Math.sin(th) * .1, .98, .16), new THREE.Vector3(0, 0, -.22), .054, .013, .008, .3, 7, 4, true), jawGroup);
		}
		function buildArm(side, upperArm, forearm, hand) {
			const isLeft = side > 0;
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .06, 0),
				new THREE.Vector3(side * .06, -.1, .03),
				new THREE.Vector3(side * .07, -.27, .035),
				new THREE.Vector3(side * .05, -.45, 0)
			], [
				.23,
				.225,
				.195,
				.152
			], [
				.22,
				.215,
				.19,
				.146
			], 4, 14, {
				matId: 0,
				wear: isLeft ? [
					.4,
					.84,
					.65,
					.42
				] : .48,
				ao: [
					.78,
					.96,
					.94,
					.8
				],
				outlineScale: .72,
				profile: "muscular"
			}), upperArm);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(side * .065, -.24, .025), new THREE.Vector3(side * .06, -.32, .02)], [.205, .195], [.2, .19], 2, 12, {
				matId: 2,
				wear: .82,
				ao: .92,
				outlineScale: .5,
				profile: "plate"
			}), upperArm);
			if (isLeft) {
				addBodyGeo(transformGeo(createTatteredBannerGeo(.46, .56, .28, .045, {
					matId: 5,
					wear: .72,
					ao: .86,
					outlineScale: .45,
					archZ: .12,
					curveZ: .04,
					notchDepth: .08,
					notchFreq: 2.5,
					notchPhase: .3
				}), [
					.24,
					-.02,
					0
				], [
					0,
					Math.PI * .5,
					-.24
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.69, .58, .145, {
					matId: 1,
					wear: .86,
					archZ: .21,
					centerRidge: .048,
					taperTop: .74,
					taperBottom: 1.18,
					outlineScale: .92
				}), [
					.19,
					.12,
					0
				], [
					0,
					Math.PI * .5,
					-.46
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.54, .34, .118, {
					matId: 1,
					emissive: 0,
					wear: .9,
					archZ: .145,
					centerRidge: .038,
					taperTop: .7,
					taperBottom: 1.12,
					outlineScale: .8
				}), [
					.12,
					.3,
					0
				], [
					0,
					Math.PI * .5,
					-.84
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.56, .23, .098, {
					matId: 1,
					wear: .82,
					archZ: .16,
					taperTop: 1.08,
					taperBottom: .94,
					outlineScale: .74
				}), [
					.27,
					-.1,
					0
				], [
					0,
					Math.PI * .5,
					-.22
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.42, .15, .085, {
					matId: 1,
					wear: .78,
					archZ: .14,
					taperTop: 1.05,
					taperBottom: .84,
					outlineScale: .66
				}), [
					.29,
					-.24,
					0
				], [
					0,
					Math.PI * .5,
					-.1
				]), upperArm);
				addBodyGeo(transformGeo(createSculptedSkullGeo(.175, {
					matId: 6,
					wear: .6,
					outlineScale: .55,
					glowingEyes: true
				}), [
					.39,
					.15,
					.06
				], [
					-.14,
					Math.PI * .34,
					-.22
				], [
					1.08,
					1.04,
					.88
				]), upperArm);
				for (const zs of [-1, 1]) {
					addBodyGeo(createSculptedLoft([
						new THREE.Vector3(.3, .24, zs * .11),
						new THREE.Vector3(.44, .36, zs * .21),
						new THREE.Vector3(.52, .54, zs * .25)
					], [
						.048,
						.036,
						.008
					], [
						.048,
						.036,
						.008
					], 3, 10, {
						matId: 6,
						emissive: [
							0,
							.28,
							.88
						],
						wear: [
							.18,
							.6,
							.96
						],
						ao: [
							.72,
							.94,
							1
						],
						outlineScale: .6,
						profile: "horn"
					}), upperArm);
					addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(.3, .04, zs * .24), new THREE.Vector3(.7, .25, zs * .66), new THREE.Vector3(0, .25, 0), .18, .03, .025, .26, 6, 4, false, {
						matId: 1,
						wear: .9,
						outlineScale: .5
					}), upperArm);
					addRivet([
						.36,
						-.02,
						zs * .19
					], .022, upperArm, 2);
					addRivet([
						.34,
						.19,
						zs * .22
					], .022, upperArm, 2);
					addRivet([
						.35,
						-.16,
						zs * .16
					], .02, upperArm, 2);
					addBodyGeo(transformGeo(createSculptedSkullGeo(.056, {
						matId: 6,
						wear: .56,
						outlineScale: .34,
						glowingEyes: false
					}), [
						.36,
						-.25,
						zs * .16
					], [
						0,
						Math.PI * .45,
						0
					]), upperArm);
				}
				addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(.22, .36, 0), new THREE.Vector3(.5, .86, .04), new THREE.Vector3(0, .25, -.35), .4, .058, .052, .26, 8, 6, false, {
					matId: 1,
					emissive: [
						.45,
						.25,
						0,
						0,
						0,
						0
					],
					wear: .9,
					outlineScale: .66
				}), upperArm);
				addChainArc(new THREE.Vector3(.35, -.16, .16), new THREE.Vector3(.35, -.16, -.16), new THREE.Vector3(.06, -.08, 0), 6, .012, upperArm, 2);
			} else {
				addBodyGeo(transformGeo(createTatteredBannerGeo(.44, .52, .26, .042, {
					matId: 5,
					wear: .72,
					ao: .86,
					outlineScale: .44,
					archZ: .11,
					curveZ: .04,
					notchDepth: .08,
					notchFreq: 2.5,
					notchPhase: 1.4
				}), [
					-.22,
					-.02,
					0
				], [
					0,
					-Math.PI * .5,
					.24
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.62, .5, .132, {
					matId: 1,
					wear: .86,
					archZ: .185,
					centerRidge: .042,
					taperTop: .78,
					taperBottom: 1.14,
					outlineScale: .88
				}), [
					-.18,
					.1,
					0
				], [
					0,
					-Math.PI * .5,
					.48
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.48, .3, .11, {
					matId: 1,
					emissive: 0,
					wear: .9,
					archZ: .135,
					centerRidge: .032,
					taperTop: .74,
					taperBottom: 1.1,
					outlineScale: .78
				}), [
					-.11,
					.27,
					0
				], [
					0,
					-Math.PI * .5,
					.84
				]), upperArm);
				addBodyGeo(transformGeo(createBeveledArmorPlate(.5, .21, .092, {
					matId: 1,
					wear: .8,
					archZ: .145,
					taperTop: 1.06,
					taperBottom: .94,
					outlineScale: .72
				}), [
					-.25,
					-.1,
					0
				], [
					0,
					-Math.PI * .5,
					.22
				]), upperArm);
				addBodyGeo(transformGeo(createSculptedSkullGeo(.132, {
					matId: 6,
					wear: .62,
					outlineScale: .48,
					glowingEyes: true
				}), [
					-.365,
					.11,
					.07
				], [
					-.12,
					-Math.PI * .34,
					.18
				], [
					1.05,
					1.02,
					.8
				]), upperArm);
				for (const sp of [
					{
						pos: [
							-.2,
							.31,
							0
						],
						dir: [
							-.54,
							.84,
							.04
						],
						h: .36,
						r: .05
					},
					{
						pos: [
							-.24,
							.24,
							.14
						],
						dir: [
							-.72,
							.56,
							.4
						],
						h: .26,
						r: .038
					},
					{
						pos: [
							-.24,
							.24,
							-.14
						],
						dir: [
							-.72,
							.56,
							-.4
						],
						h: .26,
						r: .038
					},
					{
						pos: [
							-.29,
							.06,
							.19
						],
						dir: [
							-.84,
							.26,
							.48
						],
						h: .22,
						r: .032
					},
					{
						pos: [
							-.29,
							.06,
							-.19
						],
						dir: [
							-.84,
							.26,
							-.48
						],
						h: .22,
						r: .032
					}
				]) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(sp.pos[0], sp.pos[1], sp.pos[2]), new THREE.Vector3(sp.dir[0], sp.dir[1], sp.dir[2]), new THREE.Vector3(0, .25, -.35), sp.h, sp.r, .038, .26, 7, 5, false, {
					matId: 1,
					emissive: [
						.42,
						.22,
						0,
						0,
						0,
						0
					],
					wear: .9,
					outlineScale: .62
				}), upperArm);
				for (const zs of [-1, 1]) {
					addRivet([
						-.33,
						.01,
						zs * .17
					], .02, upperArm, 2);
					addRivet([
						-.31,
						.18,
						zs * .19
					], .02, upperArm, 2);
					addRivet([
						-.33,
						-.14,
						zs * .15
					], .02, upperArm, 2);
				}
				addChainArc(new THREE.Vector3(-.33, -.14, .15), new THREE.Vector3(-.33, -.14, -.15), new THREE.Vector3(-.05, -.08, 0), 6, .011, upperArm, 2);
			}
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .04, 0),
				new THREE.Vector3(0, -.11, .02),
				new THREE.Vector3(0, -.25, .03),
				new THREE.Vector3(0, -.4, .04)
			], [
				.155,
				.165,
				.14,
				.112
			], [
				.15,
				.162,
				.136,
				.108
			], 4, 12, {
				matId: 0,
				wear: .42,
				ao: [
					.76,
					.94,
					.9,
					.78
				],
				outlineScale: .68,
				profile: "muscular"
			}), forearm);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, -.13, .02),
				new THREE.Vector3(0, -.26, .03),
				new THREE.Vector3(0, -.39, .04)
			], [
				.176,
				.16,
				.138
			], [
				.172,
				.156,
				.134
			], 3, 12, {
				matId: 1,
				wear: .76,
				ao: .92,
				outlineScale: .76,
				profile: "fluted"
			}), forearm);
			for (const cy of [-.14, -.375]) {
				const rr = cy > -.2 ? .18 : .144;
				addBodyGeo(createSculptedLoft([new THREE.Vector3(0, cy + .016, .025), new THREE.Vector3(0, cy - .016, .035)], [rr, rr], [rr, rr], 2, 12, {
					matId: 2,
					wear: .88,
					ao: .96,
					outlineScale: .38,
					profile: "plate"
				}), forearm);
			}
			addBodyGeo(transformGeo(createBeveledArmorPlate(.16, .28, .075, {
				matId: 1,
				wear: .84,
				archZ: .035,
				centerRidge: .025,
				taperTop: 1.12,
				taperBottom: .78,
				outlineScale: .62
			}), [
				side * .145,
				-.25,
				.02
			], [
				0,
				side * Math.PI * .5,
				0
			]), forearm);
			addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(side * .12, -.08, -.1), new THREE.Vector3(side * .55, .35, -.76), new THREE.Vector3(0, .3, 0), .16, .034, .02, .28, 7, 4, false, {
				matId: 1,
				wear: .86,
				outlineScale: .55
			}), forearm);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .03, -.01),
				new THREE.Vector3(0, -.06, .02),
				new THREE.Vector3(0, -.15, .05)
			], [
				.108,
				.128,
				.106
			], [
				.095,
				.118,
				.1
			], 2, 6, {
				matId: 0,
				wear: .45,
				ao: .88,
				outlineScale: .66,
				profile: "plate"
			}), hand);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.18, .16, .072, {
				matId: 1,
				wear: .84,
				archZ: .034,
				outlineScale: .64
			}), [
				side * .075,
				-.075,
				.048
			], [
				.1,
				side * Math.PI * .48,
				0
			]), hand);
			for (let f = 0; f < 3; f++) {
				const fz = 0 + f * .042;
				const fy = -.115 - (f === 1 ? .01 : 0);
				addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(side * .088, fy + .015, fz + .048), new THREE.Vector3(side * .88, -.25, .35), new THREE.Vector3(0, 0, .2), .068, .016, .008, .3, 4, 2, false, {
					matId: 2,
					wear: .9,
					outlineScale: .35
				}), hand);
			}
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(-side * .02, -.04, .075),
				new THREE.Vector3(-side * .06, -.07, .12),
				new THREE.Vector3(-side * .02, -.11, .125)
			], [
				.028,
				.024,
				.018
			], [
				.026,
				.022,
				.016
			], 1, 4, {
				matId: 0,
				wear: .45,
				ao: .9,
				outlineScale: .36,
				profile: "muscular"
			}), hand);
		}
		buildArm(1, upperArmL, forearmL, handL);
		buildArm(-1, upperArmR, forearmR, handR);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.62, 0),
			new THREE.Vector3(0, -.2, 0),
			new THREE.Vector3(0, .24, 0),
			new THREE.Vector3(0, .76, 0),
			new THREE.Vector3(0, 1.22, 0),
			new THREE.Vector3(0, 1.54, 0)
		], [
			.044,
			.048,
			.052,
			.056,
			.066,
			.05
		], [
			.05,
			.054,
			.058,
			.062,
			.074,
			.054
		], 4, 10, {
			matId: 3,
			wear: .44,
			ao: .92,
			outlineScale: .68,
			profile: "hex"
		}), weaponGroup);
		for (const ry of [
			-.46,
			.16,
			.72,
			1.46
		]) {
			const rr = ry > .6 ? .074 : .06;
			addBodyGeo(createSculptedLoft([new THREE.Vector3(0, ry - .026, 0), new THREE.Vector3(0, ry + .026, 0)], [rr, rr], [rr * 1.08, rr * 1.08], 1, 6, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .38,
				profile: "hex"
			}), weaponGroup);
		}
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, -.56, 0),
			new THREE.Vector3(0, -.64, 0),
			new THREE.Vector3(0, -.71, 0)
		], [
			.07,
			.094,
			.06
		], [
			.074,
			.098,
			.064
		], 1, 6, {
			matId: 1,
			wear: .86,
			ao: .94,
			outlineScale: .66,
			profile: "fluted"
		}), weaponGroup);
		for (const s of [-1, 1]) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, -.64, s * .072), new THREE.Vector3(0, -.42, s * .9), new THREE.Vector3(0, -.2, 0), .12, .024, .015, .26, 4, 2, false, {
			matId: 2,
			wear: .92,
			outlineScale: .42
		}), weaponGroup);
		addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, -.68, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), .18, .044, 0, .25, 8, 4, false, {
			matId: 2,
			wear: .92,
			outlineScale: .56
		}), weaponGroup);
		addBodyGeo(createSculptedLoft([
			new THREE.Vector3(0, .78, 0),
			new THREE.Vector3(0, 1, .04),
			new THREE.Vector3(0, 1.28, .04),
			new THREE.Vector3(0, 1.5, 0)
		], [
			.094,
			.122,
			.128,
			.084
		], [
			.132,
			.19,
			.196,
			.122
		], 3, 12, {
			matId: 1,
			wear: .86,
			ao: .92,
			outlineScale: .8,
			profile: "fluted"
		}), weaponGroup);
		for (const s of [-1, 1]) {
			addBodyGeo(transformGeo(createSculptedSkullGeo(.145, {
				matId: 1,
				wear: .9,
				outlineScale: .48,
				glowingEyes: true
			}), [
				s * .118,
				1.15,
				.09
			], [
				0,
				s * Math.PI * .48,
				0
			], [
				1.18,
				1.25,
				.72
			]), weaponGroup);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .088, .86, .02),
				new THREE.Vector3(s * .076, 1.06, .16),
				new THREE.Vector3(s * .056, 1.22, .26),
				new THREE.Vector3(s * .044, 1.42, .2),
				new THREE.Vector3(s * .076, 1.48, .02)
			], [
				.024,
				.028,
				.024,
				.022,
				.018
			], [
				.026,
				.032,
				.028,
				.024,
				.02
			], 3, 8, {
				matId: 2,
				wear: .94,
				ao: .96,
				outlineScale: .32,
				profile: "hex"
			}), weaponGroup);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(s * .1, 1.32, .08),
				new THREE.Vector3(s * .15, 1.5, .18),
				new THREE.Vector3(s * .11, 1.66, .26)
			], [
				.034,
				.024,
				.006
			], [
				.034,
				.024,
				.006
			], 3, 8, {
				matId: 6,
				emissive: [
					0,
					.35,
					.92
				],
				wear: [
					.25,
					.65,
					.96
				],
				ao: .94,
				outlineScale: .44,
				profile: "horn"
			}), weaponGroup);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.12, .26, .042, {
				matId: 1,
				emissive: .98,
				wear: .82,
				archZ: .02,
				outlineScale: .18
			}), [
				s * .116,
				1.15,
				.16
			], [
				0,
				s * Math.PI * .5,
				0
			]), weaponGroup);
			addRivet([
				s * .125,
				.92,
				.12
			], .02, weaponGroup, 2);
			addRivet([
				s * .125,
				1.38,
				.12
			], .02, weaponGroup, 2);
		}
		addChainArc(new THREE.Vector3(0, .78, .11), new THREE.Vector3(0, .54, .08), new THREE.Vector3(.02, -.04, .04), 5, .011, weaponGroup, 2);
		addBodyGeo(transformGeo(createSculptedSkullGeo(.056, {
			matId: 6,
			wear: .6,
			outlineScale: .32,
			glowingEyes: true
		}), [
			0,
			.5,
			.09
		], [
			.1,
			0,
			0
		]), weaponGroup);
		addBodyGeo(transformGeo(createTatteredBannerGeo(.11, .08, .34, .014, {
			matId: 3,
			wear: .92,
			ao: .9,
			outlineScale: .38,
			archZ: .01,
			curveZ: .03,
			notchDepth: .1,
			notchFreq: 1.5,
			notchPhase: .6
		}), [
			0,
			.78,
			.08
		], [
			-.14,
			0,
			0
		]), weaponGroup);
		addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, 1.48, .01), new THREE.Vector3(0, 1, .08), new THREE.Vector3(0, 0, 1), .38, .068, .03, .26, 8, 6, false, {
			matId: 1,
			emissive: [
				.7,
				.88,
				.5,
				.18,
				0,
				0
			],
			wear: .94,
			outlineScale: .66
		}), weaponGroup);
		const axeRibs = [
			{
				y: .54,
				zIn: .1,
				zOut: .38,
				tIn: .05,
				tFul: .026,
				tMid: .036,
				emEdge: .6,
				emRune: .24,
				wear: .88
			},
			{
				y: .66,
				zIn: .09,
				zOut: .5,
				tIn: .066,
				tFul: .034,
				tMid: .046,
				emEdge: .82,
				emRune: .72,
				wear: .92
			},
			{
				y: .8,
				zIn: .1,
				zOut: .59,
				tIn: .078,
				tFul: .042,
				tMid: .052,
				emEdge: .94,
				emRune: .94,
				wear: .96
			},
			{
				y: .94,
				zIn: .11,
				zOut: .55,
				tIn: .082,
				tFul: .044,
				tMid: .056,
				emEdge: .96,
				emRune: .98,
				wear: .98
			},
			{
				y: 1.06,
				zIn: .11,
				zOut: .64,
				tIn: .086,
				tFul: .046,
				tMid: .058,
				emEdge: .98,
				emRune: 1,
				wear: 1
			},
			{
				y: 1.18,
				zIn: .11,
				zOut: .68,
				tIn: .086,
				tFul: .046,
				tMid: .058,
				emEdge: 1,
				emRune: 1,
				wear: 1
			},
			{
				y: 1.32,
				zIn: .11,
				zOut: .64,
				tIn: .082,
				tFul: .044,
				tMid: .054,
				emEdge: .98,
				emRune: .98,
				wear: .98
			},
			{
				y: 1.44,
				zIn: .1,
				zOut: .54,
				tIn: .074,
				tFul: .04,
				tMid: .048,
				emEdge: .92,
				emRune: .9,
				wear: .96
			},
			{
				y: 1.54,
				zIn: .09,
				zOut: .58,
				tIn: .064,
				tFul: .034,
				tMid: .04,
				emEdge: .9,
				emRune: .74,
				wear: .94
			},
			{
				y: 1.66,
				zIn: .07,
				zOut: .48,
				tIn: .048,
				tFul: .026,
				tMid: .03,
				emEdge: .78,
				emRune: .38,
				wear: .9
			},
			{
				y: 1.76,
				zIn: .06,
				zOut: .3,
				tIn: .03,
				tFul: .015,
				tMid: .018,
				emEdge: .5,
				emRune: .12,
				wear: .86
			}
		];
		function createWarCleaverBladeGeo() {
			const stations = 9;
			const positions = [], uvs = [], matIds = [], emissives = [], wears = [], aos = [], outScales = [], indices = [];
			for (let i = 0; i < axeRibs.length; i++) {
				const r = axeRibs[i];
				const v = i / (axeRibs.length - 1);
				const zFul = r.zIn + (r.zOut - r.zIn) * .32;
				const zMid = r.zIn + (r.zOut - r.zIn) * .58;
				const zBev = r.zIn + (r.zOut - r.zIn) * .84;
				const pts = [
					[
						r.tIn,
						r.y,
						r.zIn,
						0,
						.58,
						.78,
						.82
					],
					[
						r.tFul,
						r.y,
						zFul,
						r.emRune,
						.76,
						.62,
						.48
					],
					[
						r.tMid,
						r.y,
						zMid,
						r.emRune * .3,
						.88,
						.96,
						.82
					],
					[
						r.tMid * .38,
						r.y,
						zBev,
						r.emEdge * .7,
						.98,
						1,
						.72
					],
					[
						0,
						r.y,
						r.zOut,
						r.emEdge,
						1,
						1,
						.5
					],
					[
						-r.tMid * .38,
						r.y,
						zBev,
						r.emEdge * .7,
						.98,
						1,
						.72
					],
					[
						-r.tMid,
						r.y,
						zMid,
						r.emRune * .3,
						.88,
						.96,
						.82
					],
					[
						-r.tFul,
						r.y,
						zFul,
						r.emRune,
						.76,
						.62,
						.48
					],
					[
						-r.tIn,
						r.y,
						r.zIn,
						0,
						.58,
						.78,
						.82
					]
				];
				for (let j = 0; j < stations; j++) {
					const p = pts[j];
					positions.push(p[0], p[1], p[2]);
					uvs.push(j / 8, v);
					matIds.push(1);
					emissives.push(p[3]);
					wears.push(p[4] * r.wear);
					aos.push(p[5]);
					outScales.push(p[6]);
				}
			}
			for (let i = 0; i < axeRibs.length - 1; i++) for (let j = 0; j < 8; j++) {
				const a = i * stations + j;
				const b = (i + 1) * stations + j;
				const c = (i + 1) * stations + (j + 1);
				const d = i * stations + (j + 1);
				indices.push(a, b, d, b, c, d);
			}
			for (let i = 0; i < axeRibs.length - 1; i++) {
				const a = i * stations + 8;
				const b = (i + 1) * stations + 8;
				const c = (i + 1) * stations + 0;
				const d = i * stations + 0;
				indices.push(a, b, d, b, c, d);
			}
			for (let j = 1; j < 8; j++) indices.push(0, j + 1, j);
			const tb = (axeRibs.length - 1) * stations;
			for (let j = 1; j < 8; j++) indices.push(tb, tb + j, tb + j + 1);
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
		addBodyGeo(createWarCleaverBladeGeo(), weaponGroup);
		{
			const positions = [], uvs = [], edges = [], indices = [];
			for (const s of [-1, 1]) {
				const baseV = positions.length / 3;
				for (let i = 0; i < axeRibs.length; i++) {
					const r = axeRibs[i];
					const v = i / (axeRibs.length - 1);
					const endFade = Math.sin(v * Math.PI);
					const z0 = r.zIn + (r.zOut - r.zIn) * .56;
					const z1 = r.zOut + .015;
					const z2 = r.zOut + .115 * (.45 + .55 * endFade);
					positions.push(s * (r.tMid + .016), r.y, z0);
					uvs.push(0, v);
					edges.push(0);
					positions.push(s * .022, r.y, z1);
					uvs.push(.55, v);
					edges.push(r.emEdge * (.55 + .45 * endFade));
					positions.push(s * .004, r.y, z2);
					uvs.push(1, v);
					edges.push(0);
				}
				for (let i = 0; i < axeRibs.length - 1; i++) for (let j = 0; j < 2; j++) {
					const a = baseV + i * 3 + j;
					const b = baseV + (i + 1) * 3 + j;
					const c = baseV + (i + 1) * 3 + (j + 1);
					const d = baseV + i * 3 + (j + 1);
					indices.push(a, b, d, b, c, d);
				}
			}
			const auraGeo = new THREE.BufferGeometry();
			auraGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			auraGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			auraGeo.setAttribute("aAuraEdge", new THREE.Float32BufferAttribute(edges, 1));
			auraGeo.setIndex(indices);
			addAuraGeo(auraGeo, weaponGroup);
		}
		addFlamePlume(new THREE.Vector3(0, 1.18, .65), new THREE.Vector3(0, .72, .68), .18, .34, .045, 1.2, 0, weaponGroup, false);
		addFlamePlume(new THREE.Vector3(0, 1.46, .56), new THREE.Vector3(0, .85, .52), .15, .28, .04, 3.6, 0, weaponGroup, false);
		addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, 1.18, -.09), new THREE.Vector3(0, .1, -1), new THREE.Vector3(0, -.45, 0), .46, .082, .095, .26, 8, 6, false, {
			matId: 1,
			emissive: [
				.65,
				.72,
				.38,
				.12,
				0,
				0,
				0
			],
			wear: .92,
			outlineScale: .78
		}), weaponGroup);
		addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, 1.38, -.07), new THREE.Vector3(0, .44, -.9), new THREE.Vector3(0, -.2, 0), .24, .044, .035, .28, 6, 4, false, {
			matId: 2,
			wear: .92,
			outlineScale: .54
		}), weaponGroup);
		addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, .94, -.07), new THREE.Vector3(0, -.36, -.92), new THREE.Vector3(0, -.25, 0), .24, .044, .035, .28, 6, 4, false, {
			matId: 2,
			wear: .92,
			outlineScale: .54
		}), weaponGroup);
		weaponImpactSocket.position.set(0, 1.18, .66);
		function buildLeg(side, thigh, shin, foot) {
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .04, 0),
				new THREE.Vector3(side * .02, -.15, .02),
				new THREE.Vector3(side * .01, -.34, .03),
				new THREE.Vector3(0, KNEE_DY, KNEE_DZ)
			], [
				.222,
				.216,
				.18,
				.148
			], [
				.222,
				.216,
				.18,
				.148
			], 4, 14, {
				matId: 3,
				wear: .42,
				ao: [
					.76,
					.92,
					.9,
					.82
				],
				outlineScale: .76,
				profile: "muscular"
			}), thigh);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.37, .38, .088, {
				matId: 1,
				wear: .78,
				archZ: .085,
				centerRidge: .025,
				taperTop: .84,
				taperBottom: 1.12,
				outlineScale: .82
			}), [
				side * .2,
				-.14,
				.02
			], [
				.06,
				side * Math.PI * .46,
				-side * .18
			]), thigh);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.26, .25, .075, {
				matId: 1,
				wear: .74,
				archZ: .065,
				taperTop: .94,
				taperBottom: .8,
				outlineScale: .76
			}), [
				side * .04,
				-.17,
				.19
			], [
				-.14,
				side * .12,
				0
			]), thigh);
			addRivet([
				side * .26,
				-.06,
				.12
			], .017, thigh, 2);
			addRivet([
				side * .26,
				-.22,
				.12
			], .017, thigh, 2);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.28, .27, .1, {
				matId: 1,
				wear: .88,
				archZ: .068,
				centerRidge: .034,
				taperTop: .88,
				taperBottom: .76,
				outlineScale: .74
			}), [
				0,
				.015,
				.14
			], [
				-.08,
				0,
				0
			]), shin);
			addBodyGeo(transformGeo(createSculptedSkullGeo(.112, {
				matId: 6,
				wear: .62,
				outlineScale: .44,
				glowingEyes: true
			}), [
				0,
				.024,
				.236
			], [
				-.1,
				0,
				0
			], [
				1.06,
				1.02,
				.82
			]), shin);
			for (const ks of [-1, 1]) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(ks * .082, .065, .185), new THREE.Vector3(ks * .48, .65, .58), new THREE.Vector3(0, .3, -.2), .115, .022, .024, .26, 6, 4, false, {
				matId: 2,
				wear: .92,
				outlineScale: .4
			}), shin);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, .02, 0),
				new THREE.Vector3(0, -.14, -.02),
				new THREE.Vector3(0, -.32, -.03),
				new THREE.Vector3(0, ANKLE_DY, ANKLE_DZ)
			], [
				.164,
				.178,
				.156,
				.128
			], [
				.164,
				.182,
				.16,
				.13
			], 4, 14, {
				matId: 1,
				wear: .8,
				ao: .92,
				outlineScale: .78,
				profile: "fluted"
			}), shin);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.14, .28, .065, {
				matId: 2,
				wear: .9,
				archZ: .03,
				taperTop: 1.1,
				taperBottom: .76,
				outlineScale: .42
			}), [
				side * .155,
				-.21,
				-.01
			], [
				0,
				side * Math.PI * .5,
				0
			]), shin);
			addBodyGeo(createSculptedLoft([new THREE.Vector3(0, -.36, -.028), new THREE.Vector3(0, -.41, -.028)], [.152, .144], [.156, .148], 2, 12, {
				matId: 2,
				wear: .92,
				ao: .96,
				outlineScale: .38,
				profile: "plate"
			}), shin);
			addBodyGeo(createSculptedLoft([
				new THREE.Vector3(0, -.072, -.104),
				new THREE.Vector3(0, -.072, .015),
				new THREE.Vector3(0, -.076, .132),
				new THREE.Vector3(0, -.088, .228)
			], [
				.106,
				.114,
				.124,
				.088
			], [
				.106,
				.112,
				.108,
				.084
			], 3, 12, {
				matId: 3,
				wear: .48,
				ao: .9,
				outlineScale: .76,
				profile: "boot",
				refAxis: _vUp
			}), foot);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.226, .042, .326, {
				matId: 1,
				wear: .8,
				archZ: 0,
				taperTop: 1,
				taperBottom: .96,
				outlineScale: .56
			}), [
				0,
				-.124,
				.058
			], [
				0,
				0,
				0
			]), foot);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.192, .095, .15, {
				matId: 1,
				wear: .88,
				archZ: .044,
				centerRidge: .024,
				taperTop: .76,
				taperBottom: 1.06,
				outlineScale: .66
			}), [
				0,
				-.074,
				.158
			], [
				.28,
				0,
				0
			]), foot);
			addBodyGeo(transformGeo(createBeveledArmorPlate(.208, .048, .092, {
				matId: 2,
				wear: .92,
				archZ: .036,
				outlineScale: .4
			}), [
				0,
				-.052,
				.082
			], [
				.36,
				0,
				0
			]), foot);
			for (const tx of [
				-.068,
				0,
				.068
			]) addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(tx, -.096, .215), new THREE.Vector3(tx * .6, .16, .98), new THREE.Vector3(0, .22, 0), .085, .019, .015, .28, 6, 4, false, {
				matId: 2,
				wear: .92,
				outlineScale: .38
			}), foot);
			addBodyGeo(createRootedSpikeGeo(new THREE.Vector3(0, -.085, -.1), new THREE.Vector3(0, .18, -.98), new THREE.Vector3(0, .2, 0), .082, .02, .014, .28, 6, 4, false, {
				matId: 1,
				wear: .88,
				outlineScale: .42
			}), foot);
		}
		buildLeg(1, thighL, shinL, footL);
		buildLeg(-1, thighR, shinR, footR);
		const mergedBodyGeo = trackGeo(mergeGeometriesFn(batchedBodyGeos, false));
		batchedBodyGeos.forEach((g) => g.dispose());
		const bodyMesh = new THREE.Mesh(mergedBodyGeo, bodyArmorMat);
		bodyMesh.name = "BatchedOrcBodyArmor";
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
				if (osArr[a] > .7 || osArr[b] > .7 || osArr[c] > .7) kept.push(a, b, c);
			}
			const OutIdxArr = mergedBodyGeo.attributes.position.count > 65535 ? Uint32Array : Uint16Array;
			outlineGeo.setIndex(new THREE.BufferAttribute(new OutIdxArr(kept), 1));
		}
		const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
		outlineMesh.name = "BatchedOrcOutline";
		outlineMesh.frustumCulled = false;
		outlineMesh.visible = params.outlineWidth > 5e-4;
		root.add(outlineMesh);
		const mergedTuskGeo = trackGeo(mergeGeometriesFn(batchedTuskGeos, false));
		batchedTuskGeos.forEach((g) => g.dispose());
		const tuskMesh = new THREE.Mesh(mergedTuskGeo, tuskMat);
		tuskMesh.name = "BatchedOrcTusks";
		tuskMesh.frustumCulled = false;
		root.add(tuskMesh);
		const mergedEyeGeo = trackGeo(mergeGeometriesFn(batchedEyeGeos, false));
		batchedEyeGeos.forEach((g) => g.dispose());
		const eyeMesh = new THREE.Mesh(mergedEyeGeo, eyeMat);
		eyeMesh.name = "BatchedOrcEyes";
		eyeMesh.frustumCulled = false;
		root.add(eyeMesh);
		const mergedSocketGeo = trackGeo(mergeGeometriesFn(batchedSocketGeos, false));
		batchedSocketGeos.forEach((g) => g.dispose());
		const socketMesh = new THREE.Mesh(mergedSocketGeo, eyeSocketMat);
		socketMesh.name = "BatchedOrcEyeSockets";
		socketMesh.frustumCulled = false;
		root.add(socketMesh);
		const mergedFlameGeo = trackGeo(mergeGeometriesFn(batchedFlameGeos, false));
		batchedFlameGeos.forEach((g) => g.dispose());
		const brazierFlameMesh = new THREE.Mesh(mergedFlameGeo, brazierFlameMat);
		brazierFlameMesh.name = "BatchedBrazierFlames";
		brazierFlameMesh.userData.objectEffect = true;
		brazierFlameMesh.frustumCulled = false;
		root.add(brazierFlameMesh);
		const mergedAuraGeo = trackGeo(mergeGeometriesFn(batchedAuraGeos, false));
		batchedAuraGeos.forEach((g) => g.dispose());
		const axeAuraMesh = new THREE.Mesh(mergedAuraGeo, axeAuraMat);
		axeAuraMesh.name = "BatchedAxeGlowAura";
		axeAuraMesh.userData.objectEffect = true;
		axeAuraMesh.frustumCulled = false;
		root.add(axeAuraMesh);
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
			for (const geo of [mergedBodyGeo, mergedTuskGeo]) {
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
		const EMBER_COUNT = 48;
		const emberQuad = new THREE.PlaneGeometry(.068, .068);
		const emberGeo = trackGeo(new THREE.InstancedBufferGeometry());
		emberGeo.index = emberQuad.index;
		emberGeo.attributes.position = emberQuad.attributes.position;
		emberGeo.attributes.uv = emberQuad.attributes.uv;
		emberQuad.dispose();
		const emberSeeds = /* @__PURE__ */ new Float32Array(192);
		const emberBones = new Float32Array(EMBER_COUNT);
		const weaponBoneIdx = getBoneIndex(weaponGroup);
		const armLBoneIdx = getBoneIndex(upperArmL);
		const armRBoneIdx = getBoneIndex(upperArmR);
		const spineBoneIdx = getBoneIndex(spineGroup);
		for (let i = 0; i < EMBER_COUNT; i++) {
			const h1 = Math.sin(i * 127.1 + 1.3) * 43758.5453;
			const h2 = Math.sin(i * 269.5 + 4.7) * 43758.5453;
			const h3 = Math.sin(i * 419.2 + 9.1) * 43758.5453;
			emberSeeds[i * 4 + 0] = h1 - Math.floor(h1);
			emberSeeds[i * 4 + 1] = h2 - Math.floor(h2);
			emberSeeds[i * 4 + 2] = h3 - Math.floor(h3);
			emberSeeds[i * 4 + 3] = .6 + .8 * (i * .6180339 % 1);
			emberBones[i] = i < 16 ? weaponBoneIdx : i < 36 ? spineBoneIdx : i < 42 ? armLBoneIdx : armRBoneIdx;
		}
		emberGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(emberSeeds, 4));
		emberGeo.setAttribute("aBoneIdx", new THREE.InstancedBufferAttribute(emberBones, 1));
		emberGeo.instanceCount = EMBER_COUNT;
		const emberMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uRuneCoreColor: sharedUniforms.uRuneCoreColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec4 aSeed;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[22];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vHot;
      void main() {
        vUv = uv;
        float life = fract(uVfxTime * (0.44 + 0.34 * aSeed.z) + aSeed.x);
        float bIdx = floor(aBoneIdx + 0.5);
        vec3 anchor = vec3(0.0);
        if (abs(bIdx - ${weaponBoneIdx.toFixed(1)}) < 0.25) {
          anchor = vec3((aSeed.y - 0.5) * 0.10, 0.84 + aSeed.z * 0.68, 0.26 + aSeed.y * 0.36);
        } else if (abs(bIdx - ${armRBoneIdx.toFixed(1)}) < 0.25) {
          anchor = vec3(-0.22 + (aSeed.y - 0.5) * 0.14, 0.18 + aSeed.z * 0.14, (aSeed.x - 0.5) * 0.22);
        } else if (abs(bIdx - ${armLBoneIdx.toFixed(1)}) < 0.25) {
          anchor = vec3(0.22 + (aSeed.y - 0.5) * 0.14, 0.18 + aSeed.z * 0.14, (aSeed.x - 0.5) * 0.22);
        } else {
          // 70% from Twin Back Skull-Braziers (+/-0.62, 1.72, -0.40), 30% from Chest Furnace Core!
          if (aSeed.z > 0.30) {
            float bSide = aSeed.y > 0.5 ? 1.0 : -1.0;
            anchor = vec3(bSide * 0.62 + (aSeed.x - 0.5) * 0.16, 1.72 + aSeed.z * 0.10, -0.40 + (aSeed.y - 0.5) * 0.16);
          } else {
            anchor = vec3((aSeed.y - 0.5) * 0.14, 0.56 + (aSeed.z - 0.15) * 0.24, 0.52);
          }
        }
        mat4 bMat = uBoneMatrices[int(bIdx)];
        vec3 worldAnchor = (bMat * vec4(anchor, 1.0)).xyz;
        float rise = life * (0.52 + 0.42 * aSeed.w);
        vec3 drift = vec3(
          sin(life * 5.6 + aSeed.x * 6.2831) * 0.10 * life,
          rise,
          cos(life * 4.8 + aSeed.y * 6.2831) * 0.10 * life
        );
        vec3 center = worldAnchor + drift;
        float sz = (0.55 + 0.70 * aSeed.w) * sin(life * 3.14159265) * smoothstep(0.14, 0.72, uLifeGlow);
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        mvCenter.xy += position.xy * sz;
        vAlpha = smoothstep(0.0, 0.16, life) * (1.0 - smoothstep(0.60, 1.0, life)) * smoothstep(0.14, 0.75, uLifeGlow);
        vHot = 1.0 - life;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform vec3 uRuneCoreColor, uRuneMidColor;
      varying vec2 vUv;
      varying float vAlpha, vHot;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float mask = 1.0 - smoothstep(0.18, 1.0, d);
        float a = mask * vAlpha;
        if (a < 0.02) discard;
        vec3 col = mix(uRuneMidColor * 1.25, uRuneCoreColor * 1.55, smoothstep(0.22, 0.85, vHot * mask));
        gl_FragColor = vec4(col, a * 0.92);
      }
    `,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const emberMesh = trackInst(new THREE.Mesh(emberGeo, emberMat));
		emberMesh.name = "AmbientForgeEmbers";
		emberMesh.userData.objectEffect = true;
		emberMesh.frustumCulled = false;
		root.add(emberMesh);
		const SMOKE_COUNT = 24;
		const smokeQuad = new THREE.PlaneGeometry(.46, .46);
		const smokeGeo = trackGeo(new THREE.InstancedBufferGeometry());
		smokeGeo.index = smokeQuad.index;
		smokeGeo.attributes.position = smokeQuad.attributes.position;
		smokeGeo.attributes.uv = smokeQuad.attributes.uv;
		smokeQuad.dispose();
		const smokeSeeds = /* @__PURE__ */ new Float32Array(96);
		const smokeBones = new Float32Array(SMOKE_COUNT);
		for (let i = 0; i < SMOKE_COUNT; i++) {
			const h1 = Math.sin(i * 151.3 + 2.7) * 43758.5453;
			const h2 = Math.sin(i * 313.7 + 7.1) * 43758.5453;
			const h3 = Math.sin(i * 491.9 + 3.9) * 43758.5453;
			smokeSeeds[i * 4 + 0] = h1 - Math.floor(h1);
			smokeSeeds[i * 4 + 1] = h2 - Math.floor(h2);
			smokeSeeds[i * 4 + 2] = h3 - Math.floor(h3);
			smokeSeeds[i * 4 + 3] = i < 10 ? 1 : i < 20 ? -1 : 0;
			smokeBones[i] = i < 20 ? spineBoneIdx : weaponBoneIdx;
		}
		smokeGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(smokeSeeds, 4));
		smokeGeo.setAttribute("aBoneIdx", new THREE.InstancedBufferAttribute(smokeBones, 1));
		smokeGeo.instanceCount = SMOKE_COUNT;
		const smokeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uInkColor: sharedUniforms.uInkColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec4 aSeed;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[22];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vLife;
      varying float vAlpha;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aSeed.x * 6.2831;
        float life = fract(uVfxTime * (0.28 + 0.16 * aSeed.z) + aSeed.x);
        vLife = life;
        vec3 anchor = abs(aSeed.w) > 0.5
          ? vec3(aSeed.w * 0.62 + (aSeed.y - 0.5) * 0.12, 1.98, -0.40 + (aSeed.z - 0.5) * 0.12)
          : vec3(0.0, 1.32 + (aSeed.y - 0.5) * 0.28, 0.56);
        mat4 bMat = uBoneMatrices[int(floor(aBoneIdx + 0.5))];
        vec3 worldAnchor = (bMat * vec4(anchor, 1.0)).xyz;
        vec3 drift = vec3(
          sin(life * 3.8 + vPhase) * 0.16 * life,
          life * (0.68 + 0.34 * aSeed.y),
          -0.14 * life + cos(life * 3.2 + vPhase) * 0.12 * life
        );
        float sz = (0.48 + 0.92 * life) * (0.78 + 0.44 * aSeed.z);
        vec4 mvCenter = modelViewMatrix * vec4(worldAnchor + drift, 1.0);
        mvCenter.xy += position.xy * sz;
        vAlpha = smoothstep(0.0, 0.20, life) * (1.0 - smoothstep(0.42, 1.0, life)) * smoothstep(0.16, 0.72, uLifeGlow) * 0.44;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform sampler2D uNoiseTex;
      uniform vec3 uInkColor, uRuneMidColor;
      varying vec2 vUv;
      varying float vLife, vAlpha, vPhase;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float n = texture2D(uNoiseTex, vUv * 1.45 + vec2(sin(vPhase) * 0.2, -vLife * 0.35)).b;
        float mask = 1.0 - smoothstep(0.28, 0.96, d + (n - 0.48) * 0.44);
        float a = mask * vAlpha;
        if (a < 0.02) discard;
        vec3 soot = mix(uInkColor * 1.15, vec3(0.18, 0.16, 0.22), n);
        float underGlow = (1.0 - vUv.y) * (1.0 - vLife) * 0.55;
        vec3 col = soot + uRuneMidColor * underGlow;
        gl_FragColor = vec4(col, a);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const smokeMesh = trackInst(new THREE.Mesh(smokeGeo, smokeMat));
		smokeMesh.name = "OrcVolcanicSmoke";
		smokeMesh.userData.objectEffect = true;
		smokeMesh.frustumCulled = false;
		root.add(smokeMesh);
		const DUST_COUNT = 36;
		const dustQuad = new THREE.PlaneGeometry(.42, .42);
		const dustGeo = trackGeo(new THREE.InstancedBufferGeometry());
		dustGeo.index = dustQuad.index;
		dustGeo.attributes.position = dustQuad.attributes.position;
		dustGeo.attributes.uv = dustQuad.attributes.uv;
		dustQuad.dispose();
		const dustSeeds = /* @__PURE__ */ new Float32Array(144);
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
				uRuneMidColor: sharedUniforms.uRuneMidColor
			},
			vertexShader: `
      attribute vec4 aSeed;
      uniform float uImpactAge, uImpactRadius;
      uniform vec3 uImpactOrigin;
      varying vec2 vUv;
      varying float vFade;
      varying float vFlash;
      void main() {
        vUv = uv;
        float age = max(0.0, uImpactAge);
        float u = clamp(age / 1.15, 0.0, 1.0);
        float spread = (1.0 - pow(1.0 - u, 2.4)) * uImpactRadius * aSeed.z;
        float loft = sin(min(1.0, u * 1.45) * 3.14159265) * (0.36 + 0.44 * aSeed.w) * (1.0 - 0.35 * u);
        vec3 center = vec3(
          uImpactOrigin.x + aSeed.x * spread,
          max(0.06, 0.08 + loft),
          uImpactOrigin.z + aSeed.y * spread
        );
        float sz = (0.45 + 1.15 * u) * (0.7 + 0.6 * aSeed.w);
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        mvCenter.xy += position.xy * sz;
        vFade = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.45, 1.0, u));
        vFlash = 1.0 - smoothstep(0.0, 0.25, u);
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform sampler2D uNoiseTex;
      uniform vec3 uInkColor, uRuneMidColor;
      varying vec2 vUv;
      varying float vFade, vFlash;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float n = texture2D(uNoiseTex, vUv * 1.6).b;
        float mask = 1.0 - smoothstep(0.32, 0.96, d + (n - 0.5) * 0.45);
        float a = mask * vFade * 0.68;
        if (a < 0.02) discard;
        vec3 dustCol = mix(uInkColor * 1.55 + vec3(0.24, 0.22, 0.20), vec3(0.56, 0.50, 0.44), n);
        dustCol += uRuneMidColor * vFlash * 0.55;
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
		const craterGeo = trackGeo(new THREE.PlaneGeometry(2.6, 2.6));
		craterGeo.rotateX(-Math.PI / 2);
		const craterMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uImpactAge: sharedUniforms.uImpactAge,
				uImpactOrigin: sharedUniforms.uImpactOrigin,
				uImpactRadius: sharedUniforms.uImpactRadius,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uRuneCoreColor: sharedUniforms.uRuneCoreColor,
				uRuneMidColor: sharedUniforms.uRuneMidColor,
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
        p.y = 0.014;
        p.z += uImpactOrigin.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uImpactAge;
      uniform sampler2D uNoiseTex;
      uniform vec3 uRuneCoreColor, uRuneMidColor, uInkColor;
      varying vec2 vUv;
      void main() {
        float age = max(0.0, uImpactAge);
        float u = clamp(age / 1.35, 0.0, 1.0);
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float ang = atan(c.y, c.x);
        float n = texture2D(uNoiseTex, vec2(ang * 0.45 + 0.5, r * 1.4)).b;
        float waveR = 0.18 + 0.78 * (1.0 - pow(1.0 - min(1.0, u * 1.8), 2.2));
        float ring = exp(-pow((r - waveR) / 0.10, 2.0)) * (1.0 - smoothstep(0.15, 0.72, u));
        float crack = smoothstep(0.58, 0.85, n) * (1.0 - smoothstep(0.18, 0.86, r)) * (1.0 - smoothstep(0.50, 1.0, u));
        float a = clamp(ring * 0.85 + crack * 0.75, 0.0, 1.0);
        if (a < 0.02 || r > 0.98) discard;
        vec3 col = mix(uInkColor * 1.3, uRuneMidColor * 1.2, smoothstep(0.15, 0.75, crack + ring));
        col = mix(col, uRuneCoreColor * 1.35, smoothstep(0.55, 0.95, ring));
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
		const accelSlam = (u, a, b, p = 2.1, x0 = .85) => {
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
				duration: 2.8,
				loop: true
			},
			walk: {
				name: "walk",
				duration: 1.6,
				loop: true
			},
			war_roar: {
				name: "war_roar",
				duration: 2.6,
				loop: false
			},
			cleave_attack: {
				name: "cleave_attack",
				duration: 2.6,
				loop: false
			},
			death: {
				name: "death",
				duration: 4.6,
				loop: false
			},
			demo_sequence: {
				name: "demo_sequence",
				duration: 16.4,
				loop: true
			}
		};
		const ANIM_EVENTS = {
			walk: [{
				name: "step_left",
				time: .06
			}, {
				name: "step_right",
				time: .86
			}],
			war_roar: [
				{
					name: "roar_start",
					time: .68
				},
				{
					name: "roar_peak",
					time: .88
				},
				{
					name: "roar_end",
					time: 1.72
				}
			],
			cleave_attack: [
				{
					name: "attack_windup",
					time: .12
				},
				{
					name: "attack_impact",
					time: 1.24
				},
				{
					name: "attack_recover",
					time: 1.68
				}
			],
			death: [
				{
					name: "death_roar",
					time: 1.25
				},
				{
					name: "death_ground_impact",
					time: 2.48
				},
				{
					name: "death_settled",
					time: 4.35
				}
			],
			demo_sequence: [
				{
					name: "roar_peak",
					time: 6.48
				},
				{
					name: "attack_impact",
					time: 9.44
				},
				{
					name: "death_ground_impact",
					time: 13.28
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
			"armLX",
			"armLY",
			"armLZ",
			"forearmLX",
			"forearmLY",
			"forearmLZ",
			"handLX",
			"handLZ",
			"armRX",
			"armRY",
			"armRZ",
			"forearmRX",
			"forearmRY",
			"forearmRZ",
			"handRX",
			"handRY",
			"handRZ",
			"weaponX",
			"weaponY",
			"weaponZ",
			"weaponPosY",
			"weaponPosZ",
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
			"topknotX",
			"topknotZ",
			"kiltFrontX",
			"kiltBackX",
			"lifeGlow",
			"groundStandLock",
			"deathGroundLock",
			"cleaveClamp",
			"impactAge",
			"impactX",
			"impactZ",
			"impactRadius"
		];
		function createPose() {
			const p = {};
			for (let i = 0; i < POSE_KEYS.length; i++) p[POSE_KEYS[i]] = 0;
			p.bodyY = 1.05;
			p.lifeGlow = 1;
			p.groundStandLock = 1;
			p.impactAge = -1;
			p.impactRadius = 1.2;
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
		const ANKLE_REST_Y = .148;
		const FOOT_STANCE_X = .275;
		const FOOT_STANCE_YAW = .09;
		const SWING_LIFT_H = .165;
		const WALK_STANCE_FRAC = .56;
		function evalTreadmillFoot(phase01, side) {
			const p = (phase01 % 1 + 1) % 1;
			const zFront = .31;
			const zBack = -.27999999999999997;
			const delta = .59;
			let z = 0;
			let liftY = 0;
			let footPitch = 0;
			if (p <= WALK_STANCE_FRAC) z = zFront - delta * (p / WALK_STANCE_FRAC);
			else {
				const swFrac = .43999999999999995;
				const u = (p - WALK_STANCE_FRAC) / swFrac;
				const m0 = -.59 * (swFrac / WALK_STANCE_FRAC);
				const h01 = u * u * u * (10 + u * (-15 + 6 * u));
				z = zBack + m0 * u + 1.0535714285714284 * h01;
				const s = Math.sin(Math.PI * u);
				liftY = SWING_LIFT_H * s * s * s * (1 + .16 * (1 - 2 * u));
				footPitch = s * s * (.22 * Math.sin(TWO_PI * u) + .04);
			}
			const soleComp = Math.max(0, Math.sqrt(footPitch * footPitch + 4e-4) - .02) * .138;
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
			const dPh = ph * 2 - 1.16;
			const stepDown = Math.cos(dPh) - .1 * Math.sin(2 * dPh);
			const lag1Down = Math.cos(dPh - .42) - .09 * Math.sin(2 * (dPh - .42));
			const lag2Down = Math.cos(dPh - .8) - .08 * Math.sin(2 * (dPh - .8));
			const lag3Down = Math.cos(dPh - 1.16);
			const bodyY = 1 - .046 * stepDown;
			const bodyX = .092 * Math.sin(ph - .14) + .01 * Math.sin(3 * ph - .35);
			const bodyZ = .026 * Math.sin(dPh - .18);
			const pelvisPitch = .078 + .036 * stepDown;
			const pelvisYaw = -.145 * Math.cos(ph - .06);
			const pelvisRoll = -.078 * Math.sin(ph - .12) - .008 * Math.sin(3 * ph);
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
			out.spineX = .145 + .068 * lag1Down;
			out.spineY = .225 * Math.cos(ph - .22);
			out.spineZ = -pelvisRoll * .78 + .056 * Math.sin(ph - .28);
			out.neckX = -.095 - .048 * lag1Down;
			out.neckY = -.125 * Math.cos(ph - .38);
			out.neckZ = -.034 * Math.sin(ph - .42);
			out.headX = -.035 + .046 * lag2Down;
			out.headY = -.075 * Math.cos(ph - .52);
			out.headZ = -.028 * Math.sin(ph - .54);
			out.jawAngle = .065 + .048 * (.5 + .5 * lag2Down);
			out.armLX = .05 + .26 * Math.cos(ph - .24) + .05 * lag1Down;
			out.armLY = .12 + .08 * Math.cos(ph - .32);
			out.armLZ = .26 + .06 * Math.sin(ph - .36) + .036 * lag1Down;
			out.forearmLX = -.52 + .14 * Math.cos(ph - .62) + .11 * lag2Down;
			out.forearmLY = -.18;
			out.forearmLZ = -.08;
			out.handLX = .12 + .08 * lag2Down;
			out.handLZ = -.05;
			out.armRX = -.22 - .13 * Math.cos(ph - .26) + .042 * lag1Down;
			out.armRY = -.14 - .05 * Math.cos(ph - .34);
			out.armRZ = -.38 - .05 * Math.sin(ph - .38) - .032 * lag1Down;
			out.forearmRX = -.56 - .06 * Math.cos(ph - .64) + .08 * lag2Down;
			out.forearmRY = .24;
			out.forearmRZ = .1;
			out.handRX = .2 + .06 * Math.cos(ph - .68) + .07 * lag2Down;
			out.handRY = .08;
			out.handRZ = .1 + .05 * Math.sin(ph - .78);
			out.weaponX = .8 + .06 * lag3Down;
			out.weaponY = .16 + .04 * Math.sin(ph - .84);
			out.weaponZ = .3 + .05 * Math.sin(ph - .62);
			out.weaponPosY = 0;
			out.weaponPosZ = 0;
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
			out.topknotX = .1 + .18 * lag3Down;
			out.topknotZ = .12 * Math.sin(ph - .85);
			out.kiltFrontX = -.22 - .18 * (.5 + .5 * Math.cos(2 * ph - .35));
			out.kiltBackX = .14 + .16 * (.5 + .5 * lag3Down);
			out.lifeGlow = 1.06 + .12 * stepDown;
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			out.cleaveClamp = 0;
			out.impactAge = -1;
			out.impactX = 0;
			out.impactZ = .72;
			out.impactRadius = 1.25;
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
			const breathLg = zeroHarm(1, .52) + .18 * (Math.sin(ph - .52) - Math.sin(-.52));
			const weightShift = Math.sin(ph) + .24 * Math.sin(2 * ph);
			const axeHeft = asymBell(p, .18, .36, .52);
			const axeCatch = asymBell(p, .42, .5, .72);
			const fistFlex = pulseBell(p, .58, .9);
			const scanLook = Math.sin(ph) - .35 * Math.sin(2 * ph) + .1 * Math.sin(3 * ph);
			const bodyY = HUB_POSE.bodyY + .044 * breath - .044 * axeCatch - .016 * fistFlex;
			const bodyX = HUB_POSE.bodyX + .068 * weightShift;
			const bodyZ = HUB_POSE.bodyZ - .02 * breath + .024 * axeCatch;
			const pelvisPitch = HUB_POSE.pelvisX - .045 * breath + .042 * axeCatch;
			const pelvisYaw = HUB_POSE.pelvisY + .072 * weightShift;
			const pelvisRoll = HUB_POSE.pelvisZ + .046 * weightShift;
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
			out.spineX = HUB_POSE.spineX - .115 * breath + .068 * axeCatch + .032 * fistFlex;
			out.spineY = HUB_POSE.spineY + .125 * weightShift - .06 * axeHeft;
			out.spineZ = HUB_POSE.spineZ - .058 * weightShift + .025 * axeCatch;
			out.neckX = HUB_POSE.neckX + .075 * breath - .042 * axeCatch;
			out.neckY = HUB_POSE.neckY + .145 * scanLook;
			out.neckZ = HUB_POSE.neckZ - .045 * scanLook;
			out.headX = HUB_POSE.headX + .058 * breathLg - .042 * axeHeft + .042 * axeCatch;
			out.headY = HUB_POSE.headY + .215 * scanLook;
			out.headZ = HUB_POSE.headZ - .078 * scanLook;
			out.jawAngle = HUB_POSE.jawAngle + .092 * breath + .068 * axeHeft + .045 * fistFlex;
			out.armLX = HUB_POSE.armLX - .125 * breath + .055 * weightShift - .16 * fistFlex;
			out.armLZ = HUB_POSE.armLZ + .095 * breath + .08 * fistFlex;
			out.forearmLX = HUB_POSE.forearmLX - .135 * breathLg - .24 * fistFlex;
			out.handLX = HUB_POSE.handLX + .18 * fistFlex;
			out.armRX = HUB_POSE.armRX - .08 * breath - .14 * axeHeft + .12 * axeCatch;
			out.armRY = HUB_POSE.armRY + .12 * axeHeft;
			out.armRZ = HUB_POSE.armRZ - .095 * breath - .18 * axeHeft + .08 * axeCatch;
			out.forearmRX = HUB_POSE.forearmRX + .085 * breathLg - .1 * axeHeft + .16 * axeCatch;
			out.handRX = HUB_POSE.handRX + .06 * axeHeft + .14 * axeCatch;
			out.weaponX = HUB_POSE.weaponX - .04 * breathLg + .1 * axeHeft + .14 * axeCatch;
			out.weaponZ = HUB_POSE.weaponZ + .08 * weightShift + .12 * axeHeft;
			out.topknotX = HUB_POSE.topknotX + .105 * breathLg - .08 * axeCatch;
			out.topknotZ = HUB_POSE.topknotZ - .095 * scanLook;
			out.kiltFrontX = HUB_POSE.kiltFrontX - .055 * breath - .065 * axeCatch;
			out.kiltBackX = HUB_POSE.kiltBackX + .065 * breath + .055 * axeCatch;
			out.lifeGlow = HUB_POSE.lifeGlow + .24 * breath + .22 * axeHeft;
			return out;
		}
		function sampleWarRoarPose(localTime, out) {
			copyPose(HUB_POSE, out);
			const dur = ANIM_CLIPS.war_roar.duration;
			const u = clamp(localTime / dur, 0, 1);
			const gather = holdPulse(u, 0, .14, .21, .34);
			const stompLift = pulseBell(u, .04, .2);
			const stompStep = holdPulse(u, .07, .2, .78, .94);
			const stompRec = thudRebound(u, .195, .08);
			const roarHips = holdPulse(u, .21, .33, .68, .87);
			const roarTor = holdPulse(u, .23, .36, .69, .89);
			const roarArm = holdPulse(u, .25, .4, .68, .92);
			const roarLag = holdPulse(u, .28, .44, .69, .94);
			const roarPeak = holdPulse(u, .28, .37, .64, .8);
			const tremor = Math.sin(u * 66) * roarPeak;
			const settleDip = asymBell(u, .78, .89, 1);
			const stepBackLift = pulseBell(u, .79, .95);
			const bodyY = HUB_POSE.bodyY - .185 * gather - .036 * stompRec + .068 * roarHips - .072 * settleDip;
			const bodyX = HUB_POSE.bodyX - .075 * gather + .055 * roarHips;
			const bodyZ = HUB_POSE.bodyZ - .095 * gather + .075 * roarHips - .032 * settleDip;
			const pelvisPitch = HUB_POSE.pelvisX + .22 * gather - .18 * roarHips + .08 * settleDip;
			const pelvisYaw = HUB_POSE.pelvisY - .18 * gather + .12 * roarHips;
			const pelvisRoll = HUB_POSE.pelvisZ + .07 * gather - .06 * roarHips;
			const footRX = HUB_FOOT_R.x - .065 * stompStep;
			const footRY = HUB_FOOT_R.y + .145 * stompLift + .115 * stepBackLift;
			const footRZ = HUB_FOOT_R.z - .155 * stompStep;
			const ikL = solveLegIK3D(1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_L.x, HUB_FOOT_L.y, HUB_FOOT_L.z, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw, _ikScratchL);
			const ikR = solveLegIK3D(-1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, footRX, footRY, footRZ, HUB_FOOT_R.footPitch, HUB_FOOT_R.yaw - .12 * stompStep, _ikScratchR);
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
			out.spineX = HUB_POSE.spineX + .34 * gather - .4 * roarTor + .12 * settleDip;
			out.spineY = HUB_POSE.spineY - .22 * gather + .14 * roarTor + tremor * .022;
			out.spineZ = HUB_POSE.spineZ - .08 * gather + tremor * .018;
			out.neckX = HUB_POSE.neckX + .22 * gather - .36 * roarTor + .08 * settleDip;
			out.headX = HUB_POSE.headX + .16 * gather - .3 * roarLag + tremor * .028;
			out.headY = HUB_POSE.headY + tremor * .042;
			out.headZ = HUB_POSE.headZ + tremor * .02;
			out.jawAngle = HUB_POSE.jawAngle + .12 * gather + .72 * roarPeak + .14 * roarTor + Math.abs(tremor) * .05;
			out.armLX = HUB_POSE.armLX - .62 * gather - .56 * roarArm + .12 * settleDip;
			out.armLY = HUB_POSE.armLY - .38 * gather + .48 * roarArm;
			out.armLZ = HUB_POSE.armLZ - .14 * gather + .62 * roarArm + tremor * .028;
			out.forearmLX = HUB_POSE.forearmLX - .72 * gather - .36 * roarLag + .12 * settleDip;
			out.forearmLY = HUB_POSE.forearmLY + .3 * gather - .26 * roarLag;
			out.armRX = lerp(HUB_POSE.armRX + .26 * gather, -1.1, roarArm) + .14 * settleDip;
			out.armRY = lerp(HUB_POSE.armRY - .1 * gather, .15, roarArm);
			out.armRZ = lerp(HUB_POSE.armRZ - .08 * gather, -1.09, roarArm) - tremor * .024;
			out.forearmRX = lerp(HUB_POSE.forearmRX - .18 * gather, -.22, roarLag) + .12 * settleDip;
			out.handRX = lerp(HUB_POSE.handRX + .08 * gather, .12, roarLag);
			out.handRZ = lerp(HUB_POSE.handRZ, .2, roarLag);
			out.weaponX = lerp(HUB_POSE.weaponX + .12 * gather, 1.3, roarLag) + .1 * settleDip;
			out.weaponZ = lerp(HUB_POSE.weaponZ + .08 * gather, .6, roarLag);
			out.topknotX = HUB_POSE.topknotX - .2 * gather - .14 * roarLag + tremor * .05;
			out.kiltFrontX = HUB_POSE.kiltFrontX - .26 * gather + .18 * roarTor;
			out.kiltBackX = HUB_POSE.kiltBackX + .36 * roarLag;
			out.lifeGlow = HUB_POSE.lifeGlow + .28 * gather + .88 * roarPeak;
			return out;
		}
		function sampleCleavePose(localTime, out) {
			copyPose(HUB_POSE, out);
			const dur = ANIM_CLIPS.cleave_attack.duration;
			const u = clamp(localTime / dur, 0, 1);
			const envHips = holdPulse(u, 0, .16, .62, .91);
			const envArm = holdPulse(u, 0, .18, .68, .96);
			const whipHips = accelSlam(u, .23, .46, 1.9, .84);
			const whipSpine = accelSlam(u, .245, .47, 1.9, .84);
			const whipShld = accelSlam(u, .258, .478, 1.9, .84);
			const whipWrist = accelSlam(u, .272, .486, 1.9, .84);
			const lungeStep = holdPulse(u, .15, .36, .7, .91);
			const lungeLiftIn = pulseBell(u, .15, .37);
			const lungeLiftBk = pulseBell(u, .7, .92);
			const plantThud = thudRebound(u, .355, .075);
			const hitSquash = thudRebound(u, .474, .15);
			const hitShud = impactBounce(u, .477, 46, 13.5, .022);
			const coilTrem = pulseBell(u, .16, .29) * Math.sin(u * 88);
			const dragThru = asymBell(u, .56, .68, .83);
			const recDip = asymBell(u, .83, .92, 1);
			const bodyY = HUB_POSE.bodyY + envHips * lerp(-.1, -.132, whipHips) - .028 * plantThud - .032 * hitSquash - .052 * recDip;
			const bodyX = HUB_POSE.bodyX + envHips * lerp(-.095, .088, whipHips) + .022 * dragThru;
			const bodyZ = HUB_POSE.bodyZ + envHips * lerp(-.085, .035, whipHips) + .175 * lungeStep + .02 * dragThru;
			const pelvisPitch = HUB_POSE.pelvisX + envHips * lerp(-.1, .22, whipHips) + .05 * hitSquash + .06 * recDip;
			const pelvisYaw = HUB_POSE.pelvisY + envHips * lerp(-.34, .28, whipHips) + .04 * dragThru;
			const pelvisRoll = HUB_POSE.pelvisZ + envHips * lerp(.08, -.09, whipHips) - .03 * dragThru;
			const ikL = solveLegIK3D(1, bodyX, bodyY, bodyZ, pelvisPitch, pelvisYaw, pelvisRoll, HUB_FOOT_L.x + .065 * lungeStep, HUB_FOOT_L.y + .165 * lungeLiftIn + .125 * lungeLiftBk, HUB_FOOT_L.z + .265 * lungeStep, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw + .08 * lungeStep, _ikScratchL);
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
			out.spineX = HUB_POSE.spineX + envHips * lerp(-.24, .36, whipSpine) + .08 * hitSquash + .04 * dragThru + .08 * recDip;
			out.spineY = HUB_POSE.spineY + envHips * lerp(-.48, .38, whipSpine) + .05 * dragThru;
			out.spineZ = HUB_POSE.spineZ + envHips * lerp(.12, -.14, whipSpine) - .03 * dragThru;
			out.neckX = HUB_POSE.neckX + envHips * lerp(.1, -.16, whipSpine) + .07 * hitShud;
			out.neckY = HUB_POSE.neckY + envHips * lerp(.32, -.26, whipSpine);
			out.headX = HUB_POSE.headX + envHips * lerp(-.08, -.06, whipSpine) + .1 * hitSquash + .08 * hitShud;
			out.headY = HUB_POSE.headY + envHips * lerp(.2, -.18, whipSpine) + .022 * coilTrem;
			out.headZ = HUB_POSE.headZ + envHips * lerp(-.07, .07, whipSpine);
			out.jawAngle = HUB_POSE.jawAngle + envArm * lerp(.26, .64, whipShld) + .14 * hitSquash;
			out.armLX = HUB_POSE.armLX + envArm * lerp(-.56, .46, whipShld) + .08 * dragThru + .1 * recDip;
			out.armLY = HUB_POSE.armLY + envArm * lerp(-.18, .28, whipShld);
			out.armLZ = HUB_POSE.armLZ + envArm * lerp(.32, .54, whipShld) + .09 * hitShud;
			out.forearmLX = HUB_POSE.forearmLX + envArm * lerp(.16, -.26, whipWrist) + .14 * hitShud;
			out.armRX = lerp(HUB_POSE.armRX, lerp(-1.3, -.55, whipShld), envArm) + .018 * coilTrem - .02 * dragThru - .05 * hitShud + .1 * recDip;
			out.armRY = lerp(HUB_POSE.armRY, lerp(.12, .14, whipShld), envArm) + .03 * dragThru;
			out.armRZ = lerp(HUB_POSE.armRZ, lerp(-.92, -.65, whipShld), envArm) + .03 * dragThru;
			out.forearmRX = lerp(HUB_POSE.forearmRX, lerp(-.25, -.35, whipWrist), envArm) - .02 * dragThru - .05 * hitShud;
			out.handRX = lerp(HUB_POSE.handRX, lerp(.12, .5, whipWrist), envArm) + .02 * dragThru - .05 * hitShud;
			out.handRY = lerp(HUB_POSE.handRY, lerp(.08, .08, whipWrist), envArm);
			out.handRZ = lerp(HUB_POSE.handRZ, lerp(.22, -.04, whipWrist), envArm);
			out.weaponX = lerp(HUB_POSE.weaponX, lerp(1, 1.06, whipWrist), envArm) + .04 * hitShud;
			out.weaponZ = lerp(HUB_POSE.weaponZ, lerp(.6, .54, whipWrist), envArm);
			out.topknotX = HUB_POSE.topknotX + envArm * lerp(-.2, .34, whipWrist) + .18 * hitShud;
			out.topknotZ = HUB_POSE.topknotZ - .18 * envArm * whipWrist;
			out.kiltFrontX = HUB_POSE.kiltFrontX - .3 * lungeStep - .08 * dragThru;
			out.kiltBackX = HUB_POSE.kiltBackX + envArm * lerp(.1, .38, whipWrist) + .18 * hitShud;
			out.lifeGlow = HUB_POSE.lifeGlow + envArm * lerp(.45, .96, whipWrist) + .4 * hitSquash;
			out.cleaveClamp = holdPulse(u, .2, .32, .84, .96);
			const impactStart = 1.24;
			if (localTime >= impactStart && localTime < 2.59) {
				out.impactAge = localTime - impactStart;
				out.impactX = .66;
				out.impactZ = 2.37;
				out.impactRadius = 1.48;
			} else out.impactAge = -1;
			return out;
		}
		function sampleDeathPose(localTime, out) {
			copyPose(HUB_POSE, out);
			const dur = ANIM_CLIPS.death.duration;
			const u = clamp(localTime / dur, 0, 1);
			const act1Hit = asymBell(u, 0, .075, .22);
			const act1StepLift = pulseBell(u, .04, .19);
			const act1StepBack = smootherstep01((u - .04) / .15);
			const act1Stomp = thudRebound(u, .18, .065);
			const act2Buckle = accelSlam(u, .18, .35, 1.85, .84);
			const act2KneeThud = thudRebound(u, .345, .075);
			const act2Growl = asymBell(u, .21, .3, .42);
			const act3Tip = pulseBell(u, .36, .49);
			const act3Fall = accelSlam(u, .415, .542, 1.85, .83);
			const slamBounce = thudRebound(u, .539, .095);
			const act4AxeDrop = accelSlam(u, .4, .562, 1.8, .82);
			const axeClatter = thudRebound(u, .556, .08);
			const act4Head = accelSlam(u, .45, .58, 1.8, .82);
			const headSlap = thudRebound(u, .574, .085);
			const act4UpperArm = accelSlam(u, .48, .61, 1.8, .82);
			const armThud = thudRebound(u, .604, .095);
			const act4Twitch = pulseBell(u, .7, .78);
			const act5Exhale = asymBell(u, .8, .88, .96);
			const act5Cool = smootherstep01((u - .44) / .22);
			const standKneelY = HUB_POSE.bodyY - .055 * act1Hit - .018 * act1Stomp - .315 * act2Buckle - .016 * act2KneeThud;
			const bodyY = lerp(standKneelY, .28, act3Fall) + .018 * slamBounce;
			const kneelBodyX = HUB_POSE.bodyX - .07 * act1Hit - .1 * act2Buckle;
			const kneelBodyZ = HUB_POSE.bodyZ - .14 * act1Hit - .09 * act2Buckle;
			const bodyX = kneelBodyX - .14 * act3Fall;
			const bodyZ = kneelBodyZ + .12 * act3Fall;
			const kneelPitch = HUB_POSE.pelvisX - .12 * act1Hit + .22 * act2Buckle;
			const kneelYaw = HUB_POSE.pelvisY - .2 * act1Hit - .1 * act2Buckle;
			const kneelRoll = HUB_POSE.pelvisZ + .1 * act1Hit + .14 * act2Buckle;
			const pelvisPitch = lerp(kneelPitch, 1.48, act3Fall) + .07 * act3Tip - .04 * slamBounce;
			const pelvisYaw = lerp(kneelYaw, -.34, act3Fall);
			const pelvisRoll = lerp(kneelRoll, .39, act3Fall);
			const ikBlend = 1 - act3Fall;
			const standPin = 1 - smootherstep01((u - .35) / .07);
			const stumbleLiftR = .135 * act1StepLift;
			const stumbleBackR = -.22 * act1StepBack;
			const ikL = solveLegIK3D(1, kneelBodyX, standKneelY, kneelBodyZ, kneelPitch, kneelYaw, kneelRoll, HUB_FOOT_L.x, HUB_FOOT_L.y, HUB_FOOT_L.z, HUB_FOOT_L.footPitch, HUB_FOOT_L.yaw, _ikScratchL);
			const ikR = solveLegIK3D(-1, kneelBodyX, standKneelY, kneelBodyZ, kneelPitch, kneelYaw, kneelRoll, HUB_FOOT_R.x - .03 * act1StepBack, HUB_FOOT_R.y + stumbleLiftR, HUB_FOOT_R.z + stumbleBackR, HUB_FOOT_R.footPitch, HUB_FOOT_R.yaw, _ikScratchR);
			const restThighRX = -.32;
			const restThighRZ = -.1;
			const restShinRX = .18;
			const restFootRX = .22;
			const restThighLX = -.06 - .07 * act4Twitch;
			const restThighLZ = .22;
			const restShinLX = .28 + .09 * act4Twitch;
			const restFootLX = .24;
			out.bodyX = bodyX;
			out.bodyY = bodyY;
			out.bodyZ = bodyZ;
			out.pelvisX = pelvisPitch;
			out.pelvisY = pelvisYaw;
			out.pelvisZ = pelvisRoll;
			const fallMid = 4 * act3Fall * (1 - act3Fall);
			out.thighLX = lerp(restThighLX, ikL.thighX, ikBlend) - .42 * fallMid;
			out.thighLY = lerp(-.18, ikL.thighY, ikBlend);
			out.thighLZ = lerp(restThighLZ, ikL.thighZ, ikBlend) - .34 * fallMid;
			out.shinLX = lerp(restShinLX, ikL.shinX, ikBlend) + .56 * fallMid;
			out.footLX = lerp(restFootLX, ikL.footX, ikBlend);
			out.footLY = lerp(0, ikL.footY, ikBlend);
			out.footLZ = lerp(-.14, ikL.footZ, ikBlend);
			out.thighRX = lerp(restThighRX, ikR.thighX, ikBlend) - .18 * fallMid;
			out.thighRY = lerp(.14, ikR.thighY, ikBlend);
			out.thighRZ = lerp(restThighRZ, ikR.thighZ, ikBlend) + .18 * fallMid;
			out.shinRX = lerp(restShinRX, ikR.shinX, ikBlend) + .26 * fallMid;
			out.footRX = lerp(restFootRX, ikR.footX, ikBlend);
			out.footRY = lerp(0, ikR.footY, ikBlend);
			out.footRZ = lerp(.1, ikR.footZ, ikBlend);
			out.spineX = HUB_POSE.spineX - .24 * act1Hit + .26 * act2Buckle - .16 * act2Growl - .12 * act3Fall + .08 * slamBounce - .038 * act5Exhale;
			out.spineY = HUB_POSE.spineY - .28 * act1Hit + .18 * act2Growl + .14 * act3Fall;
			out.spineZ = HUB_POSE.spineZ + .1 * act1Hit + .05 * act3Fall - .04 * slamBounce;
			out.neckX = lerp(HUB_POSE.neckX - .18 * act1Hit - .22 * act2Growl, .8, act4Head) - .14 * headSlap;
			out.neckY = lerp(HUB_POSE.neckY + .2 * act1Hit - .14 * act2Growl, .18, act4Head);
			out.neckZ = lerp(HUB_POSE.neckZ + .1 * act1Hit, -.1, act4Head) + .06 * headSlap;
			out.headX = lerp(HUB_POSE.headX - .16 * act1Hit - .18 * act2Growl, -.88, act4Head) - .16 * headSlap;
			out.headY = lerp(HUB_POSE.headY + .16 * act1Hit, -.36, act4Head);
			out.headZ = lerp(HUB_POSE.headZ, .12, act4Head) + .1 * headSlap;
			out.jawAngle = HUB_POSE.jawAngle + .28 * act1Hit + .56 * act2Growl + .26 * act4Head + .1 * headSlap + .045 * act5Exhale;
			out.armLX = lerp(HUB_POSE.armLX - .28 * act1Hit - .34 * act2Buckle, -.68, act4UpperArm) - .12 * armThud - .06 * act4Twitch;
			out.armLY = lerp(HUB_POSE.armLY - .14 * act2Buckle, -.3, act4UpperArm);
			out.armLZ = lerp(HUB_POSE.armLZ + .2 * act1Hit + .28 * act3Fall, .86, act4UpperArm) + .1 * armThud + .07 * act4Twitch;
			out.forearmLX = lerp(HUB_POSE.forearmLX - .14 * act1Hit - .12 * act2Buckle, -.18, act4UpperArm) - .1 * armThud;
			out.forearmLY = lerp(HUB_POSE.forearmLY, -.06, act4UpperArm);
			out.forearmLZ = lerp(HUB_POSE.forearmLZ, .04, act4UpperArm);
			out.handLX = lerp(HUB_POSE.handLX, .16, act4UpperArm);
			out.armRX = lerp(HUB_POSE.armRX + .18 * act1Hit - .2 * act2Buckle, -.48, act3Fall) - .05 * axeClatter;
			out.armRY = lerp(HUB_POSE.armRY + .14 * act2Buckle, .1, act3Fall);
			out.armRZ = lerp(HUB_POSE.armRZ - .12 * act1Hit - .14 * act2Buckle, -.88, act3Fall) - .05 * axeClatter;
			out.forearmRX = lerp(HUB_POSE.forearmRX + .12 * act2Buckle, .04, act3Fall);
			out.forearmRY = lerp(HUB_POSE.forearmRY, .08, act3Fall);
			out.handRX = lerp(HUB_POSE.handRX, .04, act4AxeDrop);
			out.handRY = lerp(HUB_POSE.handRY, .06, act4AxeDrop);
			out.handRZ = lerp(HUB_POSE.handRZ, -.1, act4AxeDrop);
			out.weaponX = lerp(HUB_POSE.weaponX + .14 * act2Buckle, 1.881, act4AxeDrop) - .04 * axeClatter;
			out.weaponY = lerp(HUB_POSE.weaponY, -.439, act4AxeDrop);
			out.weaponZ = lerp(HUB_POSE.weaponZ + .06 * act2Buckle, 1.565, act4AxeDrop) - .05 * axeClatter;
			out.weaponPosY = 0;
			out.weaponPosZ = 0;
			out.topknotX = lerp(HUB_POSE.topknotX, -.18, act4Head) + .14 * headSlap;
			out.topknotZ = lerp(HUB_POSE.topknotZ, .22, act4Head);
			out.kiltFrontX = HUB_POSE.kiltFrontX - .14 * act2Buckle + .42 * act3Fall;
			out.kiltBackX = lerp(HUB_POSE.kiltBackX, -1.16, act3Fall) + .12 * slamBounce;
			out.lifeGlow = lerp(HUB_POSE.lifeGlow + .56 * act2Growl, .12, act5Cool);
			out.groundStandLock = standPin;
			out.deathGroundLock = smootherstep01((u - .18) / .2);
			out.cleaveClamp = 0;
			const impactStart = 2.48;
			if (localTime >= impactStart && localTime < 3.83) {
				out.impactAge = localTime - impactStart;
				out.impactX = -.18;
				out.impactZ = .45;
				out.impactRadius = 1.48;
			} else out.impactAge = -1;
			return out;
		}
		const _seqA = createPose();
		function sampleDemoSequencePose(localTime, out) {
			const dur = ANIM_CLIPS.demo_sequence.duration;
			const t = (localTime % dur + dur) % dur;
			if (t < 2.4) return sampleIdlePose(t / 2.4 * ANIM_CLIPS.idle.duration, out);
			if (t < 5.6) return sampleWalkPose(t - 2.4, out);
			if (t < 8.2) return sampleWarRoarPose(t - 5.6, out);
			if (t < 10.8) return sampleCleavePose(t - 8.2, out);
			if (t < 15.4) return sampleDeathPose(t - 10.8, out);
			const recU = smootherstep01((t - 15.4) / 1);
			sampleDeathPose(ANIM_CLIPS.death.duration, _seqA);
			blendPosesInto(_seqA, HUB_POSE, recU, out);
			out.deathGroundLock = 1 - smoothstep01((recU - .85) / .15);
			return out;
		}
		function sampleClipByName(name, localTime, out) {
			if (name === "walk") return sampleWalkPose(localTime, out);
			if (name === "war_roar") return sampleWarRoarPose(localTime, out);
			if (name === "cleave_attack") return sampleCleavePose(localTime, out);
			if (name === "death") return sampleDeathPose(localTime, out);
			if (name === "demo_sequence") return sampleDemoSequencePose(localTime, out);
			return sampleIdlePose(localTime, out);
		}
		const _localTestV = new THREE.Vector3();
		const _rootInvTmp = new THREE.Matrix4();
		const bootContactPts = [
			new THREE.Vector3(-.105, BOOT_SOLE_Y, -.102),
			new THREE.Vector3(.105, BOOT_SOLE_Y, -.102),
			new THREE.Vector3(-.105, BOOT_SOLE_Y, .215),
			new THREE.Vector3(.105, BOOT_SOLE_Y, .215),
			new THREE.Vector3(0, BOOT_SOLE_Y, .056)
		];
		const axeContactPts = [
			new THREE.Vector3(0, 1.18, .68),
			new THREE.Vector3(0, 1.76, .3),
			new THREE.Vector3(0, .54, .38),
			new THREE.Vector3(0, 1.18, -.46),
			new THREE.Vector3(0, -.82, 0),
			new THREE.Vector3(0, 1.84, .02)
		];
		new THREE.Vector3(-.46, .07, 0), new THREE.Vector3(.46, .07, 0), new THREE.Vector3(0, -.17, 0), new THREE.Vector3(-.6, .65, 0), new THREE.Vector3(-.56, .54, .32), new THREE.Vector3(-.42, .56, -.32), new THREE.Vector3(0, .82, -.32), new THREE.Vector3(-.42, .28, 0), new THREE.Vector3(-.46, .1, .18), new THREE.Vector3(-.46, .1, -.18), new THREE.Vector3(-.28, -.32, 0), new THREE.Vector3(-.18, -.22, .02), new THREE.Vector3(0, -.4, .04), new THREE.Vector3(-.12, -.14, .06), new THREE.Vector3(0, -.15, .04), new THREE.Vector3(.32, .24, 0), new THREE.Vector3(.24, -.32, 0), new THREE.Vector3(.16, -.24, .03), new THREE.Vector3(0, -.4, .04), new THREE.Vector3(.12, -.14, .06), new THREE.Vector3(0, -.15, .04), new THREE.Vector3(-.29, .1, -.08), new THREE.Vector3(-.2, .18, .12), new THREE.Vector3(0, .28, -.06), new THREE.Vector3(-.14, -.06, .16), new THREE.Vector3(0, -.08, .18), new THREE.Vector3(0, -.38, -.4), new THREE.Vector3(0, -.18, -.32), new THREE.Vector3(-.25, -.16, .02), new THREE.Vector3(-.18, -.46, .03), new THREE.Vector3(-.17, -.16, -.02), new THREE.Vector3(0, .02, .22), new THREE.Vector3(-.13, -.46, -.03), new THREE.Vector3(.24, -.16, .02), new THREE.Vector3(0, -.48, .03), new THREE.Vector3(0, .02, .22), new THREE.Vector3(.15, -.32, -.03), new THREE.Vector3(0, -.52, .04), new THREE.Vector3(-.28, -.62, -.04), new THREE.Vector3(.28, -.62, -.04);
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
		let _fadeDuration = .26;
		function applyPose(pose) {
			rootBody.position.set(pose.bodyX, pose.bodyY, pose.bodyZ);
			pelvisGroup.rotation.set(pose.pelvisX, pose.pelvisY, pose.pelvisZ);
			spineGroup.rotation.set(pose.spineX, pose.spineY, pose.spineZ);
			neckGroup.rotation.set(pose.neckX, pose.neckY, pose.neckZ);
			headGroup.rotation.set(pose.headX, pose.headY, pose.headZ);
			jawGroup.rotation.set(pose.jawAngle, 0, 0);
			const ja = Math.max(0, pose.jawAngle);
			roarSocket.position.set(0, JAW_HINGE_Y - .5 * JAW_MOUTH_R * Math.sin(ja), JAW_HINGE_Z + JAW_MOUTH_R * (.5 + .5 * Math.cos(ja)));
			upperArmL.rotation.set(pose.armLX, pose.armLY, pose.armLZ);
			forearmL.rotation.set(pose.forearmLX, pose.forearmLY, pose.forearmLZ);
			handL.rotation.set(pose.handLX, 0, pose.handLZ);
			upperArmR.rotation.set(pose.armRX, pose.armRY, pose.armRZ);
			forearmR.rotation.set(pose.forearmRX, pose.forearmRY, pose.forearmRZ);
			handR.rotation.set(pose.handRX, pose.handRY, pose.handRZ);
			weaponGroup.position.set(0, -.06 + pose.weaponPosY, .07 + pose.weaponPosZ);
			weaponGroup.rotation.set(pose.weaponX, pose.weaponY, pose.weaponZ);
			thighL.rotation.set(pose.thighLX, pose.thighLY, pose.thighLZ);
			shinL.rotation.set(pose.shinLX, 0, 0);
			footL.rotation.set(pose.footLX, pose.footLY, pose.footLZ);
			thighR.rotation.set(pose.thighRX, pose.thighRY, pose.thighRZ);
			shinR.rotation.set(pose.shinRX, 0, 0);
			footR.rotation.set(pose.footRX, pose.footRY, pose.footRZ);
			topknotGroup.rotation.set(pose.topknotX, 0, pose.topknotZ);
			kiltFrontGroup.rotation.set(pose.kiltFrontX, 0, 0);
			kiltBackGroup.rotation.set(pose.kiltBackX, 0, 0);
			sharedUniforms.uLifeGlow.value = pose.lifeGlow;
			const showImpact = pose.impactAge >= 0 && pose.impactAge < 1.35 && params.emberIntensity > .01;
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
			if (pose.cleaveClamp > .001) {
				let minAxeY = Infinity;
				for (let i = 0; i < axeContactPts.length; i++) {
					const ay = localToRootY(weaponGroup, axeContactPts[i]);
					if (ay < minAxeY) minAxeY = ay;
				}
				if (minAxeY < .025) {
					const lift = (.025 - minAxeY) * pose.cleaveClamp;
					weaponGroup.rotation.x -= lift * .72;
					upperArmR.rotation.x -= lift * .32;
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
				if (minBodyY < .022) {
					rootBody.position.y += (.022 - minBodyY) * dLock;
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
			const sock = (socketName || (currentAnimation === "war_roar" ? "roar" : "weaponImpact")) === "roar" ? roarSocket : weaponImpactSocket;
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
					const isRoar = ev.name.includes("roar");
					const isWeapon = ev.name.startsWith("attack_");
					const sock = isRoar ? roarSocket : isWeapon ? weaponImpactSocket : null;
					const spawn = isRoar ? getSpawnTransform("roar") : isWeapon ? getSpawnTransform("weaponImpact") : null;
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
					const autoDur = Math.min(.68, Math.max(.18, .16 + dist * .115));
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
			if (next.leatherColor !== void 0) sharedUniforms.uLeatherColor.value.set(params.leatherColor);
			if (next.runeCoreColor !== void 0) sharedUniforms.uRuneCoreColor.value.set(params.runeCoreColor);
			if (next.runeMidColor !== void 0) sharedUniforms.uRuneMidColor.value.set(params.runeMidColor);
			if (next.inkColor !== void 0) sharedUniforms.uInkColor.value.set(params.inkColor);
			if (next.runeIntensity !== void 0) sharedUniforms.uRuneIntensity.value = params.runeIntensity;
			if (next.emberIntensity !== void 0) applyParticleCounts();
			if (next.outlineWidth !== void 0) {
				sharedUniforms.uOutlineWidth.value = params.outlineWidth;
				outlineMesh.visible = params.outlineWidth > 5e-4;
			}
			if (next.scale !== void 0) root.scale.setScalar(params.scale);
		}
		function setQuality(level = "high") {
			currentQuality = level === "low" || level === "medium" ? level : "high";
			applyParticleCounts();
		}
		let disposed = false;
		function dispose() {
			if (disposed) return;
			disposed = true;
			eventListeners.clear();
			firedEvents.clear();
			disposables.instancedMeshes.forEach((m) => {
				if (m.dispose) m.dispose();
			});
			disposables.geometries.forEach((g) => g.dispose());
			disposables.materials.forEach((m) => m.dispose());
			root.clear();
			_OrcSharedTextures.release();
		}
		root.scale.setScalar(params.scale);
		applyParticleCounts();
		update(0, 0);
		return {
			group: root,
			params,
			sockets: {
				weaponImpact: weaponImpactSocket,
				roar: roarSocket
			},
			get currentAnimation() {
				return currentAnimation;
			},
			get cycleDuration() {
				return (ANIM_CLIPS[currentAnimation] || ANIM_CLIPS.idle).duration;
			},
			getAnimations: () => Object.values(ANIM_CLIPS).map((c) => ({ ...c })),
			getAnimationEvents: (name) => (ANIM_EVENTS[name || currentAnimation] || []).map((e) => ({ ...e })),
			onAnimationEvent: (fn) => {
				if (typeof fn !== "function") return () => {};
				eventListeners.add(fn);
				return () => eventListeners.delete(fn);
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
//#region src/objects/orc-warlord-spec.js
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
	const orcWarlordSpec = {
		model: "orc-warlord",
		zh: "獸人戰將",
		english: "Orc Warlord",
		category: "creatures",
		description: {
			zh: "身披尖刺鐵甲、手持巨斧的獸人戰將，內含待機、踏步、戰吼、重劈與倒地等 6 種動作，可自由換色。",
			en: "An armored orc warlord with a giant battleaxe, featuring 6 animations from heavy march and war roar to cleave slam and defeat."
		},
		colors: [
			"#3f5e32",
			"#2c3340",
			"#ff6e14"
		],
		weapon: false,
		plant: false,
		animated: true,
		materialFamily: "orc-warlord",
		builderSource: "orc-warlord",
		animations: [
			{
				id: "idle",
				zh: "戰鬥待機",
				en: "Battle idle"
			},
			{
				id: "walk",
				zh: "重步前進",
				en: "Heavy march"
			},
			{
				id: "war_roar",
				zh: "怒吼戰吼",
				en: "War roar"
			},
			{
				id: "cleave_attack",
				zh: "戰斧重劈",
				en: "Axe cleave"
			},
			{
				id: "death",
				zh: "重傷倒地",
				en: "Defeat collapse"
			},
			{
				id: "demo_sequence",
				zh: "完整展示",
				en: "Full showcase"
			}
		],
		controls: [
			color("skinColor", "獸人膚色", "Orc skin color", "#3f5e32"),
			color("armorColor", "鍛鐵重甲", "Forged armor color", "#2c3340"),
			color("leatherColor", "戰袍皮革", "Leather & haft color", "#4d261c"),
			color("runeCoreColor", "戰紋亮心", "Rune core glow", "#fff2ba"),
			color("runeMidColor", "戰紋焰色", "Rune ember color", "#ff6a12"),
			color("inkColor", "墨線輪廓", "Ink outline color", "#100d16"),
			range("runeIntensity", "戰紋與目光亮度", "Rune & eye glow", 0, 2.2, .05, 1.35),
			range("emberIntensity", "火星與塵埃量", "Embers & dust", 0, 2, .05, 1.15),
			range("outlineWidth", "描邊粗細", "Outline width", 0, .04, .001, .011)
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
//#region src/objects/orc-warlord.js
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
	const defaultOptions = Object.fromEntries(orcWarlordSpec.controls.map((c) => [c.key, c.default]));
	const startTime = 0;
	function createOrcWarlord(options = {}) {
		const settings = { ...defaultOptions };
		function apply(values) {
			for (const control of orcWarlordSpec.controls) {
				const value = values[control.key];
				if (control.type === "color") {
					if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) settings[control.key] = value;
				} else if (Number.isFinite(value)) settings[control.key] = Math.min(control.max, Math.max(control.min, value));
			}
		}
		apply(options);
		const initial = { ...settings };
		const asset = createOrcWarlord$1(three, mergeGeometries, {
			...settings,
			scale: 1
		});
		const group = new three.Group();
		group.name = orcWarlordSpec.model;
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
			const dur = clip.duration || 2.8;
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
		const animationBounds = modelBounds.clone().expandByScalar(.35);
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
				const dur = clip.duration || 2.8;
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
exports.createRuntimeObject = createOrcWarlord;
return exports;
})({}, THREE);
const buildObjectDemo = __vfxModule.buildObjectDemo;
const createRuntimeObject = __vfxModule.createRuntimeObject;

export const defaultOptions={"skinColor":"#3f5e32","armorColor":"#2c3340","leatherColor":"#4d261c","runeCoreColor":"#fff2ba","runeMidColor":"#ff6a12","inkColor":"#100d16","runeIntensity":1.35,"emberIntensity":1.15,"outlineWidth":0.011};
export function createGameObject(options={}){return createRuntimeObject({...defaultOptions,...options});}
export default createGameObject;
