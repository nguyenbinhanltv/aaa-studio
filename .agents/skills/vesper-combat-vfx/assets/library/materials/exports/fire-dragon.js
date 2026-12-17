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
// 00GameDevs — Fire Dragon / 火焰巨龍; three@0.187.0.
// const dragon = createGameObject(); scene.add(dragon.group);
// Switch animations: dragon.setAnimation('hover_idle' | 'hover_to_fly' | 'fly_forward' | 'fly_to_hover' | 'cast_fireball' | 'death' | 'demo_sequence');
// Fireball socket & event hook: dragon.onAnimationEvent((ev, spawn) => { ... }); or dragon.sockets.fireball / dragon.getFireballSpawnTransform().
// In your render loop: dragon.update(deltaSeconds). Or use dragon.setTime(seconds) / dragon.setQuality('high' | 'medium' | 'low').
// Units: meters; Y up; origin at base center. Call dragon.dispose() when finished.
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

//#region src/objects/fire-dragon-core.js
	const _DragonSharedTextures = {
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
					nData[idx + 3] = tileFbm(u + .37, v + .61, 6, 4) * 255 | 0;
				}
			}
			const noiseTex = new THREE.DataTexture(nData, nSize, nSize, THREE.RGBAFormat);
			noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
			noiseTex.magFilter = THREE.LinearFilter;
			noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
			noiseTex.generateMipmaps = true;
			noiseTex.needsUpdate = true;
			const pSize = 256;
			const cells = 5;
			const jitterX = /* @__PURE__ */ new Float32Array(25);
			const jitterY = /* @__PURE__ */ new Float32Array(25);
			const cellIds = /* @__PURE__ */ new Float32Array(25);
			for (let cy = 0; cy < cells; cy++) for (let cx = 0; cx < cells; cx++) {
				const k = cy * cells + cx;
				jitterX[k] = hash2(cx, cy, 101) * .76;
				jitterY[k] = hash2(cx + 19, cy + 37, 107) * .76;
				cellIds[k] = hash2(cx + 53, cy + 71, 131);
			}
			const pData = new Uint8Array(pSize * pSize * 4);
			for (let y = 0; y < pSize; y++) {
				const v = y / pSize;
				for (let x = 0; x < pSize; x++) {
					const u = x / pSize;
					const wx = (tileFbm(u + .13, v + .41, 4, 2) - .5) * .32;
					const wy = (tileFbm(u + .67, v + .23, 4, 2) - .5) * .32;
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
					const brush = tileFbm(u * 2, v * 2, 6, 2);
					const fault = tileFbm(u, v, 3, 3) * .72 + tileNoise(u + .51, v + .29, 5) * .28;
					const idx = (y * pSize + x) * 4;
					const eNorm = edgeD / .65;
					pData[idx + 0] = eNorm <= 0 ? 0 : eNorm >= 1 ? 255 : eNorm * 255 | 0;
					pData[idx + 1] = bestId * 255 | 0;
					pData[idx + 2] = brush <= 0 ? 0 : brush >= 1 ? 255 : brush * 255 | 0;
					pData[idx + 3] = fault <= 0 ? 0 : fault >= 1 ? 255 : fault * 255 | 0;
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
	function createFireDragon$1(THREE, mergeGeometriesFn, userOptions = {}) {
		const params = Object.assign({
			coreColor: "#fff5c0",
			midColor: "#ff9c1a",
			outerColor: "#d92600",
			armorColor: "#383e4d",
			inkColor: "#120e18",
			flameTurbulence: 1,
			magmaIntensity: 1.35,
			glowIntensity: 1,
			smokeIntensity: 1,
			emberIntensity: 1,
			outlineWidth: .024,
			wingAmplitude: 1,
			scale: 1
		}, userOptions);
		const root = new THREE.Group();
		root.name = "FireDragonRoot";
		const { noiseTex, plateTex } = _DragonSharedTextures.acquire(THREE);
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
		const GLSL_NOISE = `
    uniform sampler2D uNoiseTex;
    float fbm(vec2 p) { return texture2D(uNoiseTex, p * 0.25).b; }
    float fbm2(vec2 p) { return texture2D(uNoiseTex, p * 0.25).g; }
  `;
		const GLSL_EULER_ROT = `
    mat3 eulerXYZ(vec3 r) {
      vec3 c = cos(r), s = sin(r);
      return mat3(
        c.y*c.z, -c.y*s.z, s.y,
        c.x*s.z + c.z*s.x*s.y, c.x*c.z - s.x*s.y*s.z, -c.y*s.x,
        s.x*s.z - c.x*c.z*s.y, c.z*s.x + c.x*s.y*s.z, c.x*c.y
      );
    }
  `;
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
		const batchedArmorGeos = [];
		const batchedFlameGeos = [];
		const batchedWingFireGeos = [];
		const batchedFurnaceGeos = [];
		const batchedToothGeos = [];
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
			uCoreColor: { value: new THREE.Color(params.coreColor) },
			uMidColor: { value: new THREE.Color(params.midColor) },
			uOuterColor: { value: new THREE.Color(params.outerColor) },
			uArmorColor: { value: new THREE.Color(params.armorColor) },
			uInkColor: { value: new THREE.Color(params.inkColor) },
			uTurbulence: { value: params.flameTurbulence },
			uMagmaIntensity: { value: params.magmaIntensity },
			uGlowIntensity: { value: params.glowIntensity },
			uSmokeIntensity: { value: params.smokeIntensity },
			uOutlineWidth: { value: params.outlineWidth },
			uLinearOutput: { value: 0 },
			uFootDeform: { value: new THREE.Vector4(-1, -1, 0, 0) },
			uBoneMatrices: { value: boneMatrices },
			uLifeGlow: { value: 1 },
			uWingSlam: { value: 0 },
			uDownwashPhase: { value: 0 },
			uDownwashGain: { value: 1 },
			uDeathImpact: { value: 0 },
			uDeathCool: { value: 0 },
			uDeathFade: { value: 0 },
			uRoarTime: { value: 0 },
			uRoarActive: { value: 0 },
			uRoarCharge: { value: 0 },
			uRoarBlast: { value: 0 },
			uRoarStomp: { value: 0 },
			uRoarOrigin: { value: new THREE.Vector3(0, 2.4, 2.8) },
			uPTime: { value: 0 },
			uPNorm: { value: 0 },
			uPSlip: { value: 0 },
			uPEscale: { value: 1 },
			uPLoopDur: { value: 2.4 },
			uPIsLoop: { value: 1 }
		};
		const armorMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uPlateTex: sharedUniforms.uPlateTex,
				uArmorColor: sharedUniforms.uArmorColor,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uMagmaIntensity: sharedUniforms.uMagmaIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uFootDeform: sharedUniforms.uFootDeform,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aMagma;
      attribute float aGlowTip;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      uniform vec4 uFootDeform;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vViewNormal;
      varying float vMagma;
      varying float vGlowTip;
      vec3 deformGroundedFoot(vec3 p, float boneIdx, out float flatMask) {
        float flatAmt = 0.0;
        if (abs(boneIdx - uFootDeform.x) < 0.25) flatAmt = uFootDeform.z;
        else if (abs(boneIdx - uFootDeform.y) < 0.25) flatAmt = uFootDeform.w;
        if (flatAmt < 0.001) { flatMask = 0.0; return p; }
        float dist = length(vec2(p.z, min(0.0, p.y)));
        float mask = smoothstep(0.05, 0.20, dist);
        flatMask = flatAmt * mask;
        vec3 fp = p;
        if (p.z >= -0.02) {
          float down = max(0.0, -p.y - 0.04);
          fp.z = p.z + down * 0.90;
          fp.y = mix(p.y, -0.175 + (p.y + 0.175) * 0.14, smoothstep(0.02, 0.34, p.z + down));
          fp.x = p.x * (1.0 + smoothstep(0.06, 0.45, p.z + down) * 0.36);
        } else {
          float downR = max(0.0, -p.y - 0.02);
          fp.z = p.z - downR * 0.78;
          fp.y = mix(p.y, -0.165 + (p.y + 0.165) * 0.22, smoothstep(0.02, 0.28, -p.z + downR));
        }
        return mix(p, fp, flatMask);
      }
      void main() {
        float footFlatMask = 0.0;
        vec3 localPos = deformGroundedFoot(position, aBoneIdx, footFlatMask);
        vec3 localNorm = footFlatMask > 0.001
          ? normalize(mix(normal, vec3(normal.x, abs(normal.y) + 0.32, normal.z * 0.55), footFlatMask * 0.42))
          : normal;
        vObjPos = position;
        vObjNormal = localNorm;
        vMagma = aMagma;
        vGlowTip = aGlowTip;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(localPos, 1.0));
        vViewPos = -mvPos.xyz;
        vViewNormal = normalize(normalMatrix * (mat3(bMat) * localNorm));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime;
      uniform sampler2D uPlateTex;
      uniform vec3 uArmorColor;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uOuterColor;
      uniform vec3 uInkColor;
      uniform float uMagmaIntensity;
      uniform float uLifeGlow;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vViewNormal;
      varying float vMagma;
      varying float vGlowTip;

      const vec3 KEY_DIR   = vec3(0.42, 0.78, 0.46);
      const vec3 FILL_DIR  = vec3(-0.68, 0.34, 0.65);
      const vec3 UNDER_DIR = vec3(-0.22, -0.82, 0.52);

      void main() {
        vec3 smoothN = normalize(vViewNormal);
        vec3 rawCross = cross(dFdx(-vViewPos), dFdy(-vViewPos));
        float rawLen = length(rawCross);
        vec3 rawFaceN = rawLen > 1e-6 ? (rawCross / rawLen) : smoothN;
        if (dot(rawFaceN, smoothN) < 0.0) rawFaceN = -rawFaceN;
        vec3 baseN = normalize(mix(smoothN, rawFaceN, 0.52));
        vec3 viewDir = normalize(vViewPos);

        // Sharp power-8 triplanar lookup into pre-baked 256x256 Voronoi Basalt Plate LUT (zero seams, ~15x faster!)
        vec3 wn = abs(normalize(vObjNormal));
        wn = wn * wn; wn = wn * wn; wn = wn * wn;
        wn /= (wn.x + wn.y + wn.z + 1e-5);
        vec3 sc = vec3(vObjPos.x * 0.76, vObjPos.y * 0.64, vObjPos.z * 0.58);
        vec4 pSample = texture2D(uPlateTex, sc.yz) * wn.x
                     + texture2D(uPlateTex, sc.xz) * wn.y
                     + texture2D(uPlateTex, sc.xy) * wn.z;
        float edgeDist = pSample.r * 0.65;
        float cellId = pSample.g;
        float brushGrain = pSample.b;
        float faultVal = pSample.a;

        vec3 plateTilt = vec3(
          fract(cellId * 13.7) - 0.5,
          fract(cellId * 29.3) - 0.5,
          fract(cellId * 41.1) - 0.5
        ) * 0.20;
        vec3 plateN = normalize(baseN + plateTilt);

        // Dark Fantasy Epic Painterly Lighting: cool moonlit-slate bevels vs warm molten under-bounce!
        float ndl = dot(plateN, KEY_DIR);
        float ndf = max(0.0, dot(plateN, FILL_DIR));
        float painterlyRamp = smoothstep(-0.35, 0.72, ndl + (brushGrain - 0.5) * 0.24);
        float celAccent = ndl > 0.42 ? 1.22 : (ndl > 0.02 ? 0.94 : 0.68);
        float toneStep = mix(0.54, 1.56, painterlyRamp) * celAccent;
        float plateTone = 0.84 + 0.32 * cellId;

        vec3 shadowTint = mix(uInkColor * 1.45, uArmorColor * vec3(0.72, 0.70, 0.88), 0.55);
        vec3 litTint = uArmorColor * vec3(1.18, 1.22, 1.36) + vec3(0.06, 0.08, 0.13);
        vec3 stoneCol = mix(shadowTint, litTint, clamp((toneStep - 0.48) * 0.92, 0.0, 1.0)) * plateTone;

        stoneCol += vec3(0.11, 0.14, 0.22) * ndf * (0.75 + 0.35 * brushGrain);
        float bevelBand = smoothstep(0.036, 0.080, edgeDist) * (1.0 - smoothstep(0.080, 0.175, edgeDist));
        stoneCol += vec3(0.24, 0.29, 0.40) * bevelBand * smoothstep(-0.18, 0.60, ndl + 0.22);

        float spec = smoothstep(0.74, 0.90, dot(reflect(-KEY_DIR, plateN), viewDir));
        stoneCol += vec3(0.28, 0.34, 0.46) * spec * (0.7 + 0.4 * brushGrain);
        stoneCol *= (0.88 + 0.24 * brushGrain);

        float fresnel = pow(max(0.0001, 1.0 - max(0.0, dot(plateN, viewDir))), 2.5);
        float skyUp = smoothstep(-0.2, 0.75, plateN.y);
        stoneCol += vec3(0.26, 0.33, 0.48) * fresnel * skyUp * 0.68;

        float underFire = max(0.0, dot(plateN, UNDER_DIR));
        float lifeScale = clamp(uLifeGlow, 0.08, 2.2);
        stoneCol += mix(uOuterColor, uMidColor, 0.38) * underFire * 0.46 * min(1.35, lifeScale);
        stoneCol += mix(uOuterColor, uMidColor, 0.45) * fresnel * (1.0 - skyUp * 0.65) * 0.44 * min(1.4, lifeScale);

        // Hand-inked dark volcanic crevices between basalt plates
        float aa = max(0.012, fwidth(edgeDist) * 1.15);
        float inkSeam = 1.0 - smoothstep(0.018 - aa, 0.054 + aa, edgeDist);
        vec3 baseCol = mix(stoneCol, uInkColor * 0.85, inkSeam * 0.82);

        // Focal-concentrated molten magma fissures clustered at chest, shoulders & wing roots
        float outerMagma = max(0.0, vMagma);
        float pulse = 0.86 + 0.14 * sin(uVfxTime * 3.2 + cellId * 6.2831 + vObjPos.y * 1.7);
        float veinMask = smoothstep(0.46, 0.72, faultVal);
        float magmaZone = smoothstep(0.40, 0.86, outerMagma) * (0.14 + 0.86 * veinMask);
        float crackW = 0.018 + 0.046 * magmaZone;
        float magmaCore = (1.0 - smoothstep(0.006, crackW * 0.48 + aa * 0.7, edgeDist)) * magmaZone;
        float magmaMid  = (1.0 - smoothstep(0.012, crackW * 1.05 + aa, edgeDist)) * magmaZone;
        float heatBleed = (1.0 - smoothstep(crackW * 0.5, crackW * 2.8 + aa, edgeDist)) * magmaZone * 0.52;

        float mGain = uMagmaIntensity * pulse * lifeScale;
        baseCol += uOuterColor * heatBleed * (0.78 * mGain);

        vec3 crackGlow = mix(uOuterColor, uMidColor, smoothstep(0.14, 0.68, magmaMid));
        crackGlow = mix(crackGlow, uCoreColor * 1.28, smoothstep(0.24, 0.82, magmaCore));
        float finalMagmaMask = smoothstep(0.16, 0.62, magmaMid);
        baseCol = mix(baseCol, crackGlow * (1.18 * mGain), finalMagmaMask);

        if (vGlowTip > 0.01) {
          float tipHeat = smoothstep(0.18, 0.96, vGlowTip + (brushGrain - 0.5) * 0.18);
          float tipCore = smoothstep(0.62, 1.0, vGlowTip);
          vec3 tipCol = mix(uOuterColor * 1.15, uMidColor * 1.22, smoothstep(0.20, 0.75, tipHeat));
          tipCol = mix(tipCol, uCoreColor * 1.25, tipCore);
          baseCol = mix(baseCol, tipCol * (0.95 + 0.35 * mGain), tipHeat * min(1.0, 0.35 + 0.65 * lifeScale));
        }

        // Distinct organic dragon inner-mouth mucosa, palate ridges, seared gums & glowing throat veins
        if (vMagma < -0.01) {
          float mouthMask = smoothstep(0.01, 0.30, -vMagma);
          float throatHeat = smoothstep(0.58, 1.0, -vMagma);
          float mouthPulse = 0.88 + 0.14 * sin(uVfxTime * 3.8 - vObjPos.z * 5.2 + brushGrain * 4.0);
          float palateWave = 0.5 + 0.5 * sin(vObjPos.z * 28.0 + abs(vObjPos.x) * 16.0 + (brushGrain - 0.5) * 2.8);
          float muscleFiber = 0.5 + 0.5 * sin(vObjPos.x * 40.0 + vObjPos.z * 7.5 + faultVal * 5.5);
          float fleshTex = mix(palateWave, muscleFiber, 0.32);

          vec3 mouthN = normalize(mix(smoothN, rawFaceN, 0.24));
          float mLit = 0.44 + 0.56 * max(0.0, dot(mouthN, KEY_DIR)) + 0.32 * max(0.0, dot(mouthN, FILL_DIR));
          vec3 deepGum = mix(uInkColor * 1.05, vec3(0.14, 0.014, 0.026), 0.78);
          vec3 ridgeFlesh = vec3(0.48, 0.068, 0.064) * (0.80 + 0.38 * brushGrain);
          float ribStep = smoothstep(0.24, 0.78, fleshTex);
          vec3 mouthCol = mix(deepGum, ridgeFlesh, ribStep) * mLit;

          // Glossy wet-heat specular sheen on raised fleshy ridges (contrasts sharply against dry basalt armor)
          float wetSpec = pow(max(0.0001, dot(reflect(-KEY_DIR, mouthN), viewDir)), 15.0);
          mouthCol += vec3(1.0, 0.62, 0.44) * wetSpec * (0.36 + 0.48 * ribStep);

          // Glowing fiery arterial veins inside recessed grooves & furnace throat glow deeper inside mouth
          float grooveGlow = (1.0 - ribStep) * smoothstep(0.42, 0.80, faultVal);
          float artery = grooveGlow * (0.45 + 0.55 * throatHeat);
          float mouthGain = uMagmaIntensity * mouthPulse * min(1.55, lifeScale);
          vec3 mouthEmber = mix(uOuterColor, uMidColor, smoothstep(0.16, 0.80, throatHeat + artery * 0.45));
          mouthEmber = mix(mouthEmber, uCoreColor * 1.15, smoothstep(0.76, 1.0, throatHeat * (0.65 + 0.45 * artery)));
          mouthCol += mouthEmber * (artery * 0.68 + throatHeat * 0.36) * mouthGain;

          baseCol = mix(baseCol, mouthCol, mouthMask);
        }

        gl_FragColor = vec4(baseCol, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const outlineMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uOutlineWidth: sharedUniforms.uOutlineWidth,
				uFootDeform: sharedUniforms.uFootDeform,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aOutlineScale;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      uniform vec4 uFootDeform;
      uniform float uOutlineWidth;
      vec3 deformGroundedFoot(vec3 p, float boneIdx) {
        float flatAmt = 0.0;
        if (abs(boneIdx - uFootDeform.x) < 0.25) flatAmt = uFootDeform.z;
        else if (abs(boneIdx - uFootDeform.y) < 0.25) flatAmt = uFootDeform.w;
        if (flatAmt < 0.001) return p;
        float dist = length(vec2(p.z, min(0.0, p.y)));
        float mask = smoothstep(0.05, 0.20, dist);
        vec3 fp = p;
        if (p.z >= -0.02) {
          float down = max(0.0, -p.y - 0.04);
          fp.z = p.z + down * 0.90;
          fp.y = mix(p.y, -0.175 + (p.y + 0.175) * 0.14, smoothstep(0.02, 0.34, p.z + down));
          fp.x = p.x * (1.0 + smoothstep(0.06, 0.45, p.z + down) * 0.36);
        } else {
          float downR = max(0.0, -p.y - 0.02);
          fp.z = p.z - downR * 0.78;
          fp.y = mix(p.y, -0.165 + (p.y + 0.165) * 0.22, smoothstep(0.02, 0.28, -p.z + downR));
        }
        return mix(p, fp, flatAmt * mask);
      }
      void main() {
        vec3 localPos = deformGroundedFoot(position, aBoneIdx);
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec3 skinnedPos = (bMat * vec4(localPos, 1.0)).xyz;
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
		const furnaceCoreMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uMagmaIntensity: sharedUniforms.uMagmaIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uTurbulence: sharedUniforms.uTurbulence,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(position, 1.0));
        vViewNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uMagmaIntensity, uLifeGlow, uTurbulence;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      ${GLSL_NOISE}
      void main() {
        float t = uVfxTime * 1.8 * max(0.25, uTurbulence);
        float n1 = fbm(vec2(vUv.x * 6.0 + sin(vUv.y * 4.5 - t) * 0.45, vUv.y * 5.2 - t * 1.4));
        float n2 = fbm2(vec2(vUv.x * 13.0 - t * 0.8, vUv.y * 11.0 - t * 2.2));
        float facing = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float life = clamp(uLifeGlow, 0.08, 2.4);
        // Sculpted cooling magma crust islands over blazing molten furnace core (never looks like flat solid yellow/brown!)
        float crust = smoothstep(0.44, 0.72, (1.0 - n1) * 0.68 + (1.0 - facing) * 0.48 + (1.0 - clamp(life, 0.0, 1.0)) * 0.35);
        float heat = clamp(facing * 0.58 + n1 * 0.56 + n2 * 0.24 - crust * 0.55, 0.0, 1.45);
        vec3 darkCrust = mix(uInkColor * 1.25, uOuterColor * 0.45, 0.38);
        vec3 col = mix(darkCrust, uOuterColor * 1.05, smoothstep(0.10, 0.38, heat));
        col = mix(col, uMidColor * 1.22, smoothstep(0.36, 0.68, heat));
        col = mix(col, uCoreColor * 1.42, smoothstep(0.68, 0.98, heat * min(1.3, 0.65 + 0.35 * life)));
        float pulse = 0.92 + 0.14 * sin(uVfxTime * 4.6 + vUv.y * 6.0);
        float gain = mix(0.45, 1.0, clamp(life, 0.0, 1.0)) + max(0.0, life - 1.0) * 0.35;
        gl_FragColor = vec4(col * (0.90 + 0.24 * uMagmaIntensity) * pulse * gain, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uLifeGlow: sharedUniforms.uLifeGlow
			},
			vertexShader: `
      attribute vec3 aEyeLocal;
      varying vec3 vEyeLocal;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vEyeLocal = aEyeLocal;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uLifeGlow;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec3 vEyeLocal;
      varying vec3 vViewNormal, vViewDir;
      void main() {
        vec3 p = normalize(vEyeLocal);
        // Outward-facing lateral/forward iris face (p.x > 0) with centered razor vertical reptilian slit pupil!
        float irisFace = smoothstep(-0.18, 0.22, p.x);
        float yNorm = clamp(abs(p.y) / 0.80, 0.0, 1.0);
        float slitHalfW = mix(0.120, 0.012, pow(max(0.0001, yNorm), 1.8));
        float slitMask = (1.0 - smoothstep(slitHalfW * 0.72, slitHalfW * 1.28, abs(p.z - 0.06)))
          * smoothstep(0.84, 0.60, abs(p.y)) * irisFace;

        float radial = length(vec2(p.z - 0.06, p.y));
        float life = clamp(uLifeGlow, 0.10, 1.85);
        float pulse = 0.94 + 0.08 * sin(uVfxTime * 5.2);
        float fresnel = pow(max(0.0001, 1.0 - abs(dot(normalize(vViewNormal), normalize(vViewDir)))), 2.0);

        // Glowing golden-white core around slit -> molten amber iris -> fiery crimson outer sclera edge
        // Plus recessed upper-brow shadow & socket rim occlusion so the eye reads deep-set under the brow hood!
        float browShade = 1.0 - smoothstep(0.28, 0.80, p.y) * 0.64;
        float rimOcc = 1.0 - smoothstep(0.56, 0.96, radial) * 0.45;
        vec3 irisCol = mix(uCoreColor * 1.48, uMidColor * 1.24, smoothstep(0.14, 0.56, radial));
        irisCol = mix(irisCol, uOuterColor * 1.02, smoothstep(0.54, 0.94, radial));
        irisCol += uCoreColor * 0.24 * (1.0 - fresnel);
        irisCol *= browShade * rimOcc * (pulse * mix(0.28, 1.12, clamp(life, 0.0, 1.0)) + max(0.0, life - 1.0) * 0.35);

        // Sharp volcanic dark-obsidian slit pupil + subtle specular glint
        vec3 pupilCol = uInkColor * 0.45;
        vec3 col = mix(irisCol, pupilCol, slitMask * 0.96);
        float glint = smoothstep(0.88, 0.96, dot(normalize(vViewNormal), normalize(vec3(0.35, 0.72, 0.60))));
        col += vec3(1.0, 0.98, 0.92) * glint * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeSocketMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uArmorColor: sharedUniforms.uArmorColor
			},
			vertexShader: `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor, uArmorColor;
      void main() {
        gl_FragColor = vec4(mix(uInkColor * 0.65, uArmorColor * 0.25, 0.2), 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeStreakMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uGlowIntensity: sharedUniforms.uGlowIntensity
			},
			vertexShader: `
      uniform float uVfxTime, uTurbulence;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float t = uVfxTime * 6.5 * max(0.3, uTurbulence);
        p.y += sin(t - uv.y * 5.0) * 0.06 * uv.y * uv.y;
        p.x += cos(t * 0.8 - uv.y * 4.0) * 0.04 * uv.y * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow, uGlowIntensity;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float n = fbm2(vec2(vUv.x * 3.0, vUv.y * 4.5 - uVfxTime * 3.2 * max(0.25, uTurbulence)));
        float center = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float taper = pow(max(0.0001, 1.0 - vUv.y), 1.35);
        float alpha = smoothstep(0.08, 0.72, center * taper + (n - 0.45) * 0.35 * taper);
        alpha *= clamp(uLifeGlow, 0.0, 1.6) * (0.45 + 0.55 * min(1.5, uGlowIntensity));
        if (alpha < 0.02) discard;
        vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.1, 0.55, taper));
        col = mix(col, uCoreColor * 1.35, smoothstep(0.55, 0.95, taper * center));
        gl_FragColor = vec4(col, alpha * 0.92);
      }
    `,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const toothMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uArmorColor: sharedUniforms.uArmorColor,
				uCoreColor: sharedUniforms.uCoreColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(position, 1.0));
        vViewNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform vec3 uArmorColor, uCoreColor, uOuterColor, uMidColor;
      varying vec3 vViewNormal, vViewDir;
      void main() {
        vec3 n = normalize(vViewNormal);
        float ndl = dot(n, normalize(vec3(0.3, 0.8, 0.5)));
        vec3 ivory = mix(uArmorColor * 1.15 + vec3(0.18, 0.17, 0.20), uCoreColor * 0.92 + vec3(0.18), smoothstep(-0.15, 0.55, ndl));
        float rim = pow(max(0.0001, 1.0 - max(0.0, dot(n, normalize(vViewDir)))), 2.0);
        ivory += mix(uOuterColor, uMidColor, 0.55) * rim * 0.65;
        gl_FragColor = vec4(ivory, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const wingFireMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uWingSlam: sharedUniforms.uWingSlam,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute vec2 aWingMeta;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uTurbulence, uWingSlam;
      varying vec2 vUv;
      varying vec2 vWingMeta;
      void main() {
        vUv = uv;
        vWingMeta = aWingMeta;
        vec3 pos = position;
        float t = uVfxTime * max(0.15, uTurbulence);
        float billowAmp = 0.12 + 0.14 * uWingSlam;
        float w1 = sin(uv.x * 7.5 - t * 4.4 + uv.y * 5.2 + aWingMeta.x * 4.0) * billowAmp * uv.y;
        float w2 = cos(uv.x * 13.0 + t * 6.0 - uv.y * 3.5) * 0.055 * uv.y * uv.y;
        pos += normal * (w1 + w2);
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(pos, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow, uWingSlam;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      varying vec2 vWingMeta;
      ${GLSL_NOISE}
      void main() {
        float t = uVfxTime * 1.45 * uTurbulence;
        // Anisotropic painterly brush-stroke fire vortex sweeping outward along the wing span
        vec2 swirl = vec2(
          sin(vUv.y * 6.2 - t * 1.4 + vWingMeta.x * 5.0) * 0.36,
          cos(vUv.x * 5.0 - t * 1.1) * 0.18
        );
        vec2 uvA = vec2(vUv.x * 4.2 + swirl.x, vUv.y * 2.6 - t * 1.55);
        vec2 uvB = vec2(vUv.x * 9.5 - swirl.x * 0.7, vUv.y * 5.4 - t * 2.45);
        float n1 = fbm(uvA);
        float n2 = fbm2(uvB);
        float brush = n1 * 0.62 + n2 * 0.38;

        // Generous billowing fiery membrane with deeply torn painterly flame tongues (zero straight polygon cuts!)
        float scallop = -sin(vUv.x * 3.14159265) * 0.11;
        float tongues = sin(vUv.x * 7.4 + n1 * 5.2 - t * 1.5) * 0.24 * smoothstep(0.22, 0.88, vUv.y);
        float edgeGuard = smoothstep(0.76, 0.99, vUv.y) * 1.32;
        float lifeShrink = mix(0.45, 0.0, clamp(uLifeGlow, 0.0, 1.0));
        float flameField = (1.06 - vUv.y * 0.72) + (n1 - 0.36) * 0.78 + (n2 - 0.45) * 0.28 + scallop + tongues - edgeGuard - lifeShrink;

        if (flameField < 0.16) discard;

        // Rich dark-fantasy painterly color ramp:
        // Charred crimson-ink outer wisp -> deep vermilion -> solar amber -> luminous white-gold bone heat
        vec3 deepChar = mix(uInkColor * 1.3, uOuterColor * 0.58, 0.62);
        vec3 col = mix(deepChar, uOuterColor * 1.05, smoothstep(0.16, 0.34, flameField));
        col = mix(col, mix(uOuterColor, uMidColor, 0.72), smoothstep(0.32, 0.56, flameField));
        col = mix(col, uMidColor * 1.12, smoothstep(0.52, 0.78, flameField));
        col = mix(col, mix(uMidColor, uCoreColor, 0.84), smoothstep(0.76, 0.98, flameField));
        col = mix(col, uCoreColor * 1.24, smoothstep(0.96, 1.18, flameField));

        // Incandescent molten-gold river along the obsidian wing spars (vUv.y < 0.26)
        float boneGlow = smoothstep(0.28, 0.0, vUv.y) * (0.70 + 0.30 * uWingSlam);
        col = mix(col, uCoreColor * 1.26, boneGlow * 0.64);

        // Swirling dark-crimson painterly eddies inside the fire body for depth & oil-painted texture
        float crimsonEddy = smoothstep(0.48, 0.22, n2) * smoothstep(0.16, 0.82, vUv.y);
        col = mix(col, uOuterColor * 0.76, crimsonEddy * 0.56);

        // Subtle smoky dark-plum painterly rim at ragged outer flame tips
        float tipChar = 1.0 - smoothstep(0.17, 0.24, flameField);
        col = mix(col, mix(uInkColor * 1.15, uOuterColor * 0.42, 0.45), tipChar * 0.82);

        // Cooling glow attenuation during death
        float dim = mix(0.28, 1.0, clamp(uLifeGlow, 0.0, 1.0)) + max(0.0, uLifeGlow - 1.0) * 0.28;
        gl_FragColor = vec4(col * dim, 1.0);
      }
    `,
			side: THREE.DoubleSide,
			transparent: false,
			depthWrite: true
		}));
		const wingGlowMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uWingSlam: sharedUniforms.uWingSlam,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute vec2 aWingMeta;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uTurbulence, uWingSlam;
      varying vec2 vUv;
      varying vec2 vWingMeta;
      void main() {
        vUv = uv;
        vWingMeta = aWingMeta;
        vec3 pos = position;
        float t = uVfxTime * max(0.15, uTurbulence);
        float billowAmp = 0.14 + 0.15 * uWingSlam;
        float w1 = sin(uv.x * 7.5 - t * 4.4 + uv.y * 5.2 + aWingMeta.x * 4.0) * billowAmp * uv.y;
        pos += normal * (w1 + 0.08 * aWingMeta.y);
        // Slightly expand outer flame edge for visible Level-2 soft halo overhang
        pos *= (1.0 + 0.085 * uv.y);
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(pos, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uGlowIntensity, uLifeGlow, uWingSlam;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      varying vec2 vWingMeta;
      ${GLSL_NOISE}
      void main() {
        if (uGlowIntensity < 0.01) discard;
        float t = uVfxTime * 1.45 * uTurbulence;
        float n = fbm2(vec2(vUv.x * 3.8, vUv.y * 2.8 - t * 1.4));
        float softBand = smoothstep(1.0, 0.08, vUv.y) * smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float glow = softBand * (0.50 + 0.50 * n) * (0.38 + 0.22 * uWingSlam);
        glow *= uGlowIntensity * clamp(uLifeGlow, 0.05, 1.85);
        if (glow < 0.006) discard;
        vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.75, 0.14, vUv.y));
        col = mix(col, uCoreColor, smoothstep(0.36, 0.0, vUv.y) * 0.62);
        gl_FragColor = vec4(col * glow, glow);
      }
    `,
			side: THREE.DoubleSide,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false
		}));
		const flamePlumeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uPSlip: sharedUniforms.uPSlip,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      attribute float aFlameSeed;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uTurbulence, uPSlip;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aFlameSeed;
        vec3 pos = position;
        float t = uVfxTime * max(0.15, uTurbulence);
        float tip = uv.y * uv.y;
        float ph = aFlameSeed * 6.2831;
        pos.x += sin(t * 5.6 - uv.y * 5.4 + ph) * 0.16 * tip;
        pos.z += (cos(t * 4.5 - uv.y * 4.2 + ph) * 0.11 - uPSlip * 0.42) * tip;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(pos, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        float t = uVfxTime * 2.15 * uTurbulence;
        float n = fbm(vec2(vUv.x * 3.4 + vSeed * 4.1, vUv.y * 3.2 - t));
        float curveShift = sin(vUv.y * 4.6 - t * 1.2 + vSeed * 6.28) * 0.18 * vUv.y;
        float cDist = abs((vUv.x + curveShift) - 0.5) * 2.0;
        float lifeCut = mix(0.42, 0.0, clamp(uLifeGlow, 0.0, 1.0));
        float shape = (1.02 - vUv.y * 0.88) - cDist * (0.48 + vUv.y * 0.52) + (n - 0.40) * 0.56 - lifeCut;
        if (shape < 0.08) discard;

        // Painterly transition from incandescent white-gold base -> amber -> crimson -> smoky dark-plum tip
        vec3 col = mix(uInkColor * 1.25 + uOuterColor * 0.35, uOuterColor, smoothstep(0.08, 0.24, shape));
        col = mix(col, uMidColor * 1.08, smoothstep(0.24, 0.48, shape));
        col = mix(col, mix(uMidColor, uCoreColor, 0.82), smoothstep(0.48, 0.72, shape));
        col = mix(col, uCoreColor * 1.24, smoothstep(0.72, 0.94, shape));

        // Dark smoky lick at highest cooling flame tip
        float smokeTip = smoothstep(0.68, 0.98, vUv.y) * (1.0 - smoothstep(0.14, 0.42, shape));
        col = mix(col, uInkColor * 1.15 + uOuterColor * 0.22, smokeTip * 0.78);

        float dim = mix(0.25, 1.0, clamp(uLifeGlow, 0.0, 1.0)) + max(0.0, uLifeGlow - 1.0) * 0.25;
        gl_FragColor = vec4(col * dim, 1.0);
      }
    `,
			side: THREE.DoubleSide,
			transparent: false,
			depthWrite: true
		}));
		const tailWaveMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow
			},
			vertexShader: `
      uniform float uVfxTime, uTurbulence;
      varying vec2 vUv;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uVfxTime * max(0.15, uTurbulence);
        float tip = uv.y * uv.y;
        pos.y += sin(t * 5.4 - uv.y * 5.2) * 0.18 * tip;
        pos.x += cos(t * 4.2 - uv.y * 4.4) * 0.14 * tip;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      varying vec3 vViewNormal, vViewDir;
      ${GLSL_NOISE}
      void main() {
        float t = uVfxTime * 2.2 * uTurbulence;
        float n1 = fbm(vec2(vUv.x * 3.6, vUv.y * 4.0 - t));
        float n2 = fbm2(vec2(vUv.x * 7.8 + 2.1, vUv.y * 7.2 - t * 1.6));
        float n = n1 * 0.62 + n2 * 0.38;
        float fresnel = 1.0 - abs(dot(normalize(vViewNormal), normalize(vViewDir)));
        float heat = (1.06 - vUv.y * 0.72) + (n - 0.42) * 0.66 - fresnel * 0.52;

        vec3 col = mix(uInkColor * 1.2 + uOuterColor * 0.35, uOuterColor, smoothstep(0.05, 0.24, heat));
        col = mix(col, uMidColor * 1.08, smoothstep(0.24, 0.54, heat));
        col = mix(col, mix(uMidColor, uCoreColor, 0.82), smoothstep(0.54, 0.78, heat));
        col = mix(col, uCoreColor * 1.26, smoothstep(0.78, 0.98, heat));

        // Painterly ink-crimson edge contour + cooling smoke tip
        float inkRim = smoothstep(0.64, 0.86, fresnel + (0.46 - n1) * 0.26);
        col = mix(col, uInkColor * 1.15 + uOuterColor * 0.28, inkRim * 0.78);
        float dim = mix(0.22, 1.0, clamp(uLifeGlow, 0.0, 1.0)) + max(0.0, uLifeGlow - 1.0) * 0.25;
        gl_FragColor = vec4(col * dim, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		function ensureOutwardWinding(geo, sampleRingStart, sampleRingCount, ringCenter) {
			geo.computeVertexNormals();
			const pos = geo.attributes.position;
			const norm = geo.attributes.normal;
			let dotSum = 0;
			const v = new THREE.Vector3();
			const n = new THREE.Vector3();
			for (let j = 0; j < sampleRingCount; j++) {
				const idx = sampleRingStart + j;
				v.fromBufferAttribute(pos, idx).sub(ringCenter);
				n.fromBufferAttribute(norm, idx);
				dotSum += v.dot(n);
			}
			if (dotSum < 0) {
				const idxAttr = geo.index;
				const arr = idxAttr.array;
				for (let i = 0; i < arr.length; i += 3) {
					const tmp = arr[i + 1];
					arr[i + 1] = arr[i + 2];
					arr[i + 2] = tmp;
				}
				idxAttr.needsUpdate = true;
				geo.computeVertexNormals();
			}
			return geo;
		}
		function createSculptedLoft(points, radiiX, radiiY, radialSegs = 8, lengthSegs = 14, magmaProfile = null, keelTop = .24, profileMode = "default", glowTipStrength = 0, outlineScale = 1) {
			const curve = new THREE.CatmullRomCurve3(points);
			const tangents = [];
			const normals = [];
			const binormals = [];
			const worldUp = new THREE.Vector3(0, 1, 0);
			const altUp = new THREE.Vector3(0, 0, 1);
			for (let i = 0; i <= lengthSegs; i++) {
				const t = i / lengthSegs;
				const T = curve.getTangentAt(t).normalize();
				tangents.push(T);
				let N, B;
				if (i === 0) {
					const ref = Math.abs(T.dot(worldUp)) > .92 ? altUp : worldUp;
					B = new THREE.Vector3().crossVectors(ref, T).normalize();
					N = new THREE.Vector3().crossVectors(T, B).normalize();
				} else {
					const prevN = normals[i - 1];
					N = prevN.clone().addScaledVector(T, -prevN.dot(T));
					if (N.lengthSq() < 1e-6) {
						const ref = Math.abs(T.dot(worldUp)) > .92 ? altUp : worldUp;
						B = new THREE.Vector3().crossVectors(ref, T).normalize();
						N = new THREE.Vector3().crossVectors(T, B).normalize();
					} else {
						N.normalize();
						B = new THREE.Vector3().crossVectors(N, T).normalize();
					}
				}
				normals.push(N);
				binormals.push(B);
			}
			const positions = [];
			const uvs = [];
			const magmas = [];
			const glowTips = [];
			const outlineScales = [];
			const indices = [];
			const stride = radialSegs + 1;
			const sampleArray = (arr, t) => {
				const idx = t * (arr.length - 1);
				const i0 = Math.floor(idx);
				const i1 = Math.min(arr.length - 1, i0 + 1);
				return THREE.MathUtils.lerp(arr[i0], arr[i1], idx - i0);
			};
			const p = new THREE.Vector3();
			const v = new THREE.Vector3();
			const midCenter = new THREE.Vector3();
			const midRingIdx = Math.floor(lengthSegs * .5);
			for (let i = 0; i <= lengthSegs; i++) {
				const t = i / lengthSegs;
				curve.getPointAt(t, p);
				if (i === midRingIdx) midCenter.copy(p);
				const N = normals[i];
				const B = binormals[i];
				const rx = sampleArray(radiiX, t);
				const ry = sampleArray(radiiY, t);
				const mVal = magmaProfile ? sampleArray(magmaProfile, t) : .12 + .24 * Math.sin(t * Math.PI);
				const gTip = glowTipStrength > 0 ? Math.pow(Math.max(0, (t - .28) / .72), 1.45) * glowTipStrength : 0;
				for (let j = 0; j <= radialSegs; j++) {
					const u = j / radialSegs;
					const theta = u * Math.PI * 2;
					const cx = Math.cos(theta);
					const cy = Math.sin(theta);
					let localX = cx;
					let localY = cy;
					if (profileMode === "skull") {
						const sX = Math.sign(cx) * Math.pow(Math.abs(cx), .62);
						if (cy > 0) {
							const topFlat = Math.pow(cy, .82);
							localX = sX * (1 - .16 * topFlat);
							localY = topFlat * (1 + keelTop * .45);
						} else {
							localX = sX * .96;
							localY = cy * .34;
						}
					} else if (profileMode === "jaw") {
						const sX = Math.sign(cx) * Math.pow(Math.abs(cx), .64);
						if (cy > 0) {
							localX = sX * .92;
							localY = cy * .24;
						} else {
							const chin = Math.pow(-cy, .94);
							localX = sX * (1 - .28 * chin);
							localY = -chin * (1 + keelTop * .72);
						}
					} else if (profileMode === "plate") {
						const sx = Math.sign(cx) * Math.pow(Math.abs(cx), .68);
						const sy = Math.sign(cy) * Math.pow(Math.abs(cy), .78);
						localX = sx * (1 + .14 * (1 - Math.abs(cy)));
						localY = sy * (cy > .2 ? 1 + keelTop * 1.15 : .72);
					} else {
						const sx = Math.sign(cx) * Math.pow(Math.abs(cx), .8);
						const sy = Math.sign(cy) * Math.pow(Math.abs(cy), .84);
						const topBoost = cy > .36 ? 1 + keelTop * ((cy - .36) / .64) : 1;
						const botKeel = cy < -.5 ? 1 + .18 * ((-cy - .5) / .5) : 1;
						localX = sx * (1 - .1 * Math.max(0, cy));
						localY = sy * topBoost * botKeel;
					}
					v.copy(p).addScaledVector(B, localX * rx).addScaledVector(N, localY * ry);
					positions.push(v.x, v.y, v.z);
					uvs.push(u, t);
					let vertMagma;
					if (mVal < 0) vertMagma = mVal;
					else if (profileMode === "skull" && cy < -.1 && t > .2 && t < .96) vertMagma = -(.52 + .44 * (1 - THREE.MathUtils.clamp((t - .24) / .68, 0, 1)));
					else if (profileMode === "jaw" && cy > .1 && t > .08 && t < .95) vertMagma = -(.5 + .46 * (1 - THREE.MathUtils.clamp((t - .1) / .82, 0, 1)));
					else vertMagma = Math.min(1, mVal + (Math.abs(cx) > .68 || cy < -.46 ? .18 : 0));
					magmas.push(vertMagma);
					glowTips.push(gTip);
					outlineScales.push(outlineScale);
				}
			}
			for (let i = 0; i < lengthSegs; i++) for (let j = 0; j < radialSegs; j++) {
				const a = i * stride + j;
				const b = (i + 1) * stride + j;
				const c = (i + 1) * stride + (j + 1);
				const d = i * stride + (j + 1);
				indices.push(a, b, d, b, c, d);
			}
			const p0 = curve.getPointAt(0);
			const T0 = tangents[0];
			const r0Avg = (sampleArray(radiiX, 0) + sampleArray(radiiY, 0)) * .5;
			const cap0Depth = Math.min(r0Avg * .55, .22);
			const startDomeRing = positions.length / 3;
			const cap0Magma = magmaProfile && magmaProfile[0] < 0 ? magmaProfile[0] : .1;
			const cap1Magma = magmaProfile && magmaProfile[magmaProfile.length - 1] < 0 ? magmaProfile[magmaProfile.length - 1] : .12;
			for (let j = 0; j <= radialSegs; j++) {
				const baseIdx = j * 3;
				positions.push(THREE.MathUtils.lerp(p0.x, positions[baseIdx], .62) - T0.x * cap0Depth * .55, THREE.MathUtils.lerp(p0.y, positions[baseIdx + 1], .62) - T0.y * cap0Depth * .55, THREE.MathUtils.lerp(p0.z, positions[baseIdx + 2], .62) - T0.z * cap0Depth * .55);
				uvs.push(j / radialSegs, 0);
				magmas.push(cap0Magma);
				glowTips.push(0);
				outlineScales.push(outlineScale);
			}
			for (let j = 0; j < radialSegs; j++) indices.push(startDomeRing + j, j + 1, j, startDomeRing + j, startDomeRing + j + 1, j + 1);
			const startCenterIdx = positions.length / 3;
			positions.push(p0.x - T0.x * cap0Depth, p0.y - T0.y * cap0Depth, p0.z - T0.z * cap0Depth);
			uvs.push(.5, 0);
			magmas.push(cap0Magma < 0 ? cap0Magma : .08);
			glowTips.push(0);
			outlineScales.push(outlineScale);
			for (let j = 0; j < radialSegs; j++) indices.push(startCenterIdx, startDomeRing + j + 1, startDomeRing + j);
			const p1 = curve.getPointAt(1);
			const T1 = tangents[lengthSegs];
			const r1Avg = (sampleArray(radiiX, 1) + sampleArray(radiiY, 1)) * .5;
			const cap1Depth = Math.min(r1Avg * .55, .22);
			const lastRing = lengthSegs * stride;
			const endDomeRing = positions.length / 3;
			const tipGlowEnd = glowTipStrength;
			for (let j = 0; j <= radialSegs; j++) {
				const baseIdx = (lastRing + j) * 3;
				positions.push(THREE.MathUtils.lerp(p1.x, positions[baseIdx], .62) + T1.x * cap1Depth * .55, THREE.MathUtils.lerp(p1.y, positions[baseIdx + 1], .62) + T1.y * cap1Depth * .55, THREE.MathUtils.lerp(p1.z, positions[baseIdx + 2], .62) + T1.z * cap1Depth * .55);
				uvs.push(j / radialSegs, 1);
				magmas.push(cap1Magma);
				glowTips.push(tipGlowEnd);
				outlineScales.push(outlineScale * .85);
			}
			for (let j = 0; j < radialSegs; j++) indices.push(lastRing + j, endDomeRing + j, lastRing + j + 1, endDomeRing + j, endDomeRing + j + 1, lastRing + j + 1);
			const endCenterIdx = positions.length / 3;
			positions.push(p1.x + T1.x * cap1Depth, p1.y + T1.y * cap1Depth, p1.z + T1.z * cap1Depth);
			uvs.push(.5, 1);
			magmas.push(cap1Magma < 0 ? cap1Magma : .1);
			glowTips.push(tipGlowEnd);
			outlineScales.push(outlineScale * .7);
			for (let j = 0; j < radialSegs; j++) indices.push(endCenterIdx, endDomeRing + j, endDomeRing + j + 1);
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMagma", new THREE.Float32BufferAttribute(magmas, 1));
			geo.setAttribute("aGlowTip", new THREE.Float32BufferAttribute(glowTips, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outlineScales, 1));
			geo.setIndex(indices);
			ensureOutwardWinding(geo, midRingIdx * stride, radialSegs, midCenter);
			return geo;
		}
		function createCurvedSpike(points, baseRadius, tipRadius = .014, radialSegs = 5, lengthSegs = 8, magma = .16, glowTip = 0, outlineScale = .72) {
			const rArr = [];
			const mArr = [];
			for (let i = 0; i <= 4; i++) {
				const t = i / 4;
				rArr.push(THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow(t, .84)));
				mArr.push(magma * (1 - t * .7));
			}
			return createSculptedLoft(points, rArr, rArr, radialSegs, lengthSegs, mArr, .32, "default", glowTip, outlineScale);
		}
		function createOctagonalDiscGeo(diameter, xzPlane = false) {
			const r = diameter * .5 / Math.cos(Math.PI / 8);
			const positions = [
				0,
				0,
				0
			];
			const uvs = [.5, .5];
			const indices = [];
			for (let i = 0; i < 8; i++) {
				const a = i / 8 * Math.PI * 2 + Math.PI / 8;
				const cx = Math.cos(a) * r;
				const sy = Math.sin(a) * r;
				if (xzPlane) positions.push(cx, 0, -sy);
				else positions.push(cx, sy, 0);
				uvs.push(.5 + cx / diameter, .5 + sy / diameter);
				indices.push(0, i + 1, (i + 1) % 8 + 1);
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setIndex(indices);
			return geo;
		}
		function addBatchedFurnace(geo, parent) {
			stripToCoreAttrs(geo);
			tagBoneGeo(geo, getBoneIndex(parent || dragonBody));
			batchedFurnaceGeos.push(geo);
		}
		function addBatchedTeeth(geo, parent) {
			stripToCoreAttrs(geo);
			tagBoneGeo(geo, getBoneIndex(parent || dragonBody));
			batchedToothGeos.push(geo);
		}
		function addMergedArmorGroup(geoList, parent) {
			const merged = mergeGeometriesFn(geoList, false);
			geoList.forEach((g) => g.dispose());
			tagBoneGeo(merged, getBoneIndex(parent || dragonBody));
			batchedArmorGeos.push(merged);
			return parent;
		}
		function createFlameBlade(width, height, bendZ = .28, bendX = 0, segsY = 8) {
			const positions = [];
			const uvs = [];
			const seeds = [];
			const indices = [];
			for (let i = 0; i <= segsY; i++) {
				const v = i / segsY;
				const halfW = width * .5 * Math.sin(Math.pow(1 - v, .7) * Math.PI * .86 + .14);
				const y = v * height;
				const z = bendZ * v * v;
				const xOff = bendX * v * v;
				positions.push(xOff - halfW, y, z + halfW * .22);
				positions.push(xOff, y, z - halfW * .16);
				positions.push(xOff + halfW, y, z + halfW * .22);
				uvs.push(0, v, .5, v, 1, v);
				seeds.push(0, 0, 0);
			}
			for (let i = 0; i < segsY; i++) {
				const r0 = i * 3;
				const r1 = (i + 1) * 3;
				indices.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1);
				indices.push(r0 + 1, r0 + 2, r1 + 1, r0 + 2, r1 + 2, r1 + 1);
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aFlameSeed", new THREE.Float32BufferAttribute(seeds, 1));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		const _tmpObj = new THREE.Object3D();
		new THREE.Color();
		function stampGeo(baseGeo, pos, rot, scl, seedVal = 0) {
			const g = baseGeo.clone();
			_tmpObj.position.set(pos[0], pos[1], pos[2]);
			_tmpObj.rotation.set(rot[0], rot[1], rot[2]);
			_tmpObj.scale.set(scl[0], scl[1], scl[2]);
			_tmpObj.updateMatrix();
			g.applyMatrix4(_tmpObj.matrix);
			if (g.attributes.aFlameSeed) g.attributes.aFlameSeed.array.fill(seedVal);
			return g;
		}
		function addMergedFlameGroup(geoList, mat, parent) {
			const merged = mergeGeometriesFn(geoList, false);
			geoList.forEach((g) => g.dispose());
			if (mat === flamePlumeMat) {
				tagBoneGeo(merged, getBoneIndex(parent || dragonBody));
				batchedFlameGeos.push(merged);
				return parent;
			} else if (mat === wingFireMat) {
				tagBoneGeo(merged, getBoneIndex(parent || dragonBody));
				batchedWingFireGeos.push(merged);
				return parent;
			}
			trackGeo(merged);
			const mesh = new THREE.Mesh(merged, mat);
			if (parent) parent.add(mesh);
			return mesh;
		}
		function createWingMembraneGeo(curveA, curveB, segU = 12, segV = 15, camber = .28, spanStart = 0, spanEnd = 1, side = 1) {
			const positions = [];
			const uvs = [];
			const wingMeta = [];
			const indices = [];
			const pA = new THREE.Vector3();
			const pB = new THREE.Vector3();
			const p = new THREE.Vector3();
			for (let iv = 0; iv <= segV; iv++) {
				const v = iv / segV;
				curveA.getPointAt(v, pA);
				curveB.getPointAt(v, pB);
				for (let iu = 0; iu <= segU; iu++) {
					const u = iu / segU;
					p.lerpVectors(pA, pB, u);
					const billow = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * Math.abs(camber);
					p.y += billow * .72;
					p.z -= billow * .22;
					positions.push(p.x, p.y, p.z);
					uvs.push(u, v);
					wingMeta.push(THREE.MathUtils.lerp(spanStart, spanEnd, u), side);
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
			geo.setAttribute("aWingMeta", new THREE.Float32BufferAttribute(wingMeta, 2));
			geo.setIndex(indices);
			geo.computeVertexNormals();
			return geo;
		}
		const dragonBody = new THREE.Group();
		root.add(dragonBody);
		const torsoGroup = new THREE.Group();
		torsoGroup.position.set(0, 1.45, 0);
		dragonBody.add(torsoGroup);
		const spinePts = [
			new THREE.Vector3(0, -.62, -.96),
			new THREE.Vector3(0, -.24, -.28),
			new THREE.Vector3(0, .22, .46),
			new THREE.Vector3(0, .58, 1.06),
			new THREE.Vector3(0, .86, 1.62),
			new THREE.Vector3(0, .76, 2.2)
		];
		const spineCurve = new THREE.CatmullRomCurve3(spinePts);
		const torsoGeos = [createSculptedLoft(spinePts, [
			.4,
			.56,
			.8,
			.5,
			.37,
			.28
		], [
			.44,
			.62,
			.86,
			.54,
			.4,
			.3
		], 8, 16, [
			.32,
			.52,
			.82,
			.62,
			.48,
			.36
		], .44, "default", 0, 1), createSculptedLoft([
			new THREE.Vector3(0, -.46, -.06),
			new THREE.Vector3(0, -.26, .48),
			new THREE.Vector3(0, .14, 1.02),
			new THREE.Vector3(0, .48, 1.38)
		], [
			.09,
			.28,
			.22,
			.08
		], [
			.07,
			.22,
			.18,
			.06
		], 5, 8, [
			.35,
			.72,
			.62,
			.3
		], .48, "plate", 0, .85)];
		for (const side of [-1, 1]) {
			for (let r = 0; r < 3; r++) {
				const zOff = .04 + r * .32;
				const yOff = -.16 + r * .22;
				const span = .86 - r * .07;
				torsoGeos.push(createSculptedLoft([
					new THREE.Vector3(side * .14, yOff + .34, zOff - .18),
					new THREE.Vector3(side * span, yOff + .14, zOff + .1),
					new THREE.Vector3(side * (span * .72), yOff - .28, zOff + .38),
					new THREE.Vector3(side * .08, yOff - .4, zOff + .46)
				], [
					.05,
					.16,
					.14,
					.07
				], [
					.05,
					.12,
					.11,
					.06
				], 5, 6, [
					.32,
					.56,
					.52,
					.44
				], .42, "plate", 0, .75));
			}
			torsoGeos.push(createSculptedLoft([
				new THREE.Vector3(side * .22, .42, -.14),
				new THREE.Vector3(side * .78, .7, .22),
				new THREE.Vector3(side * .66, .34, .66),
				new THREE.Vector3(side * .22, .22, .92)
			], [
				.06,
				.34,
				.24,
				.06
			], [
				.06,
				.28,
				.2,
				.05
			], 5, 7, [
				.3,
				.62,
				.48,
				.24
			], .48, "plate", 0, .92), createCurvedSpike([
				new THREE.Vector3(side * .56, .58, .16),
				new THREE.Vector3(side * .94, 1.06, -.14),
				new THREE.Vector3(side * 1.12, 1.48, -.46)
			], .16, .014, 4, 5, .38, .92, .72), createSculptedLoft([
				new THREE.Vector3(side * .22, -.5, -.74),
				new THREE.Vector3(side * .64, -.24, -.26),
				new THREE.Vector3(side * .52, -.02, .22),
				new THREE.Vector3(side * .18, .08, .46)
			], [
				.05,
				.28,
				.2,
				.05
			], [
				.05,
				.26,
				.18,
				.05
			], 5, 6, [
				.24,
				.48,
				.36,
				.2
			], .36, "plate", 0, .85));
		}
		for (let i = 0; i < 6; i++) {
			const t = .28 + i * .115;
			const pt = spineCurve.getPointAt(t);
			const sz = 1.18 - Math.abs(i - 2.2) * .13;
			torsoGeos.push(createCurvedSpike([
				pt.clone().add(new THREE.Vector3(0, .12, .04)),
				pt.clone().add(new THREE.Vector3(0, .58 * sz, -.26 * sz)),
				pt.clone().add(new THREE.Vector3(0, .96 * sz, -.62 * sz))
			], .135 * sz, .012, 4, 5, .34, .88, .68));
		}
		addMergedArmorGroup(torsoGeos, torsoGroup);
		addBatchedFurnace(createSculptedLoft([
			new THREE.Vector3(0, -.22, -.04),
			new THREE.Vector3(0, .04, .4),
			new THREE.Vector3(0, .34, .84),
			new THREE.Vector3(0, .54, 1.2)
		], [
			.32,
			.56,
			.44,
			.18
		], [
			.3,
			.56,
			.44,
			.18
		], 8, 9), torsoGroup);
		const maneTplBig = createFlameBlade(.95, 2.25, -.92, 0, 5);
		const maneTplMed = createFlameBlade(.68, 1.58, -.64, .14, 5);
		const maneFlameGeos = [];
		[
			{
				t: .2,
				lat: 0,
				sc: [
					1.18,
					1.32,
					1.15
				],
				rot: [
					-.72,
					0,
					0
				],
				big: true
			},
			{
				t: .28,
				lat: .22,
				sc: [
					.95,
					1.05,
					.95
				],
				rot: [
					-.66,
					.34,
					.24
				],
				big: false
			},
			{
				t: .3,
				lat: -.22,
				sc: [
					.92,
					1.08,
					.95
				],
				rot: [
					-.68,
					-.34,
					-.24
				],
				big: false
			},
			{
				t: .38,
				lat: .04,
				sc: [
					1.32,
					1.48,
					1.24
				],
				rot: [
					-.78,
					.08,
					.05
				],
				big: true
			},
			{
				t: .46,
				lat: .28,
				sc: [
					1.05,
					1.18,
					1
				],
				rot: [
					-.72,
					.42,
					.3
				],
				big: false
			},
			{
				t: .48,
				lat: -.28,
				sc: [
					1.02,
					1.14,
					1
				],
				rot: [
					-.7,
					-.42,
					-.3
				],
				big: false
			},
			{
				t: .56,
				lat: -.02,
				sc: [
					1.24,
					1.38,
					1.18
				],
				rot: [
					-.82,
					-.06,
					-.04
				],
				big: true
			},
			{
				t: .64,
				lat: .24,
				sc: [
					.88,
					1.04,
					.9
				],
				rot: [
					-.76,
					.36,
					.26
				],
				big: false
			},
			{
				t: .66,
				lat: -.24,
				sc: [
					.86,
					1.02,
					.9
				],
				rot: [
					-.78,
					-.36,
					-.26
				],
				big: false
			},
			{
				t: .74,
				lat: 0,
				sc: [
					1.1,
					1.24,
					1.06
				],
				rot: [
					-.86,
					0,
					0
				],
				big: true
			},
			{
				t: .82,
				lat: .18,
				sc: [
					.76,
					.92,
					.82
				],
				rot: [
					-.82,
					.28,
					.22
				],
				big: false
			},
			{
				t: .84,
				lat: -.18,
				sc: [
					.74,
					.9,
					.82
				],
				rot: [
					-.84,
					-.28,
					-.22
				],
				big: false
			},
			{
				t: .9,
				lat: 0,
				sc: [
					.85,
					.98,
					.88
				],
				rot: [
					-.9,
					0,
					0
				],
				big: false
			}
		].forEach((sp, idx) => {
			const pt = spineCurve.getPointAt(sp.t);
			maneFlameGeos.push(stampGeo(sp.big ? maneTplBig : maneTplMed, [
				sp.lat,
				pt.y + .24,
				pt.z - .08
			], sp.rot, sp.sc, idx * .37 % 1));
		});
		addMergedFlameGroup(maneFlameGeos, flamePlumeMat, torsoGroup);
		maneTplBig.dispose();
		maneTplMed.dispose();
		const neckGroup = new THREE.Group();
		neckGroup.position.set(0, .76, 2.2);
		torsoGroup.add(neckGroup);
		const headGroup = new THREE.Group();
		headGroup.position.set(0, 0, 0);
		headGroup.rotation.x = .2;
		neckGroup.add(headGroup);
		const headSkullPts = [
			new THREE.Vector3(0, .14, -.36),
			new THREE.Vector3(0, .29, .16),
			new THREE.Vector3(0, .23, .6),
			new THREE.Vector3(0, .16, 1.16),
			new THREE.Vector3(0, .12, 1.58),
			new THREE.Vector3(0, -.02, 1.78)
		];
		const headSkullRX = [
			.42,
			.48,
			.31,
			.29,
			.24,
			.042
		];
		const headSkullRY = [
			.36,
			.42,
			.29,
			.24,
			.2,
			.036
		];
		const headCurve = new THREE.CatmullRomCurve3(headSkullPts);
		const sampleProfileVal = (arr, t) => {
			const idx = t * (arr.length - 1);
			const i0 = Math.floor(idx);
			const i1 = Math.min(arr.length - 1, i0 + 1);
			return THREE.MathUtils.lerp(arr[i0], arr[i1], idx - i0);
		};
		const _gumP = new THREE.Vector3();
		const _gumT = new THREE.Vector3();
		const _gumB = new THREE.Vector3();
		const _gumN = new THREE.Vector3();
		const _gumUp = new THREE.Vector3(0, 1, 0);
		function sampleGumPoint(curve, rX, rY, t, side, xFrac, yFactor) {
			curve.getPointAt(t, _gumP);
			curve.getTangentAt(t, _gumT).normalize();
			_gumB.crossVectors(_gumUp, _gumT).normalize();
			_gumN.crossVectors(_gumT, _gumB).normalize();
			const rx = sampleProfileVal(rX, t);
			const ry = sampleProfileVal(rY, t);
			return {
				pos: _gumP.clone().addScaledVector(_gumB, side * rx * xFrac).addScaledVector(_gumN, ry * yFactor),
				normal: _gumN.clone()
			};
		}
		const headGeos = [
			createSculptedLoft(headSkullPts, headSkullRX, headSkullRY, 8, 14, [
				.16,
				.1,
				.06,
				.06,
				.08,
				.06
			], .28, "skull", 0, .56),
			createCurvedSpike([
				new THREE.Vector3(0, .22, 1.38),
				new THREE.Vector3(0, .42, 1.24),
				new THREE.Vector3(0, .52, .96)
			], .072, .008, 4, 5, .12, .82, .44),
			createCurvedSpike([
				new THREE.Vector3(0, .38, .2),
				new THREE.Vector3(0, .54, -.24),
				new THREE.Vector3(0, .62, -.72)
			], .084, .01, 4, 5, .16, .72, .48)
		];
		for (const side of [-1, 1]) headGeos.push(createSculptedLoft([
			new THREE.Vector3(side * .14, .27, 1.06),
			new THREE.Vector3(side * .36, .39, .64),
			new THREE.Vector3(side * .43, .42, .24),
			new THREE.Vector3(side * .36, .38, -.1)
		], [
			.055,
			.115,
			.125,
			.085
		], [
			.045,
			.085,
			.095,
			.07
		], 5, 6, [
			.06,
			.08,
			.1,
			.12
		], .3, "plate", 0, .44), createSculptedLoft([
			new THREE.Vector3(side * .22, .1, 1.22),
			new THREE.Vector3(side * .345, .125, .64),
			new THREE.Vector3(side * .43, .09, .14),
			new THREE.Vector3(side * .4, .09, -.26)
		], [
			.05,
			.1,
			.11,
			.075
		], [
			.04,
			.068,
			.078,
			.06
		], 5, 6, [
			.08,
			.08,
			.12,
			.14
		], .24, "plate", 0, .44), createSculptedLoft([
			new THREE.Vector3(side * .12, .2, 1.32),
			new THREE.Vector3(side * .21, .22, 1.5),
			new THREE.Vector3(side * .15, .15, 1.66)
		], [
			.04,
			.085,
			.04
		], [
			.04,
			.075,
			.04
		], 4, 4, [
			.08,
			.12,
			.08
		], .26, "plate", 0, .4), createCurvedSpike([
			new THREE.Vector3(side * .25, .36, .1),
			new THREE.Vector3(side * .52, .72, -.56),
			new THREE.Vector3(side * .76, 1.22, -1.36),
			new THREE.Vector3(side * .8, 1.72, -2.08)
		], .18, .015, 5, 8, .2, .98, .62), createCurvedSpike([
			new THREE.Vector3(side * .38, .09, -.06),
			new THREE.Vector3(side * .64, .22, -.68),
			new THREE.Vector3(side * .8, .42, -1.28)
		], .125, .012, 4, 6, .18, .88, .54));
		addMergedArmorGroup(headGeos, headGroup);
		for (const side of [-1, 1]) {
			const nGeo = new THREE.SphereGeometry(.055, 6, 5);
			_tmpObj.position.set(side * .185, .175, 1.52);
			_tmpObj.rotation.set(.1, side * .35, 0);
			_tmpObj.scale.set(.55, .72, 1.55);
			_tmpObj.updateMatrix();
			nGeo.applyMatrix4(_tmpObj.matrix);
			addBatchedFurnace(nGeo, headGroup);
		}
		const upToothGeos = [];
		[
			{
				t: .89,
				r: .044,
				h: .31,
				embed: .09,
				xFrac: .68
			},
			{
				t: .79,
				r: .036,
				h: .24,
				embed: .085,
				xFrac: .72
			},
			{
				t: .68,
				r: .04,
				h: .26,
				embed: .085,
				xFrac: .74
			},
			{
				t: .57,
				r: .035,
				h: .23,
				embed: .085,
				xFrac: .74
			},
			{
				t: .46,
				r: .032,
				h: .21,
				embed: .085,
				xFrac: .72
			}
		].forEach((f) => {
			for (const side of [-1, 1]) {
				const gum = sampleGumPoint(headCurve, headSkullRX, headSkullRY, f.t, side, f.xFrac, -.3);
				const tGeo = new THREE.ConeGeometry(f.r, f.h, 4);
				tGeo.rotateX(Math.PI - .08);
				tGeo.rotateZ(side * .05);
				const center = gum.pos.clone().addScaledVector(gum.normal, f.embed - f.h * .5);
				tGeo.translate(center.x, center.y, center.z);
				upToothGeos.push(tGeo);
			}
		});
		const mergedUpTeeth = mergeGeometriesFn(upToothGeos, false);
		upToothGeos.forEach((g) => g.dispose());
		addBatchedTeeth(mergedUpTeeth, headGroup);
		const socketGeos = [];
		const eyeGeos = [];
		for (const side of [-1, 1]) {
			const sGeo = new THREE.SphereGeometry(.14, 8, 6);
			_tmpObj.position.set(side * .284, .25, .6);
			_tmpObj.rotation.set(.06, side * .3, side * -.1);
			_tmpObj.scale.set(.44, .62, 1.42);
			_tmpObj.updateMatrix();
			sGeo.applyMatrix4(_tmpObj.matrix);
			socketGeos.push(sGeo);
			const eGeo = new THREE.SphereGeometry(.124, 10, 8);
			const ePos = eGeo.attributes.position;
			const localArr = new Float32Array(ePos.count * 3);
			for (let k = 0; k < ePos.count; k++) {
				localArr[k * 3 + 0] = side * ePos.getX(k);
				localArr[k * 3 + 1] = ePos.getY(k);
				localArr[k * 3 + 2] = ePos.getZ(k);
			}
			eGeo.setAttribute("aEyeLocal", new THREE.BufferAttribute(localArr, 3));
			_tmpObj.position.set(side * .302, .248, .61);
			_tmpObj.rotation.set(.06, side * .3, side * -.1);
			_tmpObj.scale.set(.41, .54, 1.38);
			_tmpObj.updateMatrix();
			eGeo.applyMatrix4(_tmpObj.matrix);
			eyeGeos.push(eGeo);
		}
		const mergedSockets = trackGeo(mergeGeometriesFn(socketGeos, false));
		socketGeos.forEach((g) => g.dispose());
		headGroup.add(new THREE.Mesh(mergedSockets, eyeSocketMat));
		const mergedEyes = trackGeo(mergeGeometriesFn(eyeGeos, false));
		eyeGeos.forEach((g) => g.dispose());
		headGroup.add(new THREE.Mesh(mergedEyes, eyeMat));
		const eyeStreakTpl = createFlameBlade(.11, .88, -.28, 0, 4);
		const eyeStreakGeos = [];
		for (const side of [-1, 1]) eyeStreakGeos.push(stampGeo(eyeStreakTpl, [
			side * .345,
			.25,
			.49
		], [
			-Math.PI * .46,
			side * .3,
			side * -.1
		], [
			1,
			1,
			1
		]));
		const mergedEyeStreaks = trackGeo(mergeGeometriesFn(eyeStreakGeos, false));
		eyeStreakGeos.forEach((g) => g.dispose());
		eyeStreakTpl.dispose();
		const eyeStreakMesh = new THREE.Mesh(mergedEyeStreaks, eyeStreakMat);
		eyeStreakMesh.name = "BlazingEyeStreaks";
		eyeStreakMesh.userData.objectEffect = true;
		headGroup.add(eyeStreakMesh);
		const lowerJawGroup = new THREE.Group();
		lowerJawGroup.position.set(0, -.02, .14);
		headGroup.add(lowerJawGroup);
		const jawPts = [
			new THREE.Vector3(0, -.05, -.14),
			new THREE.Vector3(0, -.13, .42),
			new THREE.Vector3(0, -.11, 1.06),
			new THREE.Vector3(0, 0, 1.5)
		];
		const jawRX = [
			.34,
			.3,
			.22,
			.046
		];
		const jawRY = [
			.2,
			.21,
			.17,
			.036
		];
		const jawCurve = new THREE.CatmullRomCurve3(jawPts);
		addMergedArmorGroup([
			createSculptedLoft(jawPts, jawRX, jawRY, 8, 10, [
				.18,
				.14,
				.1,
				.08
			], .36, "jaw", 0, .52),
			createSculptedLoft([
				new THREE.Vector3(0, -.025, .12),
				new THREE.Vector3(0, -.015, .54),
				new THREE.Vector3(0, -.004, .92),
				new THREE.Vector3(0, .028, 1.18)
			], [
				.148,
				.128,
				.088,
				.022
			], [
				.064,
				.058,
				.042,
				.015
			], 6, 6, [
				-.88,
				-.74,
				-.6,
				-.48
			], .14, "default", 0, 0),
			createCurvedSpike([
				new THREE.Vector3(0, -.22, .92),
				new THREE.Vector3(0, -.38, .52),
				new THREE.Vector3(0, -.46, .18)
			], .086, .012, 4, 5, .14, .72, .46)
		], lowerJawGroup);
		const lowToothGeos = [];
		[
			{
				t: .82,
				r: .038,
				h: .25,
				embed: .085,
				xFrac: .62
			},
			{
				t: .69,
				r: .034,
				h: .23,
				embed: .085,
				xFrac: .66
			},
			{
				t: .55,
				r: .032,
				h: .22,
				embed: .085,
				xFrac: .68
			},
			{
				t: .41,
				r: .029,
				h: .2,
				embed: .085,
				xFrac: .68
			}
		].forEach((f) => {
			for (const side of [-1, 1]) {
				const gum = sampleGumPoint(jawCurve, jawRX, jawRY, f.t, side, f.xFrac, .2);
				const tGeo = new THREE.ConeGeometry(f.r, f.h, 4);
				tGeo.rotateX(-.07);
				tGeo.rotateZ(-side * .04);
				const center = gum.pos.clone().addScaledVector(gum.normal, -f.embed + f.h * .5);
				tGeo.translate(center.x, center.y, center.z);
				lowToothGeos.push(tGeo);
			}
		});
		const mergedLowTeeth = mergeGeometriesFn(lowToothGeos, false);
		lowToothGeos.forEach((g) => g.dispose());
		addBatchedTeeth(mergedLowTeeth, lowerJawGroup);
		const wingRigs = [];
		function buildWing(side) {
			const wingRoot = new THREE.Group();
			wingRoot.position.set(side * .66, .62, .24);
			torsoGroup.add(wingRoot);
			const pShoulder = new THREE.Vector3(0, 0, 0);
			const pElbow = new THREE.Vector3(side * 1.55, .36, -.96);
			const pWrist = new THREE.Vector3(side * 2.95, 1.08, .22);
			const wristCapGeo = createSculptedLoft([
				pWrist.clone().add(new THREE.Vector3(side * -.22, -.18, -.24)),
				pWrist.clone(),
				pWrist.clone().add(new THREE.Vector3(side * .18, .24, .28))
			], [
				.1,
				.36,
				.08
			], [
				.1,
				.3,
				.08
			], 5, 4, [
				.3,
				.56,
				.24
			], .36, "plate", 0, .85);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(side * -.32, -.14, -.1),
					pShoulder,
					pShoulder.clone().lerp(pElbow, .52).add(new THREE.Vector3(0, -.06, -.1)),
					pElbow,
					pElbow.clone().lerp(pWrist, .5).add(new THREE.Vector3(side * .14, .1, .08)),
					pWrist
				], [
					.18,
					.32,
					.24,
					.3,
					.25,
					.3
				], [
					.18,
					.34,
					.26,
					.32,
					.26,
					.32
				], 6, 14, [
					.34,
					.54,
					.34,
					.48,
					.34,
					.52
				], .44, "default", 0, .9),
				wristCapGeo,
				createSculptedLoft([
					pElbow.clone().add(new THREE.Vector3(side * -.24, -.12, .2)),
					pElbow.clone().add(new THREE.Vector3(side * .06, -.04, -.12)),
					pElbow.clone().add(new THREE.Vector3(side * .22, .22, .16))
				], [
					.08,
					.32,
					.08
				], [
					.08,
					.28,
					.08
				], 4, 4, [
					.26,
					.52,
					.26
				], .44, "plate", 0, .8),
				createCurvedSpike([
					pElbow.clone().add(new THREE.Vector3(0, -.04, -.08)),
					pElbow.clone().add(new THREE.Vector3(side * -.14, -.22, -.44)),
					pElbow.clone().add(new THREE.Vector3(side * -.22, -.34, -.84))
				], .135, .014, 4, 4, .26, .86, .68),
				createCurvedSpike([
					pWrist.clone(),
					pWrist.clone().add(new THREE.Vector3(side * .16, .48, .56)),
					pWrist.clone().add(new THREE.Vector3(side * .04, .72, 1.18))
				], .165, .016, 4, 6, .28, .98, .72),
				createCurvedSpike([
					pWrist.clone().add(new THREE.Vector3(0, .06, .08)),
					pWrist.clone().add(new THREE.Vector3(side * .42, .54, .42)),
					pWrist.clone().add(new THREE.Vector3(side * .74, .86, .58))
				], .125, .014, 4, 5, .24, .9, .64)
			], wingRoot);
			const outerWing = new THREE.Group();
			outerWing.position.copy(pWrist);
			wingRoot.add(outerWing);
			const fingerSpecs = [
				[
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(side * 1.72, .56, .14),
					new THREE.Vector3(side * 3.42, .78, -.44),
					new THREE.Vector3(side * 4.78, .68, -1.32)
				],
				[
					new THREE.Vector3(0, -.02, -.06),
					new THREE.Vector3(side * 1.82, .24, -.66),
					new THREE.Vector3(side * 3.38, .16, -1.78),
					new THREE.Vector3(side * 4.52, -.06, -3.02)
				],
				[
					new THREE.Vector3(0, -.04, -.1),
					new THREE.Vector3(side * 1.42, .04, -1.16),
					new THREE.Vector3(side * 2.52, -.14, -2.52),
					new THREE.Vector3(side * 3.24, -.34, -3.88)
				],
				[
					new THREE.Vector3(0, -.06, -.12),
					new THREE.Vector3(side * .82, -.08, -1.28),
					new THREE.Vector3(side * 1.42, -.22, -2.62),
					new THREE.Vector3(side * 1.72, -.38, -3.76)
				],
				[
					new THREE.Vector3(0, -.08, -.14),
					new THREE.Vector3(side * .22, -.12, -1.12),
					new THREE.Vector3(side * .26, -.24, -2.26),
					new THREE.Vector3(side * .14, -.34, -3.28)
				]
			];
			const fingerGeos = [];
			fingerSpecs.forEach((pts, idx) => {
				const baseR = idx === 0 ? .21 : .16 - idx * .012;
				fingerGeos.push(createCurvedSpike(pts, baseR, .022, 4, 7, .28, .92, .66));
			});
			addMergedArmorGroup(fingerGeos, outerWing);
			const memExtTips = [];
			const memCurves = fingerSpecs.map((pts) => {
				const tip = pts[pts.length - 1];
				const prev = pts[pts.length - 2];
				const extTip = tip.clone().addScaledVector(tip.clone().sub(prev), .42);
				memExtTips.push(extTip.clone());
				return new THREE.CatmullRomCurve3([...pts, extTip]);
			});
			const memGeos = [];
			for (let i = 0; i < 4; i++) memGeos.push(createWingMembraneGeo(memCurves[i], memCurves[i + 1], 7, 10, .34, i / 5, (i + 1) / 5, side));
			const elbowRel = pElbow.clone().sub(pWrist);
			const innerEdgeCurve = new THREE.CatmullRomCurve3([
				new THREE.Vector3(0, -.08, -.14),
				elbowRel.clone().multiplyScalar(.45).add(new THREE.Vector3(0, -.06, -.28)),
				elbowRel.clone().multiplyScalar(.92).add(new THREE.Vector3(0, -.14, -.62)),
				elbowRel.clone().multiplyScalar(1.18).add(new THREE.Vector3(side * -.18, -.26, -1.36)),
				elbowRel.clone().multiplyScalar(1.32).add(new THREE.Vector3(side * -.3, -.34, -2.18))
			]);
			memGeos.push(createWingMembraneGeo(memCurves[4], innerEdgeCurve, 7, 10, .36, .8, 1, side));
			addMergedFlameGroup(memGeos, wingFireMat, outerWing);
			wingRigs.push({
				side,
				wingRoot,
				outerWing,
				pElbow: pElbow.clone(),
				pWrist: pWrist.clone(),
				tipLocal: fingerSpecs[0][3].clone(),
				tipLocal2: fingerSpecs[1][3].clone(),
				rearTipLocal: fingerSpecs[2][3].clone(),
				memExtTips,
				innerEdgeTip: innerEdgeCurve.getPointAt(1)
			});
		}
		buildWing(1);
		buildWing(-1);
		const legRigs = [];
		for (const side of [-1, 1]) {
			const legGroup = new THREE.Group();
			legGroup.position.set(side * .44, -.44, -.48);
			torsoGroup.add(legGroup);
			const kneePos = new THREE.Vector3(side * .32, -.74, .62);
			const hockPos = new THREE.Vector3(side * .22, -1.26, .06);
			const footBase = new THREE.Vector3(side * .22, -1.58, .38);
			const relHock = hockPos.clone().sub(kneePos);
			const relFoot = footBase.clone().sub(kneePos);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(side * -.18, .16, -.1),
					new THREE.Vector3(side * .22, -.14, .14),
					new THREE.Vector3(side * .34, -.48, .42),
					kneePos.clone(),
					kneePos.clone().add(new THREE.Vector3(side * -.02, -.1, -.09))
				], [
					.15,
					.42,
					.34,
					.23,
					.19
				], [
					.17,
					.46,
					.36,
					.24,
					.2
				], 6, 10, [
					.28,
					.56,
					.58,
					.42,
					.36
				], .38, "default", 0, .88),
				createSculptedLoft([
					kneePos.clone().add(new THREE.Vector3(0, .26, -.22)),
					kneePos.clone().add(new THREE.Vector3(side * .03, .03, .1)),
					kneePos.clone().add(new THREE.Vector3(0, -.26, -.12))
				], [
					.06,
					.26,
					.06
				], [
					.06,
					.22,
					.06
				], 4, 4, [
					.24,
					.52,
					.24
				], .46, "plate", 0, .78),
				createCurvedSpike([
					kneePos.clone().add(new THREE.Vector3(0, 0, -.1)),
					kneePos.clone().add(new THREE.Vector3(side * .05, .1, .28)),
					kneePos.clone().add(new THREE.Vector3(side * .04, .24, .5))
				], .098, .01, 4, 4, .22, .88, .62)
			], legGroup);
			const shinGroup = new THREE.Group();
			shinGroup.position.copy(kneePos);
			legGroup.add(shinGroup);
			addMergedArmorGroup([createSculptedLoft([
				new THREE.Vector3(side * .02, .1, -.05),
				new THREE.Vector3(0, 0, 0),
				new THREE.Vector3(side * -.06, -.28, -.3),
				relHock.clone(),
				new THREE.Vector3(side * -.1, -.68, -.4),
				relFoot.clone(),
				relFoot.clone().add(new THREE.Vector3(0, -.06, .03))
			], [
				.19,
				.22,
				.23,
				.155,
				.125,
				.178,
				.132
			], [
				.2,
				.23,
				.25,
				.175,
				.132,
				.145,
				.108
			], 6, 12, [
				.36,
				.42,
				.38,
				.3,
				.24,
				.18,
				.16
			], .38, "default", 0, .88), createCurvedSpike([
				relHock.clone().add(new THREE.Vector3(0, .03, .1)),
				relHock.clone().add(new THREE.Vector3(side * .02, -.02, -.22)),
				relHock.clone().add(new THREE.Vector3(side * .02, -.1, -.4))
			], .08, .008, 4, 4, .18, .82, .56)], shinGroup);
			const footGroup = new THREE.Group();
			footGroup.position.copy(relFoot);
			shinGroup.add(footGroup);
			const footGeos = [createSculptedLoft([
				new THREE.Vector3(0, .08, -.05),
				new THREE.Vector3(0, 0, .02),
				new THREE.Vector3(0, -.04, .14)
			], [
				.135,
				.18,
				.125
			], [
				.115,
				.142,
				.095
			], 5, 4, [
				.22,
				.24,
				.18
			], .36, "default", 0, .82)];
			for (let t = -1; t <= 1; t++) {
				const lenBoost = t === 0 ? 1.24 : 1;
				const splayX = t * .175;
				footGeos.push(createCurvedSpike([
					new THREE.Vector3(t * .055, .02, -.02),
					new THREE.Vector3(t * .12, .02, .2 * lenBoost),
					new THREE.Vector3(splayX, -.16, .36 * lenBoost),
					new THREE.Vector3(splayX * .9, -.46 * lenBoost, .22 * lenBoost)
				], .074, .006, 4, 5, .16, .92, .5));
			}
			footGeos.push(createCurvedSpike([
				new THREE.Vector3(0, .05, .02),
				new THREE.Vector3(0, -.06, -.2),
				new THREE.Vector3(0, -.32, -.17)
			], .06, .005, 4, 4, .14, .82, .48));
			addMergedArmorGroup(footGeos, footGroup);
			const footBoneIdx = getBoneIndex(footGroup);
			if (side < 0) sharedUniforms.uFootDeform.value.x = footBoneIdx;
			else sharedUniforms.uFootDeform.value.y = footBoneIdx;
			legRigs.push({
				side,
				legGroup,
				shinGroup,
				footGroup,
				kneeLocal: kneePos.clone(),
				hockLocal: relHock.clone(),
				ankleLocal: relFoot.clone(),
				talonFrontLocal: new THREE.Vector3(0, -.57, .27),
				talonOuterLocal: new THREE.Vector3(side * .16, -.46, .22),
				talonInnerLocal: new THREE.Vector3(-side * .16, -.46, .22),
				talonRearLocal: new THREE.Vector3(0, -.32, -.17),
				solePadLocal: new THREE.Vector3(0, -.15, .08)
			});
		}
		const tailSegments = [];
		const tailJointSpecs = [
			{
				pos: new THREE.Vector3(0, -.48, -.92),
				rot: new THREE.Euler(-.14, .05, 0),
				len: .98,
				r0: .46,
				r1: .38
			},
			{
				rot: new THREE.Euler(-.06, .04, 0),
				len: .96,
				r0: .38,
				r1: .31
			},
			{
				rot: new THREE.Euler(.04, .02, 0),
				len: .94,
				r0: .31,
				r1: .25
			},
			{
				rot: new THREE.Euler(.1, -.02, 0),
				len: .9,
				r0: .25,
				r1: .19
			},
			{
				rot: new THREE.Euler(.1, -.04, 0),
				len: .86,
				r0: .19,
				r1: .145
			},
			{
				rot: new THREE.Euler(.08, -.04, 0),
				len: .82,
				r0: .145,
				r1: .105
			},
			{
				rot: new THREE.Euler(.04, -.02, 0),
				len: .74,
				r0: .105,
				r1: .065
			}
		];
		const tailFinTemplate = createFlameBlade(.56, 1.24, -.38, 0, 5);
		let tailParent = torsoGroup;
		tailJointSpecs.forEach((spec, idx) => {
			const segGroup = new THREE.Group();
			if (idx === 0) segGroup.position.copy(spec.pos);
			else segGroup.position.set(0, 0, -tailJointSpecs[idx - 1].len * .8);
			segGroup.rotation.copy(spec.rot);
			tailParent.add(segGroup);
			addMergedArmorGroup([createSculptedLoft([
				new THREE.Vector3(0, 0, spec.len * .16),
				new THREE.Vector3(0, -.02, -spec.len * .45),
				new THREE.Vector3(0, -.05, -spec.len)
			], [
				spec.r0 * .9,
				(spec.r0 + spec.r1) * .54,
				spec.r1
			], [
				spec.r0 * .96,
				(spec.r0 + spec.r1) * .58,
				spec.r1 * 1.1
			], 7, 6, [
				.52,
				.42,
				.56
			], .36, "default", 0, .86), createCurvedSpike([
				new THREE.Vector3(0, spec.r0 * .6, -spec.len * .2),
				new THREE.Vector3(0, spec.r0 * .6 + .34 - idx * .025, -spec.len * .54),
				new THREE.Vector3(0, spec.r0 * .6 + .56 - idx * .045, -spec.len * .88)
			], Math.max(.045, spec.r0 * .28), .008, 4, 4, .26, .86, .58)], segGroup);
			const sc = .98 - idx * .05;
			addMergedFlameGroup([stampGeo(tailFinTemplate, [
				idx % 2 === 0 ? .06 : -.06,
				spec.r0 * .8,
				-spec.len * .48
			], [
				-.78,
				idx % 2 === 0 ? .16 : -.16,
				0
			], [
				sc * 1.08,
				sc * 1.28,
				sc
			], idx * .31 % 1)], flamePlumeMat, segGroup);
			const delay = idx * .52;
			const delayY = delay * 1.08;
			tailSegments.push({
				group: segGroup,
				baseRot: spec.rot.clone(),
				idx,
				len: spec.len,
				radius: spec.r1,
				endLocal: new THREE.Vector3(0, -.04, -spec.len),
				gain: 1 + idx * .14,
				cosD: Math.cos(delay),
				sinD: Math.sin(delay),
				cosDY: Math.cos(delayY),
				sinDY: Math.sin(delayY)
			});
			tailParent = segGroup;
		});
		tailFinTemplate.dispose();
		const tailTorchGroup = new THREE.Group();
		tailTorchGroup.position.set(0, -.02, -.66);
		tailParent.add(tailTorchGroup);
		const mainWaveGeo = createSculptedLoft([
			new THREE.Vector3(0, 0, 0),
			new THREE.Vector3(.18, .08, -.82),
			new THREE.Vector3(.4, -.22, -1.78),
			new THREE.Vector3(.52, -.92, -2.68),
			new THREE.Vector3(.28, -1.72, -3.28),
			new THREE.Vector3(.06, -2.42, -3.48)
		], [
			.16,
			.54,
			.62,
			.42,
			.18,
			.024
		], [
			.16,
			.44,
			.52,
			.34,
			.15,
			.024
		], 7, 12, null, .26);
		const subWaveGeo1 = createSculptedLoft([
			new THREE.Vector3(.08, -.05, -.48),
			new THREE.Vector3(-.3, -.4, -1.36),
			new THREE.Vector3(-.46, -1.06, -2.1),
			new THREE.Vector3(-.3, -1.76, -2.48)
		], [
			.2,
			.28,
			.14,
			.024
		], [
			.18,
			.22,
			.11,
			.024
		], 6, 8, null, .24);
		const mergedTorchGeo = trackGeo(mergeGeometriesFn([mainWaveGeo, subWaveGeo1], false));
		mainWaveGeo.dispose();
		subWaveGeo1.dispose();
		tailTorchGroup.add(new THREE.Mesh(mergedTorchGeo, tailWaveMat));
		const torchLickTpl = createFlameBlade(1.12, 2.25, -.72, .24, 5);
		addMergedFlameGroup([
			stampGeo(torchLickTpl, [
				.22,
				-.08,
				-.92
			], [
				-Math.PI * .62,
				.2,
				.16
			], [
				1.02,
				1.08,
				1
			], .11),
			stampGeo(torchLickTpl, [
				.42,
				-.46,
				-1.86
			], [
				-Math.PI * .72,
				-.18,
				-.14
			], [
				1.1,
				1.18,
				1.05
			], .47),
			stampGeo(torchLickTpl, [
				-.16,
				-.28,
				-1.28
			], [
				-Math.PI * .66,
				-.26,
				.2
			], [
				.92,
				1.02,
				.94
			], .79),
			stampGeo(torchLickTpl, [
				.28,
				-1.3,
				-2.86
			], [
				-Math.PI * .84,
				.14,
				-.12
			], [
				.84,
				1.06,
				.88
			], .29)
		], flamePlumeMat, tailTorchGroup);
		torchLickTpl.dispose();
		const dragonBoundSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 18);
		const batchedArmorGeo = trackGeo(mergeGeometriesFn(batchedArmorGeos, false));
		batchedArmorGeos.forEach((g) => g.dispose());
		batchedArmorGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedArmorMesh = new THREE.Mesh(batchedArmorGeo, armorMat);
		const batchedOutlineMesh = new THREE.Mesh(batchedArmorGeo, outlineMat);
		batchedArmorMesh.name = "BatchedDragonArmor";
		batchedOutlineMesh.name = "BatchedDragonOutline";
		batchedArmorMesh.userData.noGlowOcclude = true;
		batchedOutlineMesh.userData.noGlowOcclude = true;
		root.add(batchedArmorMesh, batchedOutlineMesh);
		const batchedFurnaceGeo = trackGeo(mergeGeometriesFn(batchedFurnaceGeos, false));
		batchedFurnaceGeos.forEach((g) => g.dispose());
		batchedFurnaceGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedFurnaceMesh = new THREE.Mesh(batchedFurnaceGeo, furnaceCoreMat);
		batchedFurnaceMesh.name = "BatchedFurnaceCore";
		batchedFurnaceMesh.userData.noGlowOcclude = true;
		root.add(batchedFurnaceMesh);
		const batchedToothGeo = trackGeo(mergeGeometriesFn(batchedToothGeos, false));
		batchedToothGeos.forEach((g) => g.dispose());
		batchedToothGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedToothMesh = new THREE.Mesh(batchedToothGeo, toothMat);
		batchedToothMesh.name = "BatchedDragonTeeth";
		batchedToothMesh.userData.noGlowOcclude = true;
		root.add(batchedToothMesh);
		const batchedFlameGeo = trackGeo(mergeGeometriesFn(batchedFlameGeos, false));
		batchedFlameGeos.forEach((g) => g.dispose());
		batchedFlameGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedFlameMesh = new THREE.Mesh(batchedFlameGeo, flamePlumeMat);
		batchedFlameMesh.name = "BatchedDragonFlames";
		batchedFlameMesh.userData.noGlowOcclude = true;
		root.add(batchedFlameMesh);
		const batchedWingFireGeo = trackGeo(mergeGeometriesFn(batchedWingFireGeos, false));
		batchedWingFireGeos.forEach((g) => g.dispose());
		batchedWingFireGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedWingFireMesh = new THREE.Mesh(batchedWingFireGeo, wingFireMat);
		const batchedWingGlowMesh = new THREE.Mesh(batchedWingFireGeo, wingGlowMat);
		batchedWingFireMesh.name = "BatchedDragonWingMembranes";
		batchedWingFireMesh.userData.noGlowOcclude = true;
		batchedWingGlowMesh.name = "BatchedDragonWingGlowAura";
		batchedWingGlowMesh.userData.objectEffect = true;
		batchedWingGlowMesh.userData.noGlowOcclude = true;
		root.add(batchedWingFireMesh, batchedWingGlowMesh);
		const glowHaloMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uTurbulence: sharedUniforms.uTurbulence,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aHaloScale;
      attribute float aHaloWeight;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uLifeGlow;
      varying vec2 vUv;
      varying float vWeight;
      void main() {
        vUv = uv;
        vWeight = aHaloWeight;
        // Center is encoded as the average quad origin via position; quad offset is stored in uv - 0.5
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvCenter = modelViewMatrix * (bMat * vec4(position, 1.0));
        float pulse = 1.0 + 0.06 * sin(uVfxTime * 3.8 + aBoneIdx * 1.9);
        float sz = aHaloScale * pulse * (0.72 + 0.28 * clamp(uLifeGlow, 0.1, 1.8));
        vec2 offset = (uv - 0.5) * 2.0 * sz;
        mvCenter.xy += offset;
        mvCenter.z += 0.34;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow, uTurbulence;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      varying float vWeight;
      ${GLSL_NOISE}
      void main() {
        if (uGlowIntensity < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r2 = dot(p, p);
        if (r2 >= 1.0) discard;
        float r = sqrt(r2);
        float t = uVfxTime * 1.25 * max(0.2, uTurbulence);
        // Fast Cartesian noise lookup (no expensive per-pixel atan() on large overlapping halos!)
        float wisp = 0.86 + 0.22 * texture2D(uNoiseTex, p * 0.42 + vec2(t * 0.08, -t * 0.14)).g;
        float edgeZero = smoothstep(1.0, 0.68, r);
        float innerCore = exp(-r2 * 6.5) * 0.42;
        float outerHalo = exp(-r2 * 2.15) * 0.58 * wisp;
        float alpha = (innerCore + outerHalo) * edgeZero * vWeight * uGlowIntensity * clamp(uLifeGlow, 0.04, 1.85);
        if (alpha < 0.005) discard;
        vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.85, 0.24, r));
        col = mix(col, uCoreColor, smoothstep(0.36, 0.0, r) * 0.72);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			depthTest: true,
			side: THREE.DoubleSide
		}));
		function createBillboardHaloGeo(anchors) {
			const positions = [];
			const uvs = [];
			const scales = [];
			const weights = [];
			const boneIdxs = [];
			const indices = [];
			const octR = .5 / Math.cos(Math.PI / 8);
			anchors.forEach((a, idx) => {
				const bIdx = getBoneIndex(a.bone);
				const base = idx * 9;
				positions.push(a.pos[0], a.pos[1], a.pos[2]);
				uvs.push(.5, .5);
				scales.push(a.size);
				weights.push(a.weight);
				boneIdxs.push(bIdx);
				for (let k = 0; k < 8; k++) {
					const ang = k / 8 * Math.PI * 2 + Math.PI / 8;
					positions.push(a.pos[0], a.pos[1], a.pos[2]);
					uvs.push(.5 + Math.cos(ang) * octR, .5 + Math.sin(ang) * octR);
					scales.push(a.size);
					weights.push(a.weight);
					boneIdxs.push(bIdx);
					indices.push(base, base + k + 1, base + (k + 1) % 8 + 1);
				}
			});
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aHaloScale", new THREE.Float32BufferAttribute(scales, 1));
			geo.setAttribute("aHaloWeight", new THREE.Float32BufferAttribute(weights, 1));
			geo.setAttribute("aBoneIdx", new THREE.Float32BufferAttribute(boneIdxs, 1));
			geo.setIndex(indices);
			geo.boundingSphere = dragonBoundSphere.clone();
			return geo;
		}
		const haloGeo = trackGeo(createBillboardHaloGeo([
			{
				bone: torsoGroup,
				pos: [
					0,
					.14,
					.56
				],
				size: 2.35,
				weight: .62
			},
			{
				bone: headGroup,
				pos: [
					0,
					.04,
					.74
				],
				size: 1.65,
				weight: .48
			},
			{
				bone: tailTorchGroup,
				pos: [
					.24,
					-.58,
					-1.72
				],
				size: 2.85,
				weight: .58
			},
			{
				bone: wingRigs[0].outerWing,
				pos: [
					2.15,
					.15,
					-1.65
				],
				size: 3.15,
				weight: .36
			},
			{
				bone: wingRigs[1].outerWing,
				pos: [
					-2.15,
					.15,
					-1.65
				],
				size: 3.15,
				weight: .36
			}
		]));
		const glowHaloMesh = new THREE.Mesh(haloGeo, glowHaloMat);
		glowHaloMesh.name = "DragonRadiantGlowHalos";
		glowHaloMesh.userData.objectEffect = true;
		glowHaloMesh.renderOrder = 3;
		root.add(glowHaloMesh);
		const SMOKE_COUNT = 52;
		const smokeBaseGeo = createOctagonalDiscGeo(1, false);
		const smokeGeo = trackGeo(new THREE.InstancedBufferGeometry());
		smokeGeo.index = smokeBaseGeo.index;
		smokeGeo.attributes.position = smokeBaseGeo.attributes.position;
		smokeGeo.attributes.uv = smokeBaseGeo.attributes.uv;
		smokeBaseGeo.dispose();
		const smokeOrigins = /* @__PURE__ */ new Float32Array(156);
		const smokeMeta = /* @__PURE__ */ new Float32Array(208);
		const smokeDrift = /* @__PURE__ */ new Float32Array(156);
		const smokeSources = [
			{
				bone: torsoGroup,
				pos: [
					0,
					.85,
					.55
				],
				spread: [
					.55,
					.35,
					.9
				]
			},
			{
				bone: wingRigs[0].outerWing,
				pos: [
					2.65,
					.18,
					-2.05
				],
				spread: [
					1.75,
					.35,
					1.45
				]
			},
			{
				bone: wingRigs[1].outerWing,
				pos: [
					-2.65,
					.18,
					-2.05
				],
				spread: [
					1.75,
					.35,
					1.45
				]
			},
			{
				bone: tailTorchGroup,
				pos: [
					.22,
					-.85,
					-2.05
				],
				spread: [
					.65,
					.75,
					1.05
				]
			}
		];
		for (let i = 0; i < SMOKE_COUNT; i++) {
			const src = smokeSources[i % smokeSources.length];
			const h1 = (Math.sin(i * 127.1 + 3.1) * 43758.5453 % 1 + 1) % 1;
			const h2 = (Math.sin(i * 269.5 + 1.7) * 43758.5453 % 1 + 1) % 1;
			const h3 = (Math.sin(i * 419.2 + 5.3) * 43758.5453 % 1 + 1) % 1;
			const h4 = (Math.sin(i * 631.7 + 2.9) * 43758.5453 % 1 + 1) % 1;
			smokeOrigins[i * 3 + 0] = src.pos[0] + (h1 - .5) * 2 * src.spread[0];
			smokeOrigins[i * 3 + 1] = src.pos[1] + (h2 - .5) * 2 * src.spread[1];
			smokeOrigins[i * 3 + 2] = src.pos[2] + (h3 - .5) * 2 * src.spread[2];
			smokeMeta[i * 4 + 0] = i / SMOKE_COUNT;
			smokeMeta[i * 4 + 1] = 1.6 + h4 * 1.1;
			smokeMeta[i * 4 + 2] = .88 + h2 * .78;
			smokeMeta[i * 4 + 3] = getBoneIndex(src.bone);
			smokeDrift[i * 3 + 0] = 1.35 + h1 * 1.45;
			smokeDrift[i * 3 + 1] = (h3 - .5) * 1.25;
			smokeDrift[i * 3 + 2] = (h4 - .5) * 1.6;
		}
		smokeGeo.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(smokeOrigins, 3));
		smokeGeo.setAttribute("aMeta", new THREE.InstancedBufferAttribute(smokeMeta, 4));
		smokeGeo.setAttribute("aDrift", new THREE.InstancedBufferAttribute(smokeDrift, 3));
		smokeGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 22);
		smokeGeo.instanceCount = SMOKE_COUNT;
		const smokeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uPTime: sharedUniforms.uPTime,
				uPLoopDur: sharedUniforms.uPLoopDur,
				uPIsLoop: sharedUniforms.uPIsLoop,
				uPSlip: sharedUniforms.uPSlip,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uSmokeIntensity: sharedUniforms.uSmokeIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uDeathCool: sharedUniforms.uDeathCool,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aMeta;
      attribute vec3 aDrift;
      uniform mat4 uBoneMatrices[24];
      uniform float uVfxTime, uPSlip, uSmokeIntensity, uDeathCool;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aMeta.x;
        float period = max(1.4, aMeta.y);
        float age = fract(aMeta.x + uVfxTime / period);
        vAge = age;

        mat4 bMat = uBoneMatrices[int(aMeta.w + 0.5)];
        vec3 spawn = (bMat * vec4(aOrigin, 1.0)).xyz;
        float t = age * period;
        float riseSpeed = aDrift.x * (1.0 - 0.30 * uDeathCool);
        float curlX = sin(t * 2.1 + aMeta.x * 18.0) * 0.42 * age + aDrift.y * age;
        float curlZ = cos(t * 1.8 + aMeta.x * 13.0) * 0.38 * age - uPSlip * 3.1 * age;
        vec3 worldPos = spawn + vec3(curlX, riseSpeed * age * 1.65, curlZ);

        float sz = aMeta.z * mix(0.42, 1.85 + 0.55 * uDeathCool, pow(max(0.0001, age), 0.72));
        sz *= step(0.01, uSmokeIntensity);
        float rot = aDrift.z * age + aMeta.x * 6.2831;
        float cr = cos(rot), sr = sin(rot);
        vec2 quad = mat2(cr, -sr, sr, cr) * position.xy * sz;

        vec4 mvCenter = modelViewMatrix * vec4(worldPos, 1.0);
        mvCenter.xy += quad;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform float uSmokeIntensity, uLifeGlow, uDeathCool;
      uniform vec3 uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        if (uSmokeIntensity < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float n1 = fbm2(vUv * 3.2 + vec2(vSeed * 9.7, -vAge * 1.8));
        float n2 = fbm2(vUv * 6.5 - vec2(vAge * 1.2, vSeed * 5.3));
        float puff = (1.0 - r * 1.02) + (n1 - 0.46) * 0.62 + (n2 - 0.48) * 0.24;
        float mask = smoothstep(0.06, 0.36, puff) * smoothstep(1.0, 0.74, r);
        float fadeIn = smoothstep(0.0, 0.14, vAge);
        float fadeOut = smoothstep(1.0, 0.32, vAge);
        float alpha = mask * fadeIn * fadeOut * (0.34 + 0.18 * uDeathCool) * min(1.5, uSmokeIntensity);
        if (alpha < 0.012) discard;

        // Painterly dark-plum volcanic soot with fiery amber/crimson under-lit base!
        vec3 darkPlum = mix(uInkColor * 1.15, vec3(0.14, 0.10, 0.18), 0.58);
        vec3 midAsh = mix(darkPlum, vec3(0.28, 0.21, 0.28), smoothstep(0.22, 0.72, n1 + p.y * 0.25));
        float underLit = smoothstep(0.35, -0.65, p.y) * smoothstep(0.68, 0.04, vAge) * clamp(uLifeGlow, 0.12, 1.4);
        vec3 fireGlow = mix(uOuterColor, uMidColor, smoothstep(0.45, 0.0, vAge) * 0.65);
        vec3 col = mix(midAsh, fireGlow * 1.12, underLit * (0.72 - 0.32 * uDeathCool));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			blending: THREE.NormalBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const smokeMesh = new THREE.Mesh(smokeGeo, smokeMat);
		smokeMesh.name = "DragonVolcanicSmoke";
		smokeMesh.frustumCulled = false;
		smokeMesh.userData.objectEffect = true;
		smokeMesh.renderOrder = 2;
		root.add(smokeMesh);
		const groundEffectsMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uWingSlam: sharedUniforms.uWingSlam,
				uDownwashPhase: sharedUniforms.uDownwashPhase,
				uDownwashGain: sharedUniforms.uDownwashGain,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow
			},
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uWingSlam, uDownwashPhase, uDownwashGain, uGlowIntensity, uLifeGlow;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // 1) Scorched Volcanic Ground Contact Pool & Swirling Ember Hearth (radius mapped to inner 11.6/13.2 = 0.879)
        float rPool = r / 0.879;
        vec3 poolCol = vec3(0.0);
        float poolAlpha = 0.0;
        if (rPool < 1.0) {
          vec2 pp = p / 0.879;
          float n1 = fbm2(pp * 3.4 + vec2(uVfxTime * 0.18, -uVfxTime * 0.24));
          float n2 = fbm2(pp * 6.8 - vec2(uVfxTime * 0.32, uVfxTime * 0.22));
          float shadow = exp(-rPool * rPool * 3.8) * 0.54;
          float hearthRing = exp(-rPool * rPool * 2.6) * smoothstep(0.32, 0.78, n1 * 0.65 + n2 * 0.35);
          float glowBoost = (0.34 + 0.24 * uWingSlam) * (0.55 + 0.45 * min(1.5, uGlowIntensity)) * clamp(uLifeGlow, 0.08, 1.5);
          float edgeZero = smoothstep(1.0, 0.66, rPool);
          vec3 darkScorch = mix(uInkColor * 0.72, vec3(0.06, 0.05, 0.09), 0.5);
          vec3 warmBounce = mix(uOuterColor * 0.85, uMidColor, smoothstep(0.25, 0.78, n2));
          poolCol = mix(darkScorch, warmBounce * 1.15, clamp(hearthRing * glowBoost * 1.85, 0.0, 1.0));
          poolAlpha = clamp(shadow + hearthRing * glowBoost * 0.68, 0.0, 0.78) * edgeZero;
        }

        // 2) Additive Wingbeat Downwash Heat Shock-Rings composited mathematically identically via premultiplied alpha!
        vec3 addRgb = vec3(0.0);
        if (uDownwashGain > 0.015) {
          float ang = atan(p.y, p.x);
          float ph1 = fract(uDownwashPhase);
          float ph2 = fract(uDownwashPhase + 0.52);
          float rad1 = mix(0.22, 0.94, pow(max(0.0001, ph1), 0.72));
          float rad2 = mix(0.20, 0.90, pow(max(0.0001, ph2), 0.78));
          float streaks = fbm2(vec2(ang * 5.0 + uVfxTime * 0.45, r * 7.5 - uVfxTime * 2.8));
          float jagged = (streaks - 0.48) * 0.14;
          float ring1 = exp(-pow((r - rad1 + jagged) * 14.5, 2.0)) * sin(ph1 * 3.14159265) * (1.0 - ph1 * 0.55);
          float ring2 = exp(-pow((r - rad2 - jagged * 0.8) * 11.5, 2.0)) * sin(ph2 * 3.14159265) * (1.0 - ph2 * 0.60) * 0.58;
          float radialEdge = smoothstep(1.0, 0.80, r);
          float band = (ring1 + ring2) * (0.52 + 0.68 * streaks) * radialEdge;
          float ringAlpha = band * uDownwashGain * (0.45 + 0.35 * min(1.5, uGlowIntensity)) * clamp(uLifeGlow, 0.0, 1.4);
          if (ringAlpha > 0.008) {
            vec3 rCol = mix(uOuterColor, uMidColor, smoothstep(0.15, 0.65, band));
            rCol = mix(rCol, uCoreColor * 1.25, smoothstep(0.55, 1.0, ring1) * 0.65);
            addRgb = rCol * ringAlpha;
          }
        }

        if (poolAlpha < 0.008 && dot(addRgb, vec3(1.0)) < 0.008) discard;
        // Premultiplied output: GPU computes 1.0 * (poolCol * poolAlpha + addRgb) + (1 - poolAlpha) * bg
        gl_FragColor = vec4(poolCol * poolAlpha + addRgb, poolAlpha);
      }
    `,
			transparent: true,
			blending: THREE.CustomBlending,
			blendSrc: THREE.OneFactor,
			blendDst: THREE.OneMinusSrcAlphaFactor,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const groundEffectsGeo = trackGeo(createOctagonalDiscGeo(13.2, true));
		const groundEffectsMesh = new THREE.Mesh(groundEffectsGeo, groundEffectsMat);
		groundEffectsMesh.name = "VolcanicGroundEffects";
		groundEffectsMesh.position.set(0, -2.66, .12);
		groundEffectsMesh.userData.objectEffect = true;
		groundEffectsMesh.renderOrder = 1;
		root.add(groundEffectsMesh);
		const EMBER_COUNT = 96;
		const emberShapePos = new Float32Array([
			0,
			1.25,
			0,
			-.28,
			.15,
			0,
			.28,
			.15,
			0,
			0,
			-1.1,
			0,
			0,
			1.25,
			0,
			0,
			.15,
			-.28,
			0,
			.15,
			.28,
			0,
			-1.1,
			0
		]);
		const emberShapeUv = new Float32Array([
			.5,
			1,
			0,
			.55,
			1,
			.55,
			.5,
			0,
			.5,
			1,
			0,
			.55,
			1,
			.55,
			.5,
			0
		]);
		const emberShapeIdx = [
			0,
			1,
			2,
			1,
			3,
			2,
			4,
			5,
			6,
			5,
			7,
			6
		];
		const emberGeo = trackGeo(new THREE.InstancedBufferGeometry());
		emberGeo.setAttribute("position", new THREE.Float32BufferAttribute(emberShapePos, 3));
		emberGeo.setAttribute("uv", new THREE.Float32BufferAttribute(emberShapeUv, 2));
		emberGeo.setIndex(emberShapeIdx);
		const detRand = (seed) => {
			const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
			return x - Math.floor(x);
		};
		const emberOriginArr = /* @__PURE__ */ new Float32Array(288);
		const emberParamsArr = /* @__PURE__ */ new Float32Array(384);
		const emberSpinArr = /* @__PURE__ */ new Float32Array(288);
		for (let i = 0; i < EMBER_COUNT; i++) {
			const r0 = detRand(i * 11 + 1);
			const r1 = detRand(i * 11 + 2);
			const r2 = detRand(i * 11 + 3);
			const r3 = detRand(i * 11 + 4);
			const r4 = detRand(i * 11 + 5);
			const r5 = detRand(i * 11 + 6);
			const r6 = detRand(i * 11 + 7);
			const r7 = detRand(i * 11 + 8);
			const r8 = detRand(i * 11 + 9);
			const zone = i % 5;
			let ox, oy, oz;
			if (zone === 0 || zone === 1) {
				ox = (zone === 0 ? 1 : -1) * (1.8 + r0 * 4.4);
				oy = .9 + r1 * 4.2;
				oz = -1.2 + r2 * 1.8;
			} else if (zone === 2) {
				ox = (r0 - .5) * 2.2;
				oy = -.8 + r1 * 1.9;
				oz = -2.2 - r2 * 4.2;
			} else if (zone === 3) {
				ox = (r0 - .5) * 2.6;
				oy = .8 + r1 * 2.4;
				oz = 0 + r2 * 2.4;
			} else {
				const ang = r0 * Math.PI * 2;
				const rad = .8 + r1 * 3.8;
				ox = Math.cos(ang) * rad;
				oy = -2.4 + r2 * 1.4;
				oz = Math.sin(ang) * rad;
			}
			emberOriginArr[i * 3 + 0] = ox;
			emberOriginArr[i * 3 + 1] = oy;
			emberOriginArr[i * 3 + 2] = oz;
			emberParamsArr[i * 4 + 0] = i / EMBER_COUNT;
			emberParamsArr[i * 4 + 1] = 1.1 + r3 * 1.4;
			emberParamsArr[i * 4 + 2] = .08 + r4 * .13;
			emberParamsArr[i * 4 + 3] = 1.8 + r5 * 2.6;
			emberSpinArr[i * 3 + 0] = (r6 - .5) * 1.8;
			emberSpinArr[i * 3 + 1] = .8 + r7 * 2.2;
			emberSpinArr[i * 3 + 2] = r8 * Math.PI * 2;
		}
		emberGeo.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(emberOriginArr, 3));
		emberGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(emberParamsArr, 4));
		emberGeo.setAttribute("aSpin", new THREE.InstancedBufferAttribute(emberSpinArr, 3));
		emberGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 22);
		emberGeo.instanceCount = EMBER_COUNT;
		const emberMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uPTime: sharedUniforms.uPTime,
				uPSlip: sharedUniforms.uPSlip,
				uPEscale: sharedUniforms.uPEscale,
				uPLoopDur: sharedUniforms.uPLoopDur,
				uPIsLoop: sharedUniforms.uPIsLoop,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uWingSlam: sharedUniforms.uWingSlam
			},
			vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      attribute vec3 aSpin;
      uniform float uVfxTime, uPSlip, uPEscale, uWingSlam;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aParams.x;
        float period = max(1.0, aParams.y);
        float age = fract(aParams.x + uVfxTime / period);
        vAge = age;

        float swirlFreq = aSpin.y;
        float swirlPh = age * period * swirlFreq + aSpin.z;
        float rise = aParams.w * (1.0 + 0.35 * uWingSlam);
        vec3 pos = vec3(
          aOrigin.x + sin(swirlPh) * 0.72 * age + aSpin.x * age * 0.65,
          aOrigin.y + rise * age,
          aOrigin.z + cos(swirlPh * 0.85) * 0.62 * age - uPSlip * 4.4 * age
        );
        // Analytical velocity vector to orient and stretch spark needle along flight direction!
        vec3 vel = vec3(
          cos(swirlPh) * 0.72 * swirlFreq * age + aSpin.x * 0.65,
          rise,
          -sin(swirlPh * 0.85) * 0.52 * swirlFreq * age - uPSlip * 4.4
        );
        vec3 upDir = normalize(vel + vec3(0.0, 0.001, 0.0));
        vec3 refVec = abs(upDir.y) > 0.94 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vec3 rightDir = normalize(cross(refVec, upDir));
        vec3 fwdDir = cross(upDir, rightDir);

        float pulse = 0.78 + 0.35 * sin(uVfxTime * 11.0 + aParams.x * 37.0);
        float lifeEnv = sin(age * 3.14159265);
        float baseS = aParams.z * lifeEnv * pulse * uPEscale;
        float speedStretch = clamp(length(vel) * 0.55, 1.0, 3.6);
        vec3 localScaled = vec3(position.x * baseS * 0.78, position.y * baseS * speedStretch, position.z * baseS * 0.78);
        vec3 worldV = pos + rightDir * localScaled.x + upDir * localScaled.y + fwdDir * localScaled.z;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(worldV, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      uniform float uLifeGlow;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        float hotHead = smoothstep(0.18, 0.92, vUv.y);
        float ageCool = smoothstep(0.95, 0.12, vAge);
        vec3 col = mix(uOuterColor, uMidColor, hotHead * 0.72 + ageCool * 0.28);
        col = mix(col, uCoreColor * 1.48, pow(max(0.0001, hotHead), 1.8) * ageCool);
        float alpha = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.86, vAge) * clamp(uLifeGlow, 0.12, 1.7);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
			transparent: true,
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const emberMesh = trackInst(new THREE.Mesh(emberGeo, emberMat));
		emberMesh.name = "DragonLuminousEmberStreaks";
		emberMesh.frustumCulled = false;
		emberMesh.userData.objectEffect = true;
		emberMesh.renderOrder = 4;
		root.add(emberMesh);
		const CINDER_COUNT = 40;
		const cinderPos = new Float32Array([
			0,
			0,
			0,
			1.22,
			.22,
			0,
			.28,
			.64,
			0,
			-.96,
			.34,
			0,
			-.54,
			-.46,
			0,
			.42,
			-.52,
			0
		]);
		const cinderUv = new Float32Array([
			.5,
			.5,
			1,
			.62,
			.62,
			.92,
			.04,
			.72,
			.22,
			.14,
			.72,
			.1
		]);
		const cinderIdx = [
			0,
			1,
			2,
			0,
			2,
			3,
			0,
			3,
			4,
			0,
			4,
			5,
			0,
			5,
			1
		];
		const cinderGeo = trackGeo(new THREE.InstancedBufferGeometry());
		cinderGeo.setAttribute("position", new THREE.Float32BufferAttribute(cinderPos, 3));
		cinderGeo.setAttribute("uv", new THREE.Float32BufferAttribute(cinderUv, 2));
		cinderGeo.setIndex(cinderIdx);
		const cinderOriginArr = /* @__PURE__ */ new Float32Array(120);
		const cinderParamsArr = /* @__PURE__ */ new Float32Array(160);
		const cinderSpinArr = /* @__PURE__ */ new Float32Array(120);
		for (let i = 0; i < CINDER_COUNT; i++) {
			const c0 = detRand(2e3 + i * 13 + 1);
			const c1 = detRand(2e3 + i * 13 + 2);
			const c2 = detRand(2e3 + i * 13 + 3);
			const c3 = detRand(2e3 + i * 13 + 4);
			const c4 = detRand(2e3 + i * 13 + 5);
			const c5 = detRand(2e3 + i * 13 + 6);
			const c6 = detRand(2e3 + i * 13 + 7);
			const c7 = detRand(2e3 + i * 13 + 8);
			const c8 = detRand(2e3 + i * 13 + 9);
			const ang = c0 * Math.PI * 2;
			const rad = 1.4 + c1 * 4.4;
			cinderOriginArr[i * 3 + 0] = Math.cos(ang) * rad;
			cinderOriginArr[i * 3 + 1] = -1.6 + c2 * 4.8;
			cinderOriginArr[i * 3 + 2] = Math.sin(ang) * rad - .5;
			cinderParamsArr[i * 4 + 0] = i / CINDER_COUNT;
			cinderParamsArr[i * 4 + 1] = 1.8 + c3 * 1.4;
			cinderParamsArr[i * 4 + 2] = .075 + c4 * .095;
			cinderParamsArr[i * 4 + 3] = 1 + c5 * 1.6;
			cinderSpinArr[i * 3 + 0] = (c6 - .5) * 5.2;
			cinderSpinArr[i * 3 + 1] = (c7 - .5) * 5.2;
			cinderSpinArr[i * 3 + 2] = (c8 - .5) * 5.2;
		}
		cinderGeo.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(cinderOriginArr, 3));
		cinderGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(cinderParamsArr, 4));
		cinderGeo.setAttribute("aSpin", new THREE.InstancedBufferAttribute(cinderSpinArr, 3));
		cinderGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 22);
		cinderGeo.instanceCount = CINDER_COUNT;
		const cinderMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uPTime: sharedUniforms.uPTime,
				uPSlip: sharedUniforms.uPSlip,
				uPEscale: sharedUniforms.uPEscale,
				uPLoopDur: sharedUniforms.uPLoopDur,
				uPIsLoop: sharedUniforms.uPIsLoop,
				uLifeGlow: sharedUniforms.uLifeGlow
			},
			vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      attribute vec3 aSpin;
      uniform float uVfxTime, uPSlip, uPEscale;
      varying vec2 vUv;
      varying float vAge;
      ${GLSL_EULER_ROT}
      void main() {
        vUv = uv;
        float period = max(1.5, aParams.y);
        float age = fract(aParams.x + uVfxTime / period);
        vAge = age;

        float swirl = age * period * 1.35 + aParams.x * 16.0;
        vec3 pos = vec3(
          aOrigin.x + sin(swirl) * 0.95 * age,
          aOrigin.y + aParams.w * age,
          aOrigin.z + cos(swirl) * 0.85 * age - uPSlip * 3.8 * age
        );
        float s = aParams.z * sin(age * 3.14159265) * uPEscale;
        vec3 v = (eulerXYZ(aSpin * age * period) * (position * s)) + pos;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(v, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor, uOuterColor, uMidColor;
      uniform float uLifeGlow;
      varying vec2 vUv;
      varying float vAge;
      void main() {
        // Organic directional smoldering cinder: one glowing ember tip tapering into charred dark volcanic flake!
        float tipBurn = smoothstep(0.28, 0.95, vUv.x * 0.75 + vUv.y * 0.35) * smoothstep(1.0, 0.10, vAge) * clamp(uLifeGlow, 0.12, 1.4);
        vec3 charCol = mix(uInkColor * 1.15, vec3(0.20, 0.16, 0.24), 0.52);
        vec3 emberTip = mix(uOuterColor * 1.25, uMidColor * 1.35, smoothstep(0.55, 0.96, vUv.x));
        vec3 col = mix(charCol, emberTip, tipBurn);
        float alpha = smoothstep(1.0, 0.58, vAge) * 0.88;
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const cinderMesh = trackInst(new THREE.Mesh(cinderGeo, cinderMat));
		cinderMesh.name = "DragonBurningCinders";
		cinderMesh.frustumCulled = false;
		cinderMesh.userData.objectEffect = true;
		cinderMesh.renderOrder = 3;
		root.add(cinderMesh);
		const fireballSocket = new THREE.Object3D();
		fireballSocket.name = "Socket_FireballSpawn";
		fireballSocket.position.set(0, -.18, .9);
		headGroup.add(fireballSocket);
		const deathImpactGroup = new THREE.Group();
		deathImpactGroup.name = "DeathGroundImpactVFX";
		deathImpactGroup.position.set(0, -2.65, .2);
		deathImpactGroup.visible = false;
		root.add(deathImpactGroup);
		const deathCraterMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uDeathImpact: sharedUniforms.uDeathImpact,
				uDeathCool: sharedUniforms.uDeathCool,
				uDeathFade: sharedUniforms.uDeathFade
			},
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uDeathImpact, uDeathCool, uDeathFade;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);

        // Jagged radial earthquake/lava fissure branches + broken basalt crust rings
        float warp = fbm(p * 3.8 + vec2(1.4, -2.1));
        float radialSpokes = abs(sin(ang * 5.0 + warp * 3.6)) * abs(sin(ang * 3.0 - warp * 2.4 + 0.9));
        float crackLine = 1.0 - smoothstep(0.015, 0.145, radialSpokes);
        float subCrack = 1.0 - smoothstep(0.02, 0.11, abs(fbm2(p * 7.5 + warp * 1.4) - 0.5));
        float impactReach = smoothstep(0.0, 0.25, uDeathImpact);
        float maxRad = mix(0.28, 0.94, impactReach);
        float radMask = smoothstep(maxRad, maxRad * 0.22, r);

        float scorch = smoothstep(maxRad * 1.05, 0.12, r) * (0.62 + 0.38 * warp);
        float lavaMask = clamp((crackLine * 0.95 + subCrack * 0.55 + exp(-r * r * 6.5) * 0.72) * radMask, 0.0, 1.0);

        float cool = clamp(uDeathCool, 0.0, 1.0);
        float heat = mix(1.48, 0.34, cool) * (0.90 + 0.12 * sin(uVfxTime * 3.5 + warp * 6.0));
        // Narrow cracks as lava cools into dark charred volcanic crust with smoldering ember filaments!
        float cooledLava = smoothstep(mix(0.10, 0.42, cool), mix(0.56, 0.86, cool), lavaMask);

        vec3 scorchCol = mix(uInkColor * 0.85, vec3(0.10, 0.08, 0.13), 0.55);
        vec3 cooledChar = mix(scorchCol, uOuterColor * 0.55, 0.48);
        vec3 lavaCol = mix(cooledChar, uOuterColor * 1.08, smoothstep(0.15, 0.58, lavaMask * heat));
        lavaCol = mix(lavaCol, uMidColor * 1.28, smoothstep(0.42, 0.82, lavaMask * heat));
        lavaCol = mix(lavaCol, uCoreColor * 1.55, smoothstep(0.70, 1.08, lavaMask * heat) * (1.0 - cool * 0.72));

        vec3 col = mix(scorchCol, lavaCol, cooledLava);
        float alpha = clamp(scorch * 0.76 + cooledLava * 0.90, 0.0, 0.94) * smoothstep(1.0, 0.82, r) * smoothstep(0.01, 0.12, uDeathImpact) * clamp(uDeathFade, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const deathCraterGeo = trackGeo(createOctagonalDiscGeo(11.4, true));
		const deathCraterMesh = new THREE.Mesh(deathCraterGeo, deathCraterMat);
		deathCraterMesh.position.y = .02;
		deathCraterMesh.userData.objectEffect = true;
		deathCraterMesh.renderOrder = 2;
		deathImpactGroup.add(deathCraterMesh);
		const deathShockGeo = trackGeo(new THREE.CylinderGeometry(.95, 1.62, 1.18, 32, 3, true));
		deathShockGeo.translate(0, .52, 0);
		const deathShockMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uDeathImpact: sharedUniforms.uDeathImpact,
				uDeathFade: sharedUniforms.uDeathFade
			},
			vertexShader: `
      uniform float uDeathImpact;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        float wave = clamp(uDeathImpact * 1.45, 0.0, 1.0);
        vWave = wave;
        float ang = uv.x * 6.2831853;
        float billow = 1.0 + 0.16 * sin(ang * 7.0 + 1.2) + 0.11 * cos(ang * 13.0 - 0.6);
        float rad = mix(1.05, 5.45, pow(max(0.0001, wave), 0.58)) * (1.0 + (billow - 1.0) * 0.55 * uv.y);
        float h = mix(1.38, 0.64, wave) * billow;
        vec3 p = vec3(position.x * rad, position.y * h, position.z * rad);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uDeathImpact, uDeathFade;
      uniform vec3 uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      varying float vWave;
      ${GLSL_NOISE}
      void main() {
        float n1 = fbm(vec2(vUv.x * 10.0, vUv.y * 3.8 - uVfxTime * 1.4));
        float n2 = fbm2(vec2(vUv.x * 22.0 + 3.1, vUv.y * 6.5 - uVfxTime * 2.2));
        float cloud = n1 * 0.65 + n2 * 0.35;
        float raggedTop = smoothstep(0.95, 0.24, vUv.y + (0.52 - cloud) * 0.62);
        float baseSoft = smoothstep(0.0, 0.20, vUv.y);
        float life = smoothstep(0.0, 0.08, vWave) * smoothstep(1.0, 0.24, vWave);
        float alpha = raggedTop * baseSoft * life * smoothstep(0.24, 0.72, cloud) * 0.82 * clamp(uDeathFade, 0.0, 1.0);
        if (alpha < 0.015) discard;
        // Billowing dark-plum painterly volcanic ash cloud with burning lava underglow!
        vec3 ashDark = mix(uInkColor * 1.15, vec3(0.16, 0.12, 0.20), 0.55);
        vec3 ashMid = mix(ashDark, vec3(0.32, 0.25, 0.34), smoothstep(0.35, 0.80, n1));
        float underFire = smoothstep(0.56, 0.04, vUv.y) * (1.0 - vWave * 0.52) * (0.55 + 0.45 * n2);
        vec3 col = mix(ashMid, mix(uOuterColor, uMidColor, 0.42) * 1.18, underFire * 0.76);
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const deathShockRingMesh = new THREE.Mesh(deathShockGeo, deathShockMat);
		deathShockRingMesh.userData.objectEffect = true;
		deathShockRingMesh.renderOrder = 4;
		deathImpactGroup.add(deathShockRingMesh);
		const DEBRIS_COUNT = 36;
		const debrisBaseGeo = new THREE.DodecahedronGeometry(.19, 0);
		const dPos = debrisBaseGeo.attributes.position;
		for (let i = 0; i < dPos.count; i++) {
			const vx = dPos.getX(i), vy = dPos.getY(i), vz = dPos.getZ(i);
			const crag = .72 + detRand(Math.round(vx * 53) * 17 + Math.round(vy * 37) * 31 + Math.round(vz * 41) * 13) * .62;
			dPos.setXYZ(i, vx * 1.38 * crag, vy * .68 * crag, vz * 1.08 * crag);
		}
		debrisBaseGeo.computeVertexNormals();
		const debrisGeo = trackGeo(new THREE.InstancedBufferGeometry());
		debrisGeo.index = debrisBaseGeo.index;
		debrisGeo.attributes.position = debrisBaseGeo.attributes.position;
		debrisGeo.attributes.normal = debrisBaseGeo.attributes.normal;
		debrisBaseGeo.dispose();
		const debrisVelArr = /* @__PURE__ */ new Float32Array(144);
		const debrisSpinArr = /* @__PURE__ */ new Float32Array(144);
		for (let i = 0; i < DEBRIS_COUNT; i++) {
			const ang = i / DEBRIS_COUNT * Math.PI * 2 + (i * 37 % 11 - 5) * .06;
			const spd = 2.6 + i * 53 % 100 / 100 * 4.4;
			const up = 4.2 + i * 29 % 100 / 100 * 4.8;
			debrisVelArr[i * 4 + 0] = Math.cos(ang) * spd;
			debrisVelArr[i * 4 + 1] = up;
			debrisVelArr[i * 4 + 2] = Math.sin(ang) * spd;
			debrisVelArr[i * 4 + 3] = .55 + i * 71 % 100 / 100 * 1.15;
			debrisSpinArr[i * 4 + 0] = (i * 19 % 10 - 5) * 1.8;
			debrisSpinArr[i * 4 + 1] = (i * 43 % 10 - 5) * 1.8;
			debrisSpinArr[i * 4 + 2] = (i * 67 % 10 - 5) * 1.8;
			debrisSpinArr[i * 4 + 3] = i % 7 / 7;
		}
		debrisGeo.setAttribute("aVel", new THREE.InstancedBufferAttribute(debrisVelArr, 4));
		debrisGeo.setAttribute("aSpin", new THREE.InstancedBufferAttribute(debrisSpinArr, 4));
		debrisGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 12);
		debrisGeo.instanceCount = DEBRIS_COUNT;
		const deathDebrisMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uArmorColor: sharedUniforms.uArmorColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uInkColor: sharedUniforms.uInkColor,
				uDeathImpact: sharedUniforms.uDeathImpact,
				uDeathCool: sharedUniforms.uDeathCool,
				uDeathFade: sharedUniforms.uDeathFade
			},
			vertexShader: `
      attribute vec4 aVel;
      attribute vec4 aSpin;
      uniform float uDeathImpact, uDeathFade;
      varying vec3 vNormalV;
      varying float vHeat;
      ${GLSL_EULER_ROT}
      void main() {
        float t = uDeathImpact * 1.85;
        float g = 14.5;
        float y = aVel.y * t - 0.5 * g * t * t;
        // Ground bounce!
        float tLand = (2.0 * aVel.y) / g;
        float drag = 1.0;
        if (t > tLand) {
          float tb = t - tLand;
          float vy2 = aVel.y * 0.34;
          y = max(0.08, vy2 * tb - 0.5 * g * tb * tb);
          drag = 0.72;
        }
        vec3 origin = normalize(vec3(aVel.x, 0.0, aVel.z)) * (0.9 + aSpin.w * 0.8);
        vec3 pos = origin + vec3(aVel.x * t * drag, max(0.08, y), aVel.z * t * drag);
        float fade = smoothstep(0.0, 0.04, uDeathImpact) * smoothstep(1.0, 0.80, uDeathImpact);
        float sc = aVel.w * fade * clamp(uDeathFade, 0.0, 1.0);
        mat3 rotM = eulerXYZ(aSpin.xyz * min(t, tLand + 0.35));
        vec3 localP = rotM * (position * sc);
        vNormalV = normalize(normalMatrix * (rotM * normal));
        vHeat = (1.0 - smoothstep(0.0, 0.85, uDeathImpact)) * (0.55 + 0.45 * aSpin.w);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + localP, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uArmorColor, uOuterColor, uMidColor, uInkColor;
      uniform float uDeathCool;
      varying vec3 vNormalV;
      varying float vHeat;
      void main() {
        vec3 n = normalize(vNormalV);
        float ndl = dot(n, normalize(vec3(0.4, 0.8, 0.45)));
        vec3 stone = mix(uInkColor * 1.1, uArmorColor * 1.35 + vec3(0.08, 0.10, 0.16), smoothstep(-0.2, 0.7, ndl));
        float underGlow = max(0.0, -n.y) * vHeat * (1.0 - uDeathCool * 0.55);
        stone += mix(uOuterColor, uMidColor, 0.4) * underGlow * 1.45;
        gl_FragColor = vec4(stone, 1.0);
      }
    `
		}));
		const deathDebrisMesh = trackInst(new THREE.Mesh(debrisGeo, deathDebrisMat));
		deathDebrisMesh.frustumCulled = false;
		deathDebrisMesh.userData.objectEffect = true;
		deathDebrisMesh.renderOrder = 3;
		deathImpactGroup.add(deathDebrisMesh);
		const roarGroundGroup = new THREE.Group();
		roarGroundGroup.name = "GroundRoarArenaVFX";
		roarGroundGroup.position.set(0, -2.67, .25);
		roarGroundGroup.visible = false;
		root.add(roarGroundGroup);
		const roarMouthGroup = new THREE.Group();
		roarMouthGroup.name = "GroundRoarMouthVFX";
		roarMouthGroup.position.set(0, -.34, .96);
		roarMouthGroup.visible = false;
		headGroup.add(roarMouthGroup);
		const roarBaseUniforms = {
			uVfxTime: sharedUniforms.uVfxTime,
			uNoiseTex: sharedUniforms.uNoiseTex,
			uCoreColor: sharedUniforms.uCoreColor,
			uMidColor: sharedUniforms.uMidColor,
			uOuterColor: sharedUniforms.uOuterColor,
			uInkColor: sharedUniforms.uInkColor,
			uArmorColor: sharedUniforms.uArmorColor,
			uTurbulence: sharedUniforms.uTurbulence,
			uGlowIntensity: sharedUniforms.uGlowIntensity,
			uSmokeIntensity: sharedUniforms.uSmokeIntensity,
			uRoarTime: sharedUniforms.uRoarTime,
			uRoarActive: sharedUniforms.uRoarActive,
			uRoarCharge: sharedUniforms.uRoarCharge,
			uRoarBlast: sharedUniforms.uRoarBlast,
			uRoarStomp: sharedUniforms.uRoarStomp,
			uRoarOrigin: sharedUniforms.uRoarOrigin
		};
		const inhaleShellGeo = trackGeo(new THREE.SphereGeometry(1, 28, 18));
		const inhaleShellMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vFresnel;
      varying float vFade;
      varying float vWorldY;
      void main() {
        vUv = uv;
        float u = clamp((uRoarTime - 0.14) / 0.80, 0.0, 1.0);
        float alive = step(0.14, uRoarTime) * step(uRoarTime, 0.96) * step(0.005, uRoarActive);
        float rad = mix(6.8, 0.45, pow(max(0.0001, u), 1.65));
        vFade = smoothstep(0.0, 0.24, u) * smoothstep(1.0, 0.84, u) * alive * uRoarActive;
        vec3 wp = position * rad + uRoarOrigin;
        vWorldY = wp.y;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFresnel = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform float uRoarTime;
      varying vec2 vUv;
      varying float vFresnel;
      varying float vFade;
      varying float vWorldY;
      ${GLSL_NOISE}
      void main() {
        if (vFade < 0.01) discard;
        // Full 360° unbroken spherical inhale compression dome around the dragon's open mouth!
        float rim = pow(clamp(vFresnel, 0.0, 1.0), 4.2);
        float wisp = fbm2(vec2(vUv.x * 16.0, vUv.y * 8.0 + uRoarTime * 5.2));
        float streak = smoothstep(0.28, 0.76, wisp);
        float alpha = rim * (0.20 + 0.80 * streak) * vFade * 0.36;
        if (alpha < 0.01) discard;
        vec3 col = mix(vec3(0.03, 0.04, 0.06), vec3(0.95, 0.98, 1.0), smoothstep(0.32, 0.72, wisp + rim * 0.25));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const inhaleShellMesh = new THREE.Mesh(inhaleShellGeo, inhaleShellMat);
		inhaleShellMesh.name = "RoarInhalePressureShell";
		inhaleShellMesh.frustumCulled = false;
		inhaleShellMesh.userData.objectEffect = true;
		inhaleShellMesh.renderOrder = 6;
		roarGroundGroup.add(inhaleShellMesh);
		const INHALE_LINE_COUNT = 104;
		const lineQuad = new THREE.PlaneGeometry(.085, 3.8);
		const inhaleLinesGeo = trackGeo(new THREE.InstancedBufferGeometry());
		inhaleLinesGeo.index = lineQuad.index;
		inhaleLinesGeo.attributes.position = lineQuad.attributes.position;
		inhaleLinesGeo.attributes.uv = lineQuad.attributes.uv;
		const inhDirArr = /* @__PURE__ */ new Float32Array(416);
		for (let i = 0; i < INHALE_LINE_COUNT; i++) {
			const phi = Math.acos(1 - 2 * ((i + .5) / INHALE_LINE_COUNT));
			const theta = i * 2.399963 + detRand(i * 19 + 3) * .35;
			inhDirArr.set([
				Math.sin(phi) * Math.cos(theta),
				Math.cos(phi),
				Math.sin(phi) * Math.sin(theta),
				detRand(i * 31 + 7)
			], i * 4);
		}
		inhaleLinesGeo.setAttribute("aDir", new THREE.InstancedBufferAttribute(inhDirArr, 4));
		inhaleLinesGeo.instanceCount = INHALE_LINE_COUNT;
		const inhaleLinesMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aDir;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vVis;
      varying float vDark;
      void main() {
        vUv = uv;
        vDark = step(0.58, aDir.w);
        float tIn = (uRoarTime - 0.12) / 0.82;
        float localU = fract(tIn * 1.60 + aDir.w);
        float alive = step(0.12, uRoarTime) * step(uRoarTime, 0.96) * step(0.005, uRoarActive);
        float env = smoothstep(0.12, 0.28, uRoarTime) * (1.0 - smoothstep(0.84, 0.96, uRoarTime));
        float r = mix(9.2, 0.42, pow(max(0.0001, localU), 1.45));
        vec3 dirW = normalize(aDir.xyz);
        float stretch = mix(0.55, 1.25, localU) * step(0.01, env * alive);
        // TRUE 3D PERSPECTIVE-EXACT FULL-360° RADIAL RAY converging cleanly from ALL directions into uRoarOrigin!
        float distAlong = max(0.16, r + position.y * stretch);
        vec3 pW = uRoarOrigin + dirW * distAlong;
        vec4 mv = modelViewMatrix * vec4(pW, 1.0);
        vVis = sin(localU * 3.14159265) * env * alive * uRoarActive * smoothstep(2.8, 7.2, -mv.z);
        vec3 viewDir = normalize(-mv.xyz);
        vec3 dirV = normalize((modelViewMatrix * vec4(dirW, 0.0)).xyz + vec3(0.0, 1e-4, 0.0));
        vec3 sideV = normalize(cross(dirV, viewDir) + vec3(1e-4, 0.0, 0.0));
        mv.xyz += sideV * position.x * step(0.01, vVis);
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      varying vec2 vUv;
      varying float vVis;
      varying float vDark;
      void main() {
        if (vVis < 0.015) discard;
        float w = sin(vUv.x * 3.14159265);
        float l = sin(vUv.y * 3.14159265);
        float alpha = pow(w, 1.35) * pow(l, 0.78) * vVis * mix(0.58, 0.72, vDark);
        if (alpha < 0.015) discard;
        vec3 whiteCol = mix(vec3(0.84, 0.89, 0.96), vec3(1.0), smoothstep(0.42, 0.92, w));
        vec3 darkCol = mix(vec3(0.82, 0.86, 0.92), vec3(0.015, 0.02, 0.035), smoothstep(0.16, 0.56, w));
        vec3 col = mix(whiteCol, darkCol, vDark);
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const inhaleLinesMesh = trackInst(new THREE.Mesh(inhaleLinesGeo, inhaleLinesMat));
		inhaleLinesMesh.name = "RoarInhaleRadialLines";
		inhaleLinesMesh.frustumCulled = false;
		inhaleLinesMesh.userData.objectEffect = true;
		inhaleLinesMesh.renderOrder = 6;
		roarGroundGroup.add(inhaleLinesMesh);
		const sonicPulseQuad = new THREE.PlaneGeometry(2, 2);
		const sonicPulseGeo = trackGeo(new THREE.InstancedBufferGeometry());
		sonicPulseGeo.index = sonicPulseQuad.index;
		sonicPulseGeo.attributes.position = sonicPulseQuad.attributes.position;
		sonicPulseGeo.attributes.uv = sonicPulseQuad.attributes.uv;
		sonicPulseGeo.setAttribute("aPulse", new THREE.InstancedBufferAttribute(new Float32Array([
			.94,
			.68,
			16.5,
			0,
			1.16,
			.66,
			15.2,
			1.3,
			1.46,
			.66,
			15.8,
			2.6,
			1.84,
			.74,
			18.2,
			3.9,
			2.06,
			.7,
			16.4,
			5.2,
			2.38,
			.68,
			15.6,
			6.5,
			2.7,
			.66,
			14.8,
			7.8,
			2.96,
			.68,
			14,
			9.1
		]), 4));
		sonicPulseGeo.instanceCount = 8;
		const sonicPulseMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aPulse; // startT, dur, maxR, seed
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aPulse.w;
        float age = (uRoarTime - aPulse.x) / aPulse.y;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(0.85, aPulse.z, pow(max(0.0001, p), 0.56)) * alive;
        // Anchored directly at the dragon's real-time roaring mouth in 3D space!
        vec4 mvCenter = modelViewMatrix * vec4(uRoarOrigin, 1.0);
        mvCenter.xy += position.xy * rad;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform float uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uRoarActive < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0 || r < 0.62) discard;
        float ang = atan(p.y, p.x);
        // High-frequency radial wind-shred acoustic ripple breakup (crisp sonic distortion ring — NOT a flat chalk circle!)
        float radShear = fbm2(vec2(ang * 10.0 + vSeed, r * 14.0 - vAge * 10.0));
        float fineTooth = 0.5 + 0.5 * sin(ang * 28.0 + radShear * 7.0);
        // Triple-band acoustic wavefront: razor white outer shock (0.94) + tight pitch-black vacuum trough (0.87) + inner glassy air harmonic (0.77)!
        float outerWhite = exp(-pow((r - 0.945) / 0.022, 2.0));
        float midBlack = exp(-pow((r - 0.885) / 0.032, 2.0)) * (0.45 + 0.55 * fineTooth);
        float innerGlass = exp(-pow((r - 0.785) / 0.038, 2.0)) * 0.42 * (0.35 + 0.65 * radShear);
        float breakup = 0.42 + 0.58 * smoothstep(0.20, 0.78, radShear);
        float life = smoothstep(0.0, 0.07, vAge) * smoothstep(1.0, 0.16, vAge);
        float whiteAmt = (outerWhite * 0.82 + innerGlass) * breakup;
        float blackAmt = midBlack * 0.88 * breakup;
        float alpha = clamp(max(whiteAmt, blackAmt) * life * uRoarActive * 0.78, 0.0, 0.85);
        if (alpha < 0.014) discard;
        vec3 col = mix(vec3(0.015, 0.02, 0.035), vec3(0.96, 0.98, 1.0), clamp(whiteAmt / max(0.001, whiteAmt + blackAmt), 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const sonicPulseMesh = trackInst(new THREE.Mesh(sonicPulseGeo, sonicPulseMat));
		sonicPulseMesh.name = "RoarConcentricSonicPulseRings";
		sonicPulseMesh.frustumCulled = false;
		sonicPulseMesh.userData.objectEffect = true;
		sonicPulseMesh.renderOrder = 10;
		roarGroundGroup.add(sonicPulseMesh);
		const impactRingGeo = trackGeo(new THREE.PlaneGeometry(2, 2));
		const impactRingMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      uniform float uRoarTime, uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      void main() {
        vUv = uv;
        float a1 = (uRoarTime - 0.94) / 0.34;
        float a2 = (uRoarTime - 1.84) / 0.36;
        float use2 = step(0.0, a2) * step(a2, 1.0);
        float age = mix(a1, a2, use2);
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float sz = mix(0.85, 8.8, pow(max(0.0001, p), 0.45)) * alive;
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.45, 1.0);
        mvCenter.xy += position.xy * sz;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      varying vec2 vUv;
      varying float vAge;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0 || r < 0.52) discard;
        float ang = atan(p.y, p.x);
        float n = fbm2(vec2(ang * 12.0, r * 12.0 - vAge * 10.0));
        float outerWhite = exp(-pow((r - 0.93) / 0.028, 2.0));
        float innerBlack = exp(-pow((r - 0.85) / 0.036, 2.0));
        float innerWhite = exp(-pow((r - 0.72) / 0.024, 2.0)) * 0.45;
        float life = smoothstep(0.0, 0.08, vAge) * (1.0 - smoothstep(0.20, 1.0, vAge));
        float breakup = 0.45 + 0.55 * smoothstep(0.22, 0.76, n);
        float wAmt = (outerWhite + innerWhite) * breakup;
        float bAmt = innerBlack * 0.90 * breakup;
        float alpha = clamp(max(wAmt, bAmt) * life * 0.82, 0.0, 0.86);
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.015, 0.02, 0.035), vec3(0.98, 0.99, 1.0), clamp(wAmt / max(0.001, wAmt + bAmt), 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const impactRingMesh = new THREE.Mesh(impactRingGeo, impactRingMat);
		impactRingMesh.name = "RoarMonochromeImpactBurst";
		impactRingMesh.frustumCulled = false;
		impactRingMesh.userData.objectEffect = true;
		impactRingMesh.renderOrder = 11;
		roarMouthGroup.add(impactRingMesh);
		const soundSphereBase = new THREE.SphereGeometry(1, 36, 22);
		const soundWaveGeo = trackGeo(new THREE.InstancedBufferGeometry());
		soundWaveGeo.index = soundSphereBase.index;
		soundWaveGeo.attributes.position = soundSphereBase.attributes.position;
		soundWaveGeo.attributes.uv = soundSphereBase.attributes.uv;
		soundWaveGeo.attributes.normal = soundSphereBase.attributes.normal;
		soundWaveGeo.setAttribute("aWave", new THREE.InstancedBufferAttribute(new Float32Array([
			.94,
			.76,
			17.5,
			0,
			1.24,
			.72,
			16,
			1.3,
			1.54,
			.74,
			16.6,
			2.7,
			1.85,
			.8,
			18.6,
			4.1,
			2.18,
			.74,
			16.4,
			5.4,
			2.5,
			.74,
			15.6,
			6.8,
			2.84,
			.74,
			14.4,
			8.1
		]), 4));
		soundWaveGeo.instanceCount = 7;
		const soundWaveMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aWave;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vAge;
      varying float vFresnel;
      varying float vSeed;
      varying float vWorldY;
      void main() {
        vUv = uv;
        vSeed = aWave.w;
        float age = (uRoarTime - aWave.x) / aWave.y;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(1.05, aWave.z, pow(max(0.0001, p), 0.54));
        vec3 wp = position * rad + uRoarOrigin;
        vWorldY = wp.y;
        wp *= alive;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFresnel = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform float uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vFresnel;
      varying float vSeed;
      varying float vWorldY;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uRoarActive < 0.01) discard;
        float yFade = smoothstep(0.06, 1.25, vWorldY);
        // Wind-torn shattered supersonic compression shell (delicate glassy double-band air ripple — NOT a smooth soap bubble!)
        float rim = pow(clamp(vFresnel, 0.0, 1.0), 4.6);
        float wisp = fbm2(vec2(vUv.x * 26.0 + vSeed * 3.1, vUv.y * 14.0 - vAge * 10.0));
        float tear = smoothstep(0.26, 0.78, wisp);
        float life = smoothstep(0.0, 0.07, vAge) * smoothstep(1.0, 0.16, vAge);
        float alpha = rim * (0.20 + 0.80 * tear) * yFade * life * uRoarActive * 0.42;
        if (alpha < 0.01) discard;
        vec3 col = mix(vec3(0.84, 0.90, 0.98), vec3(1.0), smoothstep(0.45, 0.90, rim));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const soundWaveMesh = trackInst(new THREE.Mesh(soundWaveGeo, soundWaveMat));
		soundWaveMesh.name = "RoarPrimaryWhiteShockShells";
		soundWaveMesh.frustumCulled = false;
		soundWaveMesh.userData.objectEffect = true;
		soundWaveMesh.renderOrder = 7;
		roarGroundGroup.add(soundWaveMesh);
		const darkWaveGeo = trackGeo(new THREE.InstancedBufferGeometry());
		darkWaveGeo.index = soundSphereBase.index;
		darkWaveGeo.attributes.position = soundSphereBase.attributes.position;
		darkWaveGeo.attributes.uv = soundSphereBase.attributes.uv;
		darkWaveGeo.attributes.normal = soundSphereBase.attributes.normal;
		darkWaveGeo.setAttribute("aWave", new THREE.InstancedBufferAttribute(new Float32Array([
			1,
			.76,
			16.4,
			.7,
			1.3,
			.72,
			15,
			2,
			1.6,
			.74,
			15.6,
			3.4,
			1.91,
			.8,
			17.5,
			4.8,
			2.24,
			.74,
			15.4,
			6.1,
			2.56,
			.74,
			14.6,
			7.5,
			2.9,
			.74,
			13.4,
			8.8
		]), 4));
		darkWaveGeo.instanceCount = 7;
		const darkWaveMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aWave;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vAge;
      varying float vFresnel;
      varying float vSeed;
      varying float vWorldY;
      void main() {
        vUv = uv;
        vSeed = aWave.w;
        float age = (uRoarTime - aWave.x) / aWave.y;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(0.95, aWave.z, pow(max(0.0001, p), 0.54));
        vec3 wp = position * rad + uRoarOrigin;
        vWorldY = wp.y;
        wp *= alive;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFresnel = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform float uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vFresnel;
      varying float vSeed;
      varying float vWorldY;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uRoarActive < 0.01) discard;
        float yFade = smoothstep(0.06, 1.25, vWorldY);
        float rim = pow(clamp(vFresnel, 0.0, 1.0), 4.4);
        float wisp = fbm2(vec2(vUv.x * 26.0 + vSeed * 4.0, vUv.y * 12.0 - vAge * 9.0));
        float broken = 0.24 + 0.76 * smoothstep(0.28, 0.76, wisp);
        float life = smoothstep(0.0, 0.08, vAge) * smoothstep(1.0, 0.16, vAge);
        float alpha = rim * broken * yFade * life * uRoarActive * 0.68;
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.015, 0.02, 0.035), vec3(0.86, 0.90, 0.96), smoothstep(0.88, 0.98, rim) * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const darkWaveMesh = trackInst(new THREE.Mesh(darkWaveGeo, darkWaveMat));
		darkWaveMesh.name = "RoarPrimaryBlackVacuumShells";
		darkWaveMesh.frustumCulled = false;
		darkWaveMesh.userData.objectEffect = true;
		darkWaveMesh.renderOrder = 6;
		roarGroundGroup.add(darkWaveMesh);
		const WIND_LINE_COUNT = 120;
		const windLineQuad = new THREE.PlaneGeometry(.1, 7.6);
		const windLinesGeo = trackGeo(new THREE.InstancedBufferGeometry());
		windLinesGeo.index = windLineQuad.index;
		windLinesGeo.attributes.position = windLineQuad.attributes.position;
		windLinesGeo.attributes.uv = windLineQuad.attributes.uv;
		const wlDir = /* @__PURE__ */ new Float32Array(480);
		const wlMeta = /* @__PURE__ */ new Float32Array(480);
		for (let i = 0; i < WIND_LINE_COUNT; i++) {
			const phi = Math.acos(1 - .92 * ((i + .5) / WIND_LINE_COUNT));
			const theta = i * 2.399963 + (detRand(i * 19 + 5) - .5) * .3;
			wlDir.set([
				Math.sin(phi) * Math.cos(theta),
				Math.cos(phi) * .92 - .08,
				Math.sin(phi) * Math.sin(theta),
				detRand(i * 31 + 11)
			], i * 4);
			wlMeta.set([
				2.6 + detRand(i * 41 + 3) * 2.6,
				16.5 + detRand(i * 47 + 7) * 6.8,
				2.5 + detRand(i * 53 + 13) * 1.6,
				.55 + detRand(i * 61 + 17) * .95
			], i * 4);
		}
		windLinesGeo.setAttribute("aWDir", new THREE.InstancedBufferAttribute(wlDir, 4));
		windLinesGeo.setAttribute("aWMeta", new THREE.InstancedBufferAttribute(wlMeta, 4));
		windLinesGeo.instanceCount = WIND_LINE_COUNT;
		const windLinesMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aWDir;
      attribute vec4 aWMeta;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vVis;
      void main() {
        vUv = uv;
        float tSince = max(0.0, uRoarTime - 0.94);
        float age = fract(tSince * aWMeta.z + aWDir.w);
        float env = smoothstep(0.93, 0.99, uRoarTime) * (1.0 - smoothstep(2.96, 3.36, uRoarTime)) * uRoarActive;
        float r = mix(aWMeta.x, aWMeta.y, pow(max(0.0001, age), 0.66));
        vec3 dirW = normalize(aWDir.xyz);
        float stretch = mix(0.55, 1.30, age) * step(0.01, env);
        // TRUE 3D PERSPECTIVE-EXACT RADIAL BLAST RAY radiating strictly from uRoarOrigin (dragon's open mouth!)
        float distAlong = max(0.35, r + position.y * stretch);
        vec3 pW = uRoarOrigin + dirW * distAlong;
        vec4 mv = modelViewMatrix * vec4(pW, 1.0);
        vVis = sin(age * 3.14159265) * env * smoothstep(0.05, 0.80, pW.y) * smoothstep(3.5, 8.5, -mv.z);
        vec3 viewDir = normalize(-mv.xyz);
        vec3 dirV = normalize((modelViewMatrix * vec4(dirW, 0.0)).xyz + vec3(0.0, 1e-4, 0.0));
        vec3 sideV = normalize(cross(dirV, viewDir) + vec3(1e-4, 0.0, 0.0));
        mv.xyz += sideV * position.x * aWMeta.w * step(0.01, vVis);
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      varying vec2 vUv;
      varying float vVis;
      void main() {
        if (vVis < 0.015) discard;
        // Strictly ascending smoothstep (safe across all WebGL/ANGLE drivers!)
        float taper = max(0.02, mix(0.18, 1.0, smoothstep(0.0, 0.72, vUv.y)) * (1.0 - smoothstep(0.76, 1.0, vUv.y)));
        float distX = abs(vUv.x - 0.5) * 2.0;
        float core = 1.0 - smoothstep(taper * 0.08, taper, distX);
        float along = sin(vUv.y * 3.14159265);
        float alpha = pow(core, 1.45) * pow(along, 0.55) * vVis * 0.64;
        if (alpha < 0.014) discard;
        vec3 col = mix(vec3(0.84, 0.90, 0.98), vec3(1.0), smoothstep(0.30, 0.90, core));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const windLinesMesh = trackInst(new THREE.Mesh(windLinesGeo, windLinesMat));
		windLinesMesh.name = "RoarRadialWhiteBlastLines";
		windLinesMesh.frustumCulled = false;
		windLinesMesh.userData.objectEffect = true;
		windLinesMesh.renderOrder = 9;
		roarGroundGroup.add(windLinesMesh);
		const BLACK_LINE_COUNT = 84;
		const blackLineQuad = new THREE.PlaneGeometry(.16, 8.6);
		const blackLinesGeo = trackGeo(new THREE.InstancedBufferGeometry());
		blackLinesGeo.index = blackLineQuad.index;
		blackLinesGeo.attributes.position = blackLineQuad.attributes.position;
		blackLinesGeo.attributes.uv = blackLineQuad.attributes.uv;
		const blDir = /* @__PURE__ */ new Float32Array(336);
		const blMeta = /* @__PURE__ */ new Float32Array(336);
		for (let i = 0; i < BLACK_LINE_COUNT; i++) {
			const phi = Math.acos(1 - .88 * ((i + .5) / BLACK_LINE_COUNT));
			const theta = i * 2.399963 + .7 + (detRand(i * 23 + 3) - .5) * .35;
			blDir.set([
				Math.sin(phi) * Math.cos(theta),
				Math.cos(phi) * .86 - .06,
				Math.sin(phi) * Math.sin(theta),
				detRand(i * 37 + 7)
			], i * 4);
			blMeta.set([
				2.7 + detRand(i * 43 + 11) * 2.5,
				16.5 + detRand(i * 59 + 13) * 6.8,
				2.4 + detRand(i * 67 + 17) * 1.6,
				.55 + detRand(i * 71 + 19) * .95
			], i * 4);
		}
		blackLinesGeo.setAttribute("aSDir", new THREE.InstancedBufferAttribute(blDir, 4));
		blackLinesGeo.setAttribute("aSMeta", new THREE.InstancedBufferAttribute(blMeta, 4));
		blackLinesGeo.instanceCount = BLACK_LINE_COUNT;
		const blackLinesMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aSDir;
      attribute vec4 aSMeta;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vVis;
      void main() {
        vUv = uv;
        float tSince = max(0.0, uRoarTime - 0.95);
        float cycle = tSince * aSMeta.z + aSDir.w;
        float age = fract(cycle);
        float h = fract(sin(floor(cycle) * 37.9 + aSDir.w * 151.3) * 43758.5453);
        float env = smoothstep(0.94, 1.00, uRoarTime) * (1.0 - smoothstep(2.98, 3.48, uRoarTime)) * uRoarActive;
        float gate = mix(0.32, 0.78, smoothstep(3.00, 3.38, uRoarTime));
        float r = mix(aSMeta.x, aSMeta.y, pow(max(0.0001, age), 0.64));
        vec3 dirW = normalize(aSDir.xyz);
        float onMask = step(gate, h) * env;
        float stretch = mix(0.55, 1.28, age) * step(0.01, onMask);
        // TRUE 3D PERSPECTIVE-EXACT BLACK IMPACT SPIKE radiating strictly from uRoarOrigin (dragon's open mouth!)
        float distAlong = max(0.35, r + position.y * stretch);
        vec3 pW = uRoarOrigin + dirW * distAlong;
        vec4 mv = modelViewMatrix * vec4(pW, 1.0);
        vVis = sin(age * 3.14159265) * onMask * smoothstep(0.05, 0.80, pW.y) * smoothstep(3.5, 8.5, -mv.z);
        vec3 viewDir = normalize(-mv.xyz);
        vec3 dirV = normalize((modelViewMatrix * vec4(dirW, 0.0)).xyz + vec3(0.0, 1e-4, 0.0));
        vec3 sideV = normalize(cross(dirV, viewDir) + vec3(1e-4, 0.0, 0.0));
        mv.xyz += sideV * position.x * aSMeta.w * step(0.01, vVis);
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      varying vec2 vUv;
      varying float vVis;
      void main() {
        if (vVis < 0.015) discard;
        float taper = max(0.02, mix(0.15, 1.0, smoothstep(0.0, 0.72, vUv.y)) * (1.0 - smoothstep(0.76, 1.0, vUv.y)));
        float distX = abs(vUv.x - 0.5) * 2.0;
        float shape = 1.0 - smoothstep(taper * 0.12, taper, distX);
        float inkCore = 1.0 - smoothstep(taper * 0.25, taper * 0.72, distX);
        float along = sin(vUv.y * 3.14159265);
        float alpha = shape * pow(along, 0.5) * vVis * 0.86;
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.90, 0.94, 1.0), vec3(0.01, 0.015, 0.028), inkCore);
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const blackLinesMesh = trackInst(new THREE.Mesh(blackLinesGeo, blackLinesMat));
		blackLinesMesh.name = "RoarRadialBlackImpactLines";
		blackLinesMesh.frustumCulled = false;
		blackLinesMesh.userData.objectEffect = true;
		blackLinesMesh.renderOrder = 8;
		roarGroundGroup.add(blackLinesMesh);
		const burstQuad = new THREE.PlaneGeometry(1.05, 4.4);
		const burstGeo = trackGeo(new THREE.InstancedBufferGeometry());
		burstGeo.index = burstQuad.index;
		burstGeo.attributes.position = burstQuad.attributes.position;
		burstGeo.attributes.uv = burstQuad.attributes.uv;
		const BURST_COUNT = 48;
		const bDir = /* @__PURE__ */ new Float32Array(192);
		const bMeta = /* @__PURE__ */ new Float32Array(192);
		for (let i = 0; i < BURST_COUNT; i++) {
			const volley = i / 16 | 0;
			const slot = i % 16;
			const phi = Math.acos(1 - .86 * ((slot + .5) / 16));
			const theta = slot / 16 * Math.PI * 2 + volley * .42 + (detRand(i * 19 + 3) - .5) * .3;
			bDir.set([
				Math.sin(phi) * Math.cos(theta),
				Math.cos(phi) * .84 - .05,
				Math.sin(phi) * Math.sin(theta),
				detRand(i * 31 + 7)
			], i * 4);
			const t0 = (volley === 0 ? .94 : volley === 1 ? 1.84 : 2.46) + detRand(i * 43 + 11) * .16;
			bMeta.set([
				t0,
				.64 + detRand(i * 53 + 13) * .22,
				14.5 + detRand(i * 61 + 17) * 5.2,
				i % 3 === 0 ? 1 : 0
			], i * 4);
		}
		burstGeo.setAttribute("aBDir", new THREE.InstancedBufferAttribute(bDir, 4));
		burstGeo.setAttribute("aBMeta", new THREE.InstancedBufferAttribute(bMeta, 4));
		burstGeo.instanceCount = BURST_COUNT;
		const burstMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aBDir;
      attribute vec4 aBMeta;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vAge;
      varying float vDark;
      varying float vSeed;
      varying float vCamFade;
      void main() {
        vUv = uv;
        vSeed = aBDir.w;
        vDark = aBMeta.w;
        float age = (uRoarTime - aBMeta.x) / aBMeta.y;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float r = mix(2.2, aBMeta.z, pow(max(0.0001, p), 0.54));
        vec3 dirW = normalize(aBDir.xyz);
        float scW = mix(0.55, 1.35, p) * alive;
        float scL = mix(0.50, 1.25, p) * alive;
        // TRUE 3D PERSPECTIVE-EXACT AIR-BURST PLUME punching strictly radially out from uRoarOrigin!
        float distAlong = max(0.55, r + position.y * scL);
        vec3 pW = uRoarOrigin + dirW * distAlong;
        vec4 mv = modelViewMatrix * vec4(pW, 1.0);
        vCamFade = smoothstep(5.0, 10.5, -mv.z) * smoothstep(0.05, 0.85, pW.y);
        vec3 viewDir = normalize(-mv.xyz);
        vec3 dirV = normalize((modelViewMatrix * vec4(dirW, 0.0)).xyz + vec3(0.0, 1e-4, 0.0));
        vec3 sideV = normalize(cross(dirV, viewDir) + vec3(1e-4, 0.0, 0.0));
        mv.xyz += sideV * position.x * scW;
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      varying vec2 vUv;
      varying float vAge;
      varying float vDark;
      varying float vSeed;
      varying float vCamFade;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || vCamFade < 0.01) discard;
        vec2 q = vec2((vUv.x - 0.5) * 2.0, vUv.y);
        float taper = max(0.04, mix(0.12, 1.0, smoothstep(0.0, 0.70, q.y)) * (1.0 - smoothstep(0.76, 1.0, q.y)));
        float n = fbm2(vec2(vUv.x * 4.5 + vSeed * 5.0, vUv.y * 8.5 - vAge * 7.0));
        float hi = max(0.08, taper + (n - 0.5) * 0.24);
        float edgeMask = 1.0 - smoothstep(hi * 0.12, hi, abs(q.x));
        float life = smoothstep(0.0, 0.09, vAge) * (1.0 - smoothstep(0.22, 1.0, vAge));
        float alpha = edgeMask * smoothstep(0.24, 0.74, n + 0.20) * life * vCamFade * mix(0.32, 0.44, vDark);
        if (alpha < 0.015) discard;
        vec3 whiteBurst = mix(vec3(0.78, 0.84, 0.92), vec3(1.0), smoothstep(0.42, 0.88, q.y + n * 0.25));
        vec3 darkBurst = mix(vec3(0.02, 0.03, 0.05), vec3(0.84, 0.88, 0.95), smoothstep(0.66, 0.94, q.y) * 0.55);
        vec3 col = mix(whiteBurst, darkBurst, vDark);
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const burstMesh = trackInst(new THREE.Mesh(burstGeo, burstMat));
		burstMesh.name = "RoarRadialWindPressureBursts";
		burstMesh.frustumCulled = false;
		burstMesh.userData.objectEffect = true;
		burstMesh.renderOrder = 7;
		roarGroundGroup.add(burstMesh);
		const harmWaveGeo = trackGeo(new THREE.InstancedBufferGeometry());
		harmWaveGeo.index = soundSphereBase.index;
		harmWaveGeo.attributes.position = soundSphereBase.attributes.position;
		harmWaveGeo.attributes.uv = soundSphereBase.attributes.uv;
		harmWaveGeo.attributes.normal = soundSphereBase.attributes.normal;
		harmWaveGeo.setAttribute("aWave", new THREE.InstancedBufferAttribute(new Float32Array([
			1.08,
			.8,
			18.8,
			1.1,
			1.38,
			.76,
			17.2,
			2.4,
			1.68,
			.78,
			17.8,
			3.8,
			1.99,
			.84,
			19.6,
			5.2,
			2.32,
			.78,
			17.6,
			6.5,
			2.64,
			.78,
			16.8,
			7.9,
			2.98,
			.76,
			15.6,
			9.2
		]), 4));
		harmWaveGeo.instanceCount = 7;
		const harmWaveMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aWave;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vAge;
      varying float vFresnel;
      varying float vWorldY;
      void main() {
        vUv = uv;
        float age = (uRoarTime - aWave.x) / aWave.y;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(1.2, aWave.z, pow(max(0.0001, p), 0.56));
        vec3 wp = position * rad + uRoarOrigin;
        vWorldY = wp.y;
        wp *= alive;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vFresnel = 1.0 - abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform float uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vFresnel;
      varying float vWorldY;
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uRoarActive < 0.01) discard;
        float yFade = smoothstep(0.08, 1.35, vWorldY);
        float rings = pow(0.5 + 0.5 * sin(vFresnel * 44.0 - vAge * 26.0), 3.0);
        float rim = pow(clamp(vFresnel, 0.0, 1.0), 3.4);
        float life = smoothstep(0.0, 0.10, vAge) * smoothstep(1.0, 0.18, vAge);
        float alpha = rim * rings * yFade * life * uRoarActive * 0.24;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vec3(0.92, 0.96, 1.0), alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const harmWaveMesh = trackInst(new THREE.Mesh(harmWaveGeo, harmWaveMat));
		harmWaveMesh.name = "RoarSecondaryHarmonicRipples";
		harmWaveMesh.frustumCulled = false;
		harmWaveMesh.userData.objectEffect = true;
		harmWaveMesh.renderOrder = 7;
		roarGroundGroup.add(harmWaveMesh);
		const floorRingBase = new THREE.RingGeometry(.925, 1, 64, 1);
		floorRingBase.rotateX(-Math.PI / 2);
		const floorRingGeo = trackGeo(new THREE.InstancedBufferGeometry());
		floorRingGeo.index = floorRingBase.index;
		floorRingGeo.attributes.position = floorRingBase.attributes.position;
		floorRingGeo.attributes.uv = floorRingBase.attributes.uv;
		floorRingGeo.setAttribute("aFRing", new THREE.InstancedBufferAttribute(new Float32Array([
			.95,
			.82,
			16.8,
			0,
			1.25,
			.78,
			15.4,
			1.4,
			1.55,
			.8,
			16,
			2.8,
			1.86,
			.86,
			18,
			4.1,
			2.2,
			.78,
			15.6,
			5.5,
			2.52,
			.76,
			14.6,
			6.9,
			2.86,
			.74,
			13.6,
			8.2
		]), 4));
		floorRingGeo.instanceCount = 7;
		const floorRingMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aFRing;
      uniform float uRoarTime, uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aFRing.w;
        float age = (uRoarTime - aFRing.x) / aFRing.y;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(1.45, aFRing.z, pow(max(0.0001, p), 0.50));
        float ang = atan(position.z, position.x);
        float jag = 1.0 + 0.013 * sin(ang * 7.0 + aFRing.w * 2.5) + 0.008 * sin(ang * 19.0 - aFRing.w * 4.0);
        vec3 wp = vec3(position.x * rad * jag, 0.045, position.z * rad * jag) * alive;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uRoarActive < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float n = fbm2(vec2(atan(p.y, p.x) * 4.5 + vSeed, r * 12.0 - vAge * 4.5));
        float life = smoothstep(0.0, 0.08, vAge) * smoothstep(1.0, 0.16, vAge);
        float outerWhite = smoothstep(0.960, 0.984, r) * smoothstep(1.0, 0.988, r);
        float innerBlack = smoothstep(0.925, 0.948, r) * smoothstep(0.970, 0.954, r);
        float band = max(outerWhite, innerBlack * 0.94);
        float alpha = band * smoothstep(0.16, 0.64, n + 0.26) * life * uRoarActive * 0.86;
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.015, 0.02, 0.035), vec3(0.97, 0.98, 1.0), smoothstep(0.956, 0.974, r));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const floorRingMesh = trackInst(new THREE.Mesh(floorRingGeo, floorRingMat));
		floorRingMesh.name = "RoarGroundShockRings";
		floorRingMesh.frustumCulled = false;
		floorRingMesh.userData.objectEffect = true;
		floorRingMesh.renderOrder = 4;
		roarGroundGroup.add(floorRingMesh);
		function buildWindSlashGeo() {
			const segs = 12;
			const pos = [], uv = [], idx = [];
			for (let s = 0; s <= segs; s++) {
				const f = s / segs;
				const a = (f - .5) * .88;
				const taper = Math.sin(f * Math.PI);
				const rOuter = 1;
				const rInner = 1 - .135 * taper;
				const yLift = .28 * Math.pow(taper, .7);
				pos.push(Math.sin(a) * rInner, 0, Math.cos(a) * rInner, Math.sin(a) * rOuter, yLift, Math.cos(a) * rOuter);
				uv.push(f, 0, f, 1);
				if (s < segs) {
					const k = s * 2;
					idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
				}
			}
			const g = new THREE.BufferGeometry();
			g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
			g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
			g.setIndex(idx);
			return g;
		}
		const slashBaseGeo = buildWindSlashGeo();
		const SLASH_COUNT = 36;
		const roarSlashGeo = trackGeo(new THREE.InstancedBufferGeometry());
		roarSlashGeo.index = slashBaseGeo.index;
		roarSlashGeo.attributes.position = slashBaseGeo.attributes.position;
		roarSlashGeo.attributes.uv = slashBaseGeo.attributes.uv;
		const slashData = /* @__PURE__ */ new Float32Array(144);
		for (let i = 0; i < SLASH_COUNT; i++) {
			const volley = i / 12 | 0;
			const ang = i % 12 / 12 * Math.PI * 2 + volley * .26 + (detRand(i * 19 + 5) - .5) * .16;
			const startT = (volley === 0 ? .95 : volley === 1 ? 1.84 : 2.48) + detRand(i * 31 + 11) * .22;
			const maxR = 11.4 + detRand(i * 43 + 7) * 5;
			const hY = .12 + detRand(i * 23 + 3) * .85;
			slashData.set([
				ang,
				startT,
				maxR,
				hY
			], i * 4);
		}
		roarSlashGeo.setAttribute("aSlash", new THREE.InstancedBufferAttribute(slashData, 4));
		roarSlashGeo.instanceCount = SLASH_COUNT;
		const roarSlashMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aSlash;
      uniform float uRoarTime, uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      void main() {
        vUv = uv;
        float age = (uRoarTime - aSlash.y) / 0.72;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(1.8, aSlash.z, pow(max(0.0001, p), 0.50));
        float cs = cos(aSlash.x), sn = sin(aSlash.x);
        vec3 pLoc = vec3(position.x * rad * 0.64, position.y * (1.0 + p * 0.50) + aSlash.w, position.z * rad);
        vec3 wp = vec3(pLoc.x * cs + pLoc.z * sn, pLoc.y, -pLoc.x * sn + pLoc.z * cs) * alive;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uRoarActive < 0.01) discard;
        float arc = sin(vUv.x * 3.14159265);
        float lead = smoothstep(0.14, 0.96, vUv.y);
        float life = smoothstep(0.0, 0.08, vAge) * smoothstep(1.0, 0.16, vAge);
        float alpha = pow(lead, 1.40) * arc * life * uRoarActive * 0.74;
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.02, 0.03, 0.05), vec3(0.97, 0.98, 1.0), smoothstep(0.52, 0.88, vUv.y));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarSlashMesh = trackInst(new THREE.Mesh(roarSlashGeo, roarSlashMat));
		roarSlashMesh.name = "RoarGroundWindCrescents";
		roarSlashMesh.frustumCulled = false;
		roarSlashMesh.userData.objectEffect = true;
		roarSlashMesh.renderOrder = 6;
		roarGroundGroup.add(roarSlashMesh);
		const roarSeismicGeo = trackGeo(createOctagonalDiscGeo(18.5, true));
		const roarSeismicMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uRoarTime, uRoarActive, uRoarStomp;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        if (uRoarActive < 0.01 || uRoarStomp < 0.005) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float warp = fbm(p * 4.5 + vec2(1.1, -0.7));
        float draftNoise = fbm2(vec2(ang * 14.0, r * 8.5 - uRoarTime * 7.2));
        float draftStreak = smoothstep(0.38, 0.80, draftNoise) * smoothstep(0.95, 0.14, r) * smoothstep(0.06, 0.22, r);
        float spoke = abs(sin(ang * 8.0 + warp * 4.5)) * abs(sin(ang * 5.0 - warp * 2.6 + 0.4));
        float crack = (1.0 - smoothstep(0.008, 0.060, spoke)) * smoothstep(0.56, 0.12, r);
        float reach = smoothstep(0.0, 0.14, uRoarStomp);
        float radMask = smoothstep(reach, reach * 0.15, r);
        float fadeOut = 1.0 - smoothstep(3.15, 4.08, uRoarTime);
        float alpha = clamp((crack * 0.72 + draftStreak * 0.48) * radMask * fadeOut * uRoarActive, 0.0, 0.86);
        if (alpha < 0.015) discard;
        vec3 col = mix(vec3(0.02, 0.03, 0.05), vec3(0.92, 0.95, 1.0), clamp(draftStreak * 1.25 - crack * 0.85, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarSeismicMesh = new THREE.Mesh(roarSeismicGeo, roarSeismicMat);
		roarSeismicMesh.name = "RoarGroundDraftScour";
		roarSeismicMesh.position.y = .025;
		roarSeismicMesh.frustumCulled = false;
		roarSeismicMesh.userData.objectEffect = true;
		roarSeismicMesh.renderOrder = 2;
		roarGroundGroup.add(roarSeismicMesh);
		const ROAR_ROCK_COUNT = 40;
		const roarRockGeo = trackGeo(new THREE.InstancedBufferGeometry());
		roarRockGeo.index = debrisBaseGeo.index;
		roarRockGeo.attributes.position = debrisBaseGeo.attributes.position;
		roarRockGeo.attributes.normal = debrisBaseGeo.attributes.normal;
		const rRockStart = /* @__PURE__ */ new Float32Array(160);
		const rRockVel = /* @__PURE__ */ new Float32Array(160);
		for (let i = 0; i < ROAR_ROCK_COUNT; i++) {
			const a = i / ROAR_ROCK_COUNT * Math.PI * 2 + (detRand(i * 19 + 3) - .5) * .32;
			const rad = 1.9 + detRand(i * 31 + 7) * 4.2;
			const y0 = .08 + detRand(i * 43 + 11) * .45;
			const sc = .18 + detRand(i * 53 + 17) * .25;
			const spdOut = 5.6 + detRand(i * 67 + 23) * 7.2;
			const vy = 1.8 + detRand(i * 73 + 29) * 2.8;
			rRockStart.set([
				Math.sin(a) * rad,
				y0,
				Math.cos(a) * rad,
				sc
			], i * 4);
			rRockVel.set([
				Math.sin(a) * spdOut,
				vy,
				Math.cos(a) * spdOut,
				detRand(i * 89 + 5)
			], i * 4);
		}
		roarRockGeo.setAttribute("aRStart", new THREE.InstancedBufferAttribute(rRockStart, 4));
		roarRockGeo.setAttribute("aRVel", new THREE.InstancedBufferAttribute(rRockVel, 4));
		roarRockGeo.instanceCount = ROAR_ROCK_COUNT;
		const roarRockMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aRStart;
      attribute vec4 aRVel;
      uniform float uRoarTime, uRoarActive;
      varying vec3 vNormalV;
      varying float vPulse;
      ${GLSL_EULER_ROT}
      void main() {
        float bt = max(0.0, uRoarTime - 0.95);
        float alive = step(0.94, uRoarTime) * step(0.005, uRoarActive);
        float grav = 13.5;
        float bx = aRStart.x + aRVel.x * bt * (1.0 - 0.10 * min(2.0, bt));
        float bz = aRStart.z + aRVel.z * bt * (1.0 - 0.10 * min(2.0, bt));
        float rawY = aRStart.y + aRVel.y * bt - 0.5 * grav * bt * bt;
        float tHit = (aRVel.y + sqrt(aRVel.y * aRVel.y + 2.0 * grav * aRStart.y)) / grav;
        float by = rawY;
        if (bt > tHit) {
          float b2 = bt - tHit;
          float vReb = abs(aRVel.y - grav * tHit) * 0.30;
          by = max(0.12, 0.12 + vReb * b2 - 0.5 * grav * b2 * b2);
          bx = aRStart.x + aRVel.x * (tHit + b2 * 0.28);
          bz = aRStart.z + aRVel.z * (tHit + b2 * 0.28);
        }
        float fadeOut = 1.0 - smoothstep(3.25, 3.95, uRoarTime);
        float sz = aRStart.w * smoothstep(0.94, 1.02, uRoarTime) * fadeOut * alive * uRoarActive;
        vec3 spin = vec3(aRVel.w * 5.0 + bt * 6.8, aRVel.w * 8.0 + bt * 5.2, bt * 4.5);
        mat3 R = eulerXYZ(spin);
        vec3 wp = R * (position * sz) + vec3(bx, max(0.08, by), bz);
        vNormalV = normalize(normalMatrix * (R * normal));
        vPulse = exp(-bt * 0.85);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
      }
    `,
			fragmentShader: `
      varying vec3 vNormalV;
      varying float vPulse;
      void main() {
        vec3 n = normalize(vNormalV);
        float ndl = dot(n, normalize(vec3(0.4, 0.8, 0.45)));
        vec3 stone = mix(vec3(0.06, 0.07, 0.10), vec3(0.32, 0.35, 0.41), smoothstep(-0.2, 0.75, ndl));
        float rim = pow(max(0.0, 1.0 - abs(n.z)), 2.4) * vPulse;
        stone += vec3(0.75, 0.80, 0.88) * rim * 0.38;
        gl_FragColor = vec4(stone, 1.0);
      }
    `
		}));
		const roarRockMesh = trackInst(new THREE.Mesh(roarRockGeo, roarRockMat));
		roarRockMesh.name = "RoarAirBlastedPebbles";
		roarRockMesh.frustumCulled = false;
		roarRockMesh.userData.objectEffect = true;
		roarRockMesh.renderOrder = 4;
		roarGroundGroup.add(roarRockMesh);
		const ROAR_SPARK_COUNT = 84;
		const sparkQuad = new THREE.PlaneGeometry(.11, 1.45);
		const roarSparkGeo = trackGeo(new THREE.InstancedBufferGeometry());
		roarSparkGeo.index = sparkQuad.index;
		roarSparkGeo.attributes.position = sparkQuad.attributes.position;
		roarSparkGeo.attributes.uv = sparkQuad.attributes.uv;
		const rSparkOrigin = /* @__PURE__ */ new Float32Array(336);
		const rSparkVel = /* @__PURE__ */ new Float32Array(336);
		for (let i = 0; i < ROAR_SPARK_COUNT; i++) {
			const phi = Math.acos(1 - .9 * ((i + .5) / ROAR_SPARK_COUNT));
			const theta = i * 2.399963 + detRand(i * 23 + 7) * .5;
			const rad0 = 1.4 + detRand(i * 11 + 3) * 2.4;
			const spd = 9 + detRand(i * 37 + 13) * 11;
			const dx = Math.sin(phi) * Math.cos(theta);
			const dy = Math.cos(phi) * .88 - .05;
			const dz = Math.sin(phi) * Math.sin(theta);
			const startT = .94 + detRand(i * 61 + 31) * 1.75;
			const sc = .65 + detRand(i * 71 + 37) * 1.05;
			rSparkOrigin.set([
				dx * rad0,
				dy * rad0,
				dz * rad0,
				startT
			], i * 4);
			rSparkVel.set([
				dx * spd,
				dy * spd + 1.2,
				dz * spd,
				i % 3 === 0 ? -sc : sc
			], i * 4);
		}
		roarSparkGeo.setAttribute("aSOrig", new THREE.InstancedBufferAttribute(rSparkOrigin, 4));
		roarSparkGeo.setAttribute("aSVel", new THREE.InstancedBufferAttribute(rSparkVel, 4));
		roarSparkGeo.instanceCount = ROAR_SPARK_COUNT;
		const roarSparkMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aSOrig;
      attribute vec4 aSVel;
      uniform float uRoarTime, uRoarActive;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vAge;
      varying float vDark;
      void main() {
        vUv = uv;
        vDark = step(aSVel.w, 0.0);
        float age = (uRoarTime - aSOrig.w) / 1.02;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive);
        float t = clamp(age, 0.0, 1.0) * 1.02;
        float drag = 1.0 - 0.28 * age;
        vec3 posW = uRoarOrigin + aSOrig.xyz + vec3(aSVel.x * t * drag, aSVel.y * t - 1.8 * t * t, aSVel.z * t * drag);
        posW.y = max(0.15, posW.y);
        vec3 velW = vec3(aSVel.x * drag, aSVel.y - 3.6 * t, aSVel.z * drag);
        vec4 mvCenter = modelViewMatrix * vec4(posW, 1.0);
        vec3 velV = normalize((modelViewMatrix * vec4(velW, 0.0)).xyz + vec3(0.0, 1e-4, 0.0));
        vec2 dir2 = normalize(velV.xy + vec2(1e-5, 0.0));
        vec2 perp2 = vec2(dir2.y, -dir2.x);
        float sc = abs(aSVel.w) * sin(clamp(age, 0.0, 1.0) * 3.14159265) * alive;
        mvCenter.xy += (perp2 * position.x + dir2 * position.y * mix(1.45, 0.55, age)) * sc;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      varying vec2 vUv;
      varying float vAge;
      varying float vDark;
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float shape = max(0.0, 1.0 - abs(p.x) * 1.5 - abs(p.y - 0.15) * 1.02);
        float alpha = smoothstep(0.05, 0.55, shape) * (1.0 - smoothstep(0.18, 1.0, vAge)) * mix(0.70, 0.84, vDark);
        if (alpha < 0.02) discard;
        vec3 col = mix(vec3(0.94, 0.96, 1.0), vec3(0.015, 0.02, 0.035), vDark);
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarSparkMesh = trackInst(new THREE.Mesh(roarSparkGeo, roarSparkMat));
		roarSparkMesh.name = "RoarAirborneGritStreaks";
		roarSparkMesh.frustumCulled = false;
		roarSparkMesh.userData.objectEffect = true;
		roarSparkMesh.renderOrder = 9;
		roarGroundGroup.add(roarSparkMesh);
		const ROAR_ASH_COUNT = 44;
		const ashQuad = new THREE.PlaneGeometry(1, 1);
		const roarAshGeo = trackGeo(new THREE.InstancedBufferGeometry());
		roarAshGeo.index = ashQuad.index;
		roarAshGeo.attributes.position = ashQuad.attributes.position;
		roarAshGeo.attributes.uv = ashQuad.attributes.uv;
		const rAshMeta = /* @__PURE__ */ new Float32Array(176);
		const rAshSize = /* @__PURE__ */ new Float32Array(176);
		for (let i = 0; i < ROAR_ASH_COUNT; i++) {
			const a = i / ROAR_ASH_COUNT * Math.PI * 2 + (detRand(i * 19 + 5) - .5) * .18;
			const r0 = 4 + detRand(i * 29 + 7) * 1.8;
			const r1 = 13 + detRand(i * 37 + 11) * 5;
			const startT = (i % 2 === 0 ? .95 : 1.84) + detRand(i * 43 + 13) * .24;
			const sz = 2.2 + detRand(i * 53 + 17) * 2.2;
			const rise = .72 + detRand(i * 61 + 23) * 1.35;
			const spin = (detRand(i * 71 + 29) - .5) * 2.4;
			rAshMeta.set([
				a,
				r0,
				r1,
				startT
			], i * 4);
			rAshSize.set([
				sz,
				rise,
				spin,
				detRand(i * 83 + 31)
			], i * 4);
		}
		roarAshGeo.setAttribute("aAMeta", new THREE.InstancedBufferAttribute(rAshMeta, 4));
		roarAshGeo.setAttribute("aASize", new THREE.InstancedBufferAttribute(rAshSize, 4));
		roarAshGeo.instanceCount = ROAR_ASH_COUNT;
		const roarAshMat = trackMat(new THREE.ShaderMaterial({
			uniforms: roarBaseUniforms,
			vertexShader: `
      attribute vec4 aAMeta;
      attribute vec4 aASize;
      uniform float uRoarTime, uRoarActive, uSmokeIntensity;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aASize.w;
        float age = (uRoarTime - aAMeta.w) / 1.82;
        vAge = age;
        float alive = step(0.0, age) * step(age, 1.0) * step(0.005, uRoarActive) * step(0.01, uSmokeIntensity);
        float p = clamp(age, 0.0, 1.0);
        float rad = mix(aAMeta.y, aAMeta.z, pow(max(0.0001, p), 0.50));
        float y = 0.42 + aASize.y * pow(max(0.0001, p), 0.72);
        vec3 center = vec3(sin(aAMeta.x) * rad, y, cos(aAMeta.x) * rad);
        float sz = aASize.x * mix(0.45, 1.52, pow(max(0.0001, p), 0.65)) * alive;
        float rot = aASize.z * p + aASize.w * 6.2831;
        float cs = cos(rot), sn = sin(rot);
        vec2 quad = mat2(cs, -sn, sn, cs) * position.xy * sz;
        vec4 mvCenter = modelViewMatrix * vec4(center, 1.0);
        mvCenter.xy += quad;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform float uSmokeIntensity, uRoarActive;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        if (vAge <= 0.0 || vAge >= 1.0 || uSmokeIntensity < 0.01 || uRoarActive < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float n1 = fbm2(vUv * 3.6 + vec2(vSeed * 9.0, -vAge * 1.8));
        float puff = (1.0 - r * 1.02) + (n1 - 0.46) * 0.58;
        float mask = smoothstep(0.08, 0.38, puff) * smoothstep(1.0, 0.72, r);
        float life = smoothstep(0.0, 0.14, vAge) * smoothstep(1.0, 0.28, vAge);
        float alpha = mask * life * 0.40 * min(1.5, uSmokeIntensity) * uRoarActive;
        if (alpha < 0.012) discard;
        vec3 col = mix(vec3(0.04, 0.05, 0.08), vec3(0.88, 0.92, 0.97), smoothstep(0.24, 0.80, n1 + p.y * 0.25));
        gl_FragColor = vec4(col, alpha);
      }
    `,
			transparent: true,
			depthWrite: false
		}));
		const roarAshMesh = trackInst(new THREE.Mesh(roarAshGeo, roarAshMat));
		roarAshMesh.name = "RoarOuterDustWave";
		roarAshMesh.frustumCulled = false;
		roarAshMesh.userData.objectEffect = true;
		roarAshMesh.renderOrder = 3;
		roarGroundGroup.add(roarAshMesh);
		const ANIM_CLIPS = {
			hover_idle: {
				name: "hover_idle",
				duration: 2.4,
				loop: true
			},
			land: {
				name: "land",
				duration: 2,
				loop: false
			},
			ground_roar: {
				name: "ground_roar",
				duration: 4.2,
				loop: false
			},
			ground_walk: {
				name: "ground_walk",
				duration: 2.4,
				loop: true
			},
			ground_breath_attack: {
				name: "ground_breath_attack",
				duration: 5.6,
				loop: false
			},
			ground_breath_sweep: {
				name: "ground_breath_sweep",
				duration: 5.6,
				loop: false
			},
			ground_death: {
				name: "ground_death",
				duration: 5.4,
				loop: false
			},
			takeoff: {
				name: "takeoff",
				duration: 1.85,
				loop: false
			},
			hover_to_fly: {
				name: "hover_to_fly",
				duration: 1.5,
				loop: false
			},
			fly_forward: {
				name: "fly_forward",
				duration: 1.8,
				loop: true
			},
			fly_to_hover: {
				name: "fly_to_hover",
				duration: 1.5,
				loop: false
			},
			cast_fireball: {
				name: "cast_fireball",
				duration: 2.4,
				loop: false
			},
			breath_attack: {
				name: "breath_attack",
				duration: 5.6,
				loop: false
			},
			death: {
				name: "death",
				duration: 4.6,
				loop: false
			},
			demo_sequence: {
				name: "demo_sequence",
				duration: 41.85,
				loop: true
			}
		};
		const ANIM_EVENTS = {
			land: [
				{
					time: .28,
					name: "land_flare"
				},
				{
					time: .8,
					name: "land_impact"
				},
				{
					time: 1.65,
					name: "land_settled"
				}
			],
			ground_roar: [
				{
					time: .16,
					name: "roar_charge_start"
				},
				{
					time: .95,
					name: "roar_blast"
				},
				{
					time: 1.85,
					name: "roar_surge"
				},
				{
					time: 3.1,
					name: "roar_end"
				}
			],
			ground_walk: [{
				time: .04,
				name: "step_left"
			}, {
				time: 1.24,
				name: "step_right"
			}],
			ground_breath_attack: [
				{
					time: .12,
					name: "breath_charge_start"
				},
				{
					time: 1.35,
					name: "breath_start"
				},
				{
					time: 4.35,
					name: "breath_end"
				}
			],
			ground_breath_sweep: [
				{
					time: .12,
					name: "breath_charge_start"
				},
				{
					time: 1.35,
					name: "breath_start"
				},
				{
					time: 4.35,
					name: "breath_end"
				}
			],
			ground_death: [
				{
					time: .14,
					name: "death_roar"
				},
				{
					time: .72,
					name: "step_right"
				},
				{
					time: 1.55,
					name: "death_last_roar"
				},
				{
					time: 2.75,
					name: "death_ground_impact"
				},
				{
					time: 4.45,
					name: "death_settled"
				}
			],
			takeoff: [
				{
					time: .1,
					name: "takeoff_crouch"
				},
				{
					time: .63,
					name: "takeoff_launch"
				},
				{
					time: 1.4,
					name: "takeoff_hover"
				}
			],
			cast_fireball: [
				{
					time: .18,
					name: "fireball_charge_start"
				},
				{
					time: .96,
					name: "fireball_release"
				},
				{
					time: 1.75,
					name: "fireball_recover"
				}
			],
			breath_attack: [
				{
					time: .12,
					name: "breath_charge_start"
				},
				{
					time: 1.35,
					name: "breath_start"
				},
				{
					time: 4.35,
					name: "breath_end"
				}
			],
			death: [
				{
					time: .15,
					name: "death_roar"
				},
				{
					time: 2.02,
					name: "death_ground_impact"
				},
				{
					time: 3.6,
					name: "death_settled"
				}
			]
		};
		let currentAnimation = "hover_idle";
		const eventListeners = /* @__PURE__ */ new Set();
		const firedEvents = /* @__PURE__ */ new Set();
		let lastEventTime = -1;
		const TAU = Math.PI * 2;
		const smoothstep01 = (t) => {
			const x = Math.max(0, Math.min(1, t));
			return x * x * (3 - 2 * x);
		};
		const smootherstep01 = (t) => {
			const x = Math.max(0, Math.min(1, t));
			return x * x * x * (x * (x * 6 - 15) + 10);
		};
		const bellC1 = (t) => {
			if (t <= 0 || t >= 1) return 0;
			return .5 - .5 * Math.cos(t * TAU);
		};
		const fastArc = (t) => {
			if (t <= 0 || t >= 1) return 0;
			const a = 1 - t;
			return 6.75 * t * a * a;
		};
		const hermitePhase = (u, s0, s1) => {
			const x = Math.max(0, Math.min(1, u));
			const x2 = x * x;
			return ((s0 + s1 - 2) * x + (3 - 2 * s0 - s1)) * x2 + s0 * x;
		};
		const lerp = THREE.MathUtils.lerp;
		const lerpPhase01 = (a, b, t) => {
			return ((a + (((b - a + .5) % 1 + 1) % 1 - .5) * t) % 1 + 1) % 1;
		};
		function makePoseBuf() {
			return {
				bodyX: 0,
				bodyY: 0,
				bodyZ: 0,
				torsoPitch: 0,
				torsoYaw: 0,
				torsoRoll: 0,
				neckPitch: 0,
				neckYaw: 0,
				neckRoll: 0,
				headPitch: .18,
				headYaw: 0,
				headRoll: 0,
				jawAngle: .36,
				wingRootZL: 0,
				wingRootZR: 0,
				wingRootYL: 0,
				wingRootYR: 0,
				wingRootXL: 0,
				wingRootXR: 0,
				outerZL: 0,
				outerZR: 0,
				outerYL: 0,
				outerYR: 0,
				outerXL: 0,
				outerXR: 0,
				legXL: 0,
				legXR: 0,
				legYL: 0,
				legYR: 0,
				legZL: 0,
				legZR: 0,
				shinXL: 0,
				shinXR: 0,
				footXL: 0,
				footXR: 0,
				footFlatL: 0,
				footFlatR: 0,
				tailPitchBase: 0,
				tailPitchCos: .14,
				tailPitchSin: 0,
				tailYawCos: .22,
				tailYawSin: 0,
				tailFlaccid: 0,
				groundStandLock: 0,
				deathGroundLock: 0,
				lifeGlow: 1,
				wingSlam: 0,
				downwashPhase: 0,
				downwashGain: 1,
				deathImpact: 0,
				deathCool: 0,
				deathFade: 0,
				roarTime: 0,
				roarActive: 0,
				roarCharge: 0,
				roarBlast: 0,
				roarStomp: 0,
				particleSlip: 0,
				emberScale: 1
			};
		}
		const _poseA = makePoseBuf();
		const _poseB = makePoseBuf();
		const _poseDeathStart = makePoseBuf();
		const _poseGroundStart = makePoseBuf();
		const _poseOut = makePoseBuf();
		const _poseFadeFrom = makePoseBuf();
		const _poseFadeTarget = makePoseBuf();
		const _poseFadeOut = makePoseBuf();
		const _lastAppliedPose = makePoseBuf();
		let _hasLastPose = false;
		let _fadeActive = false;
		let _fadeNeedsAnchor = false;
		let _fadeStartVfxTime = 0;
		let _fadeDuration = 0;
		function setTailWave(out, pitchBase, pitchAmp, yawAmp, phase) {
			const c = Math.cos(phase);
			const s = Math.sin(phase);
			out.tailPitchBase = pitchBase;
			out.tailPitchCos = pitchAmp * c;
			out.tailPitchSin = pitchAmp * s;
			out.tailYawCos = yawAmp * c;
			out.tailYawSin = yawAmp * s;
		}
		function copyPose(src, dst) {
			dst.bodyX = src.bodyX;
			dst.bodyY = src.bodyY;
			dst.bodyZ = src.bodyZ;
			dst.torsoPitch = src.torsoPitch;
			dst.torsoYaw = src.torsoYaw;
			dst.torsoRoll = src.torsoRoll;
			dst.neckPitch = src.neckPitch;
			dst.neckYaw = src.neckYaw;
			dst.neckRoll = src.neckRoll;
			dst.headPitch = src.headPitch;
			dst.headYaw = src.headYaw;
			dst.headRoll = src.headRoll;
			dst.jawAngle = src.jawAngle;
			dst.wingRootZL = src.wingRootZL;
			dst.wingRootZR = src.wingRootZR;
			dst.wingRootYL = src.wingRootYL;
			dst.wingRootYR = src.wingRootYR;
			dst.wingRootXL = src.wingRootXL;
			dst.wingRootXR = src.wingRootXR;
			dst.outerZL = src.outerZL;
			dst.outerZR = src.outerZR;
			dst.outerYL = src.outerYL;
			dst.outerYR = src.outerYR;
			dst.outerXL = src.outerXL;
			dst.outerXR = src.outerXR;
			dst.legXL = src.legXL;
			dst.legXR = src.legXR;
			dst.legYL = src.legYL;
			dst.legYR = src.legYR;
			dst.legZL = src.legZL;
			dst.legZR = src.legZR;
			dst.shinXL = src.shinXL;
			dst.shinXR = src.shinXR;
			dst.footXL = src.footXL;
			dst.footXR = src.footXR;
			dst.footFlatL = src.footFlatL;
			dst.footFlatR = src.footFlatR;
			dst.tailPitchBase = src.tailPitchBase;
			dst.tailPitchCos = src.tailPitchCos;
			dst.tailPitchSin = src.tailPitchSin;
			dst.tailYawCos = src.tailYawCos;
			dst.tailYawSin = src.tailYawSin;
			dst.tailFlaccid = src.tailFlaccid;
			dst.groundStandLock = src.groundStandLock;
			dst.deathGroundLock = src.deathGroundLock;
			dst.lifeGlow = src.lifeGlow;
			dst.wingSlam = src.wingSlam;
			dst.downwashPhase = src.downwashPhase;
			dst.downwashGain = src.downwashGain;
			dst.deathImpact = src.deathImpact;
			dst.deathCool = src.deathCool;
			dst.deathFade = src.deathFade;
			dst.roarTime = src.roarTime;
			dst.roarActive = src.roarActive;
			dst.roarCharge = src.roarCharge;
			dst.roarBlast = src.roarBlast;
			dst.roarStomp = src.roarStomp;
			dst.particleSlip = src.particleSlip;
			dst.emberScale = src.emberScale;
			return dst;
		}
		function poseDistance(a, b) {
			return Math.abs(a.bodyX - b.bodyX) + Math.abs(a.bodyY - b.bodyY) + Math.abs(a.bodyZ - b.bodyZ) + Math.abs(a.torsoPitch - b.torsoPitch) + Math.abs(a.torsoRoll - b.torsoRoll) + Math.abs(a.neckPitch - b.neckPitch) + Math.abs(a.headPitch - b.headPitch) + Math.abs(a.jawAngle - b.jawAngle) + Math.abs(a.wingRootZL - b.wingRootZL) + Math.abs(a.wingRootZR - b.wingRootZR) + Math.abs(a.outerZL - b.outerZL) + Math.abs(a.outerZR - b.outerZR) + Math.abs(a.legXL - b.legXL) + Math.abs(a.legZL - b.legZL) + Math.abs(a.shinXL - b.shinXL) + Math.abs(a.shinXR - b.shinXR) + Math.abs(a.footXL - b.footXL) + Math.abs(a.footXR - b.footXR) + Math.abs(a.footFlatL - b.footFlatL) + Math.abs(a.footFlatR - b.footFlatR) + Math.abs(a.groundStandLock - b.groundStandLock) * 2 + Math.abs(a.deathFade - b.deathFade) * 2 + Math.abs(a.deathGroundLock - b.deathGroundLock) * 2 + Math.abs(a.roarActive - b.roarActive) * 1.5;
		}
		function setSymLimbs(out, wrZ, wrY, wrX, oZ, oY, oX, lX, lZ, sX = 0, fX = 0, fFlat = 0) {
			out.wingRootZL = out.wingRootZR = wrZ;
			out.wingRootYL = out.wingRootYR = wrY;
			out.wingRootXL = out.wingRootXR = wrX;
			out.outerZL = out.outerZR = oZ;
			out.outerYL = out.outerYR = oY;
			out.outerXL = out.outerXR = oX;
			out.legXL = out.legXR = lX;
			out.legYL = out.legYR = 0;
			out.legZL = out.legZR = lZ;
			out.shinXL = out.shinXR = sX;
			out.footXL = out.footXR = fX;
			out.footFlatL = out.footFlatR = fFlat;
		}
		function blendPosesInto(a, b, w, out) {
			const t = Math.max(0, Math.min(1, w));
			out.bodyX = lerp(a.bodyX, b.bodyX, t);
			out.bodyY = lerp(a.bodyY, b.bodyY, t);
			out.bodyZ = lerp(a.bodyZ, b.bodyZ, t);
			out.torsoPitch = lerp(a.torsoPitch, b.torsoPitch, t);
			out.torsoYaw = lerp(a.torsoYaw, b.torsoYaw, t);
			out.torsoRoll = lerp(a.torsoRoll, b.torsoRoll, t);
			out.neckPitch = lerp(a.neckPitch, b.neckPitch, t);
			out.neckYaw = lerp(a.neckYaw, b.neckYaw, t);
			out.neckRoll = lerp(a.neckRoll, b.neckRoll, t);
			out.headPitch = lerp(a.headPitch, b.headPitch, t);
			out.headYaw = lerp(a.headYaw, b.headYaw, t);
			out.headRoll = lerp(a.headRoll, b.headRoll, t);
			out.jawAngle = lerp(a.jawAngle, b.jawAngle, t);
			out.wingRootZL = lerp(a.wingRootZL, b.wingRootZL, t);
			out.wingRootZR = lerp(a.wingRootZR, b.wingRootZR, t);
			out.wingRootYL = lerp(a.wingRootYL, b.wingRootYL, t);
			out.wingRootYR = lerp(a.wingRootYR, b.wingRootYR, t);
			out.wingRootXL = lerp(a.wingRootXL, b.wingRootXL, t);
			out.wingRootXR = lerp(a.wingRootXR, b.wingRootXR, t);
			out.outerZL = lerp(a.outerZL, b.outerZL, t);
			out.outerZR = lerp(a.outerZR, b.outerZR, t);
			out.outerYL = lerp(a.outerYL, b.outerYL, t);
			out.outerYR = lerp(a.outerYR, b.outerYR, t);
			out.outerXL = lerp(a.outerXL, b.outerXL, t);
			out.outerXR = lerp(a.outerXR, b.outerXR, t);
			out.legXL = lerp(a.legXL, b.legXL, t);
			out.legXR = lerp(a.legXR, b.legXR, t);
			out.legYL = lerp(a.legYL, b.legYL, t);
			out.legYR = lerp(a.legYR, b.legYR, t);
			out.legZL = lerp(a.legZL, b.legZL, t);
			out.legZR = lerp(a.legZR, b.legZR, t);
			out.shinXL = lerp(a.shinXL, b.shinXL, t);
			out.shinXR = lerp(a.shinXR, b.shinXR, t);
			out.footXL = lerp(a.footXL, b.footXL, t);
			out.footXR = lerp(a.footXR, b.footXR, t);
			out.footFlatL = lerp(a.footFlatL, b.footFlatL, t);
			out.footFlatR = lerp(a.footFlatR, b.footFlatR, t);
			out.tailPitchBase = lerp(a.tailPitchBase, b.tailPitchBase, t);
			out.tailPitchCos = lerp(a.tailPitchCos, b.tailPitchCos, t);
			out.tailPitchSin = lerp(a.tailPitchSin, b.tailPitchSin, t);
			out.tailYawCos = lerp(a.tailYawCos, b.tailYawCos, t);
			out.tailYawSin = lerp(a.tailYawSin, b.tailYawSin, t);
			out.tailFlaccid = lerp(a.tailFlaccid, b.tailFlaccid, t);
			out.groundStandLock = lerp(a.groundStandLock, b.groundStandLock, t);
			out.deathGroundLock = lerp(a.deathGroundLock, b.deathGroundLock, t);
			out.lifeGlow = lerp(a.lifeGlow, b.lifeGlow, t);
			out.wingSlam = lerp(a.wingSlam, b.wingSlam, t);
			const dwDiff = Math.abs(((b.downwashPhase - a.downwashPhase + .5) % 1 + 1) % 1 - .5);
			if (a.downwashGain <= .005) {
				out.downwashPhase = b.downwashPhase;
				out.downwashGain = lerp(a.downwashGain, b.downwashGain, t);
			} else if (b.downwashGain <= .005) {
				out.downwashPhase = a.downwashPhase;
				out.downwashGain = lerp(a.downwashGain, b.downwashGain, t);
			} else if (dwDiff < .08) {
				out.downwashPhase = lerpPhase01(a.downwashPhase, b.downwashPhase, t);
				out.downwashGain = lerp(a.downwashGain, b.downwashGain, t);
			} else if (t < .5) {
				out.downwashPhase = a.downwashPhase;
				out.downwashGain = a.downwashGain * (1 - smootherstep01(t * 2));
			} else {
				out.downwashPhase = b.downwashPhase;
				out.downwashGain = b.downwashGain * smootherstep01((t - .5) * 2);
			}
			if (a.deathFade > .001 && b.deathFade <= .001) {
				out.deathImpact = a.deathImpact;
				out.deathCool = a.deathCool;
			} else {
				out.deathImpact = lerp(a.deathImpact, b.deathImpact, t);
				out.deathCool = lerp(a.deathCool, b.deathCool, t);
			}
			out.deathFade = lerp(a.deathFade, b.deathFade, t);
			if (a.roarActive > .001 && b.roarActive <= .001) {
				out.roarTime = a.roarTime;
				out.roarCharge = a.roarCharge;
				out.roarBlast = a.roarBlast;
				out.roarStomp = a.roarStomp;
			} else if (b.roarActive > .001 && a.roarActive <= .001) {
				out.roarTime = b.roarTime;
				out.roarCharge = b.roarCharge;
				out.roarBlast = b.roarBlast;
				out.roarStomp = b.roarStomp;
			} else {
				out.roarTime = lerp(a.roarTime, b.roarTime, t);
				out.roarCharge = lerp(a.roarCharge, b.roarCharge, t);
				out.roarBlast = lerp(a.roarBlast, b.roarBlast, t);
				out.roarStomp = lerp(a.roarStomp, b.roarStomp, t);
			}
			out.roarActive = lerp(a.roarActive, b.roarActive, t);
			out.particleSlip = lerp(a.particleSlip, b.particleSlip, t);
			out.emberScale = lerp(a.emberScale, b.emberScale, t);
			return out;
		}
		function sampleHoverIdle(pNorm, out) {
			const amp = params.wingAmplitude;
			const ph = pNorm * TAU;
			const wingBeat = Math.sin(ph) + .16 * Math.sin(ph * 2 - .55);
			const wingVelDown = Math.max(0, -Math.cos(ph));
			const wingVelSmooth = Math.pow(wingVelDown, 1.45);
			out.bodyX = 0;
			out.bodyY = Math.sin(ph - .85) * .36 * amp;
			out.bodyZ = Math.cos(ph - .65) * .12 * amp;
			out.torsoPitch = -.08 + Math.sin(ph - .42) * .06 * amp;
			out.torsoYaw = Math.sin(ph) * .04;
			out.torsoRoll = Math.sin(ph) * .025;
			out.neckPitch = .02 - Math.sin(ph - .8) * .06 * amp;
			out.neckYaw = Math.sin(ph) * .06;
			out.neckRoll = 0;
			out.headPitch = .18 + Math.sin(ph - .9) * .05;
			out.headYaw = Math.sin(ph) * .07;
			out.headRoll = 0;
			out.jawAngle = .3 + (Math.sin(ph - .4) * .5 + .5) * .14;
			setSymLimbs(out, .08 + wingBeat * .46 * amp, .08 + Math.cos(ph - .3) * .14 * amp, -.06 + Math.cos(ph) * .12 * amp, -.02 + Math.sin(ph - .78) * .44 * amp, .04 + Math.cos(ph - .75) * .12 * amp, 0, -.14 + Math.sin(ph - .9) * .16 * amp, .05, .06 + Math.sin(ph - 1.2) * .08 * amp, .04 + Math.sin(ph - 1.5) * .06 * amp);
			setTailWave(out, -.05, .13, .2, ph);
			out.tailFlaccid = 0;
			out.groundStandLock = 0;
			out.deathGroundLock = 0;
			out.lifeGlow = 1 + wingVelSmooth * .14;
			out.wingSlam = wingVelSmooth * amp;
			out.downwashPhase = (pNorm + .68) % 1;
			out.downwashGain = .95 * amp;
			out.deathImpact = 0;
			out.deathCool = 0;
			out.deathFade = 0;
			out.particleSlip = .08;
			out.emberScale = 1;
			return out;
		}
		function sampleFlyForward(pNorm, out) {
			const amp = params.wingAmplitude;
			const ph = pNorm * TAU;
			const beat = Math.sin(ph) - .22 * Math.sin(ph * 2);
			const wingVelDown = Math.max(0, -Math.cos(ph));
			const wingVelSmooth = Math.pow(wingVelDown, 1.35);
			out.bodyX = 0;
			out.bodyY = .32 + Math.sin(ph - .95) * .32 * amp;
			out.bodyZ = .36 + Math.cos(ph - .35) * .22 * amp;
			out.torsoPitch = .24 + Math.sin(ph - .5) * .06 * amp;
			out.torsoYaw = 0;
			out.torsoRoll = Math.sin(ph) * .035;
			out.neckPitch = -.18 - Math.sin(ph - .7) * .05 * amp;
			out.neckYaw = 0;
			out.neckRoll = 0;
			out.headPitch = .04 + Math.sin(ph - .8) * .04;
			out.headYaw = 0;
			out.headRoll = 0;
			out.jawAngle = .24 + (Math.sin(ph) * .5 + .5) * .12;
			setSymLimbs(out, .04 + beat * .56 * amp, .26 + Math.cos(ph) * .16 * amp, .04 + Math.cos(ph) * .15 * amp, -.04 + Math.sin(ph - .82) * .52 * amp, .14 + Math.cos(ph - .8) * .12 * amp, 0, .86 + Math.sin(ph - .8) * .1 * amp, -.06, .18, .22);
			setTailWave(out, -.12, .06, .09, ph);
			out.tailFlaccid = 0;
			out.groundStandLock = 0;
			out.deathGroundLock = 0;
			out.lifeGlow = 1.12 + wingVelSmooth * .18;
			out.wingSlam = .35 + Math.pow(wingVelDown, 1.2) * .85 * amp;
			out.downwashPhase = (pNorm + .68) % 1;
			out.downwashGain = .3 * amp;
			out.deathImpact = 0;
			out.deathCool = 0;
			out.deathFade = 0;
			out.particleSlip = 1.25;
			out.emberScale = 1.18;
			return out;
		}
		const _legScratch = {
			legX: 0,
			shinX: 0,
			footX: 0,
			footFlat: 1
		};
		const GROUND_FLAT_FOOT_X = 0;
		const LEG_TORSO_Y = 1.45;
		const LEG_HIP_Y = -.44;
		const LEG_HIP_Z = -.48;
		const LEG_L1 = Math.hypot(-.74, .62);
		const LEG_L2 = Math.hypot(-.84, -.24);
		const LEG_THETA1_0 = Math.atan2(.62, .74);
		const LEG_THETA2_0 = Math.atan2(-.24, .84);
		const LEG_MAX_REACH = LEG_L1 + LEG_L2 - .095;
		const LEG_MIN_REACH = .48;
		const WALK_FLOOR_ANKLE_Y = -2.445;
		function solveHindLegIK(ankleWorldY, ankleWorldZ, bodyY, bodyZ, torsoPitch, worldFootX, dst) {
			const cP = Math.cos(torsoPitch);
			const sP = Math.sin(torsoPitch);
			const hipY = bodyY + LEG_TORSO_Y + (LEG_HIP_Y * cP - LEG_HIP_Z * sP);
			const hipZ = bodyZ + (LEG_HIP_Y * sP + LEG_HIP_Z * cP);
			let dy = ankleWorldY - hipY;
			let dz = ankleWorldZ - hipZ;
			let dist = Math.hypot(dy, dz);
			if (dist > LEG_MAX_REACH) {
				const sc = LEG_MAX_REACH / dist;
				dy *= sc;
				dz *= sc;
				dist = LEG_MAX_REACH;
			} else if (dist < LEG_MIN_REACH && dist > 1e-4) {
				const sc = LEG_MIN_REACH / dist;
				dy *= sc;
				dz *= sc;
				dist = LEG_MIN_REACH;
			}
			const gamma = Math.atan2(dz, -dy);
			const cosBeta = Math.max(-1, Math.min(1, (LEG_L1 * LEG_L1 + dist * dist - LEG_L2 * LEG_L2) / (2 * LEG_L1 * dist)));
			const theta1World = gamma + Math.acos(cosBeta);
			const dy2 = dy + LEG_L1 * Math.cos(theta1World);
			const dz2 = dz - LEG_L1 * Math.sin(theta1World);
			const theta2World = Math.atan2(dz2, -dy2);
			const legX = LEG_THETA1_0 - (theta1World + torsoPitch);
			const shinX = LEG_THETA2_0 - (theta2World + torsoPitch + legX);
			dst.legX = legX;
			dst.shinX = shinX;
			dst.footX = worldFootX - (torsoPitch + legX + shinX);
			dst.footFlat = 1;
			return dst;
		}
		function sampleGroundedLeg(phaseIn, bodyY, bodyZ, torsoPitch, dst) {
			const p = (phaseIn % 1 + 1) % 1;
			const ph = p * TAU;
			const psi = ph - .19 * (1 - Math.cos(ph));
			const ankleZ = -.26 + .76 * (.925 * Math.cos(psi) + .075 * Math.cos(3 * psi));
			let liftY = 0;
			let worldFootX = GROUND_FLAT_FOOT_X;
			if (p > .56) {
				const u = (p - .56) / .44;
				const s = Math.sin(u * Math.PI);
				const s2 = s * s;
				liftY = .56 * s2 * (1 + .14 * (1 - 2 * u) * s);
				worldFootX = .065 * Math.sin(u * TAU) * s2;
			}
			return solveHindLegIK(WALK_FLOOR_ANKLE_Y + liftY, ankleZ, bodyY, bodyZ, torsoPitch, worldFootX, dst);
		}
		const GROUND_STAND_BODY_Y = -2.27;
		function sampleGroundWalk(pNorm, out) {
			const p = (pNorm % 1 + 1) % 1;
			const ph = p * TAU;
			const ph2 = ph * 2;
			out.bodyX = -Math.sin(ph - .18) * .34;
			out.bodyY = GROUND_STAND_BODY_Y - Math.sin(ph2 - .12) * .16;
			out.bodyZ = .06 + Math.cos(ph2 - 1.15) * .11;
			out.torsoPitch = .25 + Math.sin(ph2 - .55) * .068;
			out.torsoYaw = Math.cos(ph - .2) * .135;
			out.torsoRoll = Math.sin(ph - .28) * .075;
			out.neckPitch = -.2 - Math.sin(ph2 - 1.15) * .092;
			out.neckYaw = -Math.cos(ph - .45) * .09;
			out.neckRoll = -Math.sin(ph - .5) * .052;
			out.headPitch = .07 + Math.sin(ph2 - 1.65) * .07;
			out.headYaw = -Math.cos(ph - .65) * .052;
			out.headRoll = -Math.sin(ph - .72) * .038;
			out.jawAngle = .24 + Math.sin(ph2 - 1.05) * .055;
			const legL = sampleGroundedLeg(p, out.bodyY, out.bodyZ, out.torsoPitch, _legScratch);
			out.legXL = legL.legX;
			out.shinXL = legL.shinX;
			out.footXL = legL.footX;
			out.footFlatL = 1;
			const legR = sampleGroundedLeg(p + .5, out.bodyY, out.bodyZ, out.torsoPitch, _legScratch);
			out.legXR = legR.legX;
			out.shinXR = legR.shinX;
			out.footXR = legR.footX;
			out.footFlatR = 1;
			out.legYL = -.05 + Math.cos(ph - .1) * .055;
			out.legYR = -.05 - Math.cos(ph - .1) * .055;
			out.legZL = .05 + Math.sin(ph - .2) * .032;
			out.legZR = .05 - Math.sin(ph - .2) * .032;
			const wingBounce = -Math.sin(ph2 - 1.05) * .125;
			const outerLag = -Math.sin(ph2 - 1.82) * .195;
			const shoulderSwing = Math.cos(ph - .4) * .082;
			out.wingRootZL = .24 + wingBounce + Math.sin(ph - .35) * .065;
			out.wingRootZR = .24 + wingBounce - Math.sin(ph - .35) * .065;
			out.wingRootYL = .14 + shoulderSwing;
			out.wingRootYR = .14 - shoulderSwing;
			out.wingRootXL = -.1 + wingBounce * .32;
			out.wingRootXR = -.1 + wingBounce * .32;
			out.outerZL = -.22 + outerLag - Math.sin(ph - .88) * .072;
			out.outerZR = -.22 + outerLag + Math.sin(ph - .88) * .072;
			out.outerYL = .06 + Math.cos(ph - .88) * .052;
			out.outerYR = .06 - Math.cos(ph - .88) * .052;
			out.outerXL = .02;
			out.outerXR = .02;
			setTailWave(out, -.038, .042, .19, ph - .65);
			out.tailFlaccid = 0;
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			const stepEnergy = .5 + .5 * Math.cos(ph2 - .35);
			out.lifeGlow = .94 + stepEnergy * .12;
			out.wingSlam = stepEnergy * .24;
			out.downwashPhase = p * 2 % 1;
			out.downwashGain = .08 + stepEnergy * .06;
			out.deathImpact = 0;
			out.deathCool = 0;
			out.deathFade = 0;
			out.particleSlip = .14;
			out.emberScale = .96 + stepEnergy * .14;
			return out;
		}
		function sampleLand(pNorm, out) {
			const s0 = sampleHoverIdle(0, _poseA);
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(s0, out);
			const T_BODY_Y = -1.64;
			const T_BODY_Z = .16;
			const T_TORSO_P = -.12;
			const T_NECK_P = .06;
			const T_HEAD_P = .18;
			const T_JAW = .52;
			const T_WZ = .44;
			const T_WY = -.02;
			const T_WX = -.2;
			const T_OZ = .22;
			const T_OY = .02;
			const T_LEG_X = -.44;
			const T_SHIN_X = .06;
			const T_LEG_Z = .1;
			const T_FOOT_X = .5;
			const T_FOOT_FLAT = 1;
			const T_DW_PHASE = (s0.downwashPhase + .58) % 1;
			if (pNorm < .4) {
				const u = pNorm / .4;
				const sm = smoothstep01(u);
				const flare = Math.sin(u * Math.PI);
				const gravDrop = Math.pow(u, 1.85);
				const highBrake = bellC1(Math.min(1, u / .72));
				out.bodyX = lerp(s0.bodyX, 0, sm);
				out.bodyY = lerp(s0.bodyY, T_BODY_Y, gravDrop) + flare * .2;
				out.bodyZ = lerp(s0.bodyZ, T_BODY_Z, sm) - flare * .28;
				out.torsoPitch = lerp(s0.torsoPitch, T_TORSO_P, sm) - flare * .22;
				out.torsoYaw = lerp(s0.torsoYaw, 0, sm);
				out.torsoRoll = lerp(s0.torsoRoll, 0, sm);
				out.neckPitch = lerp(s0.neckPitch, T_NECK_P, sm) + flare * .14;
				out.neckYaw = lerp(s0.neckYaw, 0, sm);
				out.headPitch = lerp(s0.headPitch, T_HEAD_P, sm);
				out.headYaw = lerp(s0.headYaw, 0, sm);
				out.jawAngle = lerp(s0.jawAngle, T_JAW, sm) + flare * .24;
				const wZ = lerp(s0.wingRootZL, T_WZ, sm) + highBrake * .18;
				const wY = lerp(s0.wingRootYL, T_WY, sm) - flare * .2;
				const wX = lerp(s0.wingRootXL, T_WX, sm) - flare * .14;
				const oZ = lerp(s0.outerZL, T_OZ, sm) + highBrake * .18;
				const oY = lerp(s0.outerYL, T_OY, sm) - flare * .08;
				const legX = lerp(s0.legXL, T_LEG_X, sm);
				const shinX = lerp(s0.shinXL, T_SHIN_X, sm);
				const footX = lerp(s0.footXL, T_FOOT_X, sm);
				const footFlat = smoothstep01((u - .55) / .45) * T_FOOT_FLAT;
				setSymLimbs(out, wZ, wY, wX, oZ, oY, 0, legX, lerp(s0.legZL, T_LEG_Z, sm), shinX, footX, footFlat);
				setTailWave(out, lerp(-.05, .08, sm), lerp(.13, .07, sm), lerp(.2, .1, sm), pNorm * TAU);
				out.groundStandLock = smoothstep01((u - .78) / .22);
				out.lifeGlow = lerp(s0.lifeGlow, 1.15, sm) + flare * .18;
				out.wingSlam = lerp(s0.wingSlam, .45, sm) + highBrake * .7;
				out.downwashPhase = (s0.downwashPhase + pNorm * 1.45) % 1;
				out.downwashGain = lerp(s0.downwashGain, .55, sm) + flare * .85;
				out.particleSlip = lerp(s0.particleSlip, .18, sm) + flare * .22;
				out.emberScale = lerp(s0.emberScale, 1.12, sm) + flare * .24;
			} else {
				const u = (pNorm - .4) / .6;
				const impactSquash = fastArc(u / .88);
				const headWingLag = fastArc((u - .04) / .84);
				const toWalk = smootherstep01(u);
				const td = _poseB;
				copyPose(g0, td);
				td.bodyX = 0;
				td.bodyY = T_BODY_Y;
				td.bodyZ = T_BODY_Z;
				td.torsoPitch = T_TORSO_P;
				td.torsoYaw = 0;
				td.torsoRoll = 0;
				td.neckPitch = T_NECK_P;
				td.neckYaw = 0;
				td.neckRoll = 0;
				td.headPitch = T_HEAD_P;
				td.headYaw = 0;
				td.headRoll = 0;
				td.jawAngle = T_JAW;
				setSymLimbs(td, T_WZ, T_WY, T_WX, T_OZ, T_OY, 0, T_LEG_X, T_LEG_Z, T_SHIN_X, T_FOOT_X, T_FOOT_FLAT);
				setTailWave(td, .08, .07, .1, .4 * TAU);
				td.groundStandLock = 1;
				td.lifeGlow = 1.15;
				td.wingSlam = .45;
				td.downwashPhase = T_DW_PHASE;
				td.downwashGain = .55;
				td.particleSlip = .18;
				td.emberScale = 1.12;
				blendPosesInto(td, g0, toWalk, out);
				out.bodyY -= impactSquash * .54;
				out.bodyZ += impactSquash * .24;
				out.torsoPitch += impactSquash * .42;
				out.neckPitch -= headWingLag * .22;
				out.headPitch -= headWingLag * .1;
				out.jawAngle += impactSquash * .36;
				const kneeCompress = impactSquash * .88;
				const hipCompress = -impactSquash * .24;
				out.legXL += hipCompress;
				out.legXR += hipCompress;
				out.shinXL += kneeCompress;
				out.shinXR += kneeCompress;
				out.footFlatL = 1;
				out.footFlatR = 1;
				const levelFootL = GROUND_FLAT_FOOT_X - (out.torsoPitch + out.legXL + out.shinXL);
				const levelFootR = GROUND_FLAT_FOOT_X - (out.torsoPitch + out.legXR + out.shinXR);
				out.footXL = lerp(out.footXL, levelFootL, impactSquash);
				out.footXR = lerp(out.footXR, levelFootR, impactSquash);
				out.wingRootZL -= headWingLag * .22;
				out.wingRootZR -= headWingLag * .22;
				out.outerZL -= headWingLag * .2;
				out.outerZR -= headWingLag * .2;
				out.groundStandLock = 1;
				out.lifeGlow += impactSquash * .45;
				out.wingSlam = Math.min(1.4, out.wingSlam + impactSquash * 1.1);
				out.downwashPhase = (T_DW_PHASE + u * (1 + (g0.downwashPhase - T_DW_PHASE + 1) % 1)) % 1;
				out.downwashGain += impactSquash * 1.15;
				out.emberScale += impactSquash * .52;
			}
			return out;
		}
		function sampleTakeoff(pNorm, out) {
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			const h0 = sampleHoverIdle(0, _poseA);
			copyPose(g0, out);
			const T1_TAIL_PHASE = -.65 + pNorm * TAU;
			const C_BODY_Y = -2.12;
			const C_BODY_Z = .24;
			const C_TORSO_P = .4;
			const C_NECK_P = -.42;
			const C_HEAD_P = .04;
			const C_JAW = .74;
			const C_LEG_X = -.56;
			const C_SHIN_X = .94;
			const C_FOOT_X = -.7799999999999999;
			const C_WZ = .78;
			const C_WY = .08;
			const C_WX = -.22;
			const C_OZ = .52;
			const C_OY = .04;
			const C_DW_PHASE = (g0.downwashPhase + .1428) % 1;
			if (pNorm < .34) {
				const u = pNorm / .34;
				const coil = smoothstep01(u);
				out.bodyX = lerp(g0.bodyX, 0, coil);
				out.bodyY = lerp(g0.bodyY, C_BODY_Y, coil);
				out.bodyZ = lerp(g0.bodyZ, C_BODY_Z, coil);
				out.torsoPitch = lerp(g0.torsoPitch, C_TORSO_P, coil);
				out.torsoYaw = lerp(g0.torsoYaw, 0, coil);
				out.torsoRoll = lerp(g0.torsoRoll, 0, coil);
				out.neckPitch = lerp(g0.neckPitch, C_NECK_P, coil);
				out.neckYaw = lerp(g0.neckYaw, 0, coil);
				out.neckRoll = lerp(g0.neckRoll, 0, coil);
				out.headPitch = lerp(g0.headPitch, C_HEAD_P, coil);
				out.headYaw = lerp(g0.headYaw, 0, coil);
				out.headRoll = lerp(g0.headRoll, 0, coil);
				out.jawAngle = lerp(g0.jawAngle, C_JAW, coil);
				out.legXL = lerp(g0.legXL, C_LEG_X, coil);
				out.legXR = lerp(g0.legXR, C_LEG_X, coil);
				out.shinXL = lerp(g0.shinXL, C_SHIN_X, coil);
				out.shinXR = lerp(g0.shinXR, C_SHIN_X, coil);
				out.footXL = lerp(g0.footXL, C_FOOT_X, coil);
				out.footXR = lerp(g0.footXR, C_FOOT_X, coil);
				out.footFlatL = lerp(g0.footFlatL, 1, coil);
				out.footFlatR = lerp(g0.footFlatR, 1, coil);
				out.legYL = lerp(g0.legYL, -.06, coil);
				out.legYR = lerp(g0.legYR, -.06, coil);
				out.legZL = lerp(g0.legZL, .12, coil);
				out.legZR = lerp(g0.legZR, .12, coil);
				out.wingRootZL = lerp(g0.wingRootZL, C_WZ, coil);
				out.wingRootZR = lerp(g0.wingRootZR, C_WZ, coil);
				out.wingRootYL = lerp(g0.wingRootYL, C_WY, coil);
				out.wingRootYR = lerp(g0.wingRootYR, C_WY, coil);
				out.wingRootXL = lerp(g0.wingRootXL, C_WX, coil);
				out.wingRootXR = lerp(g0.wingRootXR, C_WX, coil);
				out.outerZL = lerp(g0.outerZL, C_OZ, coil);
				out.outerZR = lerp(g0.outerZR, C_OZ, coil);
				out.outerYL = lerp(g0.outerYL, C_OY, coil);
				out.outerYR = lerp(g0.outerYR, C_OY, coil);
				out.outerXL = lerp(g0.outerXL, 0, coil);
				out.outerXR = lerp(g0.outerXR, 0, coil);
				setTailWave(out, lerp(-.038, .12, coil), lerp(.042, .08, coil), lerp(.19, .12, coil), T1_TAIL_PHASE);
				out.groundStandLock = 1;
				out.lifeGlow = lerp(g0.lifeGlow, 1.46, coil);
				out.wingSlam = lerp(g0.wingSlam, .25, coil);
				out.downwashPhase = (g0.downwashPhase + pNorm * .42) % 1;
				out.downwashGain = lerp(g0.downwashGain, .45, coil);
				out.particleSlip = lerp(g0.particleSlip, .08, coil);
				out.emberScale = lerp(g0.emberScale, 1.4, coil);
			} else {
				const u = (pNorm - .34) / .66;
				const toHover = smootherstep01(u);
				const vaultArc = fastArc(u);
				const downStroke = fastArc(u / .76);
				const recovBeat = bellC1(Math.max(0, (u - .46) / .54));
				const cPose = _poseB;
				copyPose(h0, cPose);
				cPose.bodyX = 0;
				cPose.bodyY = C_BODY_Y;
				cPose.bodyZ = C_BODY_Z;
				cPose.torsoPitch = C_TORSO_P;
				cPose.torsoYaw = 0;
				cPose.torsoRoll = 0;
				cPose.neckPitch = C_NECK_P;
				cPose.neckYaw = 0;
				cPose.neckRoll = 0;
				cPose.headPitch = C_HEAD_P;
				cPose.headYaw = 0;
				cPose.headRoll = 0;
				cPose.jawAngle = C_JAW;
				setSymLimbs(cPose, C_WZ, C_WY, C_WX, C_OZ, C_OY, 0, C_LEG_X, .12, C_SHIN_X, C_FOOT_X, 1);
				cPose.legYL = cPose.legYR = -.06;
				setTailWave(cPose, .12, .08, .12, -.65 + .34 * TAU);
				cPose.groundStandLock = 1;
				cPose.lifeGlow = 1.46;
				cPose.wingSlam = .25;
				cPose.downwashPhase = C_DW_PHASE;
				cPose.downwashGain = .45;
				cPose.particleSlip = .08;
				cPose.emberScale = 1.4;
				blendPosesInto(cPose, h0, toHover, out);
				out.bodyY += vaultArc * 1.15;
				out.bodyZ -= vaultArc * .32;
				out.torsoPitch -= vaultArc * .32;
				out.neckPitch += vaultArc * .22;
				out.jawAngle += downStroke * .32;
				out.legXL += downStroke * .68;
				out.legXR += downStroke * .68;
				out.shinXL -= downStroke * .58;
				out.shinXR -= downStroke * .58;
				out.footXL += downStroke * .38;
				out.footXR += downStroke * .38;
				out.footFlatL = 1 - smoothstep01(u / .28);
				out.footFlatR = out.footFlatL;
				out.groundStandLock = 1 - smoothstep01(u / .22);
				out.wingRootZL += -downStroke * .88 + recovBeat * .3;
				out.wingRootZR += -downStroke * .88 + recovBeat * .3;
				out.wingRootXL += downStroke * .26;
				out.wingRootXR += downStroke * .26;
				out.outerZL += -downStroke * .68 + recovBeat * .24;
				out.outerZR += -downStroke * .68 + recovBeat * .24;
				out.lifeGlow += downStroke * .3;
				out.wingSlam = Math.min(1.45, out.wingSlam + downStroke * 1.2);
				out.downwashPhase = (C_DW_PHASE + u * (1 + (h0.downwashPhase - C_DW_PHASE + 1) % 1)) % 1;
				out.downwashGain += downStroke * 1.25;
				out.particleSlip += downStroke * .6;
				out.emberScale += downStroke * .4;
			}
			return out;
		}
		function sampleHoverToFly(pNorm, out) {
			const phNorm = hermitePhase(pNorm, ANIM_CLIPS.hover_to_fly.duration / ANIM_CLIPS.hover_idle.duration, ANIM_CLIPS.hover_to_fly.duration / ANIM_CLIPS.fly_forward.duration);
			const hover = sampleHoverIdle(phNorm, _poseA);
			const fly = sampleFlyForward(phNorm, _poseB);
			const blend = smootherstep01(pNorm);
			blendPosesInto(hover, fly, blend, out);
			const windup = bellC1(pNorm / .52);
			const lunge = bellC1((pNorm - .28) / .64);
			out.bodyY += windup * .34 - lunge * .14;
			out.bodyZ += -windup * .28 + lunge * .5;
			out.torsoPitch += -windup * .16 + lunge * .14;
			const wz = windup * .42 - lunge * .52;
			const oz = windup * .3 - lunge * .38;
			out.wingRootZL += wz;
			out.wingRootZR += wz;
			out.outerZL += oz;
			out.outerZR += oz;
			out.jawAngle += windup * .2 + lunge * .12;
			out.wingSlam = out.wingSlam + lunge * Math.max(0, 1.15 - out.wingSlam);
			out.particleSlip = lerp(hover.particleSlip, fly.particleSlip, blend);
			return out;
		}
		function sampleFlyToHover(pNorm, out) {
			const phNorm = hermitePhase(pNorm, ANIM_CLIPS.fly_to_hover.duration / ANIM_CLIPS.fly_forward.duration, ANIM_CLIPS.fly_to_hover.duration / ANIM_CLIPS.hover_idle.duration);
			const fly = sampleFlyForward(phNorm, _poseA);
			const hover = sampleHoverIdle(phNorm, _poseB);
			const blend = smootherstep01(pNorm);
			blendPosesInto(fly, hover, blend, out);
			const flare = bellC1(pNorm / .72);
			const settle = bellC1((pNorm - .5) / .5);
			out.bodyY += flare * .34 - settle * .14;
			out.bodyZ += -flare * .26;
			out.torsoPitch += -flare * .32;
			out.neckPitch += flare * .18;
			out.wingRootZL += flare * .2;
			out.wingRootZR += flare * .2;
			out.wingRootYL -= flare * .2;
			out.wingRootYR -= flare * .2;
			out.wingRootXL -= flare * .22;
			out.wingRootXR -= flare * .22;
			out.outerZL += flare * .24;
			out.outerZR += flare * .24;
			out.legXL -= flare * .5;
			out.legXR -= flare * .5;
			out.jawAngle += flare * .22;
			out.wingSlam = out.wingSlam + flare * Math.max(0, 1.05 - out.wingSlam);
			out.particleSlip = lerp(fly.particleSlip, hover.particleSlip, blend);
			return out;
		}
		function sampleCastFireball(pNorm, out) {
			sampleHoverIdle(pNorm, out);
			const env = smootherstep01(pNorm / .16) * (1 - smootherstep01((pNorm - .72) / .28));
			const inhale = smootherstep01(pNorm / .34) * (1 - smootherstep01((pNorm - .34) / .08));
			const spit = smootherstep01((pNorm - .35) / .06) * (1 - smootherstep01((pNorm - .44) / .24));
			const recoil = bellC1((pNorm - .44) / .3);
			const groundedY = out.bodyY * .48 + (inhale * .14 - spit * .08 + recoil * .06);
			const groundedZ = -inhale * .24 + spit * .28 - recoil * .14;
			out.bodyY = lerp(out.bodyY, groundedY, env);
			out.bodyZ = lerp(out.bodyZ, groundedZ, env);
			out.torsoPitch = lerp(out.torsoPitch, -.14, inhale * .8 * env) + (spit * .12 - recoil * .06) * env;
			out.torsoYaw = lerp(out.torsoYaw, 0, env);
			out.torsoRoll = lerp(out.torsoRoll, out.torsoRoll * .4, env);
			const castNeckPitch = -inhale * .2 + spit * .12 - recoil * .06;
			out.neckPitch = lerp(out.neckPitch, castNeckPitch, env);
			out.neckYaw = lerp(out.neckYaw, 0, env);
			out.headPitch = lerp(out.headPitch, -.14, Math.min(1, inhale * .45 + spit * 1.15) * env) - inhale * .08 * env;
			out.headYaw = lerp(out.headYaw, 0, env);
			out.jawAngle = lerp(out.jawAngle, 1.04, Math.min(1, inhale * .78 + spit * 1.15 + recoil * .38) * env);
			const wLift = (inhale * .18 - spit * .22 + recoil * .08) * env;
			const wSweep = (-inhale * .12 + spit * .16) * env;
			out.wingRootZL += wLift;
			out.wingRootZR += wLift;
			out.wingRootYL += wSweep;
			out.wingRootYR += wSweep;
			out.outerZL += wLift * .75;
			out.outerZR += wLift * .75;
			out.lifeGlow = out.lifeGlow + (inhale * .34 + spit * .4) * env;
			out.wingSlam = out.wingSlam + spit * env * Math.max(0, .85 - out.wingSlam);
			out.emberScale = out.emberScale + (inhale * .22 + spit * .38) * env;
			out.particleSlip = out.particleSlip + spit * .35 * env;
			return out;
		}
		function sampleBreathAttack(pNorm, out) {
			const dur = ANIM_CLIPS.breath_attack.duration;
			const t = pNorm * dur;
			const amp = params.wingAmplitude;
			const hoverSlope = dur / ANIM_CLIPS.hover_idle.duration * .5;
			sampleHoverIdle(2 * hermitePhase(pNorm, hoverSlope, hoverSlope) % 1, out);
			const env = smootherstep01(t / .55) * (1 - smootherstep01((t - 4.45) / 1.15));
			const charge = smootherstep01(t / 1.05) * (1 - smootherstep01((t - 1.05) / .44));
			const blast = smootherstep01((t - 1.12) / .38) * (1 - smootherstep01((t - 4.22) / .38));
			const igniteKick = bellC1((t - 1.18) / .72);
			const cutoffSnap = bellC1((t - 4.28) / .65);
			const tremorHi = Math.sin(t * 28) * .009 * blast;
			const tremorLo = Math.sin(t * 9.5) * .018 * blast;
			const braceCycle = Math.sin(t * 4.6 - .6) * blast;
			const braceDown = Math.max(0, -Math.cos(t * 4.6 - .6)) * blast;
			const breathY = .16 + charge * .28 - igniteKick * .12 + Math.sin(t * 4.6 - 1.4) * .09 * blast + cutoffSnap * .14;
			const breathZ = -charge * .4 + igniteKick * .3 - blast * .3 - cutoffSnap * .16;
			out.bodyX = 0;
			out.bodyY = lerp(out.bodyY, breathY, env);
			out.bodyZ = lerp(out.bodyZ, breathZ, env);
			const breathTorsoPitch = -.24 * charge + .05 * blast + igniteKick * .05 - cutoffSnap * .14 + tremorLo * .45;
			out.torsoPitch = lerp(out.torsoPitch, breathTorsoPitch, env);
			out.torsoYaw = lerp(out.torsoYaw, Math.sin(t * 2.1) * .022 * blast, env);
			out.torsoRoll = lerp(out.torsoRoll, tremorHi * .7, env);
			const breathNeckPitch = -.24 * charge + .13 * blast + igniteKick * .04 - cutoffSnap * .14 + tremorLo * .4;
			const breathHeadPitch = -.14 * charge + .05 * blast + tremorHi * .8 - cutoffSnap * .1;
			out.neckPitch = lerp(out.neckPitch, breathNeckPitch, env);
			out.neckYaw = lerp(out.neckYaw, Math.sin(t * 2.1) * .025 * blast, env);
			out.neckRoll = lerp(out.neckRoll, 0, env);
			out.headPitch = lerp(out.headPitch, breathHeadPitch, env);
			out.headYaw = lerp(out.headYaw, 0, env);
			out.headRoll = lerp(out.headRoll, tremorHi * .6, env);
			const breathJaw = .36 + charge * .46 + blast * .74 + tremorHi * 2 + tremorLo * 1.2 - cutoffSnap * .24;
			out.jawAngle = lerp(out.jawAngle, Math.max(.18, Math.min(1.16, breathJaw)), env);
			const bWingRootZ = .16 + charge * .3 + braceCycle * .34 * amp - igniteKick * .22 + cutoffSnap * .22 + tremorHi * .8;
			const bWingRootY = .06 - charge * .2 - blast * .14 + Math.cos(t * 4.6 - .6) * .12 * blast;
			const bWingRootX = -.1 - charge * .14 - blast * .12 + Math.cos(t * 4.6) * .1 * blast;
			const bOuterZ = .02 + charge * .24 + Math.sin(t * 4.6 - 1.35) * .32 * amp * blast - igniteKick * .2;
			const bOuterY = .02 - charge * .08 + Math.cos(t * 4.6 - 1.3) * .09 * blast;
			const bLegX = -.16 - charge * .16 - blast * .24 + braceCycle * .08;
			const bShinX = .12 + charge * .14 + blast * .28;
			const bFootX = .08 - blast * .18;
			out.wingRootZL = lerp(out.wingRootZL, bWingRootZ, env);
			out.wingRootZR = lerp(out.wingRootZR, bWingRootZ, env);
			out.wingRootYL = lerp(out.wingRootYL, bWingRootY, env);
			out.wingRootYR = lerp(out.wingRootYR, bWingRootY, env);
			out.wingRootXL = lerp(out.wingRootXL, bWingRootX, env);
			out.wingRootXR = lerp(out.wingRootXR, bWingRootX, env);
			out.outerZL = lerp(out.outerZL, bOuterZ, env);
			out.outerZR = lerp(out.outerZR, bOuterZ, env);
			out.outerYL = lerp(out.outerYL, bOuterY, env);
			out.outerYR = lerp(out.outerYR, bOuterY, env);
			out.legXL = lerp(out.legXL, bLegX, env);
			out.legXR = lerp(out.legXR, bLegX, env);
			out.shinXL = lerp(out.shinXL, bShinX, env);
			out.shinXR = lerp(out.shinXR, bShinX, env);
			out.footXL = lerp(out.footXL, bFootX, env);
			out.footXR = lerp(out.footXR, bFootX, env);
			out.tailPitchBase = lerp(out.tailPitchBase, -.1, blast * env);
			out.tailPitchCos = lerp(out.tailPitchCos, .07 * Math.cos(t * 4.2), blast * env);
			out.tailPitchSin = lerp(out.tailPitchSin, .07 * Math.sin(t * 4.2), blast * env);
			out.tailYawCos = lerp(out.tailYawCos, .12 * Math.cos(t * 4.2), blast * env);
			out.tailYawSin = lerp(out.tailYawSin, .12 * Math.sin(t * 4.2), blast * env);
			out.lifeGlow = out.lifeGlow + (charge * .48 + blast * .72 + igniteKick * .3 + tremorLo * 2.5) * env;
			out.wingSlam = Math.min(1.45, out.wingSlam + (igniteKick * .85 + braceDown * .6 + blast * .32) * env);
			out.downwashGain = out.downwashGain + (igniteKick * .55 + blast * .4) * env;
			out.emberScale = out.emberScale + (charge * .3 + blast * .52 + igniteKick * .22) * env;
			out.particleSlip = out.particleSlip + (blast * .62 + igniteKick * .28) * env;
			return out;
		}
		const DT_BODY_Y = -3.07;
		const DT_GROUND_Y = -2.68;
		function sampleDeath(pNorm, out) {
			const s0 = sampleHoverIdle(0, _poseDeathStart);
			copyPose(s0, out);
			const tailPh = pNorm * TAU;
			out.downwashPhase = (s0.downwashPhase + pNorm * 1.4) % 1;
			if (pNorm < .22) {
				const u = pNorm / .22;
				const s = smootherstep01(u);
				const snap = smootherstep01(Math.min(1, u * 1.35)) + bellC1(u / .85) * .08;
				const stall = smootherstep01((u - .52) / .48);
				const tremor = Math.sin(u * Math.PI * 8) * bellC1(u) * .09;
				out.bodyY = lerp(s0.bodyY, .62, snap) - stall * .1;
				out.bodyZ = lerp(s0.bodyZ, -.52, snap);
				out.torsoPitch = lerp(s0.torsoPitch, -.44, snap) + stall * .22 + tremor;
				out.torsoYaw = lerp(s0.torsoYaw, 0, s);
				out.torsoRoll = lerp(s0.torsoRoll, .12, s) + tremor * .8;
				out.neckPitch = lerp(s0.neckPitch, -.46, snap) + stall * .18;
				out.neckYaw = lerp(s0.neckYaw, .22, s);
				out.neckRoll = 0;
				out.headPitch = lerp(s0.headPitch, -.28, snap) + stall * .15;
				out.headYaw = lerp(s0.headYaw, 0, s);
				out.headRoll = 0;
				out.jawAngle = lerp(s0.jawAngle, 1.08, smootherstep01(u * 1.25));
				out.wingRootZL = lerp(s0.wingRootZL, .64, snap) + tremor * 1.4;
				out.wingRootZR = lerp(s0.wingRootZR, .5, snap) - tremor * 1.1;
				out.wingRootYL = lerp(s0.wingRootYL, .18, s);
				out.wingRootYR = lerp(s0.wingRootYR, .26, s);
				out.wingRootXL = lerp(s0.wingRootXL, -.18, snap);
				out.wingRootXR = lerp(s0.wingRootXR, -.18, snap);
				out.outerZL = lerp(s0.outerZL, .48, snap);
				out.outerZR = lerp(s0.outerZR, .36, snap);
				out.outerYL = lerp(s0.outerYL, .04, s);
				out.outerYR = lerp(s0.outerYR, .04, s);
				out.outerXL = 0;
				out.outerXR = 0;
				out.legXL = lerp(s0.legXL, -.42, snap);
				out.legXR = lerp(s0.legXR, -.42, snap);
				out.legYL = 0;
				out.legYR = 0;
				out.legZL = lerp(s0.legZL, .14, s);
				out.legZR = lerp(s0.legZR, .14, s);
				out.shinXL = lerp(s0.shinXL, .24, snap);
				out.shinXR = lerp(s0.shinXR, .2, snap);
				out.footXL = lerp(s0.footXL, .18, s);
				out.footXR = lerp(s0.footXR, .18, s);
				setTailWave(out, -.05, lerp(.13, .24, s), lerp(.2, .34, s), tailPh);
				out.tailFlaccid = 0;
				out.groundStandLock = 0;
				out.deathGroundLock = 0;
				out.lifeGlow = lerp(s0.lifeGlow, 1, s) + bellC1(u) * .44;
				out.wingSlam = lerp(s0.wingSlam, 0, s);
				out.downwashGain = lerp(s0.downwashGain, 0, s);
				out.deathImpact = 0;
				out.deathCool = 0;
				out.deathFade = 0;
				out.particleSlip = lerp(s0.particleSlip, 0, s);
				out.emberScale = lerp(s0.emberScale, 1.22, s) + bellC1(u) * .18;
			} else if (pNorm < .44) {
				const u = (pNorm - .22) / .22;
				const grav = Math.pow(u, 2.2);
				const smooth = smootherstep01(u);
				const airDrag = Math.pow(u, 1.4);
				out.bodyY = lerp(.52, DT_BODY_Y, grav);
				out.bodyZ = lerp(-.52, .18, smooth);
				out.torsoPitch = lerp(-.22, .1, smooth);
				out.torsoYaw = 0;
				out.torsoRoll = lerp(.12, .08, smooth);
				out.neckPitch = lerp(-.28, .14, smooth);
				out.neckYaw = lerp(.22, .26, smooth);
				out.neckRoll = 0;
				out.headPitch = lerp(-.13, .04, smooth);
				out.headYaw = 0;
				out.headRoll = 0;
				out.jawAngle = lerp(1.08, .68, smooth);
				out.wingRootZL = lerp(.64, .94, airDrag);
				out.wingRootZR = lerp(.5, .86, airDrag);
				out.wingRootYL = lerp(.18, .28, smooth);
				out.wingRootYR = lerp(.26, .34, smooth);
				out.wingRootXL = out.wingRootXR = lerp(-.18, .08, smooth);
				out.outerZL = lerp(.48, .66, airDrag);
				out.outerZR = lerp(.36, .58, airDrag);
				out.outerYL = .04;
				out.outerYR = .04;
				out.outerXL = 0;
				out.outerXR = 0;
				out.legXL = lerp(-.42, .08, smooth);
				out.legXR = lerp(-.42, .1, smooth);
				out.legYL = lerp(0, -.46, smooth);
				out.legYR = lerp(0, -.52, smooth);
				out.legZL = lerp(.14, 1.38, smooth);
				out.legZR = lerp(.14, 1.44, smooth);
				out.shinXL = lerp(.24, .14, smooth);
				out.shinXR = lerp(.2, .12, smooth);
				out.footXL = lerp(.18, .1, smooth);
				out.footXR = lerp(.18, .1, smooth);
				setTailWave(out, lerp(-.05, -.02, smooth), lerp(.24, .01, smooth), lerp(.34, .01, smooth), tailPh);
				out.tailFlaccid = smooth * .35;
				out.groundStandLock = 0;
				out.deathGroundLock = smootherstep01((u - .55) / .45);
				out.lifeGlow = lerp(1, .78, smooth);
				out.wingSlam = 0;
				out.downwashGain = 0;
				out.deathImpact = 0;
				out.deathCool = 0;
				out.deathFade = smoothstep01((u - .2) / .8);
				out.particleSlip = 0;
				out.emberScale = lerp(1.22, .92, smooth);
			} else if (pNorm < .66) {
				const u = (pNorm - .44) / .22;
				const thud = Math.sin(Math.min(1, u * 4.4) * Math.PI) * Math.exp(-u * 6.5) * .085;
				const shockJolt = Math.sin(u * Math.PI * 10) * Math.exp(-u * 7.5) * (1 - smoothstep01((u - .75) / .25)) * .035;
				const smooth = smootherstep01(u);
				const impactFlash = bellC1(u / .35);
				out.bodyY = DT_BODY_Y + thud;
				out.bodyZ = lerp(.18, .28, smooth);
				out.torsoPitch = lerp(.1, .44, smooth) - thud * .45 + shockJolt;
				out.torsoYaw = 0;
				out.torsoRoll = lerp(.08, .04, smooth);
				const uHead = Math.min(1, (pNorm - .44) / .11);
				const headDrop = Math.pow(uHead, 1.85);
				const headThud = bellC1((pNorm - .55) / .06) * .055;
				out.neckPitch = lerp(.14, .34, headDrop) - headThud;
				out.neckYaw = lerp(.26, .12, smooth);
				out.neckRoll = lerp(0, .06, headDrop);
				out.headPitch = lerp(.04, .12, headDrop) - headThud * .5;
				out.headYaw = lerp(0, .06, headDrop);
				out.headRoll = lerp(0, .2, headDrop);
				out.jawAngle = lerp(.68, .18, smooth) + headThud * 1.2;
				const uWR = Math.max(0, Math.min(1, (pNorm - .445) / .135));
				const dropWR = smootherstep01(uWR) * .25 + Math.pow(uWR, 2) * .75;
				const thudWR = bellC1((pNorm - .58) / .06) * .045;
				out.wingRootZR = lerp(.86, -.62, dropWR) + thudWR;
				out.outerZR = lerp(.58, .24, dropWR) - thudWR * .5;
				out.wingRootYR = lerp(.34, .14, dropWR);
				out.wingRootXR = lerp(.08, -.22, dropWR);
				out.outerXR = lerp(0, .02, dropWR);
				out.outerYR = lerp(.04, .04, dropWR);
				const uWL = Math.max(0, Math.min(1, (pNorm - .475) / .145));
				const dropWL = smootherstep01(uWL) * .25 + Math.pow(uWL, 2) * .75;
				const thudWL = bellC1((pNorm - .62) / .048) * .045;
				out.wingRootZL = lerp(.94, -.62, dropWL) + thudWL;
				out.outerZL = lerp(.66, .2, dropWL) - thudWL * .5;
				out.wingRootYL = lerp(.28, .18, dropWL);
				out.wingRootXL = lerp(.08, -.22, dropWL);
				out.outerXL = lerp(0, .02, dropWL);
				out.outerYL = lerp(.04, .06, dropWL);
				out.legXL = lerp(.08, .06, smooth);
				out.legXR = lerp(.1, .08, smooth);
				out.legYL = lerp(-.46, -.54, smooth);
				out.legYR = lerp(-.52, -.6, smooth);
				out.legZL = lerp(1.38, 1.5, smooth);
				out.legZR = lerp(1.44, 1.52, smooth);
				out.shinXL = lerp(.14, .08, smooth);
				out.shinXR = lerp(.12, .08, smooth);
				out.footXL = lerp(.1, .06, smooth);
				out.footXR = lerp(.1, .06, smooth);
				const uTail = Math.max(0, Math.min(1, (pNorm - .46) / .14));
				const dropTail = Math.pow(uTail, 2);
				const thudTail = bellC1((pNorm - .6) / .05) * .04;
				setTailWave(out, lerp(-.02, 0, smooth), lerp(.01, 0, smooth), lerp(.01, 0, smooth), tailPh);
				out.tailFlaccid = lerp(.35, 1, dropTail) - thudTail;
				out.groundStandLock = 0;
				out.deathGroundLock = 1;
				out.lifeGlow = lerp(.78, .46, smooth) + impactFlash * .48;
				out.wingSlam = 0;
				out.downwashGain = 0;
				out.deathImpact = u * .44;
				out.deathCool = smooth * .34;
				out.deathFade = 1;
				out.particleSlip = 0;
				out.emberScale = lerp(.92, .48, smooth) + impactFlash * .32;
			} else {
				const u = (pNorm - .66) / .34;
				const settle = smootherstep01(u);
				const exhale = bellC1(u / .36);
				out.bodyY = DT_BODY_Y + exhale * .055;
				out.bodyZ = .28;
				out.torsoPitch = .44 - exhale * .018;
				out.torsoYaw = 0;
				out.torsoRoll = .04;
				out.neckPitch = .34 - exhale * .022;
				out.neckYaw = .12;
				out.neckRoll = .06;
				out.headPitch = .12 + exhale * .014;
				out.headYaw = .06;
				out.headRoll = .2;
				out.jawAngle = lerp(.18, .1, settle) + exhale * .05;
				out.wingRootZR = -.62 + exhale * .018;
				out.wingRootZL = -.62 + exhale * .014;
				out.outerZR = .24 - exhale * .012;
				out.outerZL = .2 - exhale * .01;
				out.wingRootYR = .14;
				out.wingRootYL = .18;
				out.wingRootXR = -.22;
				out.wingRootXL = -.22;
				out.outerXR = .02;
				out.outerXL = .02;
				out.outerYR = .04;
				out.outerYL = .06;
				out.legXL = .06;
				out.legXR = .08;
				out.legYL = -.54;
				out.legYR = -.6;
				out.legZL = 1.5;
				out.legZR = 1.52;
				out.shinXL = .08;
				out.shinXR = .08;
				out.footXL = .06;
				out.footXR = .06;
				setTailWave(out, 0, 0, 0, tailPh);
				out.tailFlaccid = 1;
				out.groundStandLock = 0;
				out.deathGroundLock = 1;
				out.lifeGlow = lerp(.46, .16, settle);
				out.wingSlam = 0;
				out.downwashGain = 0;
				out.deathImpact = .44 + u * .56;
				out.deathCool = .34 + settle * .66;
				out.deathFade = 1;
				out.particleSlip = 0;
				out.emberScale = lerp(.48, .16, settle);
			}
			return out;
		}
		function sampleGroundRoar(pNorm, out) {
			const t = pNorm * ANIM_CLIPS.ground_roar.duration;
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(g0, out);
			const seg = (t0, t1) => smootherstep01((t - t0) / (t1 - t0));
			const pulse = (t0, t1) => bellC1((t - t0) / (t1 - t0));
			const env = seg(0, .34) * (1 - seg(3.56, 4.2));
			const coilIn = seg(.05, .68);
			const eRaw = seg(.64, 1.12);
			const eruptSnap = eRaw * .5 + Math.pow(eRaw, 1.85) * .5;
			const eOutRaw = seg(.7, 1.2);
			const eruptOuter = eOutRaw * .5 + Math.pow(eOutRaw, 1.85) * .5;
			const coil = coilIn * (1 - eruptSnap);
			const screamHold = eruptSnap * (1 - seg(2.96, 3.36));
			const wingStanceHold = eruptSnap * (1 - seg(3.5, 4.1));
			const wingOuterHold = eruptOuter * (1 - seg(3.54, 4.14));
			const glareHold = seg(2.96, 3.34) * (1 - seg(3.58, 4.14));
			const blastKick = pulse(.84, 1.42);
			const surge2 = pulse(1.66, 2.28);
			const vibEnv = seg(.92, 1.08) * (1 - seg(2.88, 3.16));
			const tremorHi = Math.sin(t * 32) * .011 * vibEnv;
			const tremorLo = Math.sin(t * 9.5) * .018 * vibEnv;
			const subtleSway = Math.sin((t - 1.05) * 2.6) * .06 * vibEnv;
			const stompLift = pulse(.56, .96);
			const stompStep = seg(.56, .96) * (1 - seg(3.48, 4.08));
			const returnLift = pulse(3.5, 4.06);
			const liftYR = stompLift * .34 + returnLift * .26;
			const targetBodyX = -.05 * stompStep + subtleSway * .8;
			const targetBodyY = GROUND_STAND_BODY_Y - .24 * coil - .12 * wingStanceHold + .08 * blastKick + .05 * surge2 - .06 * glareHold + tremorLo * .35;
			const targetBodyZ = .08 + .12 * coil - .08 * wingStanceHold + .06 * glareHold;
			out.bodyX = lerp(g0.bodyX, targetBodyX, env);
			out.bodyY = lerp(g0.bodyY, targetBodyY, env);
			out.bodyZ = lerp(g0.bodyZ, targetBodyZ, env);
			const targetTorsoP = .18 + .14 * coil - .28 * screamHold - .07 * blastKick - .04 * surge2 + .08 * glareHold + tremorLo * .38;
			out.torsoPitch = lerp(g0.torsoPitch, targetTorsoP, env);
			out.torsoYaw = lerp(g0.torsoYaw, subtleSway * 1.1, env);
			out.torsoRoll = lerp(g0.torsoRoll, .04 * stompLift - subtleSway * .6 + tremorHi * .55, env);
			const targetNeckP = -.14 + .22 * coil - .34 * screamHold - .1 * blastKick - .06 * surge2 + .1 * glareHold + tremorLo * .55;
			const targetHeadP = .08 + .1 * coil - .24 * screamHold - .06 * blastKick + .14 * glareHold + tremorHi * 1.15;
			out.neckPitch = lerp(g0.neckPitch, targetNeckP, env);
			out.neckYaw = lerp(g0.neckYaw, subtleSway * 1.6, env);
			out.neckRoll = lerp(g0.neckRoll, tremorHi * .65 - subtleSway * .5, env);
			out.headPitch = lerp(g0.headPitch, targetHeadP, env);
			out.headYaw = lerp(g0.headYaw, subtleSway * 1.1, env);
			out.headRoll = lerp(g0.headRoll, tremorHi * .95, env);
			const targetJaw = .22 + .14 * coil * seg(.22, .85) + .98 * screamHold + .1 * blastKick + .08 * surge2 - .1 * glareHold + tremorHi * 2.8 + tremorLo * 1.4;
			out.jawAngle = lerp(g0.jawAngle, Math.max(.12, Math.min(1.26, targetJaw)), env);
			const ankleZL = lerp(.5, .42, env);
			const ankleZR = lerp(-.936, -.34, stompStep);
			const ikL = solveHindLegIK(WALK_FLOOR_ANKLE_Y, ankleZL, out.bodyY, out.bodyZ, out.torsoPitch, GROUND_FLAT_FOOT_X, _legScratch);
			out.legXL = lerp(g0.legXL, ikL.legX, env);
			out.shinXL = lerp(g0.shinXL, ikL.shinX, env);
			out.footXL = lerp(g0.footXL, ikL.footX, env);
			out.footFlatL = 1;
			const ikR = solveHindLegIK(WALK_FLOOR_ANKLE_Y + liftYR, ankleZR, out.bodyY, out.bodyZ, out.torsoPitch, -.05 * stompLift, _legScratch);
			out.legXR = lerp(g0.legXR, ikR.legX, env);
			out.shinXR = lerp(g0.shinXR, ikR.shinX, env);
			out.footXR = lerp(g0.footXR, ikR.footX, env);
			out.footFlatR = 1;
			out.legYL = lerp(g0.legYL, -.14 * wingStanceHold - .05, env);
			out.legYR = lerp(g0.legYR, -.14 * wingStanceHold - .05, env);
			out.legZL = lerp(g0.legZL, .14 * wingStanceHold + .06, env);
			out.legZR = lerp(g0.legZR, .14 * wingStanceHold + .06 + .04 * stompLift, env);
			const wZ = .24 - .16 * coil + .04 * wingStanceHold + .08 * blastKick + .06 * surge2 + tremorHi * 1.1;
			const wY = .14 + .12 * coil - .72 * wingStanceHold - .06 * blastKick;
			const wX = -.1 + .08 * coil - .18 * wingStanceHold;
			const oZ = -.22 - .12 * coil + .38 * wingOuterHold + .08 * blastKick + .06 * surge2 + Math.sin(t * 14) * .028 * vibEnv;
			const oY = .06 + .06 * coil - .24 * wingOuterHold;
			out.wingRootZL = lerp(g0.wingRootZL, wZ, env);
			out.wingRootZR = lerp(g0.wingRootZR, wZ, env);
			out.wingRootYL = lerp(g0.wingRootYL, wY, env);
			out.wingRootYR = lerp(g0.wingRootYR, wY, env);
			out.wingRootXL = lerp(g0.wingRootXL, wX, env);
			out.wingRootXR = lerp(g0.wingRootXR, wX, env);
			out.outerZL = lerp(g0.outerZL, oZ, env);
			out.outerZR = lerp(g0.outerZR, oZ, env);
			out.outerYL = lerp(g0.outerYL, oY, env);
			out.outerYR = lerp(g0.outerYR, oY, env);
			out.outerXL = lerp(g0.outerXL, .02, env);
			out.outerXR = lerp(g0.outerXR, .02, env);
			const tailPh = -.65 + t * 3;
			out.tailPitchBase = lerp(g0.tailPitchBase, .01 + .04 * coil + .05 * wingStanceHold, env);
			out.tailPitchCos = lerp(g0.tailPitchCos, (.04 + .04 * screamHold) * Math.cos(tailPh), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, (.04 + .04 * screamHold) * Math.sin(tailPh), env);
			out.tailYawCos = lerp(g0.tailYawCos, (.12 + .14 * screamHold) * Math.cos(tailPh), env);
			out.tailYawSin = lerp(g0.tailYawSin, (.12 + .14 * screamHold) * Math.sin(tailPh), env);
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			out.roarTime = t;
			out.roarActive = seg(.06, .18) * (1 - seg(3.82, 4.16));
			out.roarCharge = seg(.12, .55) * (1 - seg(.9, .99));
			out.roarBlast = seg(.93, 1.01) * (1 - seg(2.96, 3.38));
			out.roarStomp = Math.max(0, Math.min(1, (t - .94) / 3.2));
			out.lifeGlow = g0.lifeGlow + (.08 * screamHold + .06 * blastKick + .05 * surge2 + tremorLo * .8) * env;
			out.wingSlam = Math.min(1.45, g0.wingSlam + (.95 * blastKick + .55 * surge2) * env);
			out.downwashPhase = (g0.downwashPhase + pNorm * 2.2) % 1;
			out.downwashGain = g0.downwashGain * (1 - .9 * env);
			out.emberScale = g0.emberScale * (1 - .72 * env);
			out.particleSlip = g0.particleSlip + (.55 * screamHold + .65 * blastKick) * env;
			return out;
		}
		function sampleGroundBreathAttack(pNorm, out) {
			const t = pNorm * ANIM_CLIPS.ground_breath_attack.duration;
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(g0, out);
			const env = smootherstep01(t / .55) * (1 - smootherstep01((t - 4.45) / 1.15));
			const charge = smootherstep01(t / 1.05) * (1 - smootherstep01((t - 1.05) / .44));
			const blast = smootherstep01((t - 1.12) / .38) * (1 - smootherstep01((t - 4.22) / .38));
			const igniteKick = bellC1((t - 1.18) / .72);
			const cutoffSnap = bellC1((t - 4.28) / .68);
			const tremorHi = Math.sin(t * 28) * .008 * blast;
			const tremorLo = Math.sin(t * 9.5) * .016 * blast;
			const sweep = Math.sin((t - 1.45) * 1.85) * .055 * blast;
			const targetBodyX = .02 + sweep * .32;
			const targetBodyY = -2.17 + charge * .16 - blast * .08 - igniteKick * .06 + cutoffSnap * .08 + Math.sin(t * 6.5) * .014 * blast;
			const targetBodyZ = .06 - charge * .28 + igniteKick * .22 - blast * .2 - cutoffSnap * .1;
			out.bodyX = lerp(g0.bodyX, targetBodyX, env);
			out.bodyY = lerp(g0.bodyY, targetBodyY, env);
			out.bodyZ = lerp(g0.bodyZ, targetBodyZ, env);
			const targetTorsoP = .14 - charge * .26 + blast * .02 + igniteKick * .05 - cutoffSnap * .1 + tremorLo * .32;
			out.torsoPitch = lerp(g0.torsoPitch, targetTorsoP, env);
			out.torsoYaw = lerp(g0.torsoYaw, sweep * .65, env);
			out.torsoRoll = lerp(g0.torsoRoll, tremorHi * .6 - sweep * .35, env);
			const targetNeckP = -.22 - charge * .22 + blast * .06 + igniteKick * .04 - cutoffSnap * .08 + tremorLo * .32;
			const targetHeadP = .08 - charge * .14 + blast * .02 + tremorHi * .7 - cutoffSnap * .06;
			out.neckPitch = lerp(g0.neckPitch, targetNeckP, env);
			out.neckYaw = lerp(g0.neckYaw, sweep * .55, env);
			out.neckRoll = lerp(g0.neckRoll, 0, env);
			out.headPitch = lerp(g0.headPitch, targetHeadP, env);
			out.headYaw = lerp(g0.headYaw, sweep * .25, env);
			out.headRoll = lerp(g0.headRoll, tremorHi * .5, env);
			const targetJaw = .3 + charge * .5 + blast * .8 + tremorHi * 2 + tremorLo * 1.1 - cutoffSnap * .22;
			out.jawAngle = lerp(g0.jawAngle, Math.max(.2, Math.min(1.16, targetJaw)), env);
			const ankleZL = lerp(.5, .44, env);
			const ankleZR = lerp(-.936, -.82, env);
			const ikL = solveHindLegIK(WALK_FLOOR_ANKLE_Y, ankleZL, out.bodyY, out.bodyZ, out.torsoPitch, GROUND_FLAT_FOOT_X, _legScratch);
			out.legXL = lerp(g0.legXL, ikL.legX, env);
			out.shinXL = lerp(g0.shinXL, ikL.shinX, env);
			out.footXL = lerp(g0.footXL, ikL.footX, env);
			out.footFlatL = 1;
			const ikR = solveHindLegIK(WALK_FLOOR_ANKLE_Y, ankleZR, out.bodyY, out.bodyZ, out.torsoPitch, GROUND_FLAT_FOOT_X, _legScratch);
			out.legXR = lerp(g0.legXR, ikR.legX, env);
			out.shinXR = lerp(g0.shinXR, ikR.shinX, env);
			out.footXR = lerp(g0.footXR, ikR.footX, env);
			out.footFlatR = 1;
			out.legYL = lerp(g0.legYL, -.08, env);
			out.legYR = lerp(g0.legYR, -.08, env);
			out.legZL = lerp(g0.legZL, .08 + blast * .04, env);
			out.legZR = lerp(g0.legZR, .08 + blast * .04, env);
			const bWingZ = .26 + charge * .44 - blast * .06 - igniteKick * .16 + cutoffSnap * .18 + Math.sin(t * 7.5) * .03 * blast + tremorHi * .9;
			const bWingY = .1 - charge * .16 - blast * .1;
			const bWingX = -.1 - charge * .14 - blast * .1;
			const bOuterZ = -.14 + charge * .34 - blast * .04 - igniteKick * .14 + Math.sin(t * 7.5 - .7) * .04 * blast;
			const bOuterY = .04 - charge * .06;
			out.wingRootZL = lerp(g0.wingRootZL, bWingZ, env);
			out.wingRootZR = lerp(g0.wingRootZR, bWingZ, env);
			out.wingRootYL = lerp(g0.wingRootYL, bWingY, env);
			out.wingRootYR = lerp(g0.wingRootYR, bWingY, env);
			out.wingRootXL = lerp(g0.wingRootXL, bWingX, env);
			out.wingRootXR = lerp(g0.wingRootXR, bWingX, env);
			out.outerZL = lerp(g0.outerZL, bOuterZ, env);
			out.outerZR = lerp(g0.outerZR, bOuterZ, env);
			out.outerYL = lerp(g0.outerYL, bOuterY, env);
			out.outerYR = lerp(g0.outerYR, bOuterY, env);
			const tailPhase = -.65 + t * 2.6;
			out.tailPitchBase = lerp(-.038, -.045, blast * env);
			out.tailPitchCos = lerp(g0.tailPitchCos, .035 * Math.cos(tailPhase), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, .035 * Math.sin(tailPhase), env);
			out.tailYawCos = lerp(g0.tailYawCos, .08 * Math.cos(tailPhase) - sweep * .9, env);
			out.tailYawSin = lerp(g0.tailYawSin, .08 * Math.sin(tailPhase), env);
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			out.lifeGlow = g0.lifeGlow + (charge * .52 + blast * .76 + igniteKick * .32 + tremorLo * 2.5) * env;
			out.wingSlam = Math.min(1.4, g0.wingSlam + (igniteKick * .75 + blast * .36) * env);
			out.downwashPhase = (g0.downwashPhase + pNorm * 2) % 1;
			out.downwashGain = g0.downwashGain + (charge * .14 + igniteKick * .6 + blast * .35) * env;
			out.emberScale = g0.emberScale + (charge * .3 + blast * .54 + igniteKick * .24) * env;
			out.particleSlip = g0.particleSlip + (blast * .65 + igniteKick * .28) * env;
			return out;
		}
		function sampleGroundBreathSweep(pNorm, out) {
			const t = pNorm * ANIM_CLIPS.ground_breath_sweep.duration;
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(g0, out);
			const seg = (t0, t1) => smootherstep01((t - t0) / (t1 - t0));
			const pulse = (t0, t1) => bellC1((t - t0) / (t1 - t0));
			const env = seg(0, .5) * (1 - seg(4.5, 5.6));
			const charge = seg(0, 1.05) * (1 - seg(1.05, 1.48));
			const blast = seg(1.12, 1.5) * (1 - seg(4.22, 4.58));
			const igniteKick = pulse(1.18, 1.9);
			const cutoffSnap = pulse(4.24, 4.96);
			const sweepCurve = (tStart, tEnd) => {
				const u = Math.max(0, Math.min(1, (t - tStart) / (tEnd - tStart)));
				return -1 + 2 * (smootherstep01(u) * .72 + u * .28);
			};
			const aimEngage = seg(.1, 1.05);
			const torsoSweep = aimEngage * sweepCurve(1.26, 4.3);
			const neckSweep = aimEngage * sweepCurve(1.34, 4.36);
			const headSweep = aimEngage * sweepCurve(1.4, 4.42);
			const centerDip = Math.max(0, 1 - neckSweep * neckSweep) * blast;
			const tremorHi = Math.sin(t * 28) * .008 * blast;
			const tremorLo = Math.sin(t * 9.5) * .016 * blast;
			const targetBodyX = .02 + torsoSweep * .24;
			const targetBodyY = -2.17 + charge * .18 - blast * .06 - centerDip * .02 - igniteKick * .05 + cutoffSnap * .08 + Math.sin(t * 6.5) * .014 * blast;
			const targetBodyZ = .06 - charge * .3 + igniteKick * .22 - blast * .22 - cutoffSnap * .1;
			out.bodyX = lerp(g0.bodyX, targetBodyX, env);
			out.bodyY = lerp(g0.bodyY, targetBodyY, env);
			out.bodyZ = lerp(g0.bodyZ, targetBodyZ, env);
			const targetTorsoP = .13 - charge * .26 + blast * .01 + centerDip * .015 + igniteKick * .04 - cutoffSnap * .1 + tremorLo * .32;
			out.torsoPitch = lerp(g0.torsoPitch, targetTorsoP, env);
			out.torsoYaw = lerp(g0.torsoYaw, torsoSweep * .38, env);
			out.torsoRoll = lerp(g0.torsoRoll, -torsoSweep * .09 + tremorHi * .55, env);
			const targetNeckP = -.23 - charge * .22 + blast * .05 + centerDip * .015 + igniteKick * .03 - cutoffSnap * .08 + tremorLo * .32;
			const targetHeadP = .07 - charge * .14 + blast * .02 + centerDip * .01 + tremorHi * .7 - cutoffSnap * .06;
			out.neckPitch = lerp(g0.neckPitch, targetNeckP, env);
			out.neckYaw = lerp(g0.neckYaw, neckSweep * .44, env);
			out.neckRoll = lerp(g0.neckRoll, -neckSweep * .07, env);
			out.headPitch = lerp(g0.headPitch, targetHeadP, env);
			out.headYaw = lerp(g0.headYaw, headSweep * .22, env);
			out.headRoll = lerp(g0.headRoll, -headSweep * .06 + tremorHi * .5, env);
			const targetJaw = .3 + charge * .5 + blast * .82 + tremorHi * 2 + tremorLo * 1.1 - cutoffSnap * .24;
			out.jawAngle = lerp(g0.jawAngle, Math.max(.2, Math.min(1.18, targetJaw)), env);
			const ankleZL = lerp(.5, .44, env);
			const ankleZR = lerp(-.936, -.78, env);
			const ikL = solveHindLegIK(WALK_FLOOR_ANKLE_Y, ankleZL, out.bodyY, out.bodyZ, out.torsoPitch, GROUND_FLAT_FOOT_X, _legScratch);
			out.legXL = lerp(g0.legXL, ikL.legX, env);
			out.shinXL = lerp(g0.shinXL, ikL.shinX, env);
			out.footXL = lerp(g0.footXL, ikL.footX, env);
			out.footFlatL = 1;
			const ikR = solveHindLegIK(WALK_FLOOR_ANKLE_Y, ankleZR, out.bodyY, out.bodyZ, out.torsoPitch, GROUND_FLAT_FOOT_X, _legScratch);
			out.legXR = lerp(g0.legXR, ikR.legX, env);
			out.shinXR = lerp(g0.shinXR, ikR.shinX, env);
			out.footXR = lerp(g0.footXR, ikR.footX, env);
			out.footFlatR = 1;
			out.legYL = lerp(g0.legYL, -.08 - torsoSweep * .14, env);
			out.legYR = lerp(g0.legYR, -.08 - torsoSweep * .14, env);
			out.legZL = lerp(g0.legZL, .1 + blast * .05, env);
			out.legZR = lerp(g0.legZR, .1 + blast * .05, env);
			const leftClear = Math.max(0, -torsoSweep);
			const rightClear = Math.max(0, torsoSweep);
			const baseWingZ = .26 + charge * .4 - blast * .05 - igniteKick * .14 + cutoffSnap * .16 + Math.sin(t * 7.5) * .025 * blast + tremorHi * .85;
			const baseWingY = .12 - charge * .14 - blast * .06;
			const baseWingX = -.1 - charge * .12 - blast * .08;
			const baseOuterZ = -.14 + charge * .3 - blast * .03 - igniteKick * .12 + Math.sin(t * 7.5 - .7) * .035 * blast;
			out.wingRootZL = lerp(g0.wingRootZL, baseWingZ + leftClear * .14 - rightClear * .08, env);
			out.wingRootZR = lerp(g0.wingRootZR, baseWingZ + rightClear * .14 - leftClear * .08, env);
			out.wingRootYL = lerp(g0.wingRootYL, baseWingY + leftClear * .24 - rightClear * .1, env);
			out.wingRootYR = lerp(g0.wingRootYR, baseWingY + rightClear * .24 - leftClear * .1, env);
			out.wingRootXL = lerp(g0.wingRootXL, baseWingX - leftClear * .08, env);
			out.wingRootXR = lerp(g0.wingRootXR, baseWingX - rightClear * .08, env);
			out.outerZL = lerp(g0.outerZL, baseOuterZ + leftClear * .12, env);
			out.outerZR = lerp(g0.outerZR, baseOuterZ + rightClear * .12, env);
			out.outerYL = lerp(g0.outerYL, .04 + leftClear * .1, env);
			out.outerYR = lerp(g0.outerYR, .04 + rightClear * .1, env);
			const tailPhase = -.65 + t * 2.4;
			out.tailPitchBase = lerp(g0.tailPitchBase, .01 + .02 * charge + .01 * blast, env);
			out.tailPitchCos = lerp(g0.tailPitchCos, .032 * Math.cos(tailPhase), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, .032 * Math.sin(tailPhase), env);
			out.tailYawCos = lerp(g0.tailYawCos, .06 * Math.cos(tailPhase) - torsoSweep * .34, env);
			out.tailYawSin = lerp(g0.tailYawSin, .06 * Math.sin(tailPhase) - torsoSweep * .18, env);
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			out.lifeGlow = g0.lifeGlow + (charge * .54 + blast * .8 + igniteKick * .34 + tremorLo * 2.5) * env;
			out.wingSlam = Math.min(1.4, g0.wingSlam + (igniteKick * .78 + blast * .38) * env);
			out.downwashPhase = (g0.downwashPhase + pNorm * 2) % 1;
			out.downwashGain = g0.downwashGain + (charge * .14 + igniteKick * .62 + blast * .38) * env;
			out.emberScale = g0.emberScale + (charge * .3 + blast * .56 + igniteKick * .24) * env;
			out.particleSlip = g0.particleSlip + (blast * .7 + igniteKick * .3) * env;
			return out;
		}
		function sampleGroundDeath(pNorm, out) {
			const dur = ANIM_CLIPS.ground_death.duration;
			const t = pNorm * dur;
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(g0, out);
			const seg = (t0, t1) => smootherstep01((t - t0) / (t1 - t0));
			const pulse = (t0, t1) => bellC1((t - t0) / (t1 - t0));
			const fallCurve = (t0, t1, pow = 2.05) => {
				const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
				return smootherstep01(u) * .28 + Math.pow(u, pow) * .72;
			};
			const hitWhip = pulse(0, 1.25);
			const stepLift = pulse(.22, .76);
			const stepDone = seg(.22, .76);
			const kneelDrop = seg(.78, 1.55);
			const lastRoar = pulse(1.25, 2.08);
			const tremor = Math.sin(t * 21) * (pulse(.05, .75) * .065 + pulse(1.2, 2.1) * .055);
			const topple = fallCurve(1.98, 2.75, 2.1);
			const toppleSmooth = seg(1.95, 2.75);
			const slamU = Math.max(0, Math.min(1, (t - 2.75) / 1.15));
			const torsoRock = t > 2.75 ? Math.sin(Math.min(1, slamU * 3.8) * Math.PI) * Math.exp(-slamU * 5.2) * .085 : 0;
			const shockJolt = t > 2.75 ? Math.sin(slamU * Math.PI * 9) * Math.exp(-slamU * 6.5) * (1 - smoothstep01((slamU - .7) / .3)) * .032 : 0;
			const headCrash = fallCurve(2.58, 3.22, 1.85);
			const headBounce = pulse(3.16, 3.5) * .055;
			const wingLFlat = seg(2.05, 2.95);
			const wingRHigh = pulse(2, 3.05);
			const wingRDrop = fallCurve(2.85, 3.68, 2.05);
			const wingRBounce = pulse(3.6, 3.98) * .048;
			const tailWhip = fallCurve(2.45, 3.45, 1.85);
			const tailBounce = pulse(3.38, 3.7) * .035;
			const legTwitch = pulse(3.58, 4.02);
			const exhale = pulse(4.08, 4.92);
			const deadSettle = seg(2.75, 5.25);
			const GD_BODY_Y = -3.16;
			const standingX = lerp(g0.bodyX, .44, hitWhip) - kneelDrop * .56;
			const standingY = lerp(g0.bodyY, -2.31, hitWhip) - kneelDrop * .24 + lastRoar * .14;
			const standingZ = lerp(g0.bodyZ, -.38, stepDone) - hitWhip * .14 + kneelDrop * .12;
			out.bodyX = lerp(standingX, -.34, toppleSmooth) + torsoRock * .35;
			out.bodyY = lerp(standingY, GD_BODY_Y, topple) + torsoRock * .85 + exhale * .055;
			out.bodyZ = lerp(standingZ, .18, toppleSmooth) + headCrash * .08;
			const standPitch = lerp(g0.torsoPitch, -.14, hitWhip) + kneelDrop * .24 - lastRoar * .32 + tremor * .9;
			const standYaw = lerp(g0.torsoYaw, -.34, hitWhip) + kneelDrop * .48 - lastRoar * .16;
			const standRoll = lerp(g0.torsoRoll, -.14, hitWhip) + kneelDrop * .34;
			out.torsoPitch = lerp(standPitch, .48, toppleSmooth) - torsoRock * .42 + shockJolt - exhale * .022;
			out.torsoYaw = lerp(standYaw, .32, toppleSmooth);
			out.torsoRoll = lerp(standRoll, .38, topple) - torsoRock * .58 + exhale * .014;
			const standNeckP = lerp(g0.neckPitch, -.46, hitWhip) + kneelDrop * .32 - lastRoar * .48;
			const standNeckY = lerp(g0.neckYaw, -.38, hitWhip) + kneelDrop * .56 - lastRoar * .22;
			const standHeadP = lerp(g0.headPitch, -.24, hitWhip) + kneelDrop * .16 - lastRoar * .22;
			const standJaw = lerp(g0.jawAngle, .96, hitWhip) + lastRoar * .82;
			out.neckPitch = lerp(standNeckP, .16, toppleSmooth) + headCrash * .24 - headBounce - exhale * .022;
			out.neckYaw = lerp(standNeckY, .12, toppleSmooth) + headCrash * .04;
			out.neckRoll = lerp(g0.neckRoll, .04, toppleSmooth) + headCrash * .04;
			out.headPitch = lerp(standHeadP, .04, toppleSmooth) + headCrash * .08 - headBounce * .5 + exhale * .014;
			out.headYaw = lerp(g0.headYaw, .04, toppleSmooth) + headCrash * .04;
			out.headRoll = lerp(g0.headRoll, .02, toppleSmooth) - headCrash * .14;
			out.jawAngle = lerp(Math.min(1.14, standJaw), .5, toppleSmooth) - headCrash * .38 + headBounce * 1.1 - deadSettle * .05 + exhale * .05;
			const ankleZL = lerp(.5, 0, stepDone * .65 + kneelDrop * .35);
			const ankleZR = lerp(-.936, -1.04, stepDone) + kneelDrop * .24;
			const liftYR = stepLift * .34;
			const ikL = solveHindLegIK(WALK_FLOOR_ANKLE_Y, ankleZL, standingY, standingZ, standPitch, GROUND_FLAT_FOOT_X, _legScratch);
			const sLegXL = ikL.legX;
			const sShinXL = ikL.shinX;
			const sFootXL = ikL.footX;
			const ikR = solveHindLegIK(WALK_FLOOR_ANKLE_Y + liftYR, ankleZR, standingY, standingZ, standPitch, -stepLift * .05, _legScratch);
			const sLegXR = ikR.legX;
			const sShinXR = ikR.shinX;
			const sFootXR = ikR.footX;
			const legLGive = seg(1.58, 2.22);
			const legRGive = seg(1.82, 2.52);
			out.legXL = lerp(sLegXL, -.18, legLGive);
			out.shinXL = lerp(sShinXL, .22, legLGive);
			out.footXL = lerp(sFootXL, .08, legLGive);
			out.legYL = lerp(g0.legYL, -.44, legLGive);
			out.legZL = lerp(g0.legZL, 1.62, legLGive);
			const upperLegDrop = fallCurve(2.25, 3.15, 1.85);
			out.legXR = lerp(sLegXR, .14, upperLegDrop) - legTwitch * .1;
			out.shinXR = lerp(sShinXR, .04, upperLegDrop) + legTwitch * .14;
			out.footXR = lerp(sFootXR, .18, upperLegDrop) - legTwitch * .1;
			out.legYR = lerp(g0.legYR, -.22, upperLegDrop);
			out.legZR = lerp(g0.legZR, .56, legRGive * .45 + upperLegDrop * .55) - legTwitch * .05;
			out.footFlatL = 1 - seg(2.05, 2.58);
			out.footFlatR = 1 - seg(2.05, 2.58);
			const wZLStand = lerp(g0.wingRootZL, .74, hitWhip) - kneelDrop * .46 + lastRoar * .18 + tremor * 1.4;
			const wYLStand = lerp(g0.wingRootYL, .06, hitWhip) + kneelDrop * .12;
			const wXLStand = lerp(g0.wingRootXL, -.22, hitWhip) + kneelDrop * .1;
			const oZLStand = lerp(g0.outerZL, .42, hitWhip) + kneelDrop * .28;
			out.wingRootZL = lerp(wZLStand, -.08, wingLFlat) + exhale * .015;
			out.wingRootYL = lerp(wYLStand, .2, wingLFlat);
			out.wingRootXL = lerp(wXLStand, -.14, wingLFlat);
			out.outerZL = lerp(oZLStand, .08, wingLFlat) - exhale * .01;
			out.outerYL = lerp(g0.outerYL, .08, wingLFlat);
			out.outerXL = lerp(g0.outerXL, .02, wingLFlat);
			const wZRFlail = lerp(g0.wingRootZR, .48, hitWhip) + kneelDrop * .38 + lastRoar * .34 - tremor * 1.1 + wingRHigh * .56;
			const oZRStand = lerp(g0.outerZR, .28, hitWhip) + kneelDrop * .24 + lastRoar * .22 + wingRHigh * .38;
			out.wingRootZR = lerp(wZRFlail, -1.24, wingRDrop) + wingRBounce + exhale * .022;
			out.wingRootYR = lerp(g0.wingRootYR, .18, toppleSmooth) + wingRDrop * .06;
			out.wingRootXR = lerp(g0.wingRootXR, -.22, wingRDrop);
			out.outerZR = lerp(oZRStand, .44, wingRDrop) - wingRBounce * .55 - exhale * .014;
			out.outerYR = lerp(g0.outerYR, .05, wingRDrop);
			out.outerXL = lerp(g0.outerXL, .02, wingLFlat);
			out.outerXR = lerp(g0.outerXR, .04, wingRDrop);
			const tailPh = -.65 + pNorm * TAU * 1.15;
			const tailAmp = 1 - seg(2.05, 3.15);
			setTailWave(out, lerp(-.038, .04, hitWhip + lastRoar * .5) * tailAmp, lerp(.042, .12, hitWhip) * tailAmp, lerp(.19, .34, hitWhip + kneelDrop * .4) * tailAmp, tailPh);
			out.tailFlaccid = seg(2.05, 2.75) * .36 + tailWhip * .64 - tailBounce;
			out.groundStandLock = 1 - seg(1.94, 2.34);
			out.deathGroundLock = seg(2.08, 2.58);
			const impactFlash = pulse(2.75, 3.3);
			const impactProg = Math.max(0, Math.min(1, (t - 2.75) / (dur - 2.75)));
			out.lifeGlow = lerp(g0.lifeGlow, 1.08, hitWhip) + lastRoar * .44 + impactFlash * .46 - deadSettle * .86;
			out.lifeGlow = Math.max(.14, out.lifeGlow);
			out.wingSlam = hitWhip * .25 + lastRoar * .35;
			out.downwashPhase = (g0.downwashPhase + Math.min(2.05, t) * .35) % 1;
			out.downwashGain = g0.downwashGain * (1 - seg(1.4, 2.2)) + stepLift * .06;
			out.deathImpact = impactProg;
			out.deathCool = seg(2.75, 5.2);
			out.deathFade = seg(2.15, 2.75);
			out.particleSlip = g0.particleSlip * (1 - seg(1.6, 2.4));
			out.emberScale = Math.max(.14, lerp(g0.emberScale, 1.26, hitWhip + lastRoar * .5) + impactFlash * .32 - deadSettle * .92);
			return out;
		}
		const DEMO_SEGMENTS = [
			{
				clip: "hover_idle",
				dur: 2.4
			},
			{
				clip: "land",
				dur: 2
			},
			{
				clip: "ground_roar",
				dur: 4.2
			},
			{
				clip: "ground_walk",
				dur: 4.8
			},
			{
				clip: "ground_breath_attack",
				dur: 5.6
			},
			{
				clip: "takeoff",
				dur: 1.85
			},
			{
				clip: "hover_to_fly",
				dur: 1.5
			},
			{
				clip: "fly_forward",
				dur: 3.6
			},
			{
				clip: "fly_to_hover",
				dur: 1.5
			},
			{
				clip: "cast_fireball",
				dur: 2.4
			},
			{
				clip: "breath_attack",
				dur: 5.6
			},
			{
				clip: "death",
				dur: 4.6
			},
			{
				clip: "respawn",
				dur: 1.8
			}
		];
		function sampleDemoSequence(localTime, out) {
			out.roarTime = 0;
			out.roarActive = 0;
			out.roarCharge = 0;
			out.roarBlast = 0;
			out.roarStomp = 0;
			let t = (localTime % ANIM_CLIPS.demo_sequence.duration + ANIM_CLIPS.demo_sequence.duration) % ANIM_CLIPS.demo_sequence.duration;
			for (let i = 0; i < DEMO_SEGMENTS.length; i++) {
				const seg = DEMO_SEGMENTS[i];
				if (t < seg.dur || i === DEMO_SEGMENTS.length - 1) {
					const segNorm = Math.min(1, t / seg.dur);
					if (seg.clip === "hover_idle") return sampleHoverIdle(segNorm, out);
					if (seg.clip === "land") return sampleLand(segNorm, out);
					if (seg.clip === "ground_roar") return sampleGroundRoar(segNorm, out);
					if (seg.clip === "ground_walk") return sampleGroundWalk(t / ANIM_CLIPS.ground_walk.duration % 1, out);
					if (seg.clip === "ground_breath_attack") return sampleGroundBreathAttack(segNorm, out);
					if (seg.clip === "takeoff") return sampleTakeoff(segNorm, out);
					if (seg.clip === "hover_to_fly") return sampleHoverToFly(segNorm, out);
					if (seg.clip === "fly_forward") return sampleFlyForward(t / ANIM_CLIPS.fly_forward.duration % 1, out);
					if (seg.clip === "fly_to_hover") return sampleFlyToHover(segNorm, out);
					if (seg.clip === "cast_fireball") return sampleCastFireball(segNorm, out);
					if (seg.clip === "breath_attack") return sampleBreathAttack(segNorm, out);
					if (seg.clip === "death") return sampleDeath(segNorm, out);
					return blendPosesInto(sampleDeath(1, _poseA), sampleHoverIdle(0, _poseB), smootherstep01(segNorm), out);
				}
				t -= seg.dur;
			}
			return sampleHoverIdle(0, out);
		}
		function sampleClipByName(name, localTime, pNorm, out) {
			out.roarTime = 0;
			out.roarActive = 0;
			out.roarCharge = 0;
			out.roarBlast = 0;
			out.roarStomp = 0;
			if (name === "hover_idle") return sampleHoverIdle(pNorm, out);
			if (name === "land") return sampleLand(pNorm, out);
			if (name === "ground_roar") return sampleGroundRoar(pNorm, out);
			if (name === "ground_walk") return sampleGroundWalk(pNorm, out);
			if (name === "ground_breath_attack") return sampleGroundBreathAttack(pNorm, out);
			if (name === "ground_breath_sweep") return sampleGroundBreathSweep(pNorm, out);
			if (name === "ground_death") return sampleGroundDeath(pNorm, out);
			if (name === "takeoff") return sampleTakeoff(pNorm, out);
			if (name === "fly_forward") return sampleFlyForward(pNorm, out);
			if (name === "hover_to_fly") return sampleHoverToFly(pNorm, out);
			if (name === "fly_to_hover") return sampleFlyToHover(pNorm, out);
			if (name === "cast_fireball") return sampleCastFireball(pNorm, out);
			if (name === "breath_attack") return sampleBreathAttack(pNorm, out);
			if (name === "death") return sampleDeath(pNorm, out);
			if (name === "demo_sequence") return sampleDemoSequence(localTime, out);
			return sampleHoverIdle(pNorm, out);
		}
		const _groundTestV = new THREE.Vector3();
		const _footDeformV = new THREE.Vector3();
		function localToRootY(obj, localPt) {
			_groundTestV.copy(localPt).applyMatrix4(obj.matrixWorld);
			return _groundTestV.y - root.matrixWorld.elements[13];
		}
		function deformFootPointJS(p, flatAmt, dst) {
			dst.copy(p);
			if (flatAmt < .001) return dst;
			const dist = Math.hypot(p.z, Math.min(0, p.y));
			const w = flatAmt * smoothstep01((dist - .05) / .15);
			let fx = p.x, fy = p.y, fz = p.z;
			if (p.z >= -.02) {
				const down = Math.max(0, -p.y - .04);
				fz = p.z + down * .9;
				fy = lerp(p.y, -.175 + (p.y + .175) * .14, smoothstep01((p.z + down - .02) / .32));
				fx = p.x * (1 + smoothstep01((p.z + down - .06) / .39) * .36);
			} else {
				const downR = Math.max(0, -p.y - .02);
				fz = p.z - downR * .78;
				fy = lerp(p.y, -.165 + (p.y + .165) * .22, smoothstep01((-p.z + downR - .02) / .26));
			}
			dst.set(lerp(p.x, fx, w), lerp(p.y, fy, w), lerp(p.z, fz, w));
			return dst;
		}
		function applyPose(pose, pTime, pNorm, clipMeta) {
			dragonBody.position.x = pose.bodyX;
			dragonBody.position.y = pose.bodyY;
			dragonBody.position.z = pose.bodyZ;
			torsoGroup.rotation.set(pose.torsoPitch, pose.torsoYaw, pose.torsoRoll);
			neckGroup.rotation.set(pose.neckPitch, pose.neckYaw, pose.neckRoll);
			headGroup.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll);
			lowerJawGroup.rotation.x = pose.jawAngle;
			const jawHalf = Math.max(0, pose.jawAngle) * .5;
			fireballSocket.position.set(0, -.12 - Math.sin(jawHalf) * .66, .94);
			roarMouthGroup.position.set(0, -.18 - Math.sin(jawHalf) * .56, 1.48);
			roarMouthGroup.rotation.x = .08;
			for (let i = 0; i < wingRigs.length; i++) {
				const rig = wingRigs[i];
				const s = rig.side;
				const wrZ = s > 0 ? pose.wingRootZR : pose.wingRootZL;
				const wrY = s > 0 ? pose.wingRootYR : pose.wingRootYL;
				const wrX = s > 0 ? pose.wingRootXR : pose.wingRootXL;
				const oZ = s > 0 ? pose.outerZR : pose.outerZL;
				const oY = s > 0 ? pose.outerYR : pose.outerYL;
				const oX = s > 0 ? pose.outerXR : pose.outerXL;
				rig.wingRoot.rotation.set(wrX, s * wrY, s * wrZ);
				rig.outerWing.rotation.set(oX, s * oY, s * oZ);
			}
			for (let i = 0; i < legRigs.length; i++) {
				const rig = legRigs[i];
				const s = rig.side;
				const lX = s > 0 ? pose.legXR : pose.legXL;
				const lY = s > 0 ? pose.legYR : pose.legYL;
				const lZ = s > 0 ? pose.legZR : pose.legZL;
				const sX = s > 0 ? pose.shinXR : pose.shinXL;
				const fX = s > 0 ? pose.footXR : pose.footXL;
				rig.legGroup.rotation.set(lX, s * lY, s * lZ);
				rig.shinGroup.rotation.set(sX, 0, 0);
				rig.footGroup.rotation.set(fX, 0, 0);
			}
			sharedUniforms.uFootDeform.value.z = Math.max(0, Math.min(1, pose.footFlatL));
			sharedUniforms.uFootDeform.value.w = Math.max(0, Math.min(1, pose.footFlatR));
			const fl = pose.tailFlaccid;
			const flatPitchPattern = [
				-.52,
				-.06,
				-.02,
				0,
				0,
				0,
				0
			];
			const coilYawPattern = [
				.18,
				.24,
				.14,
				-.1,
				-.18,
				-.12,
				-.06
			];
			for (let i = 0; i < tailSegments.length; i++) {
				const seg = tailSegments[i];
				const wavePitch = (pose.tailPitchSin * seg.cosD - pose.tailPitchCos * seg.sinD) * seg.gain;
				const waveYaw = (pose.tailYawCos * seg.cosDY + pose.tailYawSin * seg.sinDY) * seg.gain;
				const normalX = seg.baseRot.x + pose.tailPitchBase + wavePitch;
				seg.group.rotation.x = lerp(normalX, flatPitchPattern[i], fl);
				seg.group.rotation.y = seg.baseRot.y + waveYaw + fl * coilYawPattern[i];
			}
			const torchLift = Math.max(fl, pose.deathGroundLock);
			tailTorchGroup.rotation.x = torchLift * .98;
			tailTorchGroup.scale.setScalar(lerp(1, .56, torchLift));
			sharedUniforms.uLifeGlow.value = pose.lifeGlow;
			sharedUniforms.uWingSlam.value = pose.wingSlam;
			sharedUniforms.uDownwashPhase.value = pose.downwashPhase;
			sharedUniforms.uDownwashGain.value = pose.downwashGain;
			sharedUniforms.uDeathImpact.value = pose.deathImpact;
			sharedUniforms.uDeathCool.value = pose.deathCool;
			sharedUniforms.uDeathFade.value = pose.deathFade;
			sharedUniforms.uRoarTime.value = pose.roarTime;
			sharedUniforms.uRoarActive.value = pose.roarActive;
			sharedUniforms.uRoarCharge.value = pose.roarCharge;
			sharedUniforms.uRoarBlast.value = pose.roarBlast;
			sharedUniforms.uRoarStomp.value = pose.roarStomp;
			sharedUniforms.uPTime.value = pTime;
			sharedUniforms.uPNorm.value = pNorm;
			sharedUniforms.uPSlip.value = pose.particleSlip;
			sharedUniforms.uPEscale.value = pose.emberScale;
			sharedUniforms.uPLoopDur.value = clipMeta.duration;
			sharedUniforms.uPIsLoop.value = clipMeta.loop ? 1 : 0;
			deathImpactGroup.visible = pose.deathImpact > .004 && pose.deathFade > .004;
			const roarVisible = pose.roarActive > .003;
			roarGroundGroup.visible = roarVisible;
			roarMouthGroup.visible = roarVisible;
			root.updateMatrixWorld(true);
			if (pose.groundStandLock > .001 && pose.deathGroundLock < .5) {
				const standW = smoothstep01(pose.groundStandLock) * (1 - smoothstep01(pose.deathGroundLock * 2));
				let minFootY = Infinity;
				for (let i = 0; i < legRigs.length; i++) {
					const rig = legRigs[i];
					const fFlat = rig.side < 0 ? sharedUniforms.uFootDeform.value.z : sharedUniforms.uFootDeform.value.w;
					minFootY = Math.min(minFootY, localToRootY(rig.footGroup, deformFootPointJS(rig.talonFrontLocal, fFlat, _footDeformV)), localToRootY(rig.footGroup, deformFootPointJS(rig.talonOuterLocal, fFlat, _footDeformV)), localToRootY(rig.footGroup, deformFootPointJS(rig.talonInnerLocal, fFlat, _footDeformV)), localToRootY(rig.footGroup, deformFootPointJS(rig.talonRearLocal, fFlat, _footDeformV)), localToRootY(rig.footGroup, rig.solePadLocal));
				}
				const targetFootY = -2.665;
				dragonBody.position.y += (targetFootY - minFootY) * standW;
				root.updateMatrixWorld(true);
				const chinFloorY = -2.54;
				const crouchChinY = localToRootY(lowerJawGroup, _groundTestV.set(0, -.34, 1.35));
				if (crouchChinY < chinFloorY) {
					neckGroup.rotation.x -= (chinFloorY - crouchChinY) * .42 * standW;
					root.updateMatrixWorld(true);
				}
				const wingFloorY = -2.54;
				let wingAdj = false;
				for (let iter = 0; iter < 3; iter++) {
					wingAdj = false;
					for (let i = 0; i < wingRigs.length; i++) {
						const rig = wingRigs[i];
						let minOuterY = Infinity;
						let minRearY = Infinity;
						for (let k = 0; k < rig.memExtTips.length; k++) {
							const ty = localToRootY(rig.outerWing, rig.memExtTips[k]);
							if (k <= 1 && ty < minOuterY) minOuterY = ty;
							if (k >= 2 && ty < minRearY) minRearY = ty;
						}
						const innerY = localToRootY(rig.outerWing, rig.innerEdgeTip);
						if (innerY < minRearY) minRearY = innerY;
						if (minOuterY < wingFloorY) {
							rig.outerWing.rotation.z += rig.side * (wingFloorY - minOuterY) * .28 * standW;
							wingAdj = true;
						}
						if (minRearY < wingFloorY) {
							rig.outerWing.rotation.x += (wingFloorY - minRearY) * .28 * standW;
							wingAdj = true;
						}
					}
					if (!wingAdj) break;
					root.updateMatrixWorld(true);
				}
				for (let iter = 0; iter < 3; iter++) {
					let tailAdj = false;
					for (let i = 0; i < tailSegments.length; i++) {
						const seg = tailSegments[i];
						const tipY = localToRootY(seg.group, seg.endLocal);
						const targetTailY = DT_GROUND_Y + Math.max(.26, seg.radius * 1.4 + .18);
						if (tipY < targetTailY) {
							seg.group.rotation.x += (targetTailY - tipY) / seg.len * .72 * standW;
							tailAdj = true;
							seg.group.updateMatrixWorld(true);
						}
					}
					if (!tailAdj) break;
				}
				root.updateMatrixWorld(true);
			}
			if (pose.deathGroundLock > .01 || pose.tailFlaccid > .15) {
				const groundLock = smoothstep01((pose.deathGroundLock - .01) / .15);
				const floorY = -2.6;
				if (groundLock > .001) for (let iter = 0; iter < 6; iter++) {
					let adjusted = false;
					const legFloorY = -2.54;
					for (let i = 0; i < legRigs.length; i++) {
						const rig = legRigs[i];
						const minLegY = Math.min(localToRootY(rig.legGroup, rig.kneeLocal), localToRootY(rig.shinGroup, rig.hockLocal), localToRootY(rig.footGroup, rig.talonFrontLocal), localToRootY(rig.footGroup, rig.talonRearLocal));
						if (minLegY < legFloorY) {
							const pen = (legFloorY - minLegY) * groundLock;
							rig.legGroup.rotation.z += rig.side * pen * .48;
							adjusted = true;
						}
					}
					const innerWingFloorY = -2.5;
					for (let i = 0; i < wingRigs.length; i++) {
						const rig = wingRigs[i];
						const minInnerY = Math.min(localToRootY(rig.wingRoot, rig.pElbow), localToRootY(rig.wingRoot, rig.pWrist), localToRootY(rig.outerWing, rig.innerEdgeTip));
						if (minInnerY < innerWingFloorY) {
							rig.wingRoot.rotation.z += rig.side * (innerWingFloorY - minInnerY) * .42 * groundLock;
							adjusted = true;
						}
						let minOuterTipY = Infinity;
						let minRearTipY = Infinity;
						for (let k = 0; k < rig.memExtTips.length; k++) {
							const ty = localToRootY(rig.outerWing, rig.memExtTips[k]);
							if (k <= 1 && ty < minOuterTipY) minOuterTipY = ty;
							if (k >= 2 && ty < minRearTipY) minRearTipY = ty;
						}
						if (minOuterTipY < floorY) {
							rig.outerWing.rotation.z += rig.side * (floorY - minOuterTipY) * .24 * groundLock;
							adjusted = true;
						}
						if (minRearTipY < floorY) {
							rig.outerWing.rotation.x += (floorY - minRearTipY) * .24 * groundLock;
							adjusted = true;
						}
					}
					const chinFloorY = -2.6300000000000003;
					const chinY = Math.min(localToRootY(lowerJawGroup, _groundTestV.set(0, -.22, 1.35)), localToRootY(lowerJawGroup, _groundTestV.set(0, -.1, 1.52)), localToRootY(headGroup, _groundTestV.set(0, -.06, 1.78)));
					if (chinY < chinFloorY) {
						neckGroup.rotation.x -= (chinFloorY - chinY) * .42 * groundLock;
						adjusted = true;
					}
					if (!adjusted) break;
					root.updateMatrixWorld(true);
				}
				const tailLock = smoothstep01((Math.max(pose.tailFlaccid, pose.deathGroundLock) - .1) / .25);
				if (tailLock > .001) {
					for (let iter = 0; iter < 4; iter++) {
						let tailAdj = false;
						for (let i = 0; i < tailSegments.length; i++) {
							const seg = tailSegments[i];
							const tipY = localToRootY(seg.group, seg.endLocal);
							const targetFloorY = DT_GROUND_Y + Math.max(.14, seg.radius * 1 + .06);
							if (tipY < targetFloorY) {
								seg.group.rotation.x += (targetFloorY - tipY) / seg.len * .72 * tailLock;
								tailAdj = true;
								seg.group.updateMatrixWorld(true);
							}
						}
						if (!tailAdj) break;
					}
					root.updateMatrixWorld(true);
				}
			}
			copyPose(pose, _lastAppliedPose);
			_hasLastPose = true;
			_rootInv.copy(root.matrixWorld).invert();
			if (roarVisible) {
				_groundTestV.setFromMatrixPosition(roarMouthGroup.matrixWorld).applyMatrix4(_rootInv);
				sharedUniforms.uRoarOrigin.value.set(_groundTestV.x - roarGroundGroup.position.x, _groundTestV.y - roarGroundGroup.position.y, _groundTestV.z - roarGroundGroup.position.z);
			}
			for (let i = 0; i < boneList.length; i++) boneMatrices[i].multiplyMatrices(_rootInv, boneList[i].matrixWorld);
		}
		function dispatchAnimationEvents(clipName, localTime) {
			const evList = ANIM_EVENTS[clipName];
			if (!evList || eventListeners.size === 0) return;
			if (localTime < lastEventTime) firedEvents.clear();
			lastEventTime = localTime;
			for (let i = 0; i < evList.length; i++) {
				const ev = evList[i];
				const key = `${clipName}:${ev.name}`;
				if (localTime >= ev.time && !firedEvents.has(key)) {
					firedEvents.add(key);
					const hasMouthSocket = ev.name.startsWith("fireball") || ev.name.startsWith("breath") || ev.name.startsWith("roar");
					const payload = {
						name: ev.name,
						event: ev.name,
						animation: clipName,
						time: ev.time,
						socket: hasMouthSocket ? fireballSocket : null
					};
					const spawn = hasMouthSocket ? getFireballSpawnTransform() : null;
					eventListeners.forEach((fn) => fn(payload, spawn));
				}
			}
		}
		let currentQuality = "high";
		function applyParticleCounts() {
			const qMult = currentQuality === "low" ? .45 : currentQuality === "medium" ? .72 : 1;
			const eMult = Math.max(0, Math.min(2, params.emberIntensity));
			const sMult = Math.max(0, Math.min(2, params.smokeIntensity));
			emberGeo.instanceCount = Math.min(EMBER_COUNT, Math.round(EMBER_COUNT * Math.min(1, eMult) * qMult));
			cinderGeo.instanceCount = Math.min(CINDER_COUNT, Math.round(CINDER_COUNT * Math.min(1, eMult) * qMult));
			smokeGeo.instanceCount = Math.min(SMOKE_COUNT, Math.round(SMOKE_COUNT * Math.min(1, sMult) * qMult));
			debrisGeo.instanceCount = Math.max(16, Math.round(DEBRIS_COUNT * qMult));
			roarRockGeo.instanceCount = Math.max(20, Math.round(ROAR_ROCK_COUNT * qMult));
			roarSparkGeo.instanceCount = Math.max(36, Math.round(ROAR_SPARK_COUNT * Math.min(1, Math.max(.45, eMult)) * qMult));
			roarAshGeo.instanceCount = Math.min(ROAR_ASH_COUNT, Math.round(ROAR_ASH_COUNT * Math.min(1, sMult) * qMult));
			roarAshMesh.visible = sMult > .01 && roarAshGeo.instanceCount > 0;
			emberMesh.visible = eMult > .01 && emberGeo.instanceCount > 0;
			cinderMesh.visible = eMult > .01 && cinderGeo.instanceCount > 0;
			smokeMesh.visible = sMult > .01 && smokeGeo.instanceCount > 0;
		}
		function update(timeSec, vfxTimeSec) {
			const clip = ANIM_CLIPS[currentAnimation] || ANIM_CLIPS.hover_idle;
			const rawT = Number.isFinite(timeSec) ? timeSec : 0;
			const localTime = clip.loop ? (rawT % clip.duration + clip.duration) % clip.duration : Math.max(0, Math.min(clip.duration, rawT));
			const pNorm = clip.duration > 0 ? localTime / clip.duration : 0;
			const shaderT = Number.isFinite(vfxTimeSec) ? vfxTimeSec : rawT;
			sharedUniforms.uTime.value = localTime;
			sharedUniforms.uVfxTime.value = shaderT;
			let pose = sampleClipByName(currentAnimation, localTime, pNorm, _poseOut);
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
			applyPose(pose, localTime, pNorm, clip);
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
				sampleClipByName(name, 0, 0, _poseFadeTarget);
				const dist = poseDistance(_poseFadeFrom, _poseFadeTarget);
				if (dist >= .015) {
					const customDur = opts && Number.isFinite(opts.fadeDuration) ? opts.fadeDuration : null;
					const autoDur = dist > 6 ? .55 : Math.min(.4, Math.max(.2, .18 + dist * .06));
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
			if (next.coreColor !== void 0) sharedUniforms.uCoreColor.value.set(params.coreColor);
			if (next.midColor !== void 0) sharedUniforms.uMidColor.value.set(params.midColor);
			if (next.outerColor !== void 0) sharedUniforms.uOuterColor.value.set(params.outerColor);
			if (next.armorColor !== void 0) sharedUniforms.uArmorColor.value.set(params.armorColor);
			if (next.inkColor !== void 0) sharedUniforms.uInkColor.value.set(params.inkColor);
			if (next.flameTurbulence !== void 0) sharedUniforms.uTurbulence.value = params.flameTurbulence;
			if (next.magmaIntensity !== void 0) sharedUniforms.uMagmaIntensity.value = params.magmaIntensity;
			if (next.glowIntensity !== void 0) {
				sharedUniforms.uGlowIntensity.value = params.glowIntensity;
				glowHaloMesh.visible = params.glowIntensity > .01;
				batchedWingGlowMesh.visible = params.glowIntensity > .01;
			}
			if (next.smokeIntensity !== void 0) {
				sharedUniforms.uSmokeIntensity.value = params.smokeIntensity;
				applyParticleCounts();
			}
			if (next.emberIntensity !== void 0) applyParticleCounts();
			if (next.outlineWidth !== void 0) {
				sharedUniforms.uOutlineWidth.value = params.outlineWidth;
				batchedOutlineMesh.visible = params.outlineWidth > 5e-4;
			}
			if (next.scale !== void 0) root.scale.setScalar(params.scale);
		}
		function setQuality(level = "high") {
			currentQuality = level === "low" || level === "medium" ? level : "high";
			applyParticleCounts();
		}
		const _spawnPos = new THREE.Vector3();
		const _spawnQuat = new THREE.Quaternion();
		const _spawnDir = new THREE.Vector3();
		function getFireballSpawnTransform() {
			root.updateMatrixWorld(true);
			fireballSocket.getWorldPosition(_spawnPos);
			fireballSocket.getWorldQuaternion(_spawnQuat);
			_spawnDir.set(0, 0, 1).applyQuaternion(_spawnQuat).normalize();
			return {
				position: _spawnPos.clone(),
				quaternion: _spawnQuat.clone(),
				direction: _spawnDir.clone()
			};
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
			_DragonSharedTextures.release();
		}
		root.scale.setScalar(params.scale);
		applyParticleCounts();
		update(0, 0);
		return {
			group: root,
			params,
			sockets: { fireball: fireballSocket },
			get currentAnimation() {
				return currentAnimation;
			},
			get cycleDuration() {
				return (ANIM_CLIPS[currentAnimation] || ANIM_CLIPS.hover_idle).duration;
			},
			getAnimations: () => Object.values(ANIM_CLIPS).map((c) => ({ ...c })),
			getAnimationEvents: (name) => (ANIM_EVENTS[name || currentAnimation] || []).map((e) => ({ ...e })),
			onAnimationEvent: (fn) => {
				if (typeof fn !== "function") return () => {};
				eventListeners.add(fn);
				return () => eventListeners.delete(fn);
			},
			getFireballSpawnTransform,
			setAnimation,
			cancelFade,
			setParams,
			setQuality,
			update,
			dispose
		};
	}

//#endregion
//#region src/objects/fire-dragon-spec.js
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
	const fireDragonSpec = {
		model: "fire-dragon",
		zh: "火焰巨龍",
		english: "Fire Dragon",
		category: "creatures",
		description: {
			zh: "黑曜裝甲配烈焰巨翼的魔龍，含出場咆哮、行走、橫掃噴火與死亡等 15 種動畫，可自訂配色。",
			en: "An obsidian dragon with fire wings, ground entrance roar VFX, walk, breath, sweeping breath, death and 15 boss animations."
		},
		colors: [
			"#ff9c1a",
			"#383e4d",
			"#d92600"
		],
		weapon: false,
		plant: false,
		animated: true,
		materialFamily: "fire-dragon",
		builderSource: "fire-dragon",
		animations: [
			{
				id: "hover_idle",
				zh: "空中待機",
				en: "Hover idle"
			},
			{
				id: "land",
				zh: "降落落地",
				en: "Landing"
			},
			{
				id: "ground_roar",
				zh: "地上出場咆哮",
				en: "Ground entrance roar"
			},
			{
				id: "ground_walk",
				zh: "地上行走",
				en: "Ground walk"
			},
			{
				id: "ground_breath_attack",
				zh: "地上持續噴火",
				en: "Ground breath"
			},
			{
				id: "ground_breath_sweep",
				zh: "地上橫掃噴火（左→右）",
				en: "Ground sweep breath (L→R)"
			},
			{
				id: "ground_death",
				zh: "地上死亡",
				en: "Ground death"
			},
			{
				id: "takeoff",
				zh: "蓄力起飛",
				en: "Takeoff"
			},
			{
				id: "hover_to_fly",
				zh: "待機→前飛",
				en: "Hover to fly"
			},
			{
				id: "fly_forward",
				zh: "向前飛行",
				en: "Forward flight"
			},
			{
				id: "fly_to_hover",
				zh: "前飛→減速",
				en: "Air-brake"
			},
			{
				id: "cast_fireball",
				zh: "釋放火球",
				en: "Cast fireball"
			},
			{
				id: "breath_attack",
				zh: "持續噴火",
				en: "Sustained breath"
			},
			{
				id: "death",
				zh: "死亡墜落",
				en: "Death fall"
			},
			{
				id: "demo_sequence",
				zh: "完整流程",
				en: "Full sequence"
			}
		],
		controls: [
			color("coreColor", "核心火光", "Core flame color", "#fff5c0"),
			color("midColor", "中層火焰", "Mid flame color", "#ff9c1a"),
			color("outerColor", "外層烈焰", "Outer flame color", "#d92600"),
			color("armorColor", "黑曜裝甲", "Armor color", "#383e4d"),
			color("inkColor", "墨線輪廓", "Ink outline color", "#120e18"),
			range("flameTurbulence", "火焰翻湧", "Flame turbulence", 0, 2, .05, 1),
			range("magmaIntensity", "熔岩裂紋亮度", "Magma vein glow", 0, 2.5, .05, 1.35),
			range("glowIntensity", "發光外暈強度", "Outer glow halo", 0, 2, .05, 1),
			range("smokeIntensity", "火山濃煙強度", "Volcanic smoke", 0, 2, .05, 1),
			range("emberIntensity", "火星與碎屑量", "Ember & cinder glow", 0, 2, .05, 1),
			range("outlineWidth", "描邊粗細", "Outline width", 0, .06, .002, .024),
			range("wingAmplitude", "振翅幅度", "Wing amplitude", .2, 1.5, .05, 1)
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
//#region src/objects/fire-dragon.js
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
	const defaultOptions = Object.fromEntries(fireDragonSpec.controls.map((c) => [c.key, c.default]));
	const startTime = .78;
	const groundHeightOffset = 2.68;
	function createFireDragon(options = {}) {
		const settings = { ...defaultOptions };
		function apply(values) {
			for (const control of fireDragonSpec.controls) {
				const value = values[control.key];
				if (control.type === "color") {
					if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) settings[control.key] = value;
				} else if (Number.isFinite(value)) settings[control.key] = Math.min(control.max, Math.max(control.min, value));
			}
		}
		apply(options);
		const initial = { ...settings };
		const asset = createFireDragon$1(three, mergeGeometries, {
			...settings,
			scale: 1
		});
		const group = new three.Group();
		group.name = fireDragonSpec.model;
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
		asset.group.position.y = groundHeightOffset;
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
			getFireballSpawnTransform: () => asset.getFireballSpawnTransform(),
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
				asset.setAnimation("hover_idle", { fade: false });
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
exports.createRuntimeObject = createFireDragon;
return exports;
})({}, THREE);
const buildObjectDemo = __vfxModule.buildObjectDemo;
const createRuntimeObject = __vfxModule.createRuntimeObject;

export const defaultOptions={"coreColor":"#fff5c0","midColor":"#ff9c1a","outerColor":"#d92600","armorColor":"#383e4d","inkColor":"#120e18","flameTurbulence":1,"magmaIntensity":1.35,"glowIntensity":1,"smokeIntensity":1,"emberIntensity":1,"outlineWidth":0.024,"wingAmplitude":1};
export function createGameObject(options={}){return createRuntimeObject({...defaultOptions,...options});}
export default createGameObject;
