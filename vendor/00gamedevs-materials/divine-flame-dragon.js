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
// 00GameDevs — Divine Flame Dragon / 火焰神龍; three@0.187.0.
// const dragon = createGameObject(); scene.add(dragon.group);
// Switch animations: dragon.setAnimation('hover_idle' | 'land' | 'ground_roar' | 'ground_walk' | 'ground_claw_slam' | 'ground_breath_attack' | 'ground_breath_sweep' | 'ground_death' | 'takeoff' | 'hover_to_fly' | 'fly_forward' | 'fly_to_hover' | 'cast_fireball' | 'breath_attack' | 'death' | 'demo_sequence');
// Sockets & events: dragon.onAnimationEvent((ev, spawn) => { ... }); or dragon.sockets.fireball / dragon.sockets.clawImpact / dragon.getFireballSpawnTransform() / dragon.getClawSlamImpactTransform() / dragon.getSpawnTransform('fireball' | 'clawImpact').
// In your render loop: dragon.update(deltaSeconds). Or use dragon.setTime(seconds) / dragon.setQuality('high' | 'medium' | 'low').
// Units: meters (1.35x Elder Boss scale); Y up; origin at base center. Call dragon.dispose() when finished.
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

//#region src/objects/divine-flame-dragon-core.js
	const _DivineDragonSharedTextures = {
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
			const pSize = 1024;
			const pData = new Uint8Array(pSize * pSize * 4);
			const scaleCols = 4;
			const scaleRows = 4;
			for (let y = 0; y < pSize; y++) {
				const v = y / pSize;
				for (let x = 0; x < pSize; x++) {
					const u = x / pSize;
					const wx = (tileFbm(u + .13, v + .41, 4, 2) - .5) * .022;
					const wy = (tileFbm(u + .67, v + .23, 4, 2) - .5) * .022;
					const su = ((u + wx) % 1 + 1) % 1;
					const sv = ((v + wy) % 1 + 1) % 1;
					let bestH = 0;
					let bestEdge = 1;
					let bestId = .5;
					const gx = su * scaleCols;
					const gy = sv * scaleRows;
					const baseRow = Math.floor(gy);
					for (let rOff = -1; rOff <= 1; rOff++) {
						const row = baseRow + rOff;
						const rowWrap = (row % scaleRows + scaleRows) % scaleRows;
						const rowShift = rowWrap & 1 ? .5 : 0;
						const colBase = Math.floor(gx - rowShift);
						for (let cOff = -1; cOff <= 1; cOff++) {
							const col = colBase + cOff;
							const colWrap = (col % scaleCols + scaleCols) % scaleCols;
							const lx = gx - rowShift - (col + .5);
							const ly = gy - row;
							if (ly < -.15 || ly > 1.25 || Math.abs(lx) > .72) continue;
							const archW = .56 * Math.pow(Math.max(0, 1 - Math.max(0, ly - .18) / 1.02), .62);
							const dxEdge = archW - Math.abs(lx);
							const dyTop = 1.18 - ly;
							const dyBot = ly + .08;
							const insideDist = Math.min(dxEdge, dyTop * .62, dyBot * .85);
							if (insideDist > 0) {
								const xNorm = Math.min(1, Math.abs(lx) / Math.max(.08, archW));
								const centralKeel = Math.pow(Math.max(0, 1 - xNorm), 1.45) * .36;
								const sideFlute = Math.exp(-Math.pow((xNorm - .52) * 7.5, 2)) * .11 * (.4 + .6 * Math.min(1, Math.max(0, ly)));
								const striation = (Math.sin(ly * 25.1327 + xNorm * 4) * .5 + .5) * .045;
								const bevel = Math.min(1, insideDist / .095);
								const lipRamp = .4 + .4 * Math.min(1, Math.max(0, ly));
								const layerBias = (rOff + 1) * .001;
								const h = bevel * (lipRamp + centralKeel + sideFlute + striation) + layerBias;
								if (rOff >= 0 || h > bestH) {
									bestH = Math.min(1, h);
									bestEdge = Math.min(1, insideDist / .085);
									bestId = hash2(colWrap + 17, rowWrap + 43, 131);
								}
							}
						}
					}
					const fineBrush = tileFbm(u * 3, v * 5, 8, 3);
					const macroBrush = tileFbm(u + .21, v + .57, 4, 3);
					const grainVal = Math.min(1, Math.max(0, fineBrush * .54 + macroBrush * .24 + bestId * .22));
					const f1 = tileFbm(u + .29, v + .83, 4, 4);
					const f2 = tileFbm(u + .71, v + .19, 8, 3);
					const ridge1 = 1 - Math.abs(f1 * 2 - 1);
					const ridge2 = 1 - Math.abs(f2 * 2 - 1);
					const faultVal = Math.min(1, Math.pow(ridge1, 2.6) * .82 + Math.pow(ridge2, 3.2) * .42);
					const idx = (y * pSize + x) * 4;
					pData[idx + 0] = Math.min(255, Math.max(0, bestH * 255)) | 0;
					pData[idx + 1] = Math.min(255, Math.max(0, bestEdge * 255)) | 0;
					pData[idx + 2] = Math.min(255, Math.max(0, grainVal * 255)) | 0;
					pData[idx + 3] = Math.min(255, Math.max(0, faultVal * 255)) | 0;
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
	function createDivineFlameDragon$1(THREE, mergeGeometriesFn, options = {}) {
		const params = {
			coreColor: "#fffbe0",
			midColor: "#ffbe3b",
			outerColor: "#d42b08",
			armorColor: "#242836",
			goldColor: "#e8b84b",
			inkColor: "#100c16",
			haloIntensity: 1.15,
			goldTrimIntensity: 1.15,
			flameTurbulence: 1,
			magmaIntensity: 1.4,
			glowIntensity: 1.1,
			smokeIntensity: 1,
			emberIntensity: 1.1,
			outlineWidth: .028,
			wingAmplitude: 1,
			scale: 1,
			...options
		};
		const root = new THREE.Group();
		root.name = "DivineFlameDragonRoot";
		const disposables = {
			geometries: [],
			materials: [],
			instancedMeshes: []
		};
		const trackGeo = (g) => {
			disposables.geometries.push(g);
			return g;
		};
		const trackMat = (m) => {
			disposables.materials.push(m);
			return m;
		};
		const trackInst = (m) => {
			disposables.instancedMeshes.push(m);
			return m;
		};
		const { noiseTex, plateTex } = _DivineDragonSharedTextures.acquire(THREE);
		const GLSL_OUTPUT_SPACE = `
    vec3 toOutputSpace(vec3 srgbCol, float linearOut) {
      return mix(srgbCol, pow(max(srgbCol, vec3(0.0)), vec3(2.2)), linearOut);
    }
  `;
		const GLSL_NOISE = `
    uniform sampler2D uNoiseTex;
    float noise(vec2 p) { return texture2D(uNoiseTex, p * 0.125).r; }
    float fbm2(vec2 p)  { return texture2D(uNoiseTex, p * 0.25).g; }
    float fbm(vec2 p)   { return texture2D(uNoiseTex, p * 0.25).b; }
    float fbmB(vec2 p)  { return texture2D(uNoiseTex, p * 0.18).a; }
    ${GLSL_OUTPUT_SPACE}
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
		const MAX_BONES = 32;
		const boneList = [];
		const boneIndexMap = /* @__PURE__ */ new Map();
		const boneMatrices = Array.from({ length: MAX_BONES }, () => new THREE.Matrix4());
		const _rootInv = new THREE.Matrix4();
		function getBoneIndex(obj) {
			let idx = boneIndexMap.get(obj);
			if (idx === void 0) {
				idx = boneList.length;
				if (idx >= MAX_BONES) throw new Error("DivineFlameDragon exceeded MAX_BONES=32");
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
			uGoldColor: { value: new THREE.Color(params.goldColor) },
			uInkColor: { value: new THREE.Color(params.inkColor) },
			uHaloIntensity: { value: params.haloIntensity },
			uGoldTrimIntensity: { value: params.goldTrimIntensity },
			uTurbulence: { value: params.flameTurbulence },
			uMagmaIntensity: { value: params.magmaIntensity },
			uGlowIntensity: { value: params.glowIntensity },
			uSmokeIntensity: { value: params.smokeIntensity },
			uOutlineWidth: { value: params.outlineWidth },
			uLinearOutput: { value: 0 },
			uFootDeformFront: { value: new THREE.Vector4(-1, -1, 0, 0) },
			uFootDeformRear: { value: new THREE.Vector4(-1, -1, 0, 0) },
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
			uRoarOrigin: { value: new THREE.Vector3(0, 2.8, 3.8) },
			uHaloEnergy: { value: 1 },
			uHaloPulse: { value: 0 },
			uHaloSpin: { value: 0 },
			uHaloDissolve: { value: 0 },
			uSlamImpact: { value: 0 },
			uSlamFade: { value: 0 },
			uPTime: { value: 0 },
			uPNorm: { value: 0 },
			uPSlip: { value: 0 },
			uPEscale: { value: 1 },
			uPLoopDur: { value: 2.4 },
			uPIsLoop: { value: 1 }
		};
		const GLSL_FOOT_DEFORM = `
    uniform vec4 uFootDeformFront;
    uniform vec4 uFootDeformRear;
    vec3 deformGroundedFoot(vec3 p, float boneIdx, out float flatMask) {
      float flatAmt = 0.0;
      if (abs(boneIdx - uFootDeformFront.x) < 0.25) flatAmt = uFootDeformFront.z;
      else if (abs(boneIdx - uFootDeformFront.y) < 0.25) flatAmt = uFootDeformFront.w;
      else if (abs(boneIdx - uFootDeformRear.x) < 0.25) flatAmt = uFootDeformRear.z;
      else if (abs(boneIdx - uFootDeformRear.y) < 0.25) flatAmt = uFootDeformRear.w;
      if (flatAmt < 0.001) { flatMask = 0.0; return p; }
      float dist = length(vec2(p.z, min(0.0, p.y)));
      float mask = smoothstep(0.06, 0.26, dist);
      flatMask = flatAmt * mask;
      vec3 fp = p;
      if (p.z >= -0.025) {
        float down = max(0.0, -p.y - 0.05);
        fp.z = p.z + down * 0.88;
        fp.y = mix(p.y, -0.215 + (p.y + 0.215) * 0.15, smoothstep(0.025, 0.44, p.z + down));
        fp.x = p.x * (1.0 + smoothstep(0.08, 0.58, p.z + down) * 0.18);
      } else {
        float downR = max(0.0, -p.y - 0.025);
        fp.z = p.z - downR * 0.74;
        fp.y = mix(p.y, -0.205 + (p.y + 0.205) * 0.20, smoothstep(0.025, 0.36, -p.z + downR));
      }
      return mix(p, fp, flatMask);
    }
  `;
		function smoothstepJS(edge0, edge1, x) {
			const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
			return t * t * (3 - 2 * t);
		}
		function deformFootPointJS(p, flatAmt, out) {
			if (flatAmt < .001) return out.copy(p);
			const py = p.y, pz = p.z, px = p.x;
			const flatMask = flatAmt * smoothstepJS(.06, .26, Math.hypot(pz, Math.min(0, py)));
			let fpx = px, fpy = py, fpz = pz;
			if (pz >= -.025) {
				const down = Math.max(0, -py - .05);
				fpz = pz + down * .88;
				const wY = smoothstepJS(.025, .44, pz + down);
				fpy = py + (-.215 + (py + .215) * .15 - py) * wY;
				fpx = px * (1 + smoothstepJS(.08, .58, pz + down) * .18);
			} else {
				const downR = Math.max(0, -py - .025);
				fpz = pz - downR * .74;
				const wY = smoothstepJS(.025, .36, -pz + downR);
				fpy = py + (-.205 + (py + .205) * .2 - py) * wY;
			}
			return out.set(px + (fpx - px) * flatMask, py + (fpy - py) * flatMask, pz + (fpz - pz) * flatMask);
		}
		function deformAuditVertex(v, boneIdx, uniforms) {
			const fFront = uniforms?.uFootDeformFront?.value ?? sharedUniforms.uFootDeformFront.value;
			const fRear = uniforms?.uFootDeformRear?.value ?? sharedUniforms.uFootDeformRear.value;
			let flatAmt = 0;
			if (Math.abs(boneIdx - fFront.x) < .25) flatAmt = fFront.z;
			else if (Math.abs(boneIdx - fFront.y) < .25) flatAmt = fFront.w;
			else if (Math.abs(boneIdx - fRear.x) < .25) flatAmt = fRear.z;
			else if (Math.abs(boneIdx - fRear.y) < .25) flatAmt = fRear.w;
			if (flatAmt < .001) return v;
			return deformFootPointJS(v, flatAmt, v);
		}
		const armorMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uTime: sharedUniforms.uTime,
				uVfxTime: sharedUniforms.uVfxTime,
				uPlateTex: sharedUniforms.uPlateTex,
				uArmorColor: sharedUniforms.uArmorColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uMagmaIntensity: sharedUniforms.uMagmaIntensity,
				uGoldTrimIntensity: sharedUniforms.uGoldTrimIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uFootDeformFront: sharedUniforms.uFootDeformFront,
				uFootDeformRear: sharedUniforms.uFootDeformRear,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aMagma;
      attribute float aGlowTip;
      attribute float aMatChannel;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      ${GLSL_FOOT_DEFORM}
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vViewNormal;
      varying vec2 vUv;
      varying float vMagma;
      varying float vGlowTip;
      varying float vMatCh;
      void main() {
        float footFlatMask = 0.0;
        vec3 localPos = deformGroundedFoot(position, aBoneIdx, footFlatMask);
        vec3 localNorm = footFlatMask > 0.001
          ? normalize(mix(normal, vec3(normal.x, abs(normal.y) + 0.34, normal.z * 0.55), footFlatMask * 0.44))
          : normal;
        vObjPos = position;
        vObjNormal = localNorm;
        vUv = uv;
        vMagma = aMagma;
        vGlowTip = aGlowTip;
        vMatCh = aMatChannel;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        float boneScale = length(bMat[0].xyz);
        if (boneScale < 0.002) {
          vViewPos = vec3(0.0, 0.0, 1.0);
          vViewNormal = vec3(0.0, 1.0, 0.0);
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vec4 mvPos = modelViewMatrix * (bMat * vec4(localPos, 1.0));
        vViewPos = -mvPos.xyz;
        vec3 rawVN = normalMatrix * (mat3(bMat) * localNorm);
        vViewNormal = length(rawVN) > 1e-5 ? normalize(rawVN) : vec3(0.0, 1.0, 0.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime;
      uniform sampler2D uPlateTex;
      uniform vec3 uArmorColor;
      uniform vec3 uGoldColor;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uOuterColor;
      uniform vec3 uInkColor;
      uniform float uMagmaIntensity;
      uniform float uGoldTrimIntensity;
      uniform float uLifeGlow;
      uniform float uLinearOutput;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      varying vec3 vObjNormal;
      varying vec3 vViewNormal;
      varying vec2 vUv;
      varying float vMagma;
      varying float vGlowTip;
      varying float vMatCh;

      const vec3 KEY_DIR   = normalize(vec3(0.42, 0.78, 0.46));
      const vec3 FILL_DIR  = normalize(vec3(-0.70, 0.36, 0.62));
      const vec3 RIM_DIR   = normalize(vec3(-0.32, 0.58, -0.75));
      const vec3 UNDER_DIR = normalize(vec3(-0.18, -0.86, 0.48));

      vec3 toOutputSpace(vec3 srgbCol, float linearOut) {
        return mix(srgbCol, pow(max(srgbCol, vec3(0.0)), vec3(2.2)), linearOut);
      }

      // True Mikkelsen screen-space derivative bump mapping (zero extra attributes or triangles!)
      vec3 perturbNormal(vec3 baseN, vec3 dPosX, vec3 dPosY, float h, float strength) {
        vec3 r1 = cross(dPosY, baseN);
        vec3 r2 = cross(baseN, dPosX);
        float det = dot(dPosX, r1);
        float absDet = abs(det);
        if (absDet < 1e-7) return baseN;
        vec3 surfGrad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
        return normalize(absDet * baseN - surfGrad * strength);
      }

      void main() {
        vec3 smoothN = normalize(vViewNormal);
        vec3 dPosX = dFdx(-vViewPos);
        vec3 dPosY = dFdy(-vViewPos);
        vec3 rawCross = cross(dPosX, dPosY);
        float rawLen = length(rawCross);
        vec3 rawFaceN = rawLen > 1e-6 ? (rawCross / rawLen) : smoothN;
        if (dot(rawFaceN, smoothN) < 0.0) rawFaceN = -rawFaceN;
        // Silky interpolated base normals (0.08 flat mix) so ZERO low-poly wireframe triangles show on curved limbs/thighs!
        vec3 baseN = normalize(mix(smoothN, rawFaceN, 0.08));
        vec3 viewDir = normalize(vViewPos);

        // Bold, sculptural anatomically-aligned overlapping dragon armor scales (zero subpixel moire noise!)
        vec3 wn = abs(normalize(vObjNormal));
        wn = wn * wn; wn = wn * wn; wn = wn * wn;
        wn /= (wn.x + wn.y + wn.z + 1e-5);
        vec3 scTri = vec3(vObjPos.x * 0.48, vObjPos.y * 0.48, vObjPos.z * 0.48);
        vec4 triSample = texture2D(uPlateTex, scTri.yz) * wn.x
                       + texture2D(uPlateTex, scTri.xz) * wn.y
                       + texture2D(uPlateTex, scTri.xy) * wn.z;

        // Clean sculptural scale density (1.35x around girth, 1.55x along length -> bold thick-painted dragon plates!)
        vec2 flowUv = vec2(vUv.x * 1.35, (1.0 - vUv.y) * 1.55);
        vec4 uvSample = texture2D(uPlateTex, flowUv);
        float capBlend = smoothstep(0.02, 0.09, vUv.y) * smoothstep(0.02, 0.09, 1.0 - vUv.y);
        vec4 pSample = mix(triSample, uvSample, capBlend * 0.85);

        float scaleH     = pSample.r;
        float scaleEdge  = pSample.g;
        float brushGrain = pSample.b;
        float faultVal   = pSample.a;

        // Automatic sculpted horizontal ventral belly scutes on downward-facing torso/neck/tail surfaces
        float ventralMask = smoothstep(-0.24, -0.68, vObjNormal.y) * smoothstep(0.06, 0.22, vUv.y) * smoothstep(0.06, 0.22, 1.0 - vUv.y);
        float scutePhase = fract(vUv.y * 10.0 + (brushGrain - 0.5) * 0.10);
        float scuteH = smoothstep(0.0, 0.18, scutePhase) * (0.64 + 0.36 * scutePhase);
        float scuteEdge = smoothstep(0.0, 0.14, scutePhase) * smoothstep(1.0, 0.88, scutePhase);

        // Bold ZBrush-style corrugated horn & claw growth ridges (tapers smoothly toward razor-honed forged-gold tips — zero zebra banding!)
        float isHorn = smoothstep(0.02, 0.18, vGlowTip);
        float ringFade = 1.0 - smoothstep(0.44, 0.84, vUv.y);
        float hornRingPhase = fract(vUv.y * 8.0 + (brushGrain - 0.5) * 0.14);
        float hornFlute = 0.5 + 0.5 * cos(vUv.x * 18.8495);
        float hornH = (smoothstep(0.0, 0.32, hornRingPhase) * (1.0 - smoothstep(0.64, 1.0, hornRingPhase)) * 0.52 * ringFade + hornFlute * 0.48);

        // Select exact micro-height field per surface role for crisp hand-painted 3D specular relief
        float microH = mix(scaleH, scuteH, ventralMask * 0.82);
        microH = mix(microH, hornH, isHorn);
        float microEdge = mix(scaleEdge, scuteEdge, ventralMask * 0.82);

        // Disciplined bump amplitude (gives bold sculpted dragon-plate bevels WITHOUT sparkling pixel noise!)
        float bumpAmp = (vMatCh > 0.5 && vMatCh < 1.5) ? mix(0.14, 0.19, isHorn) : 0.22;
        vec3 plateN = perturbNormal(baseN, dPosX, dPosY, microH + brushGrain * 0.08, bumpAmp);

        float ndl = dot(plateN, KEY_DIR);
        float ndf = max(0.0, dot(plateN, FILL_DIR));
        float ndr = max(0.0, dot(plateN, RIM_DIR));
        float ndv = max(0.0001, dot(plateN, viewDir));
        float fresnel = pow(1.0 - ndv, 2.8);
        float skyUp = smoothstep(-0.22, 0.72, plateN.y);
        float underFire = max(0.0, dot(plateN, UNDER_DIR));
        float lifeScale = clamp(uLifeGlow, 0.08, 2.2);

        // Half-vector specular lobes (crisp razor specular + broad anisotropic brushed sheen!)
        vec3 hKey = normalize(KEY_DIR + viewDir);
        vec3 hRim = normalize(RIM_DIR + viewDir);
        float specSharp = pow(max(0.0, dot(plateN, hKey)), 32.0);
        float specBroad = pow(max(0.0, dot(plateN, hKey)), 8.0);
        float specRim   = pow(max(0.0, dot(plateN, hRim)), 16.0);

        // --- CHANNEL 0: SLEEK ROYAL VELVET OBSIDIAN DRAGON PLATES + ENGRAVED GOTHIC GOLD FILIGREE ---
        float cavityAO = mix(0.42, 1.0, smoothstep(0.02, 0.38, microEdge));
        float litRamp = smoothstep(-0.28, 0.66, ndl + (brushGrain - 0.5) * 0.14);
        // Deep royal velvet-obsidian shadow -> sleek gunmetal-indigo plate -> cool steel-blue bevel highlight
        vec3 obsDeep = mix(uInkColor * 0.90, uArmorColor * vec3(0.42, 0.45, 0.62), 0.42);
        vec3 obsMid  = uArmorColor * vec3(1.10, 1.16, 1.40) + vec3(0.02, 0.03, 0.065);
        vec3 obsHi   = mix(uArmorColor * vec3(1.50, 1.62, 2.02), vec3(0.64, 0.74, 0.94), 0.34);

        vec3 stoneCol = mix(obsDeep, obsMid, litRamp) * (0.88 + 0.22 * brushGrain) * cavityAO;
        // Clean raised dragon-scale bevel rim + central keel micro-glint (crisp ZBrush sculptural relief!)
        float scaleRim = smoothstep(0.14, 0.44, microEdge) * (1.0 - smoothstep(0.44, 0.78, microEdge));
        float keelGlint = smoothstep(0.68, 0.94, microH) * (1.0 - ventralMask * 0.7);
        stoneCol += obsHi * (scaleRim * 0.95 + keelGlint * 0.42) * (0.16 + 0.30 * max(0.0, ndl + 0.25));
        // Sleek polished obsidian specular glints + cool celestial sky rim
        stoneCol += vec3(0.10, 0.13, 0.22) * ndf * cavityAO;
        stoneCol += vec3(0.40, 0.48, 0.68) * (specBroad * 0.20 + specSharp * 0.54) * (0.76 + 0.32 * brushGrain) * cavityAO;
        stoneCol += vec3(0.24, 0.32, 0.54) * (fresnel * skyUp * 0.58 + specRim * 0.28);
        // Subtle burnished dark-bronze sheen strictly on ventral belly scutes
        vec3 bellyTint = mix(stoneCol, uGoldColor * vec3(0.46, 0.28, 0.14) * (0.50 + 0.60 * litRamp) * cavityAO, ventralMask * 0.24);
        stoneCol = bellyTint;
        // Controlled volcanic under-bounce (keeps royal black obsidian deep & sleek so forged gold pops 10x!)
        stoneCol += mix(uOuterColor, uMidColor, 0.42) * pow(underFire, 2.15) * 0.32 * min(1.30, lifeScale) * cavityAO;
        stoneCol += mix(uMidColor, uGoldColor, 0.42) * fresnel * (1.0 - skyUp * 0.72) * 0.26 * min(1.30, lifeScale);

        // Crisp graphic-novel ink crease inside deep inter-scale seams + subtle dark interior Fresnel edge!
        float inkSeam = 1.0 - smoothstep(0.02, 0.18, microEdge);
        float innerContour = smoothstep(0.70, 0.92, fresnel) * 0.46;
        vec3 baseCol = mix(stoneCol, uInkColor * 0.76, clamp(inkSeam * 0.78 + innerContour, 0.0, 0.86));

        // Precision Engraved Gothic Antique-Gold Filigree Borders (double hairline bevel + diamond fretwork + raised studs + center piping!)
        float goldGain = clamp(uGoldTrimIntensity, 0.0, 2.0);
        if (vMatCh < 0.5 && vMagma >= -0.01 && goldGain > 0.01) {
          float edgeV = min(vUv.y, 1.0 - vUv.y);
          float outerLine = smoothstep(0.014, 0.022, edgeV) * (1.0 - smoothstep(0.040, 0.048, edgeV));
          float innerLine = smoothstep(0.068, 0.074, edgeV) * (1.0 - smoothstep(0.084, 0.090, edgeV));
          float fretU = fract(vUv.x * 14.0);
          float fretBand = smoothstep(0.044, 0.050, edgeV) * (1.0 - smoothstep(0.066, 0.072, edgeV));
          // Diamond-cut gothic stud rivets + micro filigree bridge bars!
          float studD = abs(fretU - 0.5) * 1.45 + abs((edgeV - 0.058) * 34.0);
          float fretDot = smoothstep(0.48, 0.22, studD) * fretBand;
          float ridgeFiligree = smoothstep(0.965, 0.990, abs(cos(vUv.x * 6.283185))) * smoothstep(0.10, 0.19, edgeV) * 0.76;
          float chevFiligree = smoothstep(0.955, 0.985, abs(sin((vUv.x * 8.0 + edgeV * 12.0) * 3.141592))) * smoothstep(0.086, 0.105, edgeV) * (1.0 - smoothstep(0.125, 0.148, edgeV)) * 0.56;
          float filigreeMask = clamp(outerLine * 0.96 + innerLine * 0.80 + fretDot * 0.95 + ridgeFiligree + chevFiligree, 0.0, 1.0);
          float grooveDark = (smoothstep(0.006, 0.016, edgeV) * (1.0 - smoothstep(0.088, 0.104, edgeV))) * (1.0 - filigreeMask) * 0.78;
          baseCol = mix(baseCol, uInkColor * 0.58, grooveDark * min(1.0, goldGain));

          vec3 gDeep = mix(uInkColor * 0.95, uGoldColor * vec3(0.24, 0.13, 0.04), 0.78);
          vec3 gMid  = uGoldColor * vec3(1.02, 0.84, 0.48) * (0.88 + 0.22 * brushGrain);
          vec3 gHi   = mix(uGoldColor, uCoreColor, 0.76) * 1.65;
          vec3 gCol  = mix(gDeep, gMid, smoothstep(-0.24, 0.60, ndl + 0.16));
          gCol += uGoldColor * ndf * 0.28 + gHi * (specBroad * 0.30 + specSharp * 0.98) + uGoldColor * fresnel * 0.38;
          gCol *= (0.64 + 0.36 * goldGain);
          baseCol = mix(baseCol, gCol, filigreeMask * min(1.0, goldGain));
        }

        // --- CHANNEL 1: BURNISHED CATHEDRAL FORGED GOLD & CHASED GOTHIC ENGRAVINGS / RINGED HORNS ---
        if (vMatCh > 0.5 && vMatCh < 1.5) {
          float gNdl = dot(plateN, KEY_DIR);
          float gStep = smoothstep(-0.32, 0.62, gNdl + (brushGrain - 0.5) * 0.12);
          // True high-contrast forged cathedral gold (deep antique bronze crevices -> luminous sovereign gold -> crisp champagne specular!)
          vec3 gDeep = mix(uInkColor * 0.90, uGoldColor * vec3(0.24, 0.13, 0.04), 0.78);
          vec3 gMid  = uGoldColor * vec3(1.02, 0.84, 0.48) * (0.88 + 0.22 * brushGrain);
          vec3 gHi   = mix(uGoldColor, uCoreColor, 0.78) * 1.72;

          // On horns & claws (isHorn > 0), transition cleanly from charred royal obsidian base -> burnished gold rings -> blazing tips!
          vec3 hornRootCol = mix(obsDeep, obsMid * 1.15, gStep);
          float rootToGold = smoothstep(0.08, 0.42, vUv.y + (hornH - 0.5) * 0.14);
          float hornCollar = smoothstep(0.036, 0.012, abs(vUv.y - 0.18)) + smoothstep(0.032, 0.010, abs(vUv.y - 0.36));
          float hornGoldW = clamp(mix(1.0, max(rootToGold, hornCollar), isHorn), 0.0, 1.0);

          vec3 goldMatCol = mix(gDeep, gMid, gStep);
          // Fine chased cathedral diamond-chevron filigree engravings + beveled border grooves + micro rivets on forged-gold armor plates!
          float gEdgeV = min(vUv.y, 1.0 - vUv.y);
          float chaseBorder = smoothstep(0.055, 0.072, gEdgeV) * (1.0 - smoothstep(0.082, 0.098, gEdgeV));
          float chaseDiamond = smoothstep(0.88, 0.96, abs(sin((vUv.x * 10.0 + vUv.y * 8.0) * 3.141592) * sin((vUv.x * 10.0 - vUv.y * 8.0) * 3.141592))) * smoothstep(0.11, 0.18, gEdgeV);
          float plateGroove = ((1.0 - smoothstep(0.04, 0.14, scaleEdge)) * 0.32 + chaseBorder * 0.48 + chaseDiamond * 0.34) * (1.0 - isHorn);
          float hornGroove  = (1.0 - smoothstep(0.08, 0.34, hornH)) * isHorn * ringFade * 0.18;
          goldMatCol = mix(goldMatCol, gDeep * 0.68, clamp(plateGroove + hornGroove, 0.0, 0.70));
          // Raised antique-gold rivet glints along chased armor hems
          float goldStud = smoothstep(0.28, 0.12, length(vec2(fract(vUv.x * 14.0) - 0.5, (gEdgeV - 0.042) * 28.0))) * (1.0 - isHorn);
          goldMatCol += gHi * goldStud * 0.42;
          // Dual-lobe metallic specular (broad burnished sheen + razor mirror highlight!)
          goldMatCol += uGoldColor * ndf * 0.26;
          goldMatCol += gHi * (specBroad * 0.30 + specSharp * 0.98 + specRim * 0.40);
          goldMatCol += mix(vec3(0.55, 0.65, 0.88), gHi, 0.68) * fresnel * skyUp * 0.38;
          goldMatCol += mix(uOuterColor, uMidColor, 0.52) * pow(underFire, 1.7) * 0.34 * min(1.3, lifeScale);

          vec3 finalCh1 = mix(hornRootCol, goldMatCol * (0.66 + 0.34 * goldGain), hornGoldW);
          finalCh1 = mix(finalCh1, uInkColor * 0.76, smoothstep(0.72, 0.92, fresnel) * 0.42);
          baseCol = finalCh1;
        }

        // Focal-Disciplined Molten Magma Veins (concentrated strictly in high-heat chest/throat/furnace fault seams — NEVER muddying obsidian limbs!)
        float outerMagma = max(0.0, vMagma);
        float pulse = 0.86 + 0.14 * sin(uVfxTime * 3.4 + brushGrain * 5.2 + vObjPos.y * 1.4);
        float veinFocus = smoothstep(0.46, 0.84, faultVal);
        float magmaZone = smoothstep(0.50, 0.88, outerMagma) * (0.10 + 0.90 * veinFocus);
        float creviceMask = 1.0 - smoothstep(0.02, 0.26, microEdge);
        float magmaCore = creviceMask * smoothstep(0.48, 0.86, faultVal) * magmaZone;
        float magmaMid  = creviceMask * magmaZone;
        float heatBleed = (1.0 - smoothstep(0.06, 0.46, microEdge)) * magmaZone * 0.36;

        float mGain = uMagmaIntensity * pulse * lifeScale;
        baseCol += mix(uOuterColor, uMidColor, 0.34) * heatBleed * (0.68 * mGain);

        vec3 crackGlow = mix(uOuterColor * 1.15, uMidColor * 1.35, smoothstep(0.14, 0.62, magmaMid));
        crackGlow = mix(crackGlow, uCoreColor * 1.55, smoothstep(0.24, 0.78, magmaCore));
        float finalMagmaMask = smoothstep(0.18, 0.60, magmaMid);
        baseCol = mix(baseCol, crackGlow * (1.24 * mGain), finalMagmaMask);

        // Superheated blazing horn/claw/spike tips (clean gradual heat bloom along top 32% of horns/claws!)
        if (vGlowTip > 0.01) {
          float tipHeat = smoothstep(0.48, 0.98, vGlowTip + (brushGrain - 0.5) * 0.12);
          float tipCore = smoothstep(0.76, 1.0, vGlowTip);
          vec3 tipCol = mix(uOuterColor * 1.18, uMidColor * 1.34, smoothstep(0.18, 0.72, tipHeat));
          tipCol = mix(tipCol, uCoreColor * 1.54, tipCore);
          baseCol = mix(baseCol, tipCol * (0.95 + 0.35 * mGain), tipHeat * 0.86 * min(1.0, 0.35 + 0.65 * lifeScale));
        }

        // --- CHANNEL 2 (OR vMagma < -0.01): SEARED CRIMSON INNER-MOUTH MUCOSA & TONGUE ---
        if (vMagma < -0.01 || (vMatCh > 1.5 && vMatCh < 2.5)) {
          float mouthMask = (vMatCh > 1.5 && vMatCh < 2.5) ? 1.0 : smoothstep(0.01, 0.30, -vMagma);
          float throatHeat = smoothstep(0.56, 1.0, max(0.0, -vMagma));
          float mouthPulse = 0.88 + 0.14 * sin(uVfxTime * 3.8 - vObjPos.z * 4.2 + brushGrain * 4.0);
          float palateWave = 0.5 + 0.5 * sin(vObjPos.z * 22.0 + abs(vObjPos.x) * 14.0 + (brushGrain - 0.5) * 2.6);
          float muscleFiber = 0.5 + 0.5 * sin(vObjPos.x * 32.0 + vObjPos.z * 6.5 + faultVal * 5.2);
          float fleshTex = mix(palateWave, muscleFiber, 0.32);

          vec3 mouthN = normalize(mix(smoothN, rawFaceN, 0.24));
          float mLit = 0.44 + 0.56 * max(0.0, dot(mouthN, KEY_DIR)) + 0.32 * max(0.0, dot(mouthN, FILL_DIR));
          vec3 deepGum = mix(uInkColor * 1.05, vec3(0.14, 0.014, 0.026), 0.78);
          vec3 ridgeFlesh = vec3(0.50, 0.072, 0.064) * (0.80 + 0.38 * brushGrain);
          float ribStep = smoothstep(0.24, 0.78, fleshTex);
          vec3 mouthCol = mix(deepGum, ridgeFlesh, ribStep) * mLit;

          float wetSpec = pow(max(0.0001, dot(reflect(-KEY_DIR, mouthN), viewDir)), 15.0);
          mouthCol += vec3(1.0, 0.74, 0.48) * wetSpec * (0.36 + 0.48 * ribStep);

          float grooveGlow = (1.0 - ribStep) * smoothstep(0.42, 0.80, faultVal);
          float artery = grooveGlow * (0.45 + 0.55 * throatHeat);
          float mouthGain = uMagmaIntensity * mouthPulse * min(1.55, lifeScale);
          vec3 mouthEmber = mix(uOuterColor, uMidColor, smoothstep(0.16, 0.78, throatHeat + artery * 0.45));
          mouthEmber = mix(mouthEmber, uCoreColor * 1.22, smoothstep(0.72, 1.0, throatHeat * (0.65 + 0.45 * artery)));
          mouthCol += mouthEmber * (artery * 0.68 + throatHeat * 0.38) * mouthGain;

          baseCol = mix(baseCol, mouthCol, mouthMask);
        }

        // --- CHANNEL 3: CARVED SOLAR HEART RUBY-GOLD KEYSTONE JEWEL (rich dark-bezel crimson-amber crystal, ZERO flat white clipping!) ---
        if (vMatCh > 2.5) {
          float kPulse = 0.90 + 0.10 * sin(uVfxTime * 4.2 + vObjPos.x * 2.8 + vObjPos.y * 2.2);
          float facetNdl = max(0.0, dot(rawFaceN, KEY_DIR));
          float facetGlint = pow(max(0.0, dot(rawFaceN, hKey)), 36.0);
          float coreDepth = pow(ndv, 2.2);
          float lifeGem = smoothstep(0.18, 0.85, lifeScale);
          // Carved gothic filigree rim + internal volcanic crystal veins across the ruby facet!
          float jewelRim = 1.0 - smoothstep(0.06, 0.24, min(vUv.y, 1.0 - vUv.y));
          float crystalVein = smoothstep(0.46, 0.82, faultVal) * (0.55 + 0.45 * scaleEdge);
          vec3 gemDeep = mix(uInkColor * 0.90, vec3(0.42, 0.05, 0.03), 0.35 + 0.65 * lifeGem);
          vec3 gemRuby = mix(uOuterColor * vec3(0.95, 0.28, 0.08), mix(uGoldColor, uMidColor, 0.50) * 1.08, smoothstep(0.18, 0.85, coreDepth * 0.65 + crystalVein * 0.55 + facetNdl * 0.35));
          vec3 kCol = mix(gemDeep, gemRuby, smoothstep(0.06, 0.62, ndv * 0.85 + 0.16) * (0.28 + 0.72 * lifeGem));
          // Dark antique-gold carved bezel edge framing the jewel!
          vec3 bezelGold = mix(uInkColor * 0.82, uGoldColor * vec3(0.82, 0.62, 0.30), 0.35 + 0.65 * facetNdl);
          kCol = mix(kCol, bezelGold, jewelRim * 0.82);
          // Pinpoint jewel-cut specular glint ONLY (strictly capped — NEVER blows out polygon to #FFFFFF!)
          kCol += mix(uGoldColor, uCoreColor, 0.60) * (facetGlint * 0.95 + smoothstep(0.78, 0.98, coreDepth * crystalVein) * 0.42 * lifeGem);
          kCol = mix(kCol, uInkColor * 0.70, smoothstep(0.62, 0.90, fresnel) * 0.65);
          baseCol = min(kCol * kPulse * (0.72 + 0.28 * goldGain), vec3(1.12, 0.96, 0.68));
        }

        gl_FragColor = vec4(toOutputSpace(baseCol, uLinearOutput), 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const outlineMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uOutlineWidth: sharedUniforms.uOutlineWidth,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uFootDeformFront: sharedUniforms.uFootDeformFront,
				uFootDeformRear: sharedUniforms.uFootDeformRear,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aOutlineScale;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      uniform float uOutlineWidth;
      ${GLSL_FOOT_DEFORM}
      void main() {
        float fm = 0.0;
        vec3 localPos = deformGroundedFoot(position, aBoneIdx, fm);
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        float boneScale = length(bMat[0].xyz);
        if (boneScale < 0.002) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vec3 skinnedPos = (bMat * vec4(localPos, 1.0)).xyz;
        vec3 rawSN = mat3(bMat) * normal;
        vec3 skinnedN = length(rawSN) > 1e-5 ? normalize(rawSN) : vec3(0.0, 1.0, 0.0);
        vec3 extruded = skinnedPos + skinnedN * (uOutlineWidth * aOutlineScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor;
      uniform float uLinearOutput;
      void main() {
        vec3 col = mix(uInkColor, pow(max(uInkColor, vec3(0.0)), vec3(2.2)), uLinearOutput);
        gl_FragColor = vec4(col, 1.0);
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
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 mvPos = modelViewMatrix * (bMat * vec4(position, 1.0));
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      ${GLSL_NOISE}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float ndv = max(0.0, dot(n, v));
        float flow = fbm(vec2(vUv.x * 4.5, vUv.y * 4.0 - uVfxTime * 2.2 * uTurbulence));
        float life = clamp(uLifeGlow, 0.14, 2.2);
        float aliveW = smoothstep(0.18, 0.58, life);
        float heat = clamp(ndv * 0.68 + flow * 0.46, 0.0, 1.0) * min(1.35, life);
        vec3 col = mix(uOuterColor * 0.85, uMidColor * 1.06, smoothstep(0.18, 0.64, heat));
        col = mix(col, uCoreColor * 1.15, smoothstep(0.72, 0.98, heat) * aliveW);
        // Cools gracefully into dark obsidian-char coal on death (ZERO flat red patch!)
        col = mix(vec3(0.07, 0.05, 0.09), col, aliveW);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeSocketMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uInkColor: sharedUniforms.uInkColor,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
			fragmentShader: `
      uniform vec3 uInkColor;
      uniform float uLinearOutput;
      void main() {
        vec3 col = mix(uInkColor * 0.55, pow(max(uInkColor * 0.55, vec3(0.0)), vec3(2.2)), uLinearOutput);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec3 aEyeLocal;
      varying vec3 vEyeLocal;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vEyeLocal = aEyeLocal;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec3 vEyeLocal;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 p = normalize(vEyeLocal);
        float life = clamp(uLifeGlow, 0.12, 2.2);
        // Fierce predatory vertical dragon slit pupil + fiery sunburst iris filaments + dark upper brow-hood shadow!
        float irisAngle = p.z - 0.14;
        float slitDist = abs(irisAngle) + abs(p.y) * 0.10;
        float rad = length(vec2(irisAngle, p.y));
        float ang = atan(p.y, irisAngle);
        float fibers = 0.72 + 0.28 * sin(ang * 18.0 + rad * 12.0);
        float slitMask = 1.0 - smoothstep(0.048, 0.098, slitDist);
        float pupilCorona = smoothstep(0.08, 0.18, slitDist) * (1.0 - smoothstep(0.18, 0.44, rad));
        float outerLimbus = smoothstep(0.50, 0.82, rad);
        float browHood = 1.0 - smoothstep(0.18, 0.62, p.y) * 0.68;
        float pulse = 0.90 + 0.12 * sin(uVfxTime * 5.0);
        vec3 irisCol = mix(uOuterColor * 1.15, uMidColor * 1.48, smoothstep(0.18, 0.65, 1.0 - rad) * fibers);
        irisCol = mix(irisCol, uCoreColor * 1.85, pupilCorona * 0.90 * pulse);
        irisCol = mix(irisCol, uInkColor * 0.45, outerLimbus * 0.78);
        vec3 col = mix(irisCol * browHood * (0.38 + 0.62 * min(1.5, life)), uInkColor * 0.25, slitMask * 0.98);
        vec3 n = normalize(vNormal);
        float glint = pow(max(0.0, dot(n, normalize(vec3(0.32, 0.72, 0.62)))), 28.0);
        col += uCoreColor * glint * 1.25 * min(1.0, life);
        vec3 outCol = mix(col, pow(max(col, vec3(0.0)), vec3(2.2)), uLinearOutput);
        gl_FragColor = vec4(outCol, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const eyeStreakMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float life = smoothstep(0.22, 0.90, uLifeGlow);
        if (life < 0.01) discard;
        float w = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float n = fbm2(vec2(vUv.x * 3.0, vUv.y * 3.5 - uVfxTime * 4.2));
        float shape = smoothstep(0.18, 0.72, w - vUv.y * 0.55 + n * 0.32) * (1.0 - vUv.y);
        if (shape < 0.03) discard;
        vec3 col = mix(uOuterColor * 1.1, uMidColor * 1.45, smoothstep(0.2, 0.7, shape));
        col = mix(col, uCoreColor * 1.65, smoothstep(0.62, 0.95, shape) * (1.0 - vUv.y * 0.5));
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), shape * 0.85 * life);
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const toothMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uCoreColor: sharedUniforms.uCoreColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uInkColor: sharedUniforms.uInkColor,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vNormal = normalize(normalMatrix * (mat3(bMat) * normal));
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(position, 1.0));
      }
    `,
			fragmentShader: `
      uniform vec3 uCoreColor, uGoldColor, uInkColor;
      uniform float uLinearOutput;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        float lit = 0.54 + 0.46 * max(0.0, dot(normalize(vNormal), normalize(vec3(0.4, 0.8, 0.5))));
        vec3 baseIvory = mix(uGoldColor * 0.78, vec3(0.98, 0.94, 0.84), smoothstep(0.0, 0.75, vUv.y));
        vec3 col = mix(uInkColor * 0.9, baseIvory * lit + uCoreColor * 0.14, 0.90);
        vec3 outCol = mix(col, pow(max(col, vec3(0.0)), vec3(2.2)), uLinearOutput);
        gl_FragColor = vec4(outCol, 1.0);
      }
    `,
			side: THREE.FrontSide
		}));
		const wingFireMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uInkColor: sharedUniforms.uInkColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uWingSlam: sharedUniforms.uWingSlam,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec2 aWingMeta;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      uniform float uVfxTime, uTurbulence, uWingSlam;
      varying vec2 vUv;
      varying vec2 vMeta;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vMeta = aWingMeta;
        vec3 pos = position;
        float freeEdge = smoothstep(0.08, 0.95, uv.y);
        float flutter = sin(uVfxTime * (7.2 + uWingSlam * 3.5) - uv.y * 5.2 + aWingMeta.x * 4.5) * 0.13 * freeEdge * uTurbulence;
        pos.y += flutter;
        pos.z -= abs(flutter) * 0.25;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec4 wPos = bMat * vec4(pos, 1.0);
        vWorldPos = wPos.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * wPos;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow, uWingSlam, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uGoldColor, uInkColor;
      varying vec2 vUv;
      varying vec2 vMeta;
      ${GLSL_NOISE}
      void main() {
        float flow = uVfxTime * (1.95 + uWingSlam * 0.85) * max(0.35, uTurbulence);
        vec2 nUv = vec2(vUv.x * 2.6 + vMeta.x * 1.5, vUv.y * 2.4 - flow);
        float n1 = fbm(nUv);
        float n2 = fbmB(vec2(vUv.x * 6.0, vUv.y * 4.8 - flow * 1.65));
        // Intricate branching volcanic capillary vein network across the dragon wing membrane!
        float veinA = pow(1.0 - abs(fbm(vec2(vUv.x * 4.4 + vMeta.x * 2.0, vUv.y * 3.2 - flow * 0.45)) * 2.0 - 1.0), 3.4);
        float veinB = pow(1.0 - abs(fbmB(vec2(vUv.x * 8.2, vUv.y * 5.6 - flow * 0.85)) * 2.0 - 1.0), 3.6);
        float veins = clamp(veinA * 0.85 + veinB * 0.55, 0.0, 1.0) * smoothstep(0.95, 0.14, vUv.y);
        float streak = sin((vUv.x + (n1 - 0.5) * 0.24) * 25.132) * 0.5 + 0.5;

        // Sharp tattered dragon-feather & ember-scalloped trailing edge
        float scallop = sin(vUv.x * 3.14159265) * 0.17 + (n2 - 0.5) * 0.20 + sin(vUv.x * 15.707) * 0.035;
        float edgeCut = 1.0 - smoothstep(0.83 + scallop - 0.12, 0.96 + scallop, vUv.y);
        if (edgeCut < 0.04) discard;

        float life = clamp(uLifeGlow, 0.14, 2.2);
        float rootHot = 1.0 - smoothstep(0.0, 0.72, vUv.y);
        float boneEdge = 1.0 - smoothstep(0.0, 0.11, min(vUv.x, 1.0 - vUv.x));
        float coolMix = smoothstep(0.55, 0.18, life);

        // High-contrast Dark-Fantasy Emperor Wing: charred obsidian-crimson leathery veil laced with crisp magma capillaries (ZERO white blowout!)
        float emberHeat = clamp(rootHot * 0.34 + boneEdge * 0.20 + veins * 0.58 + streak * 0.14 + (n1 - 0.44) * 0.30 + uWingSlam * 0.14, 0.0, 1.05);
        vec3 charVeil = mix(uInkColor * 0.92, uOuterColor * vec3(0.42, 0.08, 0.03), 0.50 + 0.38 * n1);
        vec3 col = mix(charVeil, uOuterColor * 1.02, smoothstep(0.16, 0.48, emberHeat));
        col = mix(col, mix(uMidColor, uGoldColor, 0.36) * 1.12, smoothstep(0.46, 0.84, emberHeat));
        // Reserve luminous cream-gold STRICTLY for thin hot capillary vein filaments near wing root (never floods inner sail white!)
        float veinHot = smoothstep(0.62, 0.95, veins) * (0.30 + 0.70 * rootHot) * (1.0 - coolMix * 0.82);
        col = mix(col, uCoreColor * 1.14, veinHot * 0.62);
        // Blazing tattered ember rim along the charred wing edge!
        float tatterEdge = smoothstep(0.74 + scallop, 0.88 + scallop, vUv.y) * edgeCut * (0.45 + 0.55 * n2);
        col += mix(uOuterColor, uMidColor, n2) * tatterEdge * 1.15 * (1.0 - coolMix * 0.85);
        // Cooled volcanic ash wing look on death
        vec3 deadWing = mix(uInkColor * 1.05, vec3(0.16, 0.13, 0.19), 0.45 + 0.35 * n1);
        col = mix(col, deadWing, coolMix * 0.84);

        float alpha = edgeCut * (0.86 + 0.12 * max(rootHot, boneEdge));
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const wingGlowMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uWingSlam: sharedUniforms.uWingSlam,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute vec2 aWingMeta;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      varying vec2 vUv;
      void main() {
        vUv = uv;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        vec3 pos = position + normal * 0.08;
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(pos, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow, uWingSlam, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float life = smoothstep(0.24, 0.95, uLifeGlow);
        if (life < 0.01 || uGlowIntensity < 0.01) discard;
        float n = fbm2(vec2(vUv.x * 3.0, vUv.y * 2.5 - uVfxTime * 1.9));
        float soft = sin(vUv.x * 3.14159265) * sin(vUv.y * 3.14159265);
        float glow = pow(max(0.0, soft), 0.72) * (0.52 + 0.48 * n) * (0.34 + uWingSlam * 0.22);
        vec3 col = mix(uOuterColor * 0.95, uMidColor * 1.05, smoothstep(0.18, 0.78, 1.0 - vUv.y));
        col = mix(col, uCoreColor, smoothstep(0.78, 0.98, 1.0 - vUv.y) * 0.18);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), glow * 0.18 * uGlowIntensity * life);
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const flamePlumeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput,
				uBoneMatrices: sharedUniforms.uBoneMatrices
			},
			vertexShader: `
      attribute float aFlameSeed;
      attribute float aBoneIdx;
      uniform mat4 uBoneMatrices[32];
      uniform float uVfxTime, uTurbulence, uLifeGlow;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aFlameSeed;
        float lifeShrink = mix(0.28, 1.0, smoothstep(0.18, 0.85, uLifeGlow));
        vec3 pos = position;
        pos.y *= lifeShrink;
        float whip = pow(uv.y, 1.45) * uTurbulence * lifeShrink;
        pos.x += sin(uVfxTime * 6.5 + aFlameSeed * 12.0 + uv.y * 5.0) * 0.14 * whip;
        pos.z -= sin(uVfxTime * 5.2 + aFlameSeed * 7.5 + uv.y * 4.0) * 0.11 * whip;
        mat4 bMat = uBoneMatrices[int(aBoneIdx + 0.5)];
        gl_Position = projectionMatrix * modelViewMatrix * (bMat * vec4(pos, 1.0));
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        float life = smoothstep(0.22, 0.88, uLifeGlow);
        if (life < 0.02) discard;
        float flow = uVfxTime * 2.8 * max(0.35, uTurbulence);
        float n = fbm(vec2(vUv.x * 2.4 + vSeed * 3.1, vUv.y * 2.6 - flow));
        float centerW = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float mask = smoothstep(0.16, 0.62, centerW - vUv.y * 0.52 + (n - 0.35) * 0.58) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
        if (mask < 0.04) discard;
        float coreBand = smoothstep(0.35, 0.85, mask * (1.0 - vUv.y * 0.55));
        vec3 col = mix(uOuterColor * 1.12, uMidColor * 1.38, smoothstep(0.12, 0.62, mask));
        col = mix(col, uCoreColor * 1.60, coreBand * 0.86);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), mask * 0.90 * life);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const tailWaveMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uTurbulence: sharedUniforms.uTurbulence,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float life = smoothstep(0.20, 0.86, uLifeGlow);
        vec3 p = position * mix(0.25, 1.0, life);
        float w = pow(uv.y, 1.35) * uTurbulence * life;
        p.x += sin(uVfxTime * 6.8 + uv.y * 6.2) * 0.22 * w;
        p.y += cos(uVfxTime * 5.4 + uv.y * 5.0) * 0.14 * w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uTurbulence, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        float life = smoothstep(0.22, 0.86, uLifeGlow);
        if (life < 0.02) discard;
        float n = fbm(vec2(vUv.x * 3.4, vUv.y * 4.2 - uVfxTime * 3.8 * max(0.35, uTurbulence)));
        float n2 = fbmB(vec2(vUv.x * 6.0 + 1.2, vUv.y * 5.2 - uVfxTime * 5.2 * max(0.35, uTurbulence)));
        float taper = 1.0 - smoothstep(0.35, 1.0, vUv.y);
        float wisp = smoothstep(0.28, 0.78, n * 0.65 + n2 * 0.45 + taper * 0.42 - vUv.y * 0.38);
        float edge = taper * wisp;
        if (edge < 0.05) discard;
        vec3 col = mix(uOuterColor * 1.15, uMidColor * 1.38, smoothstep(0.15, 0.58, edge));
        col = mix(col, uCoreColor * 1.55, smoothstep(0.62, 0.94, edge) * (1.0 - vUv.y * 0.78));
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), edge * 0.82 * life);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		function sampleArray(arr, t) {
			if (!Array.isArray(arr)) return arr;
			const f = Math.max(0, Math.min(1, t)) * (arr.length - 1);
			const i0 = Math.floor(f);
			const i1 = Math.min(arr.length - 1, i0 + 1);
			return THREE.MathUtils.lerp(arr[i0], arr[i1], f - i0);
		}
		function ensureOutwardWinding(geo) {
			const pos = geo.attributes.position;
			const idx = geo.index;
			const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
			const cr = new THREE.Vector3();
			let signedVol6 = 0;
			for (let i = 0; i < idx.count; i += 3) {
				a.fromBufferAttribute(pos, idx.getX(i));
				b.fromBufferAttribute(pos, idx.getX(i + 1));
				c.fromBufferAttribute(pos, idx.getX(i + 2));
				cr.crossVectors(b, c);
				signedVol6 += a.dot(cr);
			}
			if (signedVol6 < 0) {
				const arr = idx.array;
				for (let i = 0; i < arr.length; i += 3) {
					const tmp = arr[i + 1];
					arr[i + 1] = arr[i + 2];
					arr[i + 2] = tmp;
				}
				idx.needsUpdate = true;
			}
			geo.computeVertexNormals();
			return geo;
		}
		const _gumP = new THREE.Vector3();
		const _gumT = new THREE.Vector3();
		const _gumB = new THREE.Vector3();
		const _gumN = new THREE.Vector3();
		const _gumUp = new THREE.Vector3(0, 1, 0);
		function sampleGumPoint(curve, radiiX, radiiY, t, side, xFrac, yFactor) {
			curve.getPointAt(t, _gumP);
			curve.getTangentAt(t, _gumT).normalize();
			_gumB.crossVectors(_gumUp, _gumT).normalize();
			_gumN.crossVectors(_gumT, _gumB).normalize();
			const rx = sampleArray(radiiX, t);
			const ry = sampleArray(radiiY, t);
			return {
				pos: _gumP.clone().addScaledVector(_gumB, side * rx * xFrac).addScaledVector(_gumN, ry * yFactor),
				normal: _gumN.clone()
			};
		}
		function createClosedRingLoft(majorR, tubeRX, tubeRY, radialSegs = 5, ringSegs = 28, outlineScale = .64, matChannel = 1) {
			const positions = [];
			const uvs = [];
			const magmas = [];
			const glowTips = [];
			const matChannels = [];
			const outlineScales = [];
			const indices = [];
			const stride = radialSegs + 1;
			for (let i = 0; i <= ringSegs; i++) {
				const v = i / ringSegs;
				const phi = v * Math.PI * 2;
				const cp = Math.cos(phi), sp = Math.sin(phi);
				const crownBoost = .78 + .34 * (.5 + .5 * sp);
				for (let j = 0; j <= radialSegs; j++) {
					const u = j / radialSegs;
					const th = u * Math.PI * 2;
					const ct = Math.cos(th), st = Math.sin(th);
					const r = majorR + ct * tubeRX * crownBoost;
					const z = st * tubeRY * crownBoost;
					positions.push(cp * r, sp * r, z);
					uvs.push(u, v);
					magmas.push(.45 + .35 * (.5 + .5 * sp));
					glowTips.push(.55 + .35 * (.5 + .5 * sp));
					matChannels.push(matChannel);
					outlineScales.push(outlineScale);
				}
			}
			for (let i = 0; i < ringSegs; i++) for (let j = 0; j < radialSegs; j++) {
				const a = i * stride + j;
				const b = (i + 1) * stride + j;
				const c = (i + 1) * stride + (j + 1);
				const d = i * stride + (j + 1);
				indices.push(a, b, d, b, c, d);
			}
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMagma", new THREE.Float32BufferAttribute(magmas, 1));
			geo.setAttribute("aGlowTip", new THREE.Float32BufferAttribute(glowTips, 1));
			geo.setAttribute("aMatChannel", new THREE.Float32BufferAttribute(matChannels, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outlineScales, 1));
			geo.setIndex(indices);
			return ensureOutwardWinding(geo);
		}
		function createSculptedLoft(points, radiiX, radiiY, radialSegs = 8, lengthSegs = 12, magmaProfile = null, keelTop = .25, profileMode = "default", glowTipStrength = 0, outlineScale = .85, matChannel = 0) {
			const curve = new THREE.CatmullRomCurve3(points);
			const { tangents } = curve.computeFrenetFrames(lengthSegs, false);
			const normals = [];
			const binormals = [];
			const upHint = new THREE.Vector3(0, 1, 0);
			const altHint = new THREE.Vector3(1, 0, 0);
			for (let i = 0; i <= lengthSegs; i++) {
				const T = tangents[i];
				const ref = Math.abs(T.dot(upHint)) > .92 ? altHint : upHint;
				const B = new THREE.Vector3().crossVectors(ref, T).normalize();
				if (i > 0 && B.dot(binormals[i - 1]) < 0) B.negate();
				const N = new THREE.Vector3().crossVectors(T, B).normalize();
				binormals.push(B);
				normals.push(N);
			}
			const positions = [];
			const uvs = [];
			const magmas = [];
			const glowTips = [];
			const matChannels = [];
			const outlineScales = [];
			const indices = [];
			const stride = radialSegs + 1;
			const p = new THREE.Vector3();
			const v = new THREE.Vector3();
			for (let i = 0; i <= lengthSegs; i++) {
				const t = i / lengthSegs;
				curve.getPointAt(t, p);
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
							const topFlat = Math.pow(cy, .8);
							localX = sX * (1 - .14 * topFlat);
							localY = topFlat * (1 + keelTop * .48);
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
							localX = sX * (1 - .26 * chin);
							localY = -chin * (1 + keelTop * .72);
						}
					} else if (profileMode === "plate") {
						const sx = Math.sign(cx) * Math.pow(Math.abs(cx), .66);
						const sy = Math.sign(cy) * Math.pow(Math.abs(cy), .76);
						localX = sx * (1 + .16 * (1 - Math.abs(cy)));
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
					let vertMatCh = matChannel;
					if (mVal < 0) {
						vertMagma = mVal;
						vertMatCh = 2;
					} else if (profileMode === "skull" && cy < -.1 && t > .2 && t < .96) {
						vertMagma = -(.52 + .44 * (1 - THREE.MathUtils.clamp((t - .24) / .68, 0, 1)));
						vertMatCh = 2;
					} else if (profileMode === "jaw" && cy > .1 && t > .08 && t < .95) {
						vertMagma = -(.5 + .46 * (1 - THREE.MathUtils.clamp((t - .1) / .82, 0, 1)));
						vertMatCh = 2;
					} else vertMagma = Math.min(1, mVal + (Math.abs(cx) > .68 || cy < -.46 ? .18 : 0));
					magmas.push(vertMagma);
					glowTips.push(gTip);
					matChannels.push(vertMatCh);
					outlineScales.push(vertMatCh > 1.5 ? 0 : outlineScale);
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
			const cap0Depth = Math.min(r0Avg * .52, .26);
			const startDomeRing = positions.length / 3;
			const cap0Magma = magmaProfile && magmaProfile[0] < 0 ? magmaProfile[0] : .1;
			const cap0Ch = cap0Magma < 0 ? 2 : matChannel;
			for (let j = 0; j <= radialSegs; j++) {
				const baseIdx = j * 3;
				positions.push(THREE.MathUtils.lerp(p0.x, positions[baseIdx], .62) - T0.x * cap0Depth * .55, THREE.MathUtils.lerp(p0.y, positions[baseIdx + 1], .62) - T0.y * cap0Depth * .55, THREE.MathUtils.lerp(p0.z, positions[baseIdx + 2], .62) - T0.z * cap0Depth * .55);
				uvs.push(j / radialSegs, 0);
				magmas.push(cap0Magma);
				glowTips.push(0);
				matChannels.push(cap0Ch);
				outlineScales.push(cap0Ch > 1.5 ? 0 : outlineScale);
			}
			for (let j = 0; j < radialSegs; j++) indices.push(j, j + 1, startDomeRing + j, j + 1, startDomeRing + j + 1, startDomeRing + j);
			const startCenterIdx = positions.length / 3;
			positions.push(p0.x - T0.x * cap0Depth, p0.y - T0.y * cap0Depth, p0.z - T0.z * cap0Depth);
			uvs.push(.5, 0);
			magmas.push(cap0Magma < 0 ? cap0Magma : .08);
			glowTips.push(0);
			matChannels.push(cap0Ch);
			outlineScales.push(cap0Ch > 1.5 ? 0 : outlineScale);
			for (let j = 0; j < radialSegs; j++) indices.push(startCenterIdx, startDomeRing + j, startDomeRing + j + 1);
			const p1 = curve.getPointAt(1);
			const T1 = tangents[lengthSegs];
			const r1Avg = (sampleArray(radiiX, 1) + sampleArray(radiiY, 1)) * .5;
			const cap1Depth = Math.min(r1Avg * .52, .26);
			const lastRing = lengthSegs * stride;
			const endDomeRing = positions.length / 3;
			const cap1Magma = magmaProfile && magmaProfile[magmaProfile.length - 1] < 0 ? magmaProfile[magmaProfile.length - 1] : .12;
			const cap1Ch = cap1Magma < 0 ? 2 : matChannel;
			for (let j = 0; j <= radialSegs; j++) {
				const baseIdx = (lastRing + j) * 3;
				positions.push(THREE.MathUtils.lerp(p1.x, positions[baseIdx], .62) + T1.x * cap1Depth * .55, THREE.MathUtils.lerp(p1.y, positions[baseIdx + 1], .62) + T1.y * cap1Depth * .55, THREE.MathUtils.lerp(p1.z, positions[baseIdx + 2], .62) + T1.z * cap1Depth * .55);
				uvs.push(j / radialSegs, 1);
				magmas.push(cap1Magma);
				glowTips.push(glowTipStrength);
				matChannels.push(cap1Ch);
				outlineScales.push(cap1Ch > 1.5 ? 0 : outlineScale * .85);
			}
			for (let j = 0; j < radialSegs; j++) indices.push(lastRing + j, endDomeRing + j, lastRing + j + 1, endDomeRing + j, endDomeRing + j + 1, lastRing + j + 1);
			const endCenterIdx = positions.length / 3;
			positions.push(p1.x + T1.x * cap1Depth, p1.y + T1.y * cap1Depth, p1.z + T1.z * cap1Depth);
			uvs.push(.5, 1);
			magmas.push(cap1Magma < 0 ? cap1Magma : .1);
			glowTips.push(glowTipStrength);
			matChannels.push(cap1Ch);
			outlineScales.push(cap1Ch > 1.5 ? 0 : outlineScale * .72);
			for (let j = 0; j < radialSegs; j++) indices.push(endCenterIdx, endDomeRing + j + 1, endDomeRing + j);
			const geo = new THREE.BufferGeometry();
			geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
			geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
			geo.setAttribute("aMagma", new THREE.Float32BufferAttribute(magmas, 1));
			geo.setAttribute("aGlowTip", new THREE.Float32BufferAttribute(glowTips, 1));
			geo.setAttribute("aMatChannel", new THREE.Float32BufferAttribute(matChannels, 1));
			geo.setAttribute("aOutlineScale", new THREE.Float32BufferAttribute(outlineScales, 1));
			geo.setIndex(indices);
			return ensureOutwardWinding(geo);
		}
		function createCurvedSpike(points, baseRadius, tipRadius = .016, radialSegs = 5, lengthSegs = 7, magma = .16, glowTip = 0, outlineScale = .72, matChannel = 0) {
			const rArr = [];
			const mArr = [];
			for (let i = 0; i <= 4; i++) {
				const t = i / 4;
				rArr.push(THREE.MathUtils.lerp(baseRadius, tipRadius, Math.pow(t, .84)));
				mArr.push(magma * (1 - t * .7));
			}
			return createSculptedLoft(points, rArr, rArr, radialSegs, lengthSegs, mArr, .3, "default", glowTip, outlineScale, matChannel);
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
		function createFlameBlade(width, height, bendZ = .34, bendX = 0, segsY = 7) {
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
		function createWingMembraneGeo(curveA, curveB, segU = 10, segV = 12, camber = .36, spanStart = 0, spanEnd = 1, side = 1, swapUV = false) {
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
					if (swapUV) {
						uvs.push(v, u);
						wingMeta.push(THREE.MathUtils.lerp(spanStart, spanEnd, v), side);
					} else {
						uvs.push(u, v);
						wingMeta.push(THREE.MathUtils.lerp(spanStart, spanEnd, u), side);
					}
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
		dragonBody.name = "Bone00_RootBody";
		root.add(dragonBody);
		getBoneIndex(dragonBody);
		const TORSO_Y_OFFSET = 2.05;
		const torsoGroup = new THREE.Group();
		torsoGroup.name = "Bone01_Torso";
		torsoGroup.position.set(0, TORSO_Y_OFFSET, 0);
		dragonBody.add(torsoGroup);
		getBoneIndex(torsoGroup);
		const neckGroup = new THREE.Group();
		neckGroup.name = "Bone02_Neck";
		neckGroup.position.set(0, .78, 2.48);
		torsoGroup.add(neckGroup);
		getBoneIndex(neckGroup);
		const headGroup = new THREE.Group();
		headGroup.name = "Bone03_Head";
		headGroup.position.set(0, .9, 1.88);
		neckGroup.add(headGroup);
		getBoneIndex(headGroup);
		const lowerJawGroup = new THREE.Group();
		lowerJawGroup.name = "Bone04_LowerJaw";
		lowerJawGroup.position.set(0, -.02, .18);
		headGroup.add(lowerJawGroup);
		getBoneIndex(lowerJawGroup);
		const torsoGeos = [
			createSculptedLoft([
				new THREE.Vector3(0, -.46, -2.58),
				new THREE.Vector3(0, -.22, -.84),
				new THREE.Vector3(0, .16, 1.08),
				new THREE.Vector3(0, .6, 2.18),
				new THREE.Vector3(0, .8, 2.7)
			], [
				.92,
				.98,
				1.56,
				1.14,
				.7
			], [
				.9,
				1,
				1.58,
				1.1,
				.72
			], 8, 12, [
				.34,
				.5,
				.86,
				.68,
				.44
			], .46, "default", 0, 1, 0),
			createSculptedLoft([
				new THREE.Vector3(0, -.76, 0),
				new THREE.Vector3(0, -.5, 1.14),
				new THREE.Vector3(0, .14, 2.18),
				new THREE.Vector3(0, .66, 2.6)
			], [
				.14,
				.62,
				.5,
				.18
			], [
				.1,
				.36,
				.3,
				.11
			], 5, 6, [
				.3,
				.58,
				.52,
				.26
			], .56, "plate", 0, .4, 1),
			createSculptedLoft([
				new THREE.Vector3(0, -.2, 1.88),
				new THREE.Vector3(0, .1, 2.34),
				new THREE.Vector3(0, .4, 2.58)
			], [
				.065,
				.2,
				.055
			], [
				.052,
				.14,
				.044
			], 4, 4, [
				.5,
				.82,
				.5
			], .45, "plate", 0, .4, 3),
			createSculptedLoft([
				new THREE.Vector3(-1.12, .34, 1.9),
				new THREE.Vector3(-.78, .78, 2.22),
				new THREE.Vector3(0, 1.08, 2.34),
				new THREE.Vector3(.78, .78, 2.22),
				new THREE.Vector3(1.12, .34, 1.9)
			], [
				.12,
				.24,
				.3,
				.24,
				.12
			], [
				.1,
				.18,
				.22,
				.18,
				.1
			], 5, 7, [
				.22,
				.4,
				.46,
				.4,
				.22
			], .42, "plate", 0, .4, 1)
		];
		const bellySpecs = [
			{
				z: -1.68,
				y: -1.3,
				w: .72,
				ch: 1
			},
			{
				z: -.9,
				y: -1.26,
				w: .84,
				ch: 0
			},
			{
				z: -.1,
				y: -1.42,
				w: .96,
				ch: 1
			}
		];
		for (let b = 0; b < bellySpecs.length; b++) {
			const bs = bellySpecs[b];
			torsoGeos.push(createSculptedLoft([
				new THREE.Vector3(-bs.w, bs.y + .4, bs.z - .18),
				new THREE.Vector3(-bs.w * .56, bs.y + .06, bs.z + .1),
				new THREE.Vector3(0, bs.y - .07, bs.z + .28),
				new THREE.Vector3(bs.w * .56, bs.y + .06, bs.z + .1),
				new THREE.Vector3(bs.w, bs.y + .4, bs.z - .18)
			], [
				.045,
				.12,
				.15,
				.12,
				.045
			], [
				.038,
				.09,
				.11,
				.09,
				.038
			], 3, 4, [
				.26,
				.48,
				.56,
				.48,
				.26
			], .44, "plate", 0, .4, bs.ch));
		}
		for (const side of [-1, 1]) {
			for (let r = 0; r < 5; r++) {
				const zOff = -.58 + r * .54;
				const yBase = -.56 + r * .21;
				const wRib = 1.24 + (r === 3 ? .38 : r === 2 ? .36 : r === 4 ? .2 : r === 1 ? .16 : 0);
				torsoGeos.push(createSculptedLoft([
					new THREE.Vector3(side * .32, yBase - .28, zOff + .18),
					new THREE.Vector3(side * (wRib * .96), yBase + .06, zOff),
					new THREE.Vector3(side * (wRib * 1.05), yBase + .68, zOff - .18),
					new THREE.Vector3(side * .46, yBase + 1.12, zOff - .36)
				], [
					.065,
					.23,
					.2,
					.065
				], [
					.055,
					.16,
					.14,
					.055
				], 4, 4, [
					.4,
					.82,
					.58,
					.3
				], .44, "plate", 0, .4, r % 2 === 1 ? 1 : 0));
			}
			torsoGeos.push(createSculptedLoft([
				new THREE.Vector3(side * .22, -.06, 2.1),
				new THREE.Vector3(side * .76, .12, 1.98),
				new THREE.Vector3(side * 1.24, .4, 1.62)
			], [
				.07,
				.26,
				.08
			], [
				.06,
				.18,
				.06
			], 3, 4, [
				.3,
				.56,
				.32
			], .48, "plate", 0, .4, 0));
			torsoGeos.push(createSculptedLoft([
				new THREE.Vector3(side * .62, .06, -2.4),
				new THREE.Vector3(side * 1.26, -.14, -1.94),
				new THREE.Vector3(side * 1.12, -.56, -1.42)
			], [
				.08,
				.4,
				.09
			], [
				.06,
				.28,
				.07
			], 4, 5, [
				.28,
				.56,
				.32
			], .44, "plate", 0, .4, 0), createCurvedSpike([
				new THREE.Vector3(side * .88, -.02, -1.98),
				new THREE.Vector3(side * 1.28, .2, -2.36),
				new THREE.Vector3(side * 1.5, .42, -2.82)
			], .135, .014, 4, 4, .22, .9, .4, 1));
			for (let k = 0; k < 3; k++) {
				const zF = 1.48 - k * 1.02;
				const yF = 1.1 - k * .26;
				const xF = .56 - k * .06;
				torsoGeos.push(createCurvedSpike([
					new THREE.Vector3(side * xF, yF, zF),
					new THREE.Vector3(side * (xF + .16), yF + .34, zF - .34),
					new THREE.Vector3(side * (xF + .24), yF + .56, zF - .72)
				], .095, .01, 3, 3, .24, .88, .4, k === 1 ? 0 : 1));
			}
		}
		for (let i = 0; i < 7; i++) {
			const zSp = 1.88 - i * .68;
			const ySp = 1.16 - i * .19;
			const hSp = .92 - i * .05;
			torsoGeos.push(createCurvedSpike([
				new THREE.Vector3(0, ySp, zSp),
				new THREE.Vector3(0, ySp + hSp * .62, zSp - .34),
				new THREE.Vector3(0, ySp + hSp, zSp - .8)
			], .16 - i * .007, .014, 4, 4, .28, .92, .4, i % 2 === 0 ? 1 : 0));
		}
		addMergedArmorGroup(torsoGeos, torsoGroup);
		const chestFurnaceGeo = new THREE.SphereGeometry(.64, 10, 8);
		_tmpObj.position.set(0, .12, .86);
		_tmpObj.rotation.set(.24, 0, 0);
		_tmpObj.scale.set(.96, .88, 1.16);
		_tmpObj.updateMatrix();
		chestFurnaceGeo.applyMatrix4(_tmpObj.matrix);
		addBatchedFurnace(chestFurnaceGeo, torsoGroup);
		const maneBladeTpl = createFlameBlade(.96, 2.4, -.78, 0, 6);
		const torsoManeGeos = [];
		[
			{
				pos: [
					0,
					1.14,
					1.42
				],
				rot: [
					-.4,
					0,
					0
				],
				scl: [
					1.28,
					1.32,
					1.12
				],
				seed: .11
			},
			{
				pos: [
					.3,
					1,
					.74
				],
				rot: [
					-.48,
					.22,
					-.14
				],
				scl: [
					1.04,
					1.12,
					.98
				],
				seed: .31
			},
			{
				pos: [
					-.3,
					1,
					.74
				],
				rot: [
					-.48,
					-.22,
					.14
				],
				scl: [
					1.04,
					1.12,
					.98
				],
				seed: .49
			},
			{
				pos: [
					0,
					.82,
					-.1
				],
				rot: [
					-.56,
					0,
					0
				],
				scl: [
					1.18,
					1.22,
					1.04
				],
				seed: .67
			},
			{
				pos: [
					0,
					.56,
					-.96
				],
				rot: [
					-.66,
					0,
					0
				],
				scl: [
					.98,
					1.04,
					.92
				],
				seed: .87
			}
		].forEach((m) => torsoManeGeos.push(stampGeo(maneBladeTpl, m.pos, m.rot, m.scl, m.seed)));
		addMergedFlameGroup(torsoManeGeos, flamePlumeMat, torsoGroup);
		const neckPts = [
			new THREE.Vector3(0, -.12, -.22),
			new THREE.Vector3(0, .38, .54),
			new THREE.Vector3(0, .8, 1.24),
			new THREE.Vector3(0, .9, 1.88)
		];
		const neckCurve = new THREE.CatmullRomCurve3(neckPts);
		const neckGeos = [createSculptedLoft(neckPts, [
			.68,
			.56,
			.48,
			.43
		], [
			.7,
			.58,
			.5,
			.45
		], 7, 9, [
			.58,
			.5,
			.44,
			.38
		], .38, "default", 0, .94, 0)];
		for (let i = 0; i < 4; i++) {
			const t = .16 + i * .22;
			const cPt = neckCurve.getPointAt(t);
			const wG = .64 - i * .05;
			const isGold = i % 2 === 0;
			neckGeos.push(createSculptedLoft([
				new THREE.Vector3(-wG, cPt.y + .12, cPt.z - .15),
				new THREE.Vector3(-wG * .62, cPt.y - .38, cPt.z + .16),
				new THREE.Vector3(0, cPt.y - .52, cPt.z + .32),
				new THREE.Vector3(wG * .62, cPt.y - .38, cPt.z + .16),
				new THREE.Vector3(wG, cPt.y + .12, cPt.z - .15)
			], [
				.06,
				.13,
				.16,
				.13,
				.06
			], [
				.05,
				.1,
				.13,
				.1,
				.05
			], 4, 5, [
				.35,
				.62,
				.72,
				.62,
				.35
			], .42, "plate", 0, .4, isGold ? 1 : 0));
		}
		for (let i = 0; i < 5; i++) {
			const t = .14 + i * .18;
			const cPt = neckCurve.getPointAt(t);
			const hN = 1.02 - i * .06;
			neckGeos.push(createCurvedSpike([
				new THREE.Vector3(0, cPt.y + .36, cPt.z),
				new THREE.Vector3(0, cPt.y + .36 + hN * .56, cPt.z - .36),
				new THREE.Vector3(0, cPt.y + .36 + hN, cPt.z - .78)
			], .124 - i * .005, .012, 4, 4, .26, .92, .4, i % 2 === 0 ? 1 : 0));
		}
		addMergedArmorGroup(neckGeos, neckGroup);
		addMergedFlameGroup([
			stampGeo(maneBladeTpl, [
				0,
				.52,
				.4
			], [
				-.42,
				0,
				0
			], [
				.96,
				1.04,
				.92
			], .21),
			stampGeo(maneBladeTpl, [
				.18,
				.88,
				1.06
			], [
				-.48,
				.18,
				-.1
			], [
				.8,
				.88,
				.8
			], .57),
			stampGeo(maneBladeTpl, [
				-.18,
				.88,
				1.06
			], [
				-.48,
				-.18,
				.1
			], [
				.8,
				.88,
				.8
			], .79)
		], flamePlumeMat, neckGroup);
		maneBladeTpl.dispose();
		const headPts = [
			new THREE.Vector3(0, .18, -.46),
			new THREE.Vector3(0, .4, .22),
			new THREE.Vector3(0, .3, .8),
			new THREE.Vector3(0, .22, 1.56),
			new THREE.Vector3(0, .15, 2.14),
			new THREE.Vector3(0, -.04, 2.44)
		];
		const headSkullRX = [
			.58,
			.65,
			.41,
			.37,
			.3,
			.056
		];
		const headSkullRY = [
			.5,
			.58,
			.39,
			.32,
			.26,
			.048
		];
		const headCurve = new THREE.CatmullRomCurve3(headPts);
		const headGeos = [
			createSculptedLoft(headPts, headSkullRX, headSkullRY, 8, 14, [
				.24,
				.16,
				.1,
				.1,
				.12,
				.1
			], .38, "skull", 0, .96, 0),
			createCurvedSpike([
				new THREE.Vector3(0, .54, .54),
				new THREE.Vector3(0, .9, -.04),
				new THREE.Vector3(0, 1.32, -.74),
				new THREE.Vector3(0, 1.62, -1.32)
			], .142, .013, 5, 6, .24, .98, .66, 3),
			createCurvedSpike([
				new THREE.Vector3(0, .3, 1.94),
				new THREE.Vector3(0, .58, 1.72),
				new THREE.Vector3(0, .78, 1.28)
			], .102, .012, 4, 5, .18, .92, .4, 1),
			createCurvedSpike([
				new THREE.Vector3(0, .34, 1.44),
				new THREE.Vector3(0, .56, 1.18),
				new THREE.Vector3(0, .7, .82)
			], .088, .011, 4, 4, .16, .86, .4, 0),
			createCurvedSpike([
				new THREE.Vector3(0, .42, 1),
				new THREE.Vector3(0, .64, .72),
				new THREE.Vector3(0, .8, .36)
			], .095, .011, 4, 4, .18, .88, .4, 1)
		];
		for (const side of [-1, 1]) headGeos.push(createSculptedLoft([
			new THREE.Vector3(side * .18, .37, 1.46),
			new THREE.Vector3(side * .5, .54, .86),
			new THREE.Vector3(side * .6, .58, .3),
			new THREE.Vector3(side * .52, .52, -.18)
		], [
			.055,
			.145,
			.155,
			.085
		], [
			.048,
			.115,
			.125,
			.075
		], 5, 6, [
			.14,
			.22,
			.24,
			.18
		], .42, "plate", 0, .4, 0), createCurvedSpike([
			new THREE.Vector3(side * .36, .46, 1.14),
			new THREE.Vector3(side * .6, .64, .44),
			new THREE.Vector3(side * .82, .82, -.46)
		], .105, .012, 4, 5, .18, .88, .4, 1), createSculptedLoft([
			new THREE.Vector3(side * .28, .14, 1.66),
			new THREE.Vector3(side * .47, .16, .86),
			new THREE.Vector3(side * .6, .14, .16),
			new THREE.Vector3(side * .56, .14, -.36)
		], [
			.055,
			.12,
			.135,
			.08
		], [
			.048,
			.09,
			.105,
			.07
		], 5, 5, [
			.12,
			.16,
			.2,
			.18
		], .28, "plate", 0, .4, 0), createSculptedLoft([
			new THREE.Vector3(side * .16, .27, 1.78),
			new THREE.Vector3(side * .29, .3, 2.04),
			new THREE.Vector3(side * .2, .19, 2.26)
		], [
			.045,
			.108,
			.045
		], [
			.045,
			.098,
			.045
		], 4, 4, [
			.1,
			.16,
			.1
		], .3, "plate", 0, .4, 1), createCurvedSpike([
			new THREE.Vector3(side * .34, .52, .14),
			new THREE.Vector3(side * .78, 1.12, -.78),
			new THREE.Vector3(side * 1.18, 1.9, -1.92),
			new THREE.Vector3(side * 1.24, 2.74, -2.96)
		], .26, .016, 6, 9, .22, .98, .8, 1), createSculptedLoft([new THREE.Vector3(side * .42, .64, -.06), new THREE.Vector3(side * .54, .8, -.32)], [.245, .215], [.245, .215], 6, 2, [.25, .25], .18, "default", 0, .4, 1), createCurvedSpike([
			new THREE.Vector3(side * .52, .36, -.04),
			new THREE.Vector3(side * 1.14, .76, -.82),
			new THREE.Vector3(side * 1.62, 1.24, -1.8)
		], .175, .013, 5, 6, .2, .94, .7, 0), createCurvedSpike([
			new THREE.Vector3(side * .54, .16, -.08),
			new THREE.Vector3(side * .98, .34, -.94),
			new THREE.Vector3(side * 1.22, .62, -1.78)
		], .148, .012, 4, 5, .18, .9, .4, 1), createCurvedSpike([
			new THREE.Vector3(side * .5, -.02, -.14),
			new THREE.Vector3(side * .86, .04, -.86),
			new THREE.Vector3(side * 1.04, .18, -1.48)
		], .115, .011, 4, 4, .16, .84, .4, 0));
		addMergedArmorGroup(headGeos, headGroup);
		for (const side of [-1, 1]) {
			const nGeo = new THREE.SphereGeometry(.074, 6, 5);
			_tmpObj.position.set(side * .25, .235, 2.05);
			_tmpObj.rotation.set(.1, side * .34, 0);
			_tmpObj.scale.set(.55, .72, 1.55);
			_tmpObj.updateMatrix();
			nGeo.applyMatrix4(_tmpObj.matrix);
			addBatchedFurnace(nGeo, headGroup);
		}
		const upToothGeos = [];
		[
			{
				t: .89,
				r: .078,
				h: .38,
				embed: .13,
				xFrac: .68
			},
			{
				t: .79,
				r: .065,
				h: .3,
				embed: .12,
				xFrac: .72
			},
			{
				t: .68,
				r: .072,
				h: .34,
				embed: .12,
				xFrac: .74
			},
			{
				t: .57,
				r: .062,
				h: .28,
				embed: .12,
				xFrac: .74
			},
			{
				t: .46,
				r: .058,
				h: .24,
				embed: .12,
				xFrac: .72
			}
		].forEach((f) => {
			for (const side of [-1, 1]) {
				const gum = sampleGumPoint(headCurve, headSkullRX, headSkullRY, f.t, side, f.xFrac, -.3);
				const tGeo = new THREE.ConeGeometry(f.r, f.h, 5);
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
			const sGeo = new THREE.SphereGeometry(.188, 8, 6);
			_tmpObj.position.set(side * .384, .338, .8);
			_tmpObj.rotation.set(.06, side * .3, side * -.1);
			_tmpObj.scale.set(.44, .62, 1.42);
			_tmpObj.updateMatrix();
			sGeo.applyMatrix4(_tmpObj.matrix);
			socketGeos.push(sGeo);
			const eGeo = new THREE.SphereGeometry(.166, 10, 8);
			const ePos = eGeo.attributes.position;
			const localArr = new Float32Array(ePos.count * 3);
			for (let k = 0; k < ePos.count; k++) {
				localArr[k * 3 + 0] = side * ePos.getX(k);
				localArr[k * 3 + 1] = ePos.getY(k);
				localArr[k * 3 + 2] = ePos.getZ(k);
			}
			eGeo.setAttribute("aEyeLocal", new THREE.BufferAttribute(localArr, 3));
			_tmpObj.position.set(side * .408, .335, .82);
			_tmpObj.rotation.set(.06, side * .3, side * -.1);
			_tmpObj.scale.set(.41, .54, 1.38);
			_tmpObj.updateMatrix();
			eGeo.applyMatrix4(_tmpObj.matrix);
			eyeGeos.push(eGeo);
		}
		const mergedSockets = trackGeo(mergeGeometriesFn(socketGeos, false));
		socketGeos.forEach((g) => g.dispose());
		const eyeSocketsMesh = new THREE.Mesh(mergedSockets, eyeSocketMat);
		eyeSocketsMesh.name = "DragonEyeSockets";
		headGroup.add(eyeSocketsMesh);
		const mergedEyes = trackGeo(mergeGeometriesFn(eyeGeos, false));
		eyeGeos.forEach((g) => g.dispose());
		const eyesMesh = new THREE.Mesh(mergedEyes, eyeMat);
		eyesMesh.name = "DragonSovereignEyes";
		headGroup.add(eyesMesh);
		const eyeStreakTpl = createFlameBlade(.15, 1.24, -.38, 0, 4);
		const eyeStreakGeos = [];
		for (const side of [-1, 1]) eyeStreakGeos.push(stampGeo(eyeStreakTpl, [
			side * .465,
			.338,
			.66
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
		const jawPts = [
			new THREE.Vector3(0, -.06, -.2),
			new THREE.Vector3(0, -.18, .56),
			new THREE.Vector3(0, -.15, 1.42),
			new THREE.Vector3(0, 0, 2.04)
		];
		const jawRX = [
			.48,
			.42,
			.31,
			.072
		];
		const jawRY = [
			.34,
			.35,
			.28,
			.068
		];
		const jawCurve = new THREE.CatmullRomCurve3(jawPts);
		addMergedArmorGroup([
			createSculptedLoft(jawPts, jawRX, jawRY, 8, 10, [
				.18,
				.14,
				.1,
				.08
			], .38, "jaw", 0, .78, 0),
			createSculptedLoft([
				new THREE.Vector3(0, -.032, .16),
				new THREE.Vector3(0, -.02, .72),
				new THREE.Vector3(0, -.006, 1.24),
				new THREE.Vector3(0, .034, 1.58)
			], [
				.195,
				.168,
				.115,
				.028
			], [
				.082,
				.075,
				.054,
				.018
			], 5, 5, [
				-.88,
				-.74,
				-.6,
				-.48
			], .14, "default", 0, 0, 2),
			createCurvedSpike([
				new THREE.Vector3(0, -.34, 1.3),
				new THREE.Vector3(0, -.58, .68),
				new THREE.Vector3(0, -.72, .14)
			], .13, .013, 4, 5, .16, .86, .4, 1),
			createCurvedSpike([
				new THREE.Vector3(-.24, -.26, .94),
				new THREE.Vector3(-.34, -.44, .44),
				new THREE.Vector3(-.38, -.52, .02)
			], .088, .011, 4, 4, .14, .78, .4, 0),
			createCurvedSpike([
				new THREE.Vector3(.24, -.26, .94),
				new THREE.Vector3(.34, -.44, .44),
				new THREE.Vector3(.38, -.52, .02)
			], .088, .011, 4, 4, .14, .78, .4, 0)
		], lowerJawGroup);
		const lowToothGeos = [];
		[
			{
				t: .83,
				r: .068,
				h: .31,
				embed: .12,
				xFrac: .62
			},
			{
				t: .7,
				r: .062,
				h: .28,
				embed: .12,
				xFrac: .66
			},
			{
				t: .56,
				r: .058,
				h: .25,
				embed: .12,
				xFrac: .68
			},
			{
				t: .42,
				r: .052,
				h: .22,
				embed: .12,
				xFrac: .68
			}
		].forEach((f) => {
			for (const side of [-1, 1]) {
				const gum = sampleGumPoint(jawCurve, jawRX, jawRY, f.t, side, f.xFrac, .2);
				const tGeo = new THREE.ConeGeometry(f.r, f.h, 5);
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
			wingRoot.name = side < 0 ? "Bone05_WingRootR" : "Bone07_WingRootL";
			wingRoot.position.set(side * 1.24, .94, .58);
			torsoGroup.add(wingRoot);
			getBoneIndex(wingRoot);
			const pShoulder = new THREE.Vector3(0, 0, 0);
			const pElbow = new THREE.Vector3(side * 2.12, .48, -1.28);
			const pWrist = new THREE.Vector3(side * 4.02, 1.45, .3);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(side * -.44, -.18, -.14),
					pShoulder,
					pShoulder.clone().lerp(pElbow, .52).add(new THREE.Vector3(0, -.06, -.1)),
					pElbow,
					pElbow.clone().lerp(pWrist, .5).add(new THREE.Vector3(side * .18, .16, .1)),
					pWrist
				], [
					.24,
					.44,
					.33,
					.39,
					.31,
					.37
				], [
					.24,
					.46,
					.35,
					.42,
					.33,
					.39
				], 6, 10, [
					.34,
					.54,
					.34,
					.48,
					.34,
					.52
				], .46, "default", 0, .92, 0),
				createSculptedLoft([
					pShoulder.clone().add(new THREE.Vector3(side * .24, .34, .16)),
					pShoulder.clone().lerp(pElbow, .54).add(new THREE.Vector3(side * .14, .36, .12)),
					pElbow.clone().add(new THREE.Vector3(side * .06, .34, .08))
				], [
					.055,
					.16,
					.055
				], [
					.05,
					.18,
					.05
				], 4, 5, [
					.24,
					.46,
					.24
				], .52, "plate", 0, .4, 1),
				createSculptedLoft([
					pElbow.clone().add(new THREE.Vector3(side * .12, .32, .12)),
					pElbow.clone().lerp(pWrist, .52).add(new THREE.Vector3(side * .26, .44, .32)),
					pWrist.clone().add(new THREE.Vector3(side * .06, .36, .32))
				], [
					.055,
					.16,
					.06
				], [
					.05,
					.2,
					.055
				], 4, 5, [
					.24,
					.48,
					.26
				], .56, "plate", 0, .4, 1),
				createSculptedLoft([
					pWrist.clone().add(new THREE.Vector3(side * -.34, -.18, -.24)),
					pWrist.clone().add(new THREE.Vector3(side * 0, .1, .08)),
					pWrist.clone().add(new THREE.Vector3(side * .22, .26, .34))
				], [
					.1,
					.4,
					.08
				], [
					.1,
					.32,
					.08
				], 5, 4, [
					.28,
					.52,
					.24
				], .48, "plate", 0, .4, 0),
				createCurvedSpike([
					pElbow.clone().add(new THREE.Vector3(0, -.05, -.1)),
					pElbow.clone().add(new THREE.Vector3(side * -.18, -.28, -.58)),
					pElbow.clone().add(new THREE.Vector3(side * -.28, -.44, -1.16))
				], .175, .015, 4, 4, .24, .9, .4, 1),
				createCurvedSpike([
					pWrist.clone(),
					pWrist.clone().add(new THREE.Vector3(side * .18, .68, .8)),
					pWrist.clone().add(new THREE.Vector3(side * .02, 1.06, 1.74))
				], .2, .014, 5, 5, .26, .98, .74, 1),
				createCurvedSpike([
					pWrist.clone().add(new THREE.Vector3(0, .08, .1)),
					pWrist.clone().add(new THREE.Vector3(side * .54, .74, .58)),
					pWrist.clone().add(new THREE.Vector3(side * .98, 1.24, .82))
				], .148, .013, 4, 4, .24, .94, .66, 1)
			], wingRoot);
			const outerWing = new THREE.Group();
			outerWing.name = side < 0 ? "Bone06_OuterWingR" : "Bone08_OuterWingL";
			outerWing.position.copy(pWrist);
			wingRoot.add(outerWing);
			getBoneIndex(outerWing);
			const fingerSpecs = [
				[
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(side * 2.18, .64, .22),
					new THREE.Vector3(side * 4.36, .88, -.44),
					new THREE.Vector3(side * 6.15, .68, -1.56)
				],
				[
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(side * 1.76, .34, -.78),
					new THREE.Vector3(side * 3.38, .26, -2.06),
					new THREE.Vector3(side * 4.52, -.12, -3.56)
				],
				[
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(side * 1.16, .14, -1.42),
					new THREE.Vector3(side * 2.18, -.1, -2.98),
					new THREE.Vector3(side * 2.72, -.52, -4.64)
				],
				[
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(side * .48, -.02, -1.64),
					new THREE.Vector3(side * .84, -.32, -3.3),
					new THREE.Vector3(side * .92, -.74, -4.92)
				],
				[
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(side * -.42, -.14, -1.48),
					new THREE.Vector3(side * -1.1, -.46, -2.92),
					new THREE.Vector3(side * -1.86, -.74, -4.2)
				]
			];
			const fingerArmorGeos = [];
			const solidFingerTips = [];
			const memExtTips = [];
			const memCurves = [];
			fingerSpecs.forEach((pts, fIdx) => {
				const baseR = fIdx === 0 ? .22 : Math.max(.1, .165 - fIdx * .015);
				const tipR = fIdx === 0 ? .022 : .014;
				fingerArmorGeos.push(createCurvedSpike(pts, baseR, tipR, 4, 6, .24, .96, fIdx === 0 ? .78 : .56, fIdx === 0 ? 1 : 0));
				const tip = pts[pts.length - 1];
				const prev = pts[pts.length - 2];
				solidFingerTips.push(tip.clone());
				const extTip = tip.clone().addScaledVector(tip.clone().sub(prev), .36);
				memExtTips.push(extTip.clone());
				memCurves.push(new THREE.CatmullRomCurve3([...pts, extTip]));
			});
			addMergedArmorGroup(fingerArmorGeos, outerWing);
			const elbowRel = pElbow.clone().sub(pWrist);
			const innerEdgeCurve = new THREE.CatmullRomCurve3([
				new THREE.Vector3(0, -.06, -.1),
				elbowRel.clone().multiplyScalar(.45).add(new THREE.Vector3(0, -.08, -.34)),
				elbowRel.clone().multiplyScalar(.92).add(new THREE.Vector3(0, -.18, -.82)),
				elbowRel.clone().multiplyScalar(1.16).add(new THREE.Vector3(side * -.22, -.32, -1.78)),
				elbowRel.clone().multiplyScalar(1.28).add(new THREE.Vector3(side * -.36, -.44, -2.76))
			]);
			const memGeos = [];
			for (let k = 0; k < 4; k++) memGeos.push(createWingMembraneGeo(memCurves[k], memCurves[k + 1], 7, 10, .36 - k * .03, k / 5, (k + 1) / 5, side));
			memGeos.push(createWingMembraneGeo(memCurves[4], innerEdgeCurve, 7, 10, .36, .8, 1, side));
			addMergedFlameGroup(memGeos, wingFireMat, outerWing);
			addMergedFlameGroup([createWingMembraneGeo(new THREE.CatmullRomCurve3([
				pShoulder.clone().add(new THREE.Vector3(side * .12, -.06, -.18)),
				pElbow.clone().add(new THREE.Vector3(0, -.1, -.16)),
				pWrist.clone().add(new THREE.Vector3(side * -.14, -.08, -.14))
			]), new THREE.CatmullRomCurve3([
				pShoulder.clone().add(new THREE.Vector3(side * -.04, -.44, -1.42)),
				pElbow.clone().add(new THREE.Vector3(side * -.14, -.48, -1.72)),
				pWrist.clone().add(new THREE.Vector3(side * -.82, -.38, -1.64))
			]), 8, 8, .22, .72, 1, side, true)], wingFireMat, wingRoot);
			wingRigs.push({
				side,
				wingRoot,
				outerWing,
				pElbow: pElbow.clone(),
				pWrist: pWrist.clone(),
				solidFingerTips,
				memExtTips,
				innerEdgeTip: innerEdgeCurve.getPointAt(1)
			});
		}
		buildWing(-1);
		buildWing(1);
		const FORE_HIP_X = 1.26;
		const FORE_HIP_Y = -.22;
		const FORE_HIP_Z = 1.84;
		const FORE_ELBOW_DY = -1.32;
		const FORE_ELBOW_DZ = -.42;
		const FORE_ANKLE_DY = -1.42;
		const FORE_ANKLE_DZ = .3;
		const FORE_L1 = Math.hypot(FORE_ELBOW_DY, FORE_ELBOW_DZ);
		const FORE_L2 = Math.hypot(FORE_ANKLE_DY, FORE_ANKLE_DZ);
		const FORE_THETA1_0 = Math.atan2(FORE_ELBOW_DZ, 1.32);
		const FORE_THETA2_0 = Math.atan2(FORE_ANKLE_DZ, 1.42);
		const foreLegRigs = [];
		for (const side of [1, -1]) {
			const isLeft = side > 0;
			const upperGroup = new THREE.Group();
			upperGroup.name = isLeft ? "Bone09_ForeUpperL" : "Bone12_ForeUpperR";
			upperGroup.position.set(side * FORE_HIP_X, FORE_HIP_Y, FORE_HIP_Z);
			torsoGroup.add(upperGroup);
			getBoneIndex(upperGroup);
			const elbowLocal = new THREE.Vector3(0, FORE_ELBOW_DY, FORE_ELBOW_DZ);
			const ankleLocal = new THREE.Vector3(0, FORE_ANKLE_DY, FORE_ANKLE_DZ);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(side * -.18, .24, .06),
					new THREE.Vector3(side * .14, -.26, -.06),
					new THREE.Vector3(side * .12, -.8, -.26),
					elbowLocal.clone(),
					elbowLocal.clone().add(new THREE.Vector3(0, -.14, .05))
				], [
					.31,
					.56,
					.45,
					.34,
					.26
				], [
					.33,
					.6,
					.47,
					.36,
					.28
				], 6, 8, [
					.34,
					.62,
					.54,
					.4,
					.34
				], .38, "default", 0, .9, 0),
				createSculptedLoft([
					new THREE.Vector3(side * .2, -.08, .18),
					new THREE.Vector3(side * .4, -.48, .02),
					new THREE.Vector3(side * .24, -.94, -.16)
				], [
					.055,
					.19,
					.055
				], [
					.055,
					.16,
					.055
				], 4, 4, [
					.22,
					.48,
					.22
				], .46, "plate", 0, .4, 1),
				createCurvedSpike([
					elbowLocal.clone().add(new THREE.Vector3(0, .06, .05)),
					elbowLocal.clone().add(new THREE.Vector3(side * .08, -.04, -.26)),
					elbowLocal.clone().add(new THREE.Vector3(side * .1, -.14, -.48))
				], .118, .012, 4, 4, .22, .9, .4, 1)
			], upperGroup);
			const lowerGroup = new THREE.Group();
			lowerGroup.name = isLeft ? "Bone10_ForeLowerL" : "Bone13_ForeLowerR";
			lowerGroup.position.copy(elbowLocal);
			upperGroup.add(lowerGroup);
			getBoneIndex(lowerGroup);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(0, .14, -.05),
					new THREE.Vector3(0, 0, 0),
					new THREE.Vector3(0, -.68, .16),
					ankleLocal.clone(),
					ankleLocal.clone().add(new THREE.Vector3(0, -.08, .03))
				], [
					.27,
					.35,
					.32,
					.28,
					.21
				], [
					.29,
					.37,
					.34,
					.27,
					.2
				], 6, 8, [
					.34,
					.46,
					.42,
					.28,
					.2
				], .38, "default", 0, .88, 0),
				createSculptedLoft([
					new THREE.Vector3(side * .15, -.22, -.02),
					new THREE.Vector3(side * .24, -.68, .14),
					new THREE.Vector3(side * .16, -1.14, .26)
				], [
					.055,
					.17,
					.055
				], [
					.055,
					.16,
					.055
				], 4, 5, [
					.24,
					.5,
					.24
				], .48, "plate", 0, .4, 1),
				createCurvedSpike([
					new THREE.Vector3(side * .06, -.78, .04),
					new THREE.Vector3(side * .1, -.58, -.2),
					new THREE.Vector3(side * .1, -.34, -.38)
				], .095, .01, 4, 4, .2, .88, .4, 1)
			], lowerGroup);
			const pawGroup = new THREE.Group();
			pawGroup.name = isLeft ? "Bone11_ForePawL" : "Bone14_ForePawR";
			pawGroup.position.copy(ankleLocal);
			lowerGroup.add(pawGroup);
			const pawBoneIdx = getBoneIndex(pawGroup);
			if (isLeft) sharedUniforms.uFootDeformFront.value.x = pawBoneIdx;
			else sharedUniforms.uFootDeformFront.value.y = pawBoneIdx;
			const pawGeos = [createSculptedLoft([
				new THREE.Vector3(0, .12, -.08),
				new THREE.Vector3(0, .02, .06),
				new THREE.Vector3(0, -.05, .28)
			], [
				.24,
				.35,
				.28
			], [
				.19,
				.24,
				.18
			], 6, 5, [
				.24,
				.32,
				.24
			], .36, "default", 0, .86, 0), createSculptedLoft([
				new THREE.Vector3(-.24, .1, .16),
				new THREE.Vector3(0, .16, .24),
				new THREE.Vector3(.24, .1, .16)
			], [
				.04,
				.11,
				.04
			], [
				.04,
				.08,
				.04
			], 4, 4, [
				.24,
				.45,
				.24
			], .4, "plate", 0, .4, 1)];
			for (let t = -1; t <= 1; t++) {
				const lenBoost = t === 0 ? 1.18 : 1;
				const splayX = t * .27;
				pawGeos.push(createCurvedSpike([
					new THREE.Vector3(t * .11, .04, 0),
					new THREE.Vector3(t * .19, .03, .29 * lenBoost),
					new THREE.Vector3(splayX, -.18, .5 * lenBoost),
					new THREE.Vector3(splayX * .94, -.52 * lenBoost, .34 * lenBoost)
				], .132, .012, 5, 6, .2, .94, .72, 1));
			}
			pawGeos.push(createCurvedSpike([
				new THREE.Vector3(0, .06, .02),
				new THREE.Vector3(0, -.07, -.26),
				new THREE.Vector3(0, -.38, -.22)
			], .098, .01, 4, 4, .16, .84, .66, 1));
			addMergedArmorGroup(pawGeos, pawGroup);
			foreLegRigs.push({
				side,
				isLeft,
				isFront: true,
				upperGroup,
				lowerGroup,
				pawGroup,
				pawBoneIdx,
				jointLocal: elbowLocal.clone(),
				ankleLocal: ankleLocal.clone(),
				talonFrontLocal: new THREE.Vector3(0, -.62, .4),
				talonOuterLocal: new THREE.Vector3(side * .26, -.52, .34),
				talonInnerLocal: new THREE.Vector3(-side * .26, -.52, .34),
				talonRearLocal: new THREE.Vector3(0, -.38, -.22),
				solePadLocal: new THREE.Vector3(0, -.22, .12)
			});
		}
		const HIND_HIP_X = 1.14;
		const HIND_HIP_Y = -.44;
		const HIND_HIP_Z = -1.94;
		const HIND_KNEE_DY = -1.24;
		const HIND_KNEE_DZ = .54;
		const HIND_ANKLE_DY = -1.44;
		const HIND_ANKLE_DZ = -.32;
		const HIND_L1 = Math.hypot(HIND_KNEE_DY, HIND_KNEE_DZ);
		const HIND_L2 = Math.hypot(HIND_ANKLE_DY, HIND_ANKLE_DZ);
		const HIND_THETA1_0 = Math.atan2(HIND_KNEE_DZ, 1.24);
		const HIND_THETA2_0 = Math.atan2(HIND_ANKLE_DZ, 1.44);
		const hindLegRigs = [];
		for (const side of [1, -1]) {
			const isLeft = side > 0;
			const upperGroup = new THREE.Group();
			upperGroup.name = isLeft ? "Bone15_HindUpperL" : "Bone18_HindUpperR";
			upperGroup.position.set(side * HIND_HIP_X, HIND_HIP_Y, HIND_HIP_Z);
			torsoGroup.add(upperGroup);
			getBoneIndex(upperGroup);
			const kneeLocal = new THREE.Vector3(0, HIND_KNEE_DY, HIND_KNEE_DZ);
			const hockLocal = new THREE.Vector3(0, -.76, -.54);
			const ankleLocal = new THREE.Vector3(0, HIND_ANKLE_DY, HIND_ANKLE_DZ);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(side * -.2, .22, -.1),
					new THREE.Vector3(side * .16, -.26, .14),
					new THREE.Vector3(side * .14, -.76, .38),
					kneeLocal.clone(),
					kneeLocal.clone().add(new THREE.Vector3(0, -.14, -.06))
				], [
					.29,
					.62,
					.49,
					.35,
					.27
				], [
					.31,
					.66,
					.52,
					.36,
					.28
				], 6, 8, [
					.3,
					.58,
					.56,
					.4,
					.34
				], .38, "default", 0, .9, 0),
				createSculptedLoft([
					new THREE.Vector3(side * .24, -.1, -.02),
					new THREE.Vector3(side * .44, -.48, .2),
					new THREE.Vector3(side * .26, -.94, .4)
				], [
					.055,
					.2,
					.055
				], [
					.055,
					.17,
					.055
				], 4, 4, [
					.24,
					.5,
					.24
				], .46, "plate", 0, .4, 1),
				createCurvedSpike([
					kneeLocal.clone().add(new THREE.Vector3(0, 0, -.06)),
					kneeLocal.clone().add(new THREE.Vector3(side * .06, .14, .24)),
					kneeLocal.clone().add(new THREE.Vector3(side * .05, .28, .44))
				], .118, .012, 4, 4, .22, .9, .4, 1)
			], upperGroup);
			const lowerGroup = new THREE.Group();
			lowerGroup.name = isLeft ? "Bone16_HindLowerL" : "Bone19_HindLowerR";
			lowerGroup.position.copy(kneeLocal);
			upperGroup.add(lowerGroup);
			getBoneIndex(lowerGroup);
			addMergedArmorGroup([createSculptedLoft([
				new THREE.Vector3(0, .14, -.04),
				new THREE.Vector3(0, 0, 0),
				hockLocal.clone(),
				ankleLocal.clone(),
				ankleLocal.clone().add(new THREE.Vector3(0, -.08, .03))
			], [
				.29,
				.34,
				.26,
				.26,
				.2
			], [
				.3,
				.36,
				.28,
				.24,
				.18
			], 6, 8, [
				.36,
				.44,
				.32,
				.24,
				.18
			], .38, "default", 0, .88, 0), createCurvedSpike([
				hockLocal.clone().add(new THREE.Vector3(0, .04, .1)),
				hockLocal.clone().add(new THREE.Vector3(side * .03, -.04, -.32)),
				hockLocal.clone().add(new THREE.Vector3(side * .03, -.14, -.58))
			], .108, .01, 4, 4, .18, .84, .4, 1)], lowerGroup);
			const pawGroup = new THREE.Group();
			pawGroup.name = isLeft ? "Bone17_HindPawL" : "Bone20_HindPawR";
			pawGroup.position.copy(ankleLocal);
			lowerGroup.add(pawGroup);
			const pawBoneIdx = getBoneIndex(pawGroup);
			if (isLeft) sharedUniforms.uFootDeformRear.value.x = pawBoneIdx;
			else sharedUniforms.uFootDeformRear.value.y = pawBoneIdx;
			const pawGeos = [createSculptedLoft([
				new THREE.Vector3(0, .12, -.08),
				new THREE.Vector3(0, .02, .05),
				new THREE.Vector3(0, -.05, .26)
			], [
				.23,
				.32,
				.26
			], [
				.18,
				.23,
				.17
			], 6, 5, [
				.22,
				.28,
				.22
			], .36, "default", 0, .86, 0), createSculptedLoft([
				new THREE.Vector3(-.22, .1, .15),
				new THREE.Vector3(0, .15, .22),
				new THREE.Vector3(.22, .1, .15)
			], [
				.04,
				.1,
				.04
			], [
				.04,
				.075,
				.04
			], 4, 4, [
				.22,
				.42,
				.22
			], .4, "plate", 0, .4, 1)];
			for (let t = -1; t <= 1; t++) {
				const lenBoost = t === 0 ? 1.16 : .98;
				const splayX = t * .25;
				pawGeos.push(createCurvedSpike([
					new THREE.Vector3(t * .1, .04, 0),
					new THREE.Vector3(t * .18, .03, .28 * lenBoost),
					new THREE.Vector3(splayX, -.17, .48 * lenBoost),
					new THREE.Vector3(splayX * .94, -.5 * lenBoost, .32 * lenBoost)
				], .124, .011, 5, 6, .18, .94, .72, 1));
			}
			pawGeos.push(createCurvedSpike([
				new THREE.Vector3(0, .06, .02),
				new THREE.Vector3(0, -.07, -.25),
				new THREE.Vector3(0, -.37, -.21)
			], .092, .01, 4, 4, .14, .82, .66, 1));
			addMergedArmorGroup(pawGeos, pawGroup);
			hindLegRigs.push({
				side,
				isLeft,
				isFront: false,
				upperGroup,
				lowerGroup,
				pawGroup,
				pawBoneIdx,
				jointLocal: kneeLocal.clone(),
				hockLocal: hockLocal.clone(),
				ankleLocal: ankleLocal.clone(),
				talonFrontLocal: new THREE.Vector3(0, -.59, .38),
				talonOuterLocal: new THREE.Vector3(side * .24, -.49, .32),
				talonInnerLocal: new THREE.Vector3(-side * .24, -.49, .32),
				talonRearLocal: new THREE.Vector3(0, -.37, -.21),
				solePadLocal: new THREE.Vector3(0, -.21, .11)
			});
		}
		const allLegRigs = [...foreLegRigs, ...hindLegRigs];
		const tailSegments = [];
		const tailJointSpecs = [
			{
				pos: new THREE.Vector3(0, -.46, -2.44),
				rot: new THREE.Euler(-.08, .04, 0),
				len: 1.28,
				r0: .72,
				r1: .58
			},
			{
				rot: new THREE.Euler(-.04, .03, 0),
				len: 1.2,
				r0: .58,
				r1: .46
			},
			{
				rot: new THREE.Euler(.03, .02, 0),
				len: 1.14,
				r0: .46,
				r1: .36
			},
			{
				rot: new THREE.Euler(.06, -.02, 0),
				len: 1.08,
				r0: .36,
				r1: .27
			},
			{
				rot: new THREE.Euler(.06, -.03, 0),
				len: 1.02,
				r0: .27,
				r1: .21
			},
			{
				rot: new THREE.Euler(.05, -.03, 0),
				len: .94,
				r0: .21,
				r1: .16
			},
			{
				rot: new THREE.Euler(.03, -.02, 0),
				len: .86,
				r0: .16,
				r1: .12
			}
		];
		const tailFinTemplate = createFlameBlade(.66, 1.48, -.46, 0, 5);
		let tailParent = torsoGroup;
		tailJointSpecs.forEach((spec, idx) => {
			const segGroup = new THREE.Group();
			segGroup.name = `Bone${21 + idx}_TailSeg${idx}`;
			if (idx === 0) segGroup.position.copy(spec.pos);
			else segGroup.position.set(0, 0, -tailJointSpecs[idx - 1].len * .8);
			segGroup.rotation.copy(spec.rot);
			tailParent.add(segGroup);
			getBoneIndex(segGroup);
			const segArmorGeos = [createSculptedLoft([
				new THREE.Vector3(0, 0, spec.len * .16),
				new THREE.Vector3(0, -.02, -spec.len * .45),
				new THREE.Vector3(0, -.04, -spec.len)
			], [
				spec.r0 * .92,
				(spec.r0 + spec.r1) * .55,
				spec.r1
			], [
				spec.r0 * .98,
				(spec.r0 + spec.r1) * .59,
				spec.r1 * 1.1
			], idx >= 3 ? 5 : 6, 5, [
				.5,
				.4,
				.54
			], .4, "default", 0, .84, 0), createCurvedSpike([
				new THREE.Vector3(0, spec.r0 * .56, -spec.len * .18),
				new THREE.Vector3(0, spec.r0 * .56 + .48 - idx * .035, -spec.len * .56),
				new THREE.Vector3(0, spec.r0 * .56 + .78 - idx * .055, -spec.len * .94)
			], Math.max(.056, spec.r0 * .3), .01, 4, 4, .24, .9, .4, idx % 2 === 0 ? 1 : 0)];
			if (idx < 5) for (const s of [-1, 1]) segArmorGeos.push(createCurvedSpike([
				new THREE.Vector3(s * spec.r0 * .78, .02, -spec.len * .18),
				new THREE.Vector3(s * (spec.r0 * 1.18 + .14), .06, -spec.len * .58),
				new THREE.Vector3(s * (spec.r0 * 1.24 + .2), .08, -spec.len * .94)
			], Math.max(.042, spec.r0 * .2), .008, 3, 3, .2, .86, .4, 1));
			addMergedArmorGroup(segArmorGeos, segGroup);
			const sc = .98 - idx * .05;
			addMergedFlameGroup([stampGeo(tailFinTemplate, [
				idx % 2 === 0 ? .07 : -.07,
				spec.r0 * .78,
				-spec.len * .48
			], [
				-.78,
				idx % 2 === 0 ? .16 : -.16,
				0
			], [
				sc * 1.08,
				sc * 1.24,
				sc
			], idx * .31 % 1)], flamePlumeMat, segGroup);
			const delay = idx * .48;
			const delayY = delay * 1.06;
			tailSegments.push({
				group: segGroup,
				baseRot: spec.rot.clone(),
				idx,
				len: spec.len,
				radius: spec.r1,
				endLocal: new THREE.Vector3(0, -.04, -spec.len),
				gain: 1 + idx * .13,
				cosD: Math.cos(delay),
				sinD: Math.sin(delay),
				cosDY: Math.cos(delayY),
				sinDY: Math.sin(delayY)
			});
			tailParent = segGroup;
		});
		tailFinTemplate.dispose();
		const tailMaceGroup = new THREE.Group();
		tailMaceGroup.name = "Bone28_TailMace";
		tailMaceGroup.position.set(0, -.03, -.74);
		tailParent.add(tailMaceGroup);
		getBoneIndex(tailMaceGroup);
		const maceGeos = [createSculptedLoft([
			new THREE.Vector3(0, 0, .12),
			new THREE.Vector3(0, 0, -.34),
			new THREE.Vector3(0, 0, -.96),
			new THREE.Vector3(0, 0, -1.68)
		], [
			.14,
			.36,
			.48,
			.08
		], [
			.14,
			.32,
			.4,
			.08
		], 6, 6, [
			.4,
			.74,
			.84,
			.3
		], .34, "default", .45, .86, 0)];
		for (let k = 0; k < 4; k++) {
			const ang = k / 4 * Math.PI * 2 + Math.PI * .25;
			const dx = Math.cos(ang), dy = Math.sin(ang);
			maceGeos.push(createCurvedSpike([
				new THREE.Vector3(dx * .16, dy * .16, -.2),
				new THREE.Vector3(dx * .66, dy * .66, -.78),
				new THREE.Vector3(dx * .5, dy * .5, -1.56),
				new THREE.Vector3(dx * .08, dy * .08, -2.14)
			], .148, .014, 4, 5, .24, .96, .72, 1));
			const ang2 = k / 4 * Math.PI * 2;
			const dx2 = Math.cos(ang2), dy2 = Math.sin(ang2);
			maceGeos.push(createCurvedSpike([
				new THREE.Vector3(dx2 * .18, dy2 * .18, -.14),
				new THREE.Vector3(dx2 * .5, dy2 * .5, -.58),
				new THREE.Vector3(dx2 * .44, dy2 * .44, -1.16)
			], .095, .011, 3, 4, .22, .92, .4, 1));
		}
		addMergedArmorGroup(maceGeos, tailMaceGroup);
		const maceCoreGeo = new THREE.SphereGeometry(.32, 8, 6);
		_tmpObj.position.set(0, 0, -.84);
		_tmpObj.rotation.set(0, 0, 0);
		_tmpObj.scale.set(.95, .95, 1.45);
		_tmpObj.updateMatrix();
		maceCoreGeo.applyMatrix4(_tmpObj.matrix);
		addBatchedFurnace(maceCoreGeo, tailMaceGroup);
		const maceFlameGeo = createSculptedLoft([
			new THREE.Vector3(0, 0, -.78),
			new THREE.Vector3(.1, .04, -1.42),
			new THREE.Vector3(.16, -.04, -2.06),
			new THREE.Vector3(.08, -.16, -2.56),
			new THREE.Vector3(0, -.24, -2.92)
		], [
			.14,
			.3,
			.24,
			.12,
			.018
		], [
			.14,
			.28,
			.22,
			.1,
			.018
		], 6, 10, null, .24, "default", 0, 0, 0);
		trackGeo(maceFlameGeo);
		const maceFlameMesh = new THREE.Mesh(maceFlameGeo, tailWaveMat);
		maceFlameMesh.name = "TailMaceSolarPlume";
		maceFlameMesh.userData.objectEffect = true;
		tailMaceGroup.add(maceFlameMesh);
		tailSegments.push({
			group: tailMaceGroup,
			baseRot: new THREE.Euler(0, 0, 0),
			idx: 7,
			len: 1.95,
			radius: .36,
			endLocal: new THREE.Vector3(0, 0, -1.9),
			gain: 1.85,
			cosD: Math.cos(3.36),
			sinD: Math.sin(3.36),
			cosDY: Math.cos(3.5616),
			sinDY: Math.sin(3.5616)
		});
		const HALO_REST_Y = 5.44;
		const HALO_REST_Z = -1.16;
		const divineHaloMount = new THREE.Group();
		divineHaloMount.name = "Bone29_DivineHaloMount";
		divineHaloMount.position.set(0, HALO_REST_Y, HALO_REST_Z);
		divineHaloMount.rotation.x = -.08;
		torsoGroup.add(divineHaloMount);
		getBoneIndex(divineHaloMount);
		{
			const innerBezelRing = createClosedRingLoft(1.26, .038, .058, 4, 20, .4, 0);
			innerBezelRing.translate(0, 0, -.14);
			const haloCrownGeos = [
				createClosedRingLoft(1.56, .072, .098, 5, 24, .64, 1),
				innerBezelRing,
				createCurvedSpike([
					new THREE.Vector3(0, 1.56, .02),
					new THREE.Vector3(0, 2.08, .07),
					new THREE.Vector3(0, 2.58, -.06)
				], .132, .012, 4, 5, .48, 1, .68, 3)
			];
			const cuspSpecs = [
				{
					ang: Math.PI * .25,
					len: .72,
					r: .095,
					ch: 1,
					os: .4
				},
				{
					ang: Math.PI * .75,
					len: .72,
					r: .095,
					ch: 1,
					os: .4
				},
				{
					ang: 0,
					len: .46,
					r: .082,
					ch: 3,
					os: .4
				},
				{
					ang: Math.PI,
					len: .46,
					r: .082,
					ch: 3,
					os: .4
				},
				{
					ang: Math.PI * 1.25,
					len: .34,
					r: .072,
					ch: 1,
					os: .4
				},
				{
					ang: Math.PI * 1.75,
					len: .34,
					r: .072,
					ch: 1,
					os: .4
				},
				{
					ang: Math.PI * 1.5,
					len: .28,
					r: .068,
					ch: 1,
					os: .4
				}
			];
			for (const c of cuspSpecs) {
				const ca = Math.cos(c.ang), sa = Math.sin(c.ang);
				haloCrownGeos.push(createCurvedSpike([
					new THREE.Vector3(ca * 1.54, sa * 1.54, .02),
					new THREE.Vector3(ca * (1.54 + c.len * .52), sa * (1.54 + c.len * .52), .06),
					new THREE.Vector3(ca * (1.54 + c.len), sa * (1.54 + c.len), -.06)
				], c.r, .01, 4, 4, .4, .95, c.os, c.ch));
			}
			addMergedArmorGroup(haloCrownGeos, divineHaloMount);
		}
		const shoulderCrestRigs = [];
		for (const side of [1, -1]) {
			const crestGroup = new THREE.Group();
			crestGroup.name = side > 0 ? "Bone30_ShoulderCrestL" : "Bone31_ShoulderCrestR";
			crestGroup.position.set(side * 1.28, .56, 1.72);
			torsoGroup.add(crestGroup);
			getBoneIndex(crestGroup);
			addMergedArmorGroup([
				createSculptedLoft([
					new THREE.Vector3(side * -.16, .2, -.5),
					new THREE.Vector3(side * .18, .18, .04),
					new THREE.Vector3(side * .28, -.04, .38),
					new THREE.Vector3(side * .14, -.24, .54)
				], [
					.04,
					.26,
					.24,
					.035
				], [
					.03,
					.15,
					.14,
					.025
				], 5, 6, [
					.28,
					.56,
					.44,
					.22
				], .48, "plate", 0, .78, 0),
				createCurvedSpike([
					new THREE.Vector3(side * .12, .16, .08),
					new THREE.Vector3(side * .58, .58, -.38),
					new THREE.Vector3(side * .96, 1.04, -.94)
				], .168, .014, 5, 6, .26, .96, .72, 1),
				createCurvedSpike([
					new THREE.Vector3(side * .18, -.02, .18),
					new THREE.Vector3(side * .5, .18, -.24),
					new THREE.Vector3(side * .74, .4, -.68)
				], .112, .011, 4, 4, .22, .9, .4, 1),
				createCurvedSpike([
					new THREE.Vector3(side * .08, .22, -.14),
					new THREE.Vector3(side * .36, .48, -.56),
					new THREE.Vector3(side * .56, .72, -1.04)
				], .095, .01, 4, 4, .2, .86, .4, 0)
			], crestGroup);
			shoulderCrestRigs.push({
				side,
				group: crestGroup
			});
		}
		const dragonBoundSphere = new THREE.Sphere(new THREE.Vector3(0, 2.4, 0), 26);
		const batchedArmorGeo = trackGeo(mergeGeometriesFn(batchedArmorGeos, false));
		batchedArmorGeos.forEach((g) => g.dispose());
		batchedArmorGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedArmorMesh = new THREE.Mesh(batchedArmorGeo, armorMat);
		batchedArmorMesh.name = "BatchedDivineArmor";
		batchedArmorMesh.userData.noGlowOcclude = true;
		const outlineGeo = trackGeo(new THREE.BufferGeometry());
		outlineGeo.setAttribute("position", batchedArmorGeo.attributes.position);
		outlineGeo.setAttribute("normal", batchedArmorGeo.attributes.normal);
		outlineGeo.setAttribute("aOutlineScale", batchedArmorGeo.attributes.aOutlineScale);
		outlineGeo.setAttribute("aBoneIdx", batchedArmorGeo.attributes.aBoneIdx);
		{
			const srcIdx = batchedArmorGeo.index.array;
			const osArr = batchedArmorGeo.attributes.aOutlineScale.array;
			const kept = [];
			for (let i = 0; i < srcIdx.length; i += 3) {
				const a = srcIdx[i], b = srcIdx[i + 1], c = srcIdx[i + 2];
				if (osArr[a] > .56 || osArr[b] > .56 || osArr[c] > .56) kept.push(a, b, c);
			}
			const OutIdxArr = batchedArmorGeo.attributes.position.count > 65535 ? Uint32Array : Uint16Array;
			outlineGeo.setIndex(new THREE.BufferAttribute(new OutIdxArr(kept), 1));
		}
		outlineGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedOutlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
		batchedOutlineMesh.name = "BatchedDivineOutline";
		batchedOutlineMesh.userData.noGlowOcclude = true;
		batchedOutlineMesh.visible = params.outlineWidth > 5e-4;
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
		batchedToothMesh.name = "BatchedDivineTeeth";
		batchedToothMesh.userData.noGlowOcclude = true;
		root.add(batchedToothMesh);
		const batchedFlameGeo = trackGeo(mergeGeometriesFn(batchedFlameGeos, false));
		batchedFlameGeos.forEach((g) => g.dispose());
		batchedFlameGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedFlameMesh = new THREE.Mesh(batchedFlameGeo, flamePlumeMat);
		batchedFlameMesh.name = "BatchedDivineFlames";
		batchedFlameMesh.userData.objectEffect = true;
		batchedFlameMesh.userData.noGlowOcclude = true;
		root.add(batchedFlameMesh);
		const batchedWingFireGeo = trackGeo(mergeGeometriesFn(batchedWingFireGeos, false));
		batchedWingFireGeos.forEach((g) => g.dispose());
		batchedWingFireGeo.boundingSphere = dragonBoundSphere.clone();
		const batchedWingFireMesh = new THREE.Mesh(batchedWingFireGeo, wingFireMat);
		const batchedWingGlowMesh = new THREE.Mesh(batchedWingFireGeo, wingGlowMat);
		batchedWingFireMesh.name = "BatchedDivineWingMembranes";
		batchedWingFireMesh.userData.objectEffect = true;
		batchedWingFireMesh.userData.noGlowOcclude = true;
		batchedWingGlowMesh.name = "BatchedDivineWingGlowAura";
		batchedWingGlowMesh.userData.objectEffect = true;
		batchedWingGlowMesh.userData.noGlowOcclude = true;
		root.add(batchedWingFireMesh, batchedWingGlowMesh);
		const DT_GROUND_Y = -4.25;
		function seededRand(seed) {
			const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
			return x - Math.floor(x);
		}
		const glowHaloMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGlowIntensity: sharedUniforms.uGlowIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec4 aOffsetScale;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aOffsetScale.w;
        vec4 mvCenter = modelViewMatrix * vec4(aOffsetScale.xyz, 1.0);
        mvCenter.xy += position.xy * (aOffsetScale.w * 1.42);
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uGlowIntensity, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      varying vec2 vUv;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        float life = smoothstep(0.22, 0.90, uLifeGlow);
        if (life < 0.01 || uGlowIntensity < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float n = fbm2(p * 2.2 + vec2(vSeed, -uVfxTime * 0.9));
        float radial = pow(max(0.0, 1.0 - r), 2.15) * (0.76 + 0.36 * n);
        vec3 col = mix(uOuterColor, uMidColor, smoothstep(0.18, 0.72, 1.0 - r));
        col = mix(col, uCoreColor, smoothstep(0.72, 1.0, 1.0 - r) * 0.28);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), radial * 0.14 * uGlowIntensity * life);
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const glowBase = createOctagonalDiscGeo(2, false);
		const glowGeo = trackGeo(new THREE.InstancedBufferGeometry());
		glowGeo.index = glowBase.index;
		glowGeo.attributes.position = glowBase.attributes.position;
		glowGeo.attributes.uv = glowBase.attributes.uv;
		glowBase.dispose();
		const haloSpecs = [
			[
				0,
				.04,
				.92,
				1.46
			],
			[
				0,
				.88,
				1.92,
				1.16
			],
			[
				0,
				-.32,
				-1.85,
				1.06
			]
		];
		const haloOffArr = new Float32Array(haloSpecs.length * 4);
		haloSpecs.forEach((h, i) => {
			haloOffArr[i * 4 + 0] = h[0];
			haloOffArr[i * 4 + 1] = h[1];
			haloOffArr[i * 4 + 2] = h[2];
			haloOffArr[i * 4 + 3] = h[3];
		});
		glowGeo.setAttribute("aOffsetScale", new THREE.InstancedBufferAttribute(haloOffArr, 4));
		glowGeo.instanceCount = haloSpecs.length;
		const glowHaloMesh = trackInst(new THREE.Mesh(glowGeo, glowHaloMat));
		glowHaloMesh.name = "DragonRadiantGlowHalos";
		glowHaloMesh.frustumCulled = false;
		glowHaloMesh.userData.objectEffect = true;
		glowHaloMesh.renderOrder = 1;
		torsoGroup.add(glowHaloMesh);
		const SMOKE_COUNT = 26;
		const smokeBase = createOctagonalDiscGeo(1, false);
		const smokeGeo = trackGeo(new THREE.InstancedBufferGeometry());
		smokeGeo.index = smokeBase.index;
		smokeGeo.attributes.position = smokeBase.attributes.position;
		smokeGeo.attributes.uv = smokeBase.attributes.uv;
		smokeBase.dispose();
		const sOrigin = /* @__PURE__ */ new Float32Array(78);
		const sParams = /* @__PURE__ */ new Float32Array(104);
		for (let i = 0; i < SMOKE_COUNT; i++) {
			const a = seededRand(i * 3.1 + 1) * Math.PI * 2;
			const rad = .6 + seededRand(i * 5.7 + 2) * 3.8;
			sOrigin[i * 3 + 0] = Math.cos(a) * rad;
			sOrigin[i * 3 + 1] = .2 + seededRand(i * 7.3 + 3) * 2.2;
			sOrigin[i * 3 + 2] = Math.sin(a) * rad * .95 - .5;
			sParams[i * 4 + 0] = i / SMOKE_COUNT;
			sParams[i * 4 + 1] = .24 + seededRand(i * 11.1) * .16;
			sParams[i * 4 + 2] = 1.65 + seededRand(i * 13.7) * 1.45;
			sParams[i * 4 + 3] = (seededRand(i * 17.3) - .5) * 1.25;
		}
		smokeGeo.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(sOrigin, 3));
		smokeGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(sParams, 4));
		smokeGeo.instanceCount = SMOKE_COUNT;
		const smokeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uInkColor: sharedUniforms.uInkColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uSmokeIntensity: sharedUniforms.uSmokeIntensity,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uPSlip: sharedUniforms.uPSlip,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      uniform float uVfxTime, uPSlip;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aParams.x;
        float age = fract(aParams.x + uVfxTime * aParams.y);
        vAge = age;
        vec3 center = aOrigin;
        center.y += age * 4.4;
        center.x += aParams.w * age * 1.35 + sin(uVfxTime * 1.4 + aParams.x * 18.0) * 0.35 * age;
        center.z -= age * (1.2 + uPSlip * 2.8);
        float sz = aParams.z * mix(0.55, 1.55, age);
        float c = cos(age * 1.6 + aParams.x * 6.2831);
        float s = sin(age * 1.6 + aParams.x * 6.2831);
        vec2 rp = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sz;
        vec4 mv = modelViewMatrix * vec4(center, 1.0);
        mv.xy += rp;
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uSmokeIntensity, uLifeGlow, uLinearOutput;
      uniform vec3 uInkColor, uOuterColor, uMidColor;
      varying vec2 vUv;
      varying float vAge;
      varying float vSeed;
      ${GLSL_NOISE}
      void main() {
        if (uSmokeIntensity < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float n = fbm(p * 2.1 + vec2(vSeed * 4.0, -uVfxTime * 0.45));
        float blob = smoothstep(0.96, 0.24, r + (n - 0.5) * 0.52);
        float env = smoothstep(0.0, 0.20, vAge) * (1.0 - smoothstep(0.52, 1.0, vAge));
        float alpha = blob * env * 0.36 * clamp(uSmokeIntensity, 0.0, 2.0);
        if (alpha < 0.01) discard;
        float underHeat = smoothstep(0.42, 0.0, vAge) * smoothstep(0.35, -0.55, p.y) * clamp(uLifeGlow, 0.08, 1.4);
        vec3 darkSmoke = mix(uInkColor * 1.10, vec3(0.16, 0.13, 0.20), 0.55);
        vec3 litSmoke = mix(uOuterColor * 0.95, uMidColor * 1.10, 0.35);
        vec3 col = mix(darkSmoke, litSmoke, underHeat * 0.55);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const smokeMesh = trackInst(new THREE.Mesh(smokeGeo, smokeMat));
		smokeMesh.name = "DragonVolcanicSmoke";
		smokeMesh.frustumCulled = false;
		smokeMesh.userData.objectEffect = true;
		smokeMesh.renderOrder = 0;
		dragonBody.add(smokeMesh);
		const groundFxMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uDownwashPhase: sharedUniforms.uDownwashPhase,
				uDownwashGain: sharedUniforms.uDownwashGain,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uDownwashPhase, uDownwashGain, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uGoldColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float life = clamp(uLifeGlow, 0.06, 1.8);
        float n = fbm(p * 3.0 + vec2(uVfxTime * 0.35, -uVfxTime * 0.25));
        // Subtle sovereign scorched aura beneath the boss
        float pool = exp(-r * r * 5.2) * (0.55 + 0.45 * n) * 0.40 * min(1.3, life);
        // Wingbeat expanding golden-ember downwash ring
        float ph = fract(uDownwashPhase);
        float ringR = mix(0.16, 0.90, ph);
        float ringEnv = smoothstep(0.0, 0.14, ph) * (1.0 - smoothstep(0.55, 1.0, ph));
        float ring = exp(-pow((r - ringR) * 14.0, 2.0)) * (0.65 + 0.55 * n) * ringEnv * clamp(uDownwashGain, 0.0, 1.8) * 0.52;
        float tot = pool + ring;
        if (tot < 0.01) discard;
        vec3 col = mix(uOuterColor, mix(uMidColor, uGoldColor, 0.35), smoothstep(0.15, 0.72, tot + ring * 0.5));
        col = mix(col, uCoreColor, smoothstep(0.65, 1.05, tot) * 0.55);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), clamp(tot, 0.0, 0.80));
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const groundFxGeo = trackGeo(createOctagonalDiscGeo(14.5, true));
		const groundEffectsMesh = new THREE.Mesh(groundFxGeo, groundFxMat);
		groundEffectsMesh.name = "VolcanicGroundEffects";
		groundEffectsMesh.position.set(0, -4.235, .1);
		groundEffectsMesh.userData.objectEffect = true;
		groundEffectsMesh.renderOrder = 1;
		root.add(groundEffectsMesh);
		const EMBER_COUNT = 54;
		const emberBase = new THREE.PlaneGeometry(.09, .4);
		const emberGeo = trackGeo(new THREE.InstancedBufferGeometry());
		emberGeo.index = emberBase.index;
		emberGeo.attributes.position = emberBase.attributes.position;
		emberGeo.attributes.uv = emberBase.attributes.uv;
		emberBase.dispose();
		const eOrigin = /* @__PURE__ */ new Float32Array(162);
		const eParams = /* @__PURE__ */ new Float32Array(216);
		for (let i = 0; i < EMBER_COUNT; i++) {
			const a = seededRand(i * 4.3 + 9) * Math.PI * 2;
			const rad = .8 + seededRand(i * 6.7 + 4) * 5.2;
			eOrigin[i * 3 + 0] = Math.cos(a) * rad;
			eOrigin[i * 3 + 1] = -3.75 + seededRand(i * 8.1) * 3.4;
			eOrigin[i * 3 + 2] = Math.sin(a) * rad * .92;
			eParams[i * 4 + 0] = i / EMBER_COUNT;
			eParams[i * 4 + 1] = .42 + seededRand(i * 12.3) * .34;
			eParams[i * 4 + 2] = .65 + seededRand(i * 15.9) * .95;
			eParams[i * 4 + 3] = (seededRand(i * 19.7) - .5) * 1.4;
		}
		emberGeo.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(eOrigin, 3));
		emberGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(eParams, 4));
		emberGeo.instanceCount = EMBER_COUNT;
		const emberMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uPEscale: sharedUniforms.uPEscale,
				uPSlip: sharedUniforms.uPSlip,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      uniform float uVfxTime, uPEscale, uPSlip;
      varying vec2 vUv;
      varying float vAge;
      void main() {
        vUv = uv;
        float age = fract(aParams.x + uVfxTime * aParams.y);
        vAge = age;
        vec3 pos = aOrigin;
        pos.y += age * 6.8;
        pos.x += sin(uVfxTime * 2.5 + aParams.x * 24.0) * 0.42 * age + aParams.w * age;
        pos.z -= age * (0.9 + uPSlip * 3.8);
        float sc = aParams.z * sin(age * 3.14159265) * uPEscale;
        float tilt = cos(uVfxTime * 2.5 + aParams.x * 24.0) * 0.44 + aParams.w * 0.30;
        float ct = cos(tilt), st = sin(tilt);
        vec2 rp = vec2(position.x * ct - position.y * st, position.x * st + position.y * ct) * sc;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        mv.xy += rp;
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform vec3 uCoreColor, uMidColor, uOuterColor;
      uniform float uLifeGlow, uLinearOutput;
      varying vec2 vUv;
      varying float vAge;
      ${GLSL_OUTPUT_SPACE}
      void main() {
        float life = smoothstep(0.14, 0.85, uLifeGlow);
        if (life < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float d = length(vec2(p.x * 1.4, p.y));
        float m = smoothstep(1.0, 0.08, d);
        if (m < 0.02) discard;
        vec3 col = mix(uOuterColor, uMidColor * 1.4, m);
        col = mix(col, uCoreColor * 1.8, smoothstep(0.55, 0.96, m));
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), m * 0.92 * life);
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const emberMesh = trackInst(new THREE.Mesh(emberGeo, emberMat));
		emberMesh.name = "DragonLuminousEmberStreaks";
		emberMesh.frustumCulled = false;
		emberMesh.userData.objectEffect = true;
		emberMesh.renderOrder = 3;
		root.add(emberMesh);
		const CINDER_COUNT = 26;
		const cinderBase = new THREE.OctahedronGeometry(.14, 0);
		const cinderGeo = trackGeo(new THREE.InstancedBufferGeometry());
		cinderGeo.index = cinderBase.index;
		cinderGeo.attributes.position = cinderBase.attributes.position;
		cinderGeo.attributes.uv = cinderBase.attributes.uv;
		cinderBase.dispose();
		const cOrigin = /* @__PURE__ */ new Float32Array(78);
		const cParams = /* @__PURE__ */ new Float32Array(104);
		const cSpin = /* @__PURE__ */ new Float32Array(78);
		for (let i = 0; i < CINDER_COUNT; i++) {
			const a = seededRand(i * 5.1 + 2) * Math.PI * 2;
			const rad = 1 + seededRand(i * 9.3) * 4.8;
			cOrigin[i * 3 + 0] = Math.cos(a) * rad;
			cOrigin[i * 3 + 1] = -3.65 + seededRand(i * 7.7) * 3.2;
			cOrigin[i * 3 + 2] = Math.sin(a) * rad;
			cParams[i * 4 + 0] = i / CINDER_COUNT;
			cParams[i * 4 + 1] = .28 + seededRand(i * 11.7) * .22;
			cParams[i * 4 + 2] = .65 + seededRand(i * 14.1) * .85;
			cParams[i * 4 + 3] = (seededRand(i * 17.9) - .5) * 1.4;
			cSpin[i * 3 + 0] = (seededRand(i * 21.1) - .5) * 6;
			cSpin[i * 3 + 1] = (seededRand(i * 23.3) - .5) * 6;
			cSpin[i * 3 + 2] = (seededRand(i * 27.7) - .5) * 6;
		}
		cinderGeo.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(cOrigin, 3));
		cinderGeo.setAttribute("aParams", new THREE.InstancedBufferAttribute(cParams, 4));
		cinderGeo.setAttribute("aSpin", new THREE.InstancedBufferAttribute(cSpin, 3));
		cinderGeo.instanceCount = CINDER_COUNT;
		const cinderMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uInkColor: sharedUniforms.uInkColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uPEscale: sharedUniforms.uPEscale,
				uPSlip: sharedUniforms.uPSlip,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec3 aOrigin;
      attribute vec4 aParams;
      attribute vec3 aSpin;
      uniform float uVfxTime, uPEscale, uPSlip;
      varying vec2 vUv;
      varying float vAge;
      ${GLSL_EULER_ROT}
      void main() {
        vUv = uv;
        float age = fract(aParams.x + uVfxTime * aParams.y);
        vAge = age;
        vec3 pos = aOrigin;
        pos.y += age * 5.2;
        pos.x += sin(uVfxTime * 1.8 + aParams.x * 16.0) * 0.45 * age + aParams.w * age;
        pos.z -= age * (1.0 + uPSlip * 3.4);
        float s = aParams.z * sin(age * 3.14159265) * uPEscale;
        vec3 v = (eulerXYZ(aSpin * age * 3.0) * (position * s)) + pos;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(v, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uInkColor, uOuterColor, uMidColor;
      uniform float uLifeGlow, uLinearOutput;
      varying vec2 vUv;
      varying float vAge;
      ${GLSL_OUTPUT_SPACE}
      void main() {
        float tipBurn = smoothstep(0.28, 0.94, vUv.x * 0.72 + vUv.y * 0.35) * smoothstep(1.0, 0.12, vAge) * clamp(uLifeGlow, 0.12, 1.4);
        vec3 charCol = mix(uInkColor * 1.15, vec3(0.20, 0.16, 0.24), 0.52);
        vec3 emberTip = mix(uOuterColor * 1.25, uMidColor * 1.40, smoothstep(0.55, 0.96, vUv.x));
        vec3 col = mix(charCol, emberTip, tipBurn);
        float alpha = smoothstep(1.0, 0.58, vAge) * 0.88;
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), alpha);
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
		fireballSocket.position.set(0, -.34, 1.36);
		headGroup.add(fireballSocket);
		const clawImpactSocket = new THREE.Object3D();
		clawImpactSocket.name = "Socket_ClawImpact";
		clawImpactSocket.position.set(0, -4.21, 1.32);
		root.add(clawImpactSocket);
		const divineHaloGroup = new THREE.Group();
		divineHaloGroup.name = "DivineSolarHaloAssembly";
		divineHaloMount.add(divineHaloGroup);
		const haloRingGeo = trackGeo(new THREE.RingGeometry(1.12, 1.74, 64, 1));
		const haloRingMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uHaloIntensity: sharedUniforms.uHaloIntensity,
				uHaloEnergy: sharedUniforms.uHaloEnergy,
				uHaloPulse: sharedUniforms.uHaloPulse,
				uHaloSpin: sharedUniforms.uHaloSpin,
				uHaloDissolve: sharedUniforms.uHaloDissolve,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      uniform float uHaloSpin, uHaloPulse;
      varying vec2 vPos;
      void main() {
        float c = cos(uHaloSpin), s = sin(uHaloSpin);
        float sc = 1.0 + uHaloPulse * 0.20;
        vec3 p = vec3((position.x * c - position.y * s) * sc, (position.x * s + position.y * c) * sc, position.z);
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uHaloIntensity, uHaloEnergy, uHaloPulse, uHaloDissolve, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uGoldColor;
      varying vec2 vPos;
      ${GLSL_NOISE}
      void main() {
        float vis = (1.0 - smoothstep(0.05, 0.92, uHaloDissolve)) * smoothstep(0.18, 0.80, uLifeGlow) * clamp(uHaloIntensity, 0.0, 2.0);
        if (vis < 0.01) discard;
        float r = length(vPos);
        float radialT = (r - 1.12) / (1.74 - 1.12); // 0 inner -> 1 outer
        float ang = atan(vPos.y, vPos.x) + 3.14159265;
        float flameN = fbm(vec2(ang * 2.6, radialT * 2.6 - uVfxTime * 2.4));
        float dissolveCut = smoothstep(uHaloDissolve * 1.15 - 0.15, uHaloDissolve * 1.15 + 0.15, flameN);

        // Precision celestial astrolabe double rails + 72 sun-dial ticks + inner golden scalloped corona!
        float innerHair = exp(-pow((radialT - 0.18) * 24.0, 2.0));
        float coreBand  = exp(-pow((radialT - 0.62) * 7.8, 2.0));
        float outerHair = exp(-pow((radialT - 0.88) * 20.0, 2.0));
        float dialTick  = smoothstep(0.08, 0.015, abs(fract(ang / 6.2831853 * 72.0) - 0.5)) * smoothstep(0.20, 0.28, radialT) * smoothstep(0.56, 0.44, radialT);
        float majorTick = smoothstep(0.06, 0.012, abs(fract(ang / 6.2831853 * 12.0) - 0.5)) * smoothstep(0.16, 0.24, radialT) * smoothstep(0.66, 0.58, radialT);
        // Sweeping orbiting luminous solar plasma arc
        float arcWave = smoothstep(0.35, 0.92, sin(ang * 2.0 - uVfxTime * 2.6) * 0.5 + 0.5);
        float flameTongue = smoothstep(0.36, 0.90, flameN + (1.0 - radialT) * 0.35) * smoothstep(1.0, 0.42, radialT) * (0.45 + 0.55 * arcWave);
        float mask = clamp(coreBand * 0.92 + innerHair * 0.78 + outerHair * 0.64 + dialTick * 0.42 + majorTick * 0.88 + flameTongue * 0.50, 0.0, 1.0) * dissolveCut;
        if (mask < 0.03) discard;

        float surge = (0.85 + 0.45 * uHaloEnergy + 0.55 * uHaloPulse);
        vec3 col = mix(uOuterColor * 1.12, mix(uMidColor, uGoldColor, 0.58) * 1.44, smoothstep(0.12, 0.58, mask));
        col = mix(col, uCoreColor * 1.78, smoothstep(0.52, 0.94, coreBand * 0.9 + majorTick * 0.7 + innerHair * 0.5));
        gl_FragColor = vec4(toOutputSpace(col * surge, uLinearOutput), mask * 0.92 * min(1.35, vis));
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const divineHaloCoreMesh = new THREE.Mesh(haloRingGeo, haloRingMat);
		divineHaloCoreMesh.name = "DivineHaloCoreRing";
		divineHaloCoreMesh.userData.objectEffect = true;
		divineHaloCoreMesh.renderOrder = 3;
		divineHaloGroup.add(divineHaloCoreMesh);
		const runicRingGeo = trackGeo(new THREE.RingGeometry(1.68, 2.22, 72, 1));
		const runicRingMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uHaloIntensity: sharedUniforms.uHaloIntensity,
				uHaloEnergy: sharedUniforms.uHaloEnergy,
				uHaloPulse: sharedUniforms.uHaloPulse,
				uHaloSpin: sharedUniforms.uHaloSpin,
				uHaloDissolve: sharedUniforms.uHaloDissolve,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      uniform float uHaloSpin, uHaloPulse;
      varying vec2 vPos;
      void main() {
        float spin = -uHaloSpin * 1.25; // Counter-rotates regally against core astrolabe!
        float c = cos(spin), s = sin(spin);
        float sc = 1.0 + uHaloPulse * 0.26;
        vec3 p = vec3((position.x * c - position.y * s) * sc, (position.x * s + position.y * c) * sc, position.z - 0.14);
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uHaloIntensity, uHaloEnergy, uHaloPulse, uHaloDissolve, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uGoldColor, uOuterColor;
      varying vec2 vPos;
      ${GLSL_NOISE}
      void main() {
        float vis = (1.0 - smoothstep(0.05, 0.88, uHaloDissolve)) * smoothstep(0.20, 0.82, uLifeGlow) * clamp(uHaloIntensity, 0.0, 2.0);
        if (vis < 0.01) discard;
        float r = length(vPos);
        float rt = (r - 1.68) / (2.22 - 1.68);
        float ang = atan(vPos.y, vPos.x) + 3.14159265;
        float sectors = 12.0;
        float seg = fract(ang / 6.2831853 * sectors);
        float segId = floor(ang / 6.2831853 * sectors);

        // Razor hairline astrolabe concentric orbits + subtle dashed outer constellation arc
        float railIn   = exp(-pow((rt - 0.14) * 34.0, 2.0));
        float railMid  = exp(-pow((rt - 0.50) * 44.0, 2.0)) * 0.45;
        float railOut  = exp(-pow((rt - 0.86) * 34.0, 2.0));
        float outerArc = exp(-pow((rt - 0.94) * 28.0, 2.0)) * smoothstep(0.22, 0.65, sin(ang * 6.0 + uVfxTime * 1.8) * 0.5 + 0.5);

        // Precision gothic cathedral lancet arches + nested star-diamond constellations per 12 zodiacal sectors!
        float sx = abs(seg - 0.5) * 2.0; // 0 center -> 1 sector seam
        float sy = abs(rt - 0.5) * 2.0;  // 0 center -> 1 rim
        // Pointed gothic arch connecting sector seams smoothly
        float archCurve = abs(rt - (0.20 + 0.62 * pow(max(0.0, 1.0 - sx), 0.72)));
        float gothicArch = exp(-pow(archCurve * 24.0, 2.0)) * smoothstep(0.08, 0.16, rt) * smoothstep(0.92, 0.84, rt);
        // Nested celestial 4-point star jewel at the center of each sector
        float starD = pow(max(0.0001, sx), 0.65) + pow(max(0.0001, sy), 0.65);
        float starNode = exp(-pow(abs(starD - 0.56) * 18.0, 2.0)) * 0.90 + smoothstep(0.26, 0.05, length(vec2(sx, sy))) * 0.95;
        // Fine spoke divider pin at sector seam
        float spokePin = exp(-pow((1.0 - sx) * 26.0, 2.0)) * smoothstep(0.10, 0.18, rt) * smoothstep(0.90, 0.82, rt);

        float shimmer = 0.74 + 0.26 * sin(uVfxTime * 3.8 + segId * 1.57);
        float mask = clamp(railIn * 0.78 + railMid + railOut * 0.72 + outerArc * 0.65 + gothicArch * 0.75 + starNode * 0.95 + spokePin * 0.65, 0.0, 1.0) * shimmer;
        if (mask < 0.04) discard;
        float surge = 0.85 + 0.50 * uHaloEnergy + 0.65 * uHaloPulse;
        vec3 col = mix(uOuterColor * 1.05, uGoldColor * 1.42, smoothstep(0.14, 0.62, mask));
        col = mix(col, uCoreColor * 1.80, smoothstep(0.58, 0.96, starNode + spokePin * 0.4));
        gl_FragColor = vec4(toOutputSpace(col * surge, uLinearOutput), mask * 0.88 * min(1.35, vis));
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const divineHaloRunicMesh = new THREE.Mesh(runicRingGeo, runicRingMat);
		divineHaloRunicMesh.name = "DivineHaloRunicRing";
		divineHaloRunicMesh.userData.objectEffect = true;
		divineHaloRunicMesh.renderOrder = 3;
		divineHaloGroup.add(divineHaloRunicMesh);
		const crownRayPositions = [];
		const crownRayUvs = [];
		const crownRayIndices = [];
		const RAY_COUNT = 24;
		for (let i = 0; i < RAY_COUNT; i++) {
			const ang = i / RAY_COUNT * Math.PI * 2;
			const isMajor = i % 2 === 0;
			const isCardinal = i % 6 === 0;
			const ca = Math.cos(ang), sa = Math.sin(ang);
			const upperFactor = .5 + .5 * sa;
			const r0 = 1.58;
			const r1 = (isCardinal ? 3.05 : isMajor ? 2.66 : 2.24) * (.76 + .28 * upperFactor);
			const halfW = isCardinal ? .14 : isMajor ? .105 : .068;
			const px = -sa * halfW, py = ca * halfW;
			const base = i * 4;
			crownRayPositions.push(ca * r0 - px, sa * r0 - py, -.02, ca * r0 + px, sa * r0 + py, -.02, ca * ((r0 + r1) * .45) - px * .3, sa * ((r0 + r1) * .45) - py * .3, -.02, ca * r1, sa * r1, -.02);
			crownRayUvs.push(0, 0, 1, 0, .5, .45, .5, 1);
			crownRayIndices.push(base, base + 1, base + 3, base, base + 3, base + 2);
		}
		const crownRaysGeo = trackGeo(new THREE.BufferGeometry());
		crownRaysGeo.setAttribute("position", new THREE.Float32BufferAttribute(crownRayPositions, 3));
		crownRaysGeo.setAttribute("uv", new THREE.Float32BufferAttribute(crownRayUvs, 2));
		crownRaysGeo.setIndex(crownRayIndices);
		const crownRaysMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uHaloIntensity: sharedUniforms.uHaloIntensity,
				uHaloEnergy: sharedUniforms.uHaloEnergy,
				uHaloPulse: sharedUniforms.uHaloPulse,
				uHaloSpin: sharedUniforms.uHaloSpin,
				uHaloDissolve: sharedUniforms.uHaloDissolve,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      uniform float uHaloSpin, uHaloPulse, uVfxTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float spin = uHaloSpin * 0.45;
        float c = cos(spin), s = sin(spin);
        float tipPulse = 1.0 + (uHaloPulse * 0.44 + 0.07 * sin(uVfxTime * 5.2)) * uv.y;
        vec3 p = vec3((position.x * c - position.y * s) * tipPulse, (position.x * s + position.y * c) * tipPulse, position.z);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uHaloIntensity, uHaloEnergy, uHaloPulse, uHaloDissolve, uLifeGlow, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uGoldColor;
      varying vec2 vUv;
      ${GLSL_OUTPUT_SPACE}
      void main() {
        float vis = (1.0 - smoothstep(0.05, 0.85, uHaloDissolve)) * smoothstep(0.22, 0.82, uLifeGlow) * clamp(uHaloIntensity, 0.0, 2.0);
        if (vis < 0.01) discard;
        float center = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float needle = pow(max(0.0, center), 1.85);
        float fade = needle * (1.0 - smoothstep(0.10, 1.0, vUv.y)) * smoothstep(0.0, 0.12, vUv.y);
        if (fade < 0.02) discard;
        float gain = 0.78 + 0.55 * uHaloEnergy + 0.78 * uHaloPulse;
        vec3 col = mix(uGoldColor * 1.28, uMidColor * 1.48, fade);
        col = mix(col, uCoreColor * 1.85, smoothstep(0.38, 0.90, fade));
        gl_FragColor = vec4(toOutputSpace(col * gain, uLinearOutput), fade * 0.78 * min(1.3, vis));
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const divineHaloRaysMesh = new THREE.Mesh(crownRaysGeo, crownRaysMat);
		divineHaloRaysMesh.name = "DivineHaloCrownRays";
		divineHaloRaysMesh.userData.objectEffect = true;
		divineHaloRaysMesh.renderOrder = 2;
		divineHaloGroup.add(divineHaloRaysMesh);
		const SHARD_COUNT = 24;
		const shardBase = new THREE.OctahedronGeometry(.145, 0);
		shardBase.scale(.54, 2.05, .4);
		const shardGeo = trackGeo(new THREE.InstancedBufferGeometry());
		shardGeo.index = shardBase.index;
		shardGeo.attributes.position = shardBase.attributes.position;
		shardGeo.attributes.normal = shardBase.attributes.normal;
		shardBase.dispose();
		const shMeta = /* @__PURE__ */ new Float32Array(96);
		for (let i = 0; i < SHARD_COUNT; i++) {
			shMeta[i * 4 + 0] = i / SHARD_COUNT * Math.PI * 2 + seededRand(i * 7.1) * .22;
			shMeta[i * 4 + 1] = 1.98 + seededRand(i * 11.3) * .42;
			shMeta[i * 4 + 2] = (seededRand(i * 13.7) - .5) * .36;
			shMeta[i * 4 + 3] = .54 + seededRand(i * 17.9) * .62;
		}
		shardGeo.setAttribute("aShardMeta", new THREE.InstancedBufferAttribute(shMeta, 4));
		shardGeo.instanceCount = SHARD_COUNT;
		const shardMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uArmorColor: sharedUniforms.uArmorColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uHaloIntensity: sharedUniforms.uHaloIntensity,
				uHaloSpin: sharedUniforms.uHaloSpin,
				uHaloPulse: sharedUniforms.uHaloPulse,
				uHaloDissolve: sharedUniforms.uHaloDissolve,
				uLifeGlow: sharedUniforms.uLifeGlow,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec4 aShardMeta;
      uniform float uVfxTime, uHaloSpin, uHaloPulse, uHaloDissolve;
      varying vec3 vNormal;
      varying float vFade;
      ${GLSL_EULER_ROT}
      void main() {
        float ang = aShardMeta.x + uHaloSpin * 1.15;
        float rad = aShardMeta.y * (1.0 + uHaloPulse * 0.22);
        float bob = sin(uVfxTime * 3.2 + aShardMeta.x * 4.0) * 0.14;
        float drop = uHaloDissolve * uHaloDissolve * 2.2;
        vec3 center = vec3(cos(ang) * rad, sin(ang) * rad + bob - drop, aShardMeta.z);
        float shrink = max(0.0, 1.0 - smoothstep(0.15, 0.92, uHaloDissolve));
        vFade = shrink;
        mat3 rot = eulerXYZ(vec3(uVfxTime * 1.8 + aShardMeta.x, uVfxTime * 2.3, ang));
        vec3 p = center + rot * (position * aShardMeta.w * shrink);
        vNormal = normalize(normalMatrix * (rot * normal));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uArmorColor, uGoldColor, uCoreColor, uMidColor;
      uniform float uHaloIntensity, uLifeGlow, uLinearOutput;
      varying vec3 vNormal;
      varying float vFade;
      ${GLSL_OUTPUT_SPACE}
      void main() {
        float vis = vFade * clamp(uHaloIntensity, 0.0, 2.0) * smoothstep(0.16, 0.78, uLifeGlow);
        if (vis < 0.02) discard;
        vec3 n = normalize(vNormal);
        float lit = max(0.0, dot(n, normalize(vec3(0.42, 0.80, 0.45))));
        float rim = pow(max(0.0, 1.0 - abs(n.z)), 2.2);
        vec3 col = mix(uArmorColor * 0.85, uGoldColor * 1.25, smoothstep(0.14, 0.68, lit));
        col = mix(col, uCoreColor * 1.75, smoothstep(0.68, 0.96, lit) + rim * 0.55);
        col += uMidColor * 0.24;
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), min(1.0, vis));
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.FrontSide
		}));
		const divineCrownShardsMesh = trackInst(new THREE.Mesh(shardGeo, shardMat));
		divineCrownShardsMesh.name = "DivineFloatingCrownShards";
		divineCrownShardsMesh.frustumCulled = false;
		divineCrownShardsMesh.userData.objectEffect = true;
		divineCrownShardsMesh.renderOrder = 3;
		divineHaloGroup.add(divineCrownShardsMesh);
		const clawSlamImpactGroup = new THREE.Group();
		clawSlamImpactGroup.name = "ClawSlamImpactVFX";
		clawSlamImpactGroup.position.set(0, DT_GROUND_Y, 1.32);
		clawSlamImpactGroup.visible = false;
		root.add(clawSlamImpactGroup);
		const slamCraterMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uInkColor: sharedUniforms.uInkColor,
				uSlamImpact: sharedUniforms.uSlamImpact,
				uSlamFade: sharedUniforms.uSlamFade,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
			fragmentShader: `
      uniform float uVfxTime, uSlamImpact, uSlamFade, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uGoldColor, uInkColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0 || uSlamFade < 0.01) discard;
        float ang = atan(p.y, p.x);
        float warp = fbm(p * 4.4 + vec2(0.8, -1.7));
        float warp2 = fbmB(p * 7.5 + vec2(-2.1, 1.3));
        // Instant violent fracture expansion from frame 1 of impact (0.62 -> 0.96)
        float reach = smoothstep(0.0, 0.14, uSlamImpact);
        float maxR = mix(0.62, 0.96, reach);
        float radialEnv = smoothstep(maxR, maxR * 0.24, r);

        // Twin paw-centered tectonic fracture networks + domain-warped shatter veins (ZERO polar hub singularity & ZERO bullseye target circles!)
        vec2 pL = p - vec2(-0.15, 0.0);
        vec2 pR = p - vec2( 0.15, 0.0);
        float rL = length(pL), rR = length(pR);
        float angL = atan(pL.y, pL.x), angR = atan(pR.y, pR.x);
        float sL = abs(sin(angL * 5.0 + (warp - 0.5) * 4.2));
        float sR = abs(sin(angR * 5.0 - (warp2 - 0.5) * 4.2 + 0.8));
        float crackL = (1.0 - smoothstep(0.010, 0.072, sL)) * smoothstep(0.045, 0.15, rL) * smoothstep(maxR, maxR * 0.18, rL);
        float crackR = (1.0 - smoothstep(0.010, 0.072, sR)) * smoothstep(0.045, 0.15, rR) * smoothstep(maxR, maxR * 0.18, rR);
        // Organic non-polar domain-warped fault web spanning the middle between both paws!
        float midFault = pow(1.0 - abs(fbm(p * 5.4 + vec2((warp - 0.5) * 1.8, (warp2 - 0.5) * 1.8)) * 2.0 - 1.0), 5.2) * smoothstep(0.55, 0.05, r);
        float crackOuter = (1.0 - smoothstep(0.008, 0.056, abs(sin(ang * 9.0 + (warp2 - 0.5) * 4.6)))) * smoothstep(0.24, 0.50, r) * radialEnv * 0.78;
        // Broken jagged tectonic slab ridges (broken sharply by angular noise — NEVER smooth concentric target rings!)
        float slabBreak1 = smoothstep(0.32, 0.78, sin(ang * 5.0 + warp * 6.4) * 0.5 + 0.5);
        float slabBreak2 = smoothstep(0.36, 0.82, sin(ang * 7.0 - warp2 * 6.8 + 1.2) * 0.5 + 0.5);
        float slabFault1 = (1.0 - smoothstep(0.008, 0.044, abs(r - (0.44 + (warp - 0.5) * 0.24)))) * slabBreak1 * smoothstep(0.0, 0.12, uSlamImpact) * 0.78;
        float slabFault2 = (1.0 - smoothstep(0.008, 0.036, abs(r - (0.70 + (warp2 - 0.5) * 0.22)))) * slabBreak2 * smoothstep(0.04, 0.20, uSlamImpact) * 0.58;
        float fissures = clamp(max(max(max(crackL, crackR), max(midFault * 0.92, crackOuter)), max(slabFault1, slabFault2)), 0.0, 1.0);

        // Twin focused molten strike footprints directly under Left & Right smashed forepaws
        float pawHeat = (exp(-dot(pL, pL) * 48.0) + exp(-dot(pR, pR) * 48.0)) * (0.62 + 0.38 * warp) * (1.0 - smoothstep(0.35, 0.92, uSlamImpact));

        // Jagged broken magma shock ridge (heavily segmented so it NEVER reads as a geometric circle!)
        float waveR = mix(0.32, 0.94, smoothstep(0.0, 0.44, uSlamImpact));
        float warpedR = r + (warp - 0.5) * 0.20 + (warp2 - 0.5) * 0.12;
        float angBreak = smoothstep(0.34, 0.84, sin(ang * 7.0 + warp * 6.2) * 0.5 + 0.5);
        float ringWave = exp(-pow((warpedR - waveR) * 44.0, 2.0)) * (1.0 - smoothstep(0.24, 0.62, uSlamImpact)) * angBreak * 0.88;

        float heat = clamp(fissures * 1.08 + pawHeat * 0.70 + ringWave * 0.72, 0.0, 1.10);
        // Dark charred volcanic basalt plates provide high-contrast dark bedrock behind the blazing gold cracks!
        float plateNoise = smoothstep(0.28, 0.76, warp2);
        float scorch = smoothstep(maxR * 1.02, 0.18, r) * (0.76 + 0.22 * plateNoise);
        vec3 darkBasalt = mix(uInkColor * 0.72, vec3(0.11, 0.09, 0.15), 0.42 + 0.35 * plateNoise);

        vec3 hotCol = mix(uOuterColor * 1.12, mix(uMidColor, uGoldColor, 0.48) * 1.26, smoothstep(0.22, 0.68, heat));
        // Reserve white-gold incandescent core STRICTLY for razor-thin inner fissure filaments & paw impact cores!
        float thinCore = smoothstep(0.80, 1.04, fissures * 0.96 + pawHeat * 0.76 + ringWave * 0.48);
        hotCol = mix(hotCol, uCoreColor * 1.28, thinCore);

        float lavaMix = smoothstep(0.18, 0.52, heat);
        vec3 col = mix(darkBasalt, hotCol, lavaMix);
        float alpha = clamp(scorch * 0.84 + lavaMix * 0.95, 0.0, 0.96) * smoothstep(1.0, 0.82, r) * uSlamFade;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const slamCraterGeo = trackGeo(createOctagonalDiscGeo(12.2, true));
		const slamCraterMesh = new THREE.Mesh(slamCraterGeo, slamCraterMat);
		slamCraterMesh.position.y = .025;
		slamCraterMesh.userData.objectEffect = true;
		slamCraterMesh.renderOrder = 2;
		clawSlamImpactGroup.add(slamCraterMesh);
		const slamShockGeo = trackGeo(new THREE.CylinderGeometry(2.35, 1.45, 1.45, 36, 2, true));
		slamShockGeo.translate(0, .68, 0);
		const slamShockMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uSlamImpact: sharedUniforms.uSlamImpact,
				uSlamFade: sharedUniforms.uSlamFade,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      uniform float uSlamImpact;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        float w = clamp(uSlamImpact * 1.85, 0.0, 1.0);
        vWave = w;
        float expand = mix(1.05, 3.85, pow(w, 0.60));
        float hScale = mix(0.42, 1.32, sin(w * 3.14159265)) * (1.0 - w * 0.40);
        vec3 p = vec3(position.x * expand, position.y * hScale, position.z * expand);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform float uVfxTime, uSlamFade, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uGoldColor, uOuterColor;
      varying vec2 vUv;
      varying float vWave;
      ${GLSL_NOISE}
      void main() {
        float env = smoothstep(0.0, 0.07, vWave) * (1.0 - smoothstep(0.36, 1.0, vWave)) * uSlamFade;
        if (env < 0.01) discard;
        float n = fbm(vec2(vUv.x * 9.0, vUv.y * 2.8 - uVfxTime * 3.6));
        float streaks = smoothstep(0.24, 0.84, sin(vUv.x * 37.699 + n * 3.0) * 0.5 + 0.5);
        float mask = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.40 + n * 0.38, 0.94, vUv.y)) * (0.45 + 0.55 * streaks);
        vec3 col = mix(uOuterColor * 1.05, mix(uMidColor, uGoldColor, 0.45) * 1.28, 1.0 - vUv.y);
        col = mix(col, uCoreColor * 1.42, smoothstep(0.32, 0.02, vUv.y) * streaks);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), mask * env * 0.56);
      }
    `,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			side: THREE.DoubleSide
		}));
		const slamShockMesh = new THREE.Mesh(slamShockGeo, slamShockMat);
		slamShockMesh.userData.objectEffect = true;
		slamShockMesh.renderOrder = 3;
		clawSlamImpactGroup.add(slamShockMesh);
		const SLAM_DEBRIS_COUNT = 36;
		const slamDebrisBase = new THREE.DodecahedronGeometry(.22, 0);
		slamDebrisBase.scale(.84, 1.32, .7);
		const slamDebrisGeo = trackGeo(new THREE.InstancedBufferGeometry());
		slamDebrisGeo.index = slamDebrisBase.index;
		slamDebrisGeo.attributes.position = slamDebrisBase.attributes.position;
		slamDebrisGeo.attributes.normal = slamDebrisBase.attributes.normal;
		slamDebrisBase.dispose();
		const sdOrigin = /* @__PURE__ */ new Float32Array(72);
		const sdVel = /* @__PURE__ */ new Float32Array(144);
		const sdSpin = /* @__PURE__ */ new Float32Array(108);
		for (let i = 0; i < SLAM_DEBRIS_COUNT; i++) {
			const a = i / SLAM_DEBRIS_COUNT * Math.PI * 2 + seededRand(i * 9.1) * .28;
			const r0 = 1.38 + seededRand(i * 5.7 + 1) * 1.25;
			const spd = 2.6 + seededRand(i * 13.3) * 4.2;
			sdOrigin[i * 2 + 0] = Math.cos(a) * r0;
			sdOrigin[i * 2 + 1] = Math.sin(a) * r0;
			sdVel[i * 4 + 0] = Math.cos(a) * spd;
			sdVel[i * 4 + 1] = 3.6 + seededRand(i * 17.7) * 4.8;
			sdVel[i * 4 + 2] = Math.sin(a) * spd;
			sdVel[i * 4 + 3] = .5 + seededRand(i * 21.9) * .85;
			sdSpin[i * 3 + 0] = (seededRand(i * 25.1) - .5) * 9;
			sdSpin[i * 3 + 1] = (seededRand(i * 29.3) - .5) * 9;
			sdSpin[i * 3 + 2] = (seededRand(i * 31.7) - .5) * 9;
		}
		slamDebrisGeo.setAttribute("aOriginXZ", new THREE.InstancedBufferAttribute(sdOrigin, 2));
		slamDebrisGeo.setAttribute("aVelScale", new THREE.InstancedBufferAttribute(sdVel, 4));
		slamDebrisGeo.setAttribute("aSpin", new THREE.InstancedBufferAttribute(sdSpin, 3));
		slamDebrisGeo.instanceCount = SLAM_DEBRIS_COUNT;
		const slamDebrisMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uSlamImpact: sharedUniforms.uSlamImpact,
				uSlamFade: sharedUniforms.uSlamFade,
				uArmorColor: sharedUniforms.uArmorColor,
				uInkColor: sharedUniforms.uInkColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec2 aOriginXZ;
      attribute vec4 aVelScale;
      attribute vec3 aSpin;
      uniform float uSlamImpact, uSlamFade;
      varying vec3 vNormal;
      varying vec3 vLocalN;
      varying float vHot;
      ${GLSL_EULER_ROT}
      void main() {
        float t = clamp(uSlamImpact * 1.45, 0.0, 1.45);
        vec3 pos = vec3(aOriginXZ.x + aVelScale.x * t, max(0.08, aVelScale.y * t - 6.8 * t * t), aOriginXZ.y + aVelScale.z * t);
        float sc = aVelScale.w * smoothstep(0.0, 0.05, uSlamImpact) * (1.0 - smoothstep(0.72, 0.98, uSlamImpact)) * smoothstep(0.0, 0.12, uSlamFade);
        mat3 rot = eulerXYZ(aSpin * t);
        vec3 p = pos + rot * (position * sc);
        vLocalN = normalize(normal);
        vNormal = normalize(normalMatrix * (rot * normal));
        vHot = 1.0 - smoothstep(0.06, 0.72, uSlamImpact);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uArmorColor, uInkColor, uGoldColor, uOuterColor, uMidColor;
      uniform float uSlamFade, uLinearOutput;
      varying vec3 vNormal;
      varying vec3 vLocalN;
      varying float vHot;
      ${GLSL_OUTPUT_SPACE}
      void main() {
        if (uSlamFade < 0.01) discard;
        vec3 n = normalize(vNormal);
        float ndl = max(0.0, dot(n, normalize(vec3(0.45, 0.82, 0.36))));
        float rim = pow(max(0.0, 1.0 - abs(n.z)), 2.0);
        // Faceted dark volcanic obsidian-slate shards with cool steel-blue sunlit bevels & crisp glowing fracture rim (readable against dark stone!)
        float ndf = max(0.0, dot(n, normalize(vec3(-0.62, 0.35, -0.58))));
        vec3 rock = mix(uInkColor * 1.05, uArmorColor * vec3(1.52, 1.66, 2.02), smoothstep(0.06, 0.76, ndl));
        rock += vec3(0.22, 0.28, 0.44) * ndf * 0.55;
        float seamMask = smoothstep(0.46, 0.90, -vLocalN.y) * vHot;
        vec3 molten = mix(uOuterColor * 1.08, mix(uMidColor, uGoldColor, 0.44) * 1.30, seamMask);
        vec3 col = mix(rock, molten, seamMask * 0.56);
        col += vec3(0.44, 0.54, 0.78) * (pow(ndl, 10.0) * 0.45 + rim * smoothstep(0.0, 0.75, n.y) * 0.42);
        col += uOuterColor * rim * smoothstep(0.15, -0.65, n.y) * vHot * 0.42;
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), 1.0);
      }
    `,
			transparent: false,
			depthWrite: true,
			side: THREE.FrontSide
		}));
		const slamDebrisMesh = trackInst(new THREE.Mesh(slamDebrisGeo, slamDebrisMat));
		slamDebrisMesh.name = "ClawSlamDebris";
		slamDebrisMesh.frustumCulled = false;
		slamDebrisMesh.userData.objectEffect = true;
		slamDebrisMesh.renderOrder = 3;
		clawSlamImpactGroup.add(slamDebrisMesh);
		const deathImpactGroup = new THREE.Group();
		deathImpactGroup.name = "DeathGroundImpactVFX";
		deathImpactGroup.position.set(0, DT_GROUND_Y, .2);
		deathImpactGroup.visible = false;
		root.add(deathImpactGroup);
		const deathCraterMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uVfxTime: sharedUniforms.uVfxTime,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uCoreColor: sharedUniforms.uCoreColor,
				uMidColor: sharedUniforms.uMidColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uInkColor: sharedUniforms.uInkColor,
				uDeathImpact: sharedUniforms.uDeathImpact,
				uDeathCool: sharedUniforms.uDeathCool,
				uDeathFade: sharedUniforms.uDeathFade,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
			fragmentShader: `
      uniform float uVfxTime, uDeathImpact, uDeathCool, uDeathFade, uLinearOutput;
      uniform vec3 uCoreColor, uMidColor, uOuterColor, uInkColor;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float warp = fbm(p * 3.8 + vec2(1.4, -2.1));
        float radialSpokes = abs(sin(ang * 5.0 + warp * 3.6)) * abs(sin(ang * 3.0 - warp * 2.4 + 0.9));
        float crackLine = 1.0 - smoothstep(0.015, 0.145, radialSpokes);
        float impactReach = smoothstep(0.0, 0.25, uDeathImpact);
        float maxRad = mix(0.28, 0.94, impactReach);
        float radMask = smoothstep(maxRad, maxRad * 0.22, r);
        float scorch = smoothstep(maxRad * 1.05, 0.12, r) * (0.62 + 0.38 * warp);
        float lavaMask = clamp((crackLine * 0.95 + exp(-r * r * 6.5) * 0.72) * radMask, 0.0, 1.0);
        float cool = clamp(uDeathCool, 0.0, 1.0);
        float heat = mix(1.48, 0.32, cool) * (0.90 + 0.12 * sin(uVfxTime * 3.5 + warp * 6.0));
        float cooledLava = smoothstep(mix(0.10, 0.42, cool), mix(0.56, 0.86, cool), lavaMask);
        vec3 scorchCol = mix(uInkColor * 0.85, vec3(0.10, 0.08, 0.13), 0.55);
        vec3 cooledChar = mix(scorchCol, uOuterColor * 0.52, 0.48);
        vec3 lavaCol = mix(cooledChar, uOuterColor * 1.08, smoothstep(0.15, 0.58, lavaMask * heat));
        lavaCol = mix(lavaCol, uMidColor * 1.28, smoothstep(0.42, 0.82, lavaMask * heat));
        lavaCol = mix(lavaCol, uCoreColor * 1.55, smoothstep(0.70, 1.08, lavaMask * heat) * (1.0 - cool * 0.72));
        vec3 col = mix(scorchCol, lavaCol, cooledLava);
        float alpha = clamp(scorch * 0.76 + cooledLava * 0.90, 0.0, 0.94) * smoothstep(1.0, 0.82, r) * smoothstep(0.01, 0.12, uDeathImpact) * clamp(uDeathFade, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), alpha);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const deathCraterGeo = trackGeo(createOctagonalDiscGeo(15.2, true));
		const deathCraterMesh = new THREE.Mesh(deathCraterGeo, deathCraterMat);
		deathCraterMesh.position.y = .02;
		deathCraterMesh.userData.objectEffect = true;
		deathCraterMesh.renderOrder = 2;
		deathImpactGroup.add(deathCraterMesh);
		const DEBRIS_COUNT = 38;
		const debrisBase = new THREE.DodecahedronGeometry(.26, 0);
		debrisBase.scale(.84, 1.3, .7);
		const debrisGeo = trackGeo(new THREE.InstancedBufferGeometry());
		debrisGeo.index = debrisBase.index;
		debrisGeo.attributes.position = debrisBase.attributes.position;
		debrisGeo.attributes.normal = debrisBase.attributes.normal;
		debrisBase.dispose();
		const dOrigin = /* @__PURE__ */ new Float32Array(76);
		const dVel = /* @__PURE__ */ new Float32Array(152);
		const dSpin = /* @__PURE__ */ new Float32Array(114);
		for (let i = 0; i < DEBRIS_COUNT; i++) {
			const a = i / DEBRIS_COUNT * Math.PI * 2 + seededRand(i * 4.1) * .35;
			const r0 = 1.65 + seededRand(i * 6.3 + 2) * 1.45;
			const spd = 2.4 + seededRand(i * 8.3) * 4.2;
			dOrigin[i * 2 + 0] = Math.cos(a) * r0;
			dOrigin[i * 2 + 1] = Math.sin(a) * r0;
			dVel[i * 4 + 0] = Math.cos(a) * spd;
			dVel[i * 4 + 1] = 3.2 + seededRand(i * 12.7) * 4.4;
			dVel[i * 4 + 2] = Math.sin(a) * spd;
			dVel[i * 4 + 3] = .55 + seededRand(i * 16.9) * .9;
			dSpin[i * 3 + 0] = (seededRand(i * 19.1) - .5) * 8;
			dSpin[i * 3 + 1] = (seededRand(i * 23.3) - .5) * 8;
			dSpin[i * 3 + 2] = (seededRand(i * 29.7) - .5) * 8;
		}
		debrisGeo.setAttribute("aOriginXZ", new THREE.InstancedBufferAttribute(dOrigin, 2));
		debrisGeo.setAttribute("aVelScale", new THREE.InstancedBufferAttribute(dVel, 4));
		debrisGeo.setAttribute("aSpin", new THREE.InstancedBufferAttribute(dSpin, 3));
		debrisGeo.instanceCount = DEBRIS_COUNT;
		const debrisMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uDeathImpact: sharedUniforms.uDeathImpact,
				uDeathCool: sharedUniforms.uDeathCool,
				uDeathFade: sharedUniforms.uDeathFade,
				uArmorColor: sharedUniforms.uArmorColor,
				uInkColor: sharedUniforms.uInkColor,
				uGoldColor: sharedUniforms.uGoldColor,
				uOuterColor: sharedUniforms.uOuterColor,
				uMidColor: sharedUniforms.uMidColor,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec2 aOriginXZ;
      attribute vec4 aVelScale;
      attribute vec3 aSpin;
      uniform float uDeathImpact, uDeathFade;
      varying vec3 vNormal;
      varying vec3 vLocalN;
      varying float vHot;
      ${GLSL_EULER_ROT}
      void main() {
        float t = clamp(uDeathImpact * 1.4, 0.0, 1.4);
        vec3 pos = vec3(aOriginXZ.x + aVelScale.x * t, max(0.10, aVelScale.y * t - 5.8 * t * t), aOriginXZ.y + aVelScale.z * t);
        float sc = aVelScale.w * smoothstep(0.0, 0.05, uDeathImpact) * (1.0 - smoothstep(0.75, 1.0, uDeathImpact)) * smoothstep(0.0, 0.10, uDeathFade);
        mat3 rot = eulerXYZ(aSpin * t);
        vec3 p = pos + rot * (position * sc);
        vLocalN = normalize(normal);
        vNormal = normalize(normalMatrix * (rot * normal));
        vHot = 1.0 - smoothstep(0.08, 0.72, uDeathImpact);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 uArmorColor, uInkColor, uGoldColor, uOuterColor, uMidColor;
      uniform float uDeathCool, uDeathFade, uLinearOutput;
      varying vec3 vNormal;
      varying vec3 vLocalN;
      varying float vHot;
      ${GLSL_OUTPUT_SPACE}
      void main() {
        if (uDeathFade < 0.01) discard;
        vec3 n = normalize(vNormal);
        float ndl = max(0.0, dot(n, normalize(vec3(0.45, 0.82, 0.36))));
        float rim = pow(max(0.0, 1.0 - abs(n.z)), 2.0);
        // Faceted dark volcanic obsidian-slate shards matching ClawSlamDebris (crisp cool steel bevels + cooling lava edge!)
        float ndf = max(0.0, dot(n, normalize(vec3(-0.62, 0.35, -0.58))));
        vec3 rock = mix(uInkColor * 1.05, uArmorColor * vec3(1.48, 1.62, 1.98), smoothstep(0.06, 0.76, ndl));
        rock += vec3(0.20, 0.26, 0.42) * ndf * 0.50;
        float seamMask = smoothstep(0.48, 0.90, -vLocalN.y) * vHot * (1.0 - uDeathCool * 0.80);
        vec3 molten = mix(uOuterColor * 1.04, mix(uMidColor, uGoldColor, 0.38) * 1.22, seamMask);
        vec3 col = mix(rock, molten, seamMask * 0.50);
        col += vec3(0.42, 0.52, 0.76) * (pow(ndl, 10.0) * 0.40 + rim * smoothstep(0.0, 0.75, n.y) * 0.38);
        col += uOuterColor * rim * smoothstep(0.15, -0.65, n.y) * vHot * (1.0 - uDeathCool * 0.75) * 0.36;
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), 1.0);
      }
    `,
			transparent: false,
			depthWrite: true,
			side: THREE.FrontSide
		}));
		const debrisMesh = trackInst(new THREE.Mesh(debrisGeo, debrisMat));
		debrisMesh.name = "DeathCraterDebris";
		debrisMesh.frustumCulled = false;
		debrisMesh.userData.objectEffect = true;
		debrisMesh.renderOrder = 3;
		deathImpactGroup.add(debrisMesh);
		const roarGroundGroup = new THREE.Group();
		roarGroundGroup.name = "GroundRoarArenaVFX";
		roarGroundGroup.position.set(0, DT_GROUND_Y, 0);
		roarGroundGroup.visible = false;
		root.add(roarGroundGroup);
		const roarMouthGroup = new THREE.Group();
		roarMouthGroup.name = "GroundRoarMouthVFX";
		roarMouthGroup.position.set(0, -.2, 1.96);
		roarMouthGroup.visible = false;
		headGroup.add(roarMouthGroup);
		const INHALE_LINE_COUNT = 104;
		const rayQuadBase = new THREE.PlaneGeometry(1, 1);
		const inhaleLineGeo = trackGeo(new THREE.InstancedBufferGeometry());
		inhaleLineGeo.index = rayQuadBase.index;
		inhaleLineGeo.attributes.position = rayQuadBase.attributes.position;
		inhaleLineGeo.attributes.uv = rayQuadBase.attributes.uv;
		const inhDir = /* @__PURE__ */ new Float32Array(312);
		const inhMeta = /* @__PURE__ */ new Float32Array(416);
		const goldenAng = Math.PI * (3 - Math.sqrt(5));
		for (let i = 0; i < INHALE_LINE_COUNT; i++) {
			const y = 1 - 2 * (i + .5) / INHALE_LINE_COUNT;
			const rr = Math.sqrt(Math.max(0, 1 - y * y));
			const th = goldenAng * i;
			inhDir[i * 3 + 0] = Math.cos(th) * rr;
			inhDir[i * 3 + 1] = y;
			inhDir[i * 3 + 2] = Math.sin(th) * rr;
			inhMeta[i * 4 + 0] = seededRand(i * 5.7 + 1);
			inhMeta[i * 4 + 1] = .045 + seededRand(i * 9.1) * .055;
			inhMeta[i * 4 + 2] = 2.6 + seededRand(i * 13.3) * 3.8;
			inhMeta[i * 4 + 3] = i % 3 === 0 ? 0 : 1;
		}
		inhaleLineGeo.setAttribute("aRayDir", new THREE.InstancedBufferAttribute(inhDir, 3));
		inhaleLineGeo.setAttribute("aRayMeta", new THREE.InstancedBufferAttribute(inhMeta, 4));
		inhaleLineGeo.instanceCount = INHALE_LINE_COUNT;
		const roarInhaleMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uRoarTime: sharedUniforms.uRoarTime,
				uRoarCharge: sharedUniforms.uRoarCharge,
				uRoarOrigin: sharedUniforms.uRoarOrigin,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec3 aRayDir;
      attribute vec4 aRayMeta;
      uniform float uRoarTime, uRoarCharge;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vKind;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vKind = aRayMeta.w;
        float ph = fract(aRayMeta.x + uRoarTime * 2.4);
        float distFront = mix(11.5, 0.35, ph);
        float distAlong = distFront + (uv.x - 0.5) * aRayMeta.z;
        vec3 pW = uRoarOrigin + aRayDir * max(0.15, distAlong);
        vec3 dirV = normalize((modelViewMatrix * vec4(aRayDir, 0.0)).xyz);
        vec4 mvP = modelViewMatrix * vec4(pW, 1.0);
        vec3 sideV = normalize(cross(dirV, normalize(-mvP.xyz)));
        mvP.xyz += sideV * (position.y * aRayMeta.y * (0.65 + 0.65 * ph));
        vAlpha = smoothstep(0.0, 0.18, ph) * (1.0 - smoothstep(0.80, 1.0, ph)) * uRoarCharge;
        gl_Position = projectionMatrix * mvP;
      }
    `,
			fragmentShader: `
      uniform float uLinearOutput;
      varying vec2 vUv;
      varying float vKind;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float w = (1.0 - abs(vUv.y - 0.5) * 2.0) * sin(vUv.x * 3.14159265);
        float m = smoothstep(0.12, 0.72, w);
        if (m < 0.03) discard;
        vec3 col = vKind > 0.5 ? vec3(0.96, 0.97, 1.0) : vec3(0.05, 0.05, 0.08);
        gl_FragColor = vec4(mix(col, pow(col, vec3(2.2)), uLinearOutput), m * vAlpha * 0.78);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarInhaleLinesMesh = trackInst(new THREE.Mesh(inhaleLineGeo, roarInhaleMat));
		roarInhaleLinesMesh.name = "RoarInhaleRadialLines";
		roarInhaleLinesMesh.frustumCulled = false;
		roarInhaleLinesMesh.userData.objectEffect = true;
		roarInhaleLinesMesh.renderOrder = 4;
		roarGroundGroup.add(roarInhaleLinesMesh);
		const BLAST_LINE_COUNT = 128;
		const blastLineGeo = trackGeo(new THREE.InstancedBufferGeometry());
		blastLineGeo.index = rayQuadBase.index;
		blastLineGeo.attributes.position = rayQuadBase.attributes.position;
		blastLineGeo.attributes.uv = rayQuadBase.attributes.uv;
		rayQuadBase.dispose();
		const blDir = /* @__PURE__ */ new Float32Array(384);
		const blMeta = /* @__PURE__ */ new Float32Array(512);
		for (let i = 0; i < BLAST_LINE_COUNT; i++) {
			const y = 1 - 2 * (i + .5) / BLAST_LINE_COUNT;
			const rr = Math.sqrt(Math.max(0, 1 - y * y));
			const th = goldenAng * i + .7;
			blDir[i * 3 + 0] = Math.cos(th) * rr;
			blDir[i * 3 + 1] = y;
			blDir[i * 3 + 2] = Math.sin(th) * rr;
			blMeta[i * 4 + 0] = seededRand(i * 7.3 + 2);
			blMeta[i * 4 + 1] = .055 + seededRand(i * 11.7) * .085;
			blMeta[i * 4 + 2] = 3.2 + seededRand(i * 15.1) * 5.2;
			blMeta[i * 4 + 3] = i % 3 === 0 ? 0 : 1;
		}
		blastLineGeo.setAttribute("aRayDir", new THREE.InstancedBufferAttribute(blDir, 3));
		blastLineGeo.setAttribute("aRayMeta", new THREE.InstancedBufferAttribute(blMeta, 4));
		blastLineGeo.instanceCount = BLAST_LINE_COUNT;
		const roarBlastLinesMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uRoarTime: sharedUniforms.uRoarTime,
				uRoarBlast: sharedUniforms.uRoarBlast,
				uRoarOrigin: sharedUniforms.uRoarOrigin,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      attribute vec3 aRayDir;
      attribute vec4 aRayMeta;
      uniform float uRoarTime, uRoarBlast;
      uniform vec3 uRoarOrigin;
      varying vec2 vUv;
      varying float vKind;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vKind = aRayMeta.w;
        float ph = fract(aRayMeta.x + uRoarTime * 2.8);
        float distFront = mix(0.65, 16.5, ph);
        float distAlong = distFront + (uv.x - 0.5) * aRayMeta.z;
        vec3 pW = uRoarOrigin + aRayDir * max(0.25, distAlong);
        vec3 dirV = normalize((modelViewMatrix * vec4(aRayDir, 0.0)).xyz);
        vec4 mvP = modelViewMatrix * vec4(pW, 1.0);
        vec3 sideV = normalize(cross(dirV, normalize(-mvP.xyz)));
        mvP.xyz += sideV * (position.y * aRayMeta.y * (0.85 + 0.55 * ph));
        vAlpha = smoothstep(0.0, 0.14, ph) * (1.0 - smoothstep(0.72, 1.0, ph)) * uRoarBlast;
        gl_Position = projectionMatrix * mvP;
      }
    `,
			fragmentShader: `
      uniform float uLinearOutput;
      varying vec2 vUv;
      varying float vKind;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        float w = (1.0 - abs(vUv.y - 0.5) * 2.0) * sin(vUv.x * 3.14159265);
        float m = smoothstep(0.10, 0.72, w);
        if (m < 0.03) discard;
        vec3 col = vKind > 0.5 ? vec3(0.96, 0.98, 1.0) : vec3(0.04, 0.04, 0.07);
        gl_FragColor = vec4(mix(col, pow(col, vec3(2.2)), uLinearOutput), m * vAlpha * 0.84);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarBlastLinesMesh = trackInst(new THREE.Mesh(blastLineGeo, roarBlastLinesMat));
		roarBlastLinesMesh.name = "RoarBlastSonicLines";
		roarBlastLinesMesh.frustumCulled = false;
		roarBlastLinesMesh.userData.objectEffect = true;
		roarBlastLinesMesh.renderOrder = 4;
		roarGroundGroup.add(roarBlastLinesMesh);
		const sonicDomeGeo = trackGeo(new THREE.SphereGeometry(1, 28, 18));
		const sonicDomeMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uRoarTime: sharedUniforms.uRoarTime,
				uRoarBlast: sharedUniforms.uRoarBlast,
				uRoarOrigin: sharedUniforms.uRoarOrigin,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      uniform float uRoarTime;
      uniform vec3 uRoarOrigin;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vWave;
      void main() {
        float w = fract(uRoarTime * 1.45);
        vWave = w;
        float r = mix(1.1, 14.8, pow(w, 0.78));
        vec3 pW = uRoarOrigin + position * r;
        vec4 mv = modelViewMatrix * vec4(pW, 1.0);
        vViewPos = -mv.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
			fragmentShader: `
      uniform float uRoarBlast, uLinearOutput;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vWave;
      void main() {
        float env = smoothstep(0.0, 0.12, vWave) * (1.0 - smoothstep(0.65, 1.0, vWave)) * uRoarBlast;
        if (env < 0.01) discard;
        float fres = pow(max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPos)))), 2.8);
        float rimBand = smoothstep(0.28, 0.88, fres);
        vec3 col = mix(vec3(0.08, 0.09, 0.12), vec3(0.96, 0.98, 1.0), smoothstep(0.45, 0.90, fres));
        gl_FragColor = vec4(mix(col, pow(col, vec3(2.2)), uLinearOutput), rimBand * env * 0.56);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarSonicDomeMesh = new THREE.Mesh(sonicDomeGeo, sonicDomeMat);
		roarSonicDomeMesh.name = "RoarSonicPressureDome";
		roarSonicDomeMesh.frustumCulled = false;
		roarSonicDomeMesh.userData.objectEffect = true;
		roarSonicDomeMesh.renderOrder = 4;
		roarGroundGroup.add(roarSonicDomeMesh);
		const roarGroundRingGeo = trackGeo(createOctagonalDiscGeo(24, true));
		const roarGroundRingMat = trackMat(new THREE.ShaderMaterial({
			uniforms: {
				uRoarTime: sharedUniforms.uRoarTime,
				uRoarBlast: sharedUniforms.uRoarBlast,
				uNoiseTex: sharedUniforms.uNoiseTex,
				uLinearOutput: sharedUniforms.uLinearOutput
			},
			vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
			fragmentShader: `
      uniform float uRoarTime, uRoarBlast, uLinearOutput;
      varying vec2 vUv;
      ${GLSL_NOISE}
      void main() {
        if (uRoarBlast < 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        // Keep central zone under all 4 locked paws crystal-clear transparent (ZERO white starburst doily!)
        if (r > 1.0 || r < 0.28) discard;
        float ang = atan(p.y, p.x);
        float w1 = fract(uRoarTime * 1.45);
        float w2 = fract(uRoarTime * 1.45 + 0.5);
        float n = fbm(vec2(ang * 4.0, r * 5.0 - uRoarTime * 3.5));
        float innerClear = smoothstep(0.28, 0.40, r);
        float rad1 = mix(0.32, 0.96, w1);
        float rad2 = mix(0.32, 0.96, w2);
        // Razor-thin concentric shockwave bands with paired dark-ink trailing shear
        float r1 = exp(-pow((r - rad1) * 34.0, 2.0)) * (1.0 - w1 * 0.88);
        float r2 = exp(-pow((r - rad2) * 34.0, 2.0)) * (1.0 - w2 * 0.88);
        float inkTrail = (exp(-pow((r - (rad1 - 0.032)) * 28.0, 2.0)) * (1.0 - w1)
                        + exp(-pow((r - (rad2 - 0.032)) * 28.0, 2.0)) * (1.0 - w2)) * 0.72;
        float gustNeedles = smoothstep(0.84, 0.98, abs(sin(ang * 28.0 + n * 2.2))) * smoothstep(0.36, 0.55, r) * smoothstep(0.98, 0.55, r) * 0.34;
        float rings = (r1 + r2) * (0.72 + 0.48 * n);
        float m = clamp(rings + inkTrail + gustNeedles, 0.0, 1.0) * innerClear * uRoarBlast;
        if (m < 0.02) discard;
        float whiteMask = smoothstep(0.18, 0.72, rings + gustNeedles * 0.8 - inkTrail * 0.45);
        vec3 col = mix(vec3(0.04, 0.05, 0.08), vec3(0.95, 0.97, 1.0), whiteMask);
        gl_FragColor = vec4(toOutputSpace(col, uLinearOutput), m * 0.62);
      }
    `,
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide
		}));
		const roarGroundRingMesh = new THREE.Mesh(roarGroundRingGeo, roarGroundRingMat);
		roarGroundRingMesh.name = "RoarGroundSonicRings";
		roarGroundRingMesh.position.y = .03;
		roarGroundRingMesh.userData.objectEffect = true;
		roarGroundRingMesh.renderOrder = 3;
		roarGroundGroup.add(roarGroundRingMesh);
		const ANIM_CLIPS = {
			hover_idle: {
				name: "hover_idle",
				duration: 2.4,
				loop: true
			},
			land: {
				name: "land",
				duration: 2.1,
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
			ground_claw_slam: {
				name: "ground_claw_slam",
				duration: 3.8,
				loop: false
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
				duration: 5.5,
				loop: false
			},
			takeoff: {
				name: "takeoff",
				duration: 2.2,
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
				duration: 4.7,
				loop: false
			},
			demo_sequence: {
				name: "demo_sequence",
				duration: 45.3,
				loop: true
			}
		};
		const ANIM_EVENTS = {
			land: [{
				time: .72,
				name: "land_touchdown_rear"
			}, {
				time: .86,
				name: "land_touchdown_front"
			}],
			ground_roar: [
				{
					time: .12,
					name: "roar_charge_start"
				},
				{
					time: .94,
					name: "roar_blast_start"
				},
				{
					time: 3.05,
					name: "roar_end"
				}
			],
			ground_walk: [
				{
					time: .04,
					name: "step_front_left"
				},
				{
					time: .64,
					name: "step_hind_right"
				},
				{
					time: 1.24,
					name: "step_front_right"
				},
				{
					time: 1.84,
					name: "step_hind_left"
				}
			],
			ground_claw_slam: [
				{
					time: .18,
					name: "claw_slam_charge"
				},
				{
					time: 1.76,
					name: "claw_slam_impact"
				},
				{
					time: 2.85,
					name: "claw_slam_recover"
				}
			],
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
					time: 1.55,
					name: "death_last_roar"
				},
				{
					time: 2.8,
					name: "death_ground_impact"
				},
				{
					time: 4.55,
					name: "death_settled"
				}
			],
			takeoff: [
				{
					time: .12,
					name: "takeoff_crouch"
				},
				{
					time: .66,
					name: "takeoff_launch"
				},
				{
					time: 1.48,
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
					time: .16,
					name: "death_roar"
				},
				{
					time: 2.08,
					name: "death_ground_impact"
				},
				{
					time: 3.7,
					name: "death_settled"
				}
			]
		};
		let currentAnimation = "hover_idle";
		const eventListeners = /* @__PURE__ */ new Set();
		const firedEvents = /* @__PURE__ */ new Set();
		let lastEventTime = -1;
		const TAU = Math.PI * 2;
		const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
		const lerp = THREE.MathUtils.lerp;
		const smoothstep01 = (t) => {
			const x = clamp(t, 0, 1);
			return x * x * (3 - 2 * x);
		};
		const smootherstep01 = (t) => {
			const x = clamp(t, 0, 1);
			return x * x * x * (x * (x * 6 - 15) + 10);
		};
		const bellC1 = (t) => t <= 0 || t >= 1 ? 0 : .5 - .5 * Math.cos(t * TAU);
		const fastArc = (t) => {
			if (t <= 0 || t >= 1) return 0;
			const a = 1 - t;
			return 6.75 * t * a * a;
		};
		const hermitePhase = (u, s0, s1) => {
			const x = clamp(u, 0, 1);
			return ((s0 + s1 - 2) * x + (3 - 2 * s0 - s1)) * x * x + s0 * x;
		};
		const accelSlam = (u, a, b, p = 2.15, x0 = .85) => {
			const x = clamp((u - a) / (b - a), 0, 1);
			const d = 1 - x0;
			const x0pm1 = Math.pow(x0, p - 1);
			const A = 1 / (x0 * x0pm1 + .5 * p * x0pm1 * d);
			const B = A * p * x0pm1 / (2 * d);
			return x <= x0 ? A * Math.pow(x, p) : 1 - B * (1 - x) * (1 - x);
		};
		const impactBounce = (t, hitT, freq = 18, decay = 6.5, riseW = .05) => {
			if (t <= hitT) return 0;
			const dt = t - hitT;
			return smoothstep01(dt / riseW) * Math.sin(dt * freq) * Math.exp(-dt * decay);
		};
		const lerpPhase01 = (a, b, t) => {
			return ((a + (((b - a + .5) % 1 + 1) % 1 - .5) * t) % 1 + 1) % 1;
		};
		const _ikTorsoEul = new THREE.Euler(0, 0, 0, "XYZ");
		const _ikTorsoMat = new THREE.Matrix4();
		const _ikTorsoInv = new THREE.Matrix4();
		const _ikTargetLocal = new THREE.Vector3();
		const _ikDVec = new THREE.Vector3();
		const _ikUDown = new THREE.Vector3();
		const _ikPoleLocal = new THREE.Vector3();
		const _ikYAxis = new THREE.Vector3();
		const _ikXAxis = new THREE.Vector3();
		const _ikZAxis = new THREE.Vector3();
		const _ikAlignMat = new THREE.Matrix4();
		const _ikRxMat = new THREE.Matrix4();
		const _ikUpperMat = new THREE.Matrix4();
		const _ikLowerRx = new THREE.Matrix4();
		const _ikShinRoot = new THREE.Matrix4();
		const _ikShinInv = new THREE.Matrix4();
		const _ikFootRoot = new THREE.Matrix4();
		const _ikFootLocal = new THREE.Matrix4();
		const _ikFootEul = new THREE.Euler(0, 0, 0, "YXZ");
		const _ikTmpEul = new THREE.Euler(0, 0, 0, "XYZ");
		const makeIkOut = () => ({
			ux: 0,
			uy: 0,
			uz: 0,
			lx: 0,
			fx: 0,
			fy: 0,
			fz: 0
		});
		const _ikFL = makeIkOut();
		const _ikFR = makeIkOut();
		const _ikHL = makeIkOut();
		const _ikHR = makeIkOut();
		function solveLegIK3D(isFront, side, bodyX, bodyY, bodyZ, torsoPitch, torsoYaw, torsoRoll, ankleX, ankleY, ankleZ, rootFootPitch, rootFootYaw, outIk) {
			const hipX = side * (isFront ? FORE_HIP_X : HIND_HIP_X);
			const hipY = isFront ? FORE_HIP_Y : HIND_HIP_Y;
			const hipZ = isFront ? FORE_HIP_Z : HIND_HIP_Z;
			const jDY = isFront ? FORE_ELBOW_DY : HIND_KNEE_DY;
			const jDZ = isFront ? FORE_ELBOW_DZ : HIND_KNEE_DZ;
			const aDY = isFront ? FORE_ANKLE_DY : HIND_ANKLE_DY;
			const aDZ = isFront ? FORE_ANKLE_DZ : HIND_ANKLE_DZ;
			const L1 = isFront ? FORE_L1 : HIND_L1;
			const L2 = isFront ? FORE_L2 : HIND_L2;
			const t1_0 = isFront ? FORE_THETA1_0 : HIND_THETA1_0;
			const t2_0 = isFront ? FORE_THETA2_0 : HIND_THETA2_0;
			const kneeSign = isFront ? -1 : 1;
			_ikTorsoEul.set(torsoPitch, torsoYaw, torsoRoll, "XYZ");
			_ikTorsoMat.makeRotationFromEuler(_ikTorsoEul);
			_ikTorsoInv.copy(_ikTorsoMat).transpose();
			const pParentY = bodyY + TORSO_Y_OFFSET;
			_ikTargetLocal.set(ankleX - bodyX, ankleY - pParentY, ankleZ - bodyZ).applyMatrix4(_ikTorsoInv);
			_ikDVec.set(_ikTargetLocal.x - hipX, _ikTargetLocal.y - hipY, _ikTargetLocal.z - hipZ);
			const rawD = Math.max(1e-5, _ikDVec.length());
			const minReach = Math.abs(L1 - L2) + .04 * (L1 + L2);
			const maxReach = (L1 + L2) * .975;
			const d = clamp(rawD, minReach, maxReach);
			_ikUDown.copy(_ikDVec).multiplyScalar(1 / rawD);
			const cosGamma = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
			const lowerX = kneeSign * Math.acos(cosGamma) - (t1_0 - t2_0);
			const cs = Math.cos(lowerX), sn = Math.sin(lowerX);
			const pRestY = jDY + (aDY * cs - aDZ * sn);
			const pRestZ = jDZ + (aDY * sn + aDZ * cs);
			const aRest = Math.atan2(pRestZ, -pRestY);
			_ikPoleLocal.set(Math.sin(rootFootYaw), 0, Math.cos(rootFootYaw)).applyMatrix4(_ikTorsoInv);
			_ikYAxis.copy(_ikUDown).negate();
			_ikXAxis.crossVectors(_ikYAxis, _ikPoleLocal);
			if (_ikXAxis.lengthSq() < 1e-8) {
				if (Math.abs(_ikYAxis.x) < .9) _ikXAxis.set(1, 0, 0);
				else _ikXAxis.set(0, 0, 1);
				_ikXAxis.crossVectors(_ikYAxis, _ikXAxis);
			}
			_ikXAxis.normalize();
			_ikZAxis.crossVectors(_ikXAxis, _ikYAxis).normalize();
			_ikXAxis.crossVectors(_ikYAxis, _ikZAxis).normalize();
			_ikAlignMat.makeBasis(_ikXAxis, _ikYAxis, _ikZAxis);
			_ikRxMat.makeRotationX(aRest);
			_ikUpperMat.multiplyMatrices(_ikAlignMat, _ikRxMat);
			_ikTmpEul.setFromRotationMatrix(_ikUpperMat, "XYZ");
			outIk.ux = _ikTmpEul.x;
			outIk.uy = _ikTmpEul.y;
			outIk.uz = _ikTmpEul.z;
			outIk.lx = lowerX;
			_ikLowerRx.makeRotationX(lowerX);
			_ikShinRoot.multiplyMatrices(_ikTorsoMat, _ikUpperMat).multiply(_ikLowerRx);
			_ikShinInv.copy(_ikShinRoot).transpose();
			_ikFootEul.set(rootFootPitch, rootFootYaw, 0, "YXZ");
			_ikFootRoot.makeRotationFromEuler(_ikFootEul);
			_ikFootLocal.multiplyMatrices(_ikShinInv, _ikFootRoot);
			_ikTmpEul.setFromRotationMatrix(_ikFootLocal, "XYZ");
			outIk.fx = _ikTmpEul.x;
			outIk.fy = _ikTmpEul.y;
			outIk.fz = _ikTmpEul.z;
			return outIk;
		}
		const WALK_FLOOR_ANKLE_Y = -3.945;
		const GROUND_STAND_BODY_Y = -3.44;
		const WALK_STANCE_FRAC = .75;
		const WALK_SWING_LIFT_H = .56;
		const WALK_STRIDE_AMP = .54;
		const FORE_STANCE_X = 1.34;
		const FORE_STANCE_Z = 1.86;
		const HIND_STANCE_X = 1.22;
		const HIND_STANCE_Z = -1.92;
		function evalTreadmillFoot(phase01, isFront, side, outFoot) {
			const p = (phase01 % 1 + 1) % 1;
			const centerZ = isFront ? FORE_STANCE_Z : HIND_STANCE_Z;
			const zFront = centerZ + WALK_STRIDE_AMP;
			const zBack = centerZ - WALK_STRIDE_AMP;
			const delta = zFront - zBack;
			let z = 0, liftY = 0, footPitch = 0;
			if (p <= WALK_STANCE_FRAC) z = zFront - delta * (p / WALK_STANCE_FRAC);
			else {
				const swFrac = .25;
				const u = (p - WALK_STANCE_FRAC) / swFrac;
				const m0 = -delta * (swFrac / WALK_STANCE_FRAC);
				const h01 = u * u * u * (10 + u * (-15 + 6 * u));
				z = zBack + m0 * u + (delta - m0) * h01;
				const s = Math.sin(Math.PI * u);
				liftY = WALK_SWING_LIFT_H * s * s * s * (1 + .14 * (1 - 2 * u));
				footPitch = s * s * (.2 * Math.sin(TAU * u) + .04);
			}
			const soleComp = Math.max(0, Math.sqrt(footPitch * footPitch + 4e-4) - .02) * .24;
			outFoot.x = side * (isFront ? FORE_STANCE_X : HIND_STANCE_X);
			outFoot.y = WALK_FLOOR_ANKLE_Y + liftY + soleComp;
			outFoot.z = z;
			outFoot.pitch = footPitch;
			outFoot.yaw = side * (isFront ? .06 : .08);
			return outFoot;
		}
		const _tfFL = {
			x: 0,
			y: 0,
			z: 0,
			pitch: 0,
			yaw: 0
		};
		const _tfFR = {
			x: 0,
			y: 0,
			z: 0,
			pitch: 0,
			yaw: 0
		};
		const _tfHL = {
			x: 0,
			y: 0,
			z: 0,
			pitch: 0,
			yaw: 0
		};
		const _tfHR = {
			x: 0,
			y: 0,
			z: 0,
			pitch: 0,
			yaw: 0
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
				headPitch: .14,
				headYaw: 0,
				headRoll: 0,
				jawAngle: .34,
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
				flUX: 0,
				flUY: 0,
				flUZ: 0,
				flLX: 0,
				flFX: 0,
				flFY: 0,
				flFZ: 0,
				flFlat: 0,
				frUX: 0,
				frUY: 0,
				frUZ: 0,
				frLX: 0,
				frFX: 0,
				frFY: 0,
				frFZ: 0,
				frFlat: 0,
				hlUX: 0,
				hlUY: 0,
				hlUZ: 0,
				hlLX: 0,
				hlFX: 0,
				hlFY: 0,
				hlFZ: 0,
				hlFlat: 0,
				hrUX: 0,
				hrUY: 0,
				hrUZ: 0,
				hrLX: 0,
				hrFX: 0,
				hrFY: 0,
				hrFZ: 0,
				hrFlat: 0,
				tailPitchBase: 0,
				tailPitchCos: .14,
				tailPitchSin: 0,
				tailYawCos: .2,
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
				haloEnergy: 1,
				haloPulse: 0,
				haloSpinSpeed: 1,
				haloTiltX: -.08,
				haloBobY: 0,
				haloDissolve: 0,
				crestFlare: 0,
				slamImpact: 0,
				slamFade: 0,
				particleSlip: 0,
				emberScale: 1
			};
		}
		const _poseA = makePoseBuf();
		const _poseB = makePoseBuf();
		const _poseGroundStart = makePoseBuf();
		const _poseDeathStart = makePoseBuf();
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
			const c = Math.cos(phase), s = Math.sin(phase);
			out.tailPitchBase = pitchBase;
			out.tailPitchCos = pitchAmp * c;
			out.tailPitchSin = pitchAmp * s;
			out.tailYawCos = yawAmp * c;
			out.tailYawSin = yawAmp * s;
		}
		function assignLegFromIK(out, prefix, ik, flat) {
			out[prefix + "UX"] = ik.ux;
			out[prefix + "UY"] = ik.uy;
			out[prefix + "UZ"] = ik.uz;
			out[prefix + "LX"] = ik.lx;
			out[prefix + "FX"] = ik.fx;
			out[prefix + "FY"] = ik.fy;
			out[prefix + "FZ"] = ik.fz;
			out[prefix + "Flat"] = flat;
		}
		function lerpLegFromIK(out, base, prefix, ik, flat, w) {
			out[prefix + "UX"] = lerp(base[prefix + "UX"], ik.ux, w);
			out[prefix + "UY"] = lerp(base[prefix + "UY"], ik.uy, w);
			out[prefix + "UZ"] = lerp(base[prefix + "UZ"], ik.uz, w);
			out[prefix + "LX"] = lerp(base[prefix + "LX"], ik.lx, w);
			out[prefix + "FX"] = lerp(base[prefix + "FX"], ik.fx, w);
			out[prefix + "FY"] = lerp(base[prefix + "FY"], ik.fy, w);
			out[prefix + "FZ"] = lerp(base[prefix + "FZ"], ik.fz, w);
			out[prefix + "Flat"] = lerp(base[prefix + "Flat"], flat, w);
		}
		const POSE_KEYS = Object.keys(_poseA);
		function copyPose(src, dst) {
			for (let i = 0; i < POSE_KEYS.length; i++) {
				const k = POSE_KEYS[i];
				dst[k] = src[k];
			}
			return dst;
		}
		function blendPosesInto(a, b, w, dst) {
			for (let i = 0; i < POSE_KEYS.length; i++) {
				const k = POSE_KEYS[i];
				if (k === "downwashPhase") dst[k] = lerpPhase01(a[k], b[k], w);
				else dst[k] = lerp(a[k], b[k], w);
			}
			return dst;
		}
		function poseDistance(a, b) {
			return Math.abs(a.bodyX - b.bodyX) + Math.abs(a.bodyY - b.bodyY) + Math.abs(a.bodyZ - b.bodyZ) + Math.abs(a.torsoPitch - b.torsoPitch) + Math.abs(a.torsoRoll - b.torsoRoll) + Math.abs(a.neckPitch - b.neckPitch) + Math.abs(a.headPitch - b.headPitch) + Math.abs(a.wingRootZL - b.wingRootZL) + Math.abs(a.wingRootZR - b.wingRootZR) + Math.abs(a.flUX - b.flUX) + Math.abs(a.hlUX - b.hlUX) + Math.abs(a.groundStandLock - b.groundStandLock) * 2 + Math.abs(a.deathGroundLock - b.deathGroundLock) * 2;
		}
		function sampleHoverIdle(pNorm, out) {
			const ph = pNorm * TAU;
			const wAmp = params.wingAmplitude;
			const flap = Math.sin(ph);
			const flapLag = Math.sin(ph - .85);
			const bodyLift = Math.sin(ph - 1.15);
			out.bodyX = Math.sin(ph) * .04;
			out.bodyY = bodyLift * .34;
			out.bodyZ = Math.cos(ph) * .08;
			out.torsoPitch = -.14 + Math.cos(ph - .5) * .07;
			out.torsoYaw = Math.sin(ph) * .04;
			out.torsoRoll = Math.sin(ph) * .03;
			out.neckPitch = .04 - Math.cos(ph - .6) * .08;
			out.neckYaw = Math.sin(ph) * .06;
			out.neckRoll = 0;
			out.headPitch = .18 + Math.cos(ph - .8) * .06;
			out.headYaw = Math.sin(ph) * .05;
			out.headRoll = 0;
			out.jawAngle = .34 + .08 * Math.sin(ph - .4);
			const wZ = (.14 + flap * .52) * wAmp;
			const wY = .22 - flap * .14;
			const wX = -.14 - flap * .08;
			const oZ = (.04 + flapLag * .46) * wAmp;
			out.wingRootZL = wZ;
			out.wingRootZR = wZ;
			out.wingRootYL = wY;
			out.wingRootYR = wY;
			out.wingRootXL = wX;
			out.wingRootXR = wX;
			out.outerZL = oZ;
			out.outerZR = oZ;
			out.outerYL = .08;
			out.outerYR = .08;
			out.outerXL = .02;
			out.outerXR = .02;
			const fSwing = Math.sin(ph - .8) * .08;
			out.flUX = -.58 + fSwing;
			out.flUY = .14;
			out.flUZ = .16;
			out.flLX = -.52;
			out.flFX = .48;
			out.flFY = 0;
			out.flFZ = 0;
			out.flFlat = 0;
			out.frUX = -.58 - fSwing;
			out.frUY = -.14;
			out.frUZ = -.16;
			out.frLX = -.52;
			out.frFX = .48;
			out.frFY = 0;
			out.frFZ = 0;
			out.frFlat = 0;
			out.hlUX = .44 - fSwing;
			out.hlUY = .1;
			out.hlUZ = .14;
			out.hlLX = .32;
			out.hlFX = .44;
			out.hlFY = 0;
			out.hlFZ = 0;
			out.hlFlat = 0;
			out.hrUX = .44 + fSwing;
			out.hrUY = -.1;
			out.hrUZ = -.14;
			out.hrLX = .32;
			out.hrFX = .44;
			out.hrFY = 0;
			out.hrFZ = 0;
			out.hrFlat = 0;
			setTailWave(out, -.06, .12, .18, ph - .7);
			out.tailFlaccid = 0;
			out.groundStandLock = 0;
			out.deathGroundLock = 0;
			out.lifeGlow = 1 + Math.max(0, -flap) * .18;
			out.wingSlam = Math.max(0, -flap) * .45;
			out.downwashPhase = (pNorm + .18) % 1;
			out.downwashGain = .92;
			out.deathImpact = 0;
			out.deathCool = 0;
			out.deathFade = 0;
			out.roarTime = 0;
			out.roarActive = 0;
			out.roarCharge = 0;
			out.roarBlast = 0;
			out.roarStomp = 0;
			out.haloEnergy = 1;
			out.haloPulse = Math.max(0, -flap) * .12;
			out.haloSpinSpeed = 1;
			out.haloTiltX = -.08;
			out.haloBobY = Math.sin(ph) * .08;
			out.haloDissolve = 0;
			out.crestFlare = .08 + Math.max(0, -flap) * .1;
			out.slamImpact = 0;
			out.slamFade = 0;
			out.particleSlip = .08;
			out.emberScale = 1;
			return out;
		}
		function sampleGroundWalk(pNorm, out) {
			const ph = pNorm * TAU;
			evalTreadmillFoot(pNorm + 0, true, 1, _tfFL);
			evalTreadmillFoot(pNorm + .25, false, -1, _tfHR);
			evalTreadmillFoot(pNorm + .5, true, -1, _tfFR);
			evalTreadmillFoot(pNorm + .75, false, 1, _tfHL);
			const dPh = ph * 2 - 1.08;
			const weightDrop = Math.cos(dPh) - .08 * Math.sin(2 * dPh);
			out.bodyX = Math.sin(ph - .42) * .16;
			out.bodyY = GROUND_STAND_BODY_Y - weightDrop * .095;
			out.bodyZ = Math.cos(ph * 2) * .05;
			out.torsoPitch = .045 + Math.sin(ph * 2 - .45) * .04;
			out.torsoYaw = Math.sin(ph) * .065;
			out.torsoRoll = Math.sin(ph - .25) * .045;
			out.neckPitch = -.14 - Math.sin(ph * 2 - .95) * .055;
			out.neckYaw = -Math.sin(ph) * .075;
			out.neckRoll = -out.torsoRoll * .5;
			out.headPitch = .12 + Math.sin(ph * 2 - 1.25) * .048;
			out.headYaw = -Math.sin(ph) * .04;
			out.headRoll = 0;
			out.jawAngle = .22 + .05 * Math.sin(ph * 2 - 1.1);
			const wBob = Math.sin(ph * 2 - .95) * .075;
			const wSway = Math.sin(ph - .4) * .095;
			out.wingRootZL = .14 + wBob + wSway;
			out.wingRootZR = .14 + wBob - wSway;
			out.wingRootYL = .24 + Math.sin(ph) * .065;
			out.wingRootYR = .24 - Math.sin(ph) * .065;
			out.wingRootXL = -.1 + wSway * .35;
			out.wingRootXR = -.1 - wSway * .35;
			out.outerZL = -.26 + Math.sin(ph * 2 - 1.35) * .075 + wSway * .55;
			out.outerZR = -.26 + Math.sin(ph * 2 - 1.35) * .075 - wSway * .55;
			out.outerYL = .12 + Math.sin(ph) * .05;
			out.outerYR = .12 - Math.sin(ph) * .05;
			out.outerXL = .02;
			out.outerXR = .02;
			solveLegIK3D(true, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFL.x, _tfFL.y, _tfFL.z, _tfFL.pitch, _tfFL.yaw, _ikFL);
			solveLegIK3D(true, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFR.x, _tfFR.y, _tfFR.z, _tfFR.pitch, _tfFR.yaw, _ikFR);
			solveLegIK3D(false, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHL.x, _tfHL.y, _tfHL.z, _tfHL.pitch, _tfHL.yaw, _ikHL);
			solveLegIK3D(false, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHR.x, _tfHR.y, _tfHR.z, _tfHR.pitch, _tfHR.yaw, _ikHR);
			assignLegFromIK(out, "fl", _ikFL, 1);
			assignLegFromIK(out, "fr", _ikFR, 1);
			assignLegFromIK(out, "hl", _ikHL, 1);
			assignLegFromIK(out, "hr", _ikHR, 1);
			setTailWave(out, .02, .032, .14, ph - .65);
			out.tailFlaccid = 0;
			out.groundStandLock = 1;
			out.deathGroundLock = 0;
			out.lifeGlow = .96 + .06 * Math.sin(ph * 2);
			out.wingSlam = .08;
			out.downwashPhase = pNorm;
			out.downwashGain = .14;
			out.deathImpact = 0;
			out.deathCool = 0;
			out.deathFade = 0;
			out.roarTime = 0;
			out.roarActive = 0;
			out.roarCharge = 0;
			out.roarBlast = 0;
			out.roarStomp = 0;
			out.haloEnergy = 1;
			out.haloPulse = .06 * Math.max(0, weightDrop);
			out.haloSpinSpeed = 1;
			out.haloTiltX = -.08;
			out.haloBobY = Math.sin(ph) * .06;
			out.haloDissolve = 0;
			out.crestFlare = .04 + Math.max(0, weightDrop) * .06;
			out.slamImpact = 0;
			out.slamFade = 0;
			out.particleSlip = .16;
			out.emberScale = .92;
			return out;
		}
		function lockAllFourPawsFromGroundStart(out, g0, env = 1, flLift = 0, frLift = 0, hlLift = 0, hrLift = 0, flZOff = 0, frZOff = 0, hlZOff = 0, hrZOff = 0) {
			evalTreadmillFoot(0, true, 1, _tfFL);
			evalTreadmillFoot(.5, true, -1, _tfFR);
			evalTreadmillFoot(.75, false, 1, _tfHL);
			evalTreadmillFoot(.25, false, -1, _tfHR);
			solveLegIK3D(true, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFL.x, _tfFL.y + flLift, _tfFL.z + flZOff, 0, _tfFL.yaw, _ikFL);
			solveLegIK3D(true, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFR.x, _tfFR.y + frLift, _tfFR.z + frZOff, 0, _tfFR.yaw, _ikFR);
			solveLegIK3D(false, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHL.x, _tfHL.y + hlLift, _tfHL.z + hlZOff, 0, _tfHL.yaw, _ikHL);
			solveLegIK3D(false, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHR.x, _tfHR.y + hrLift, _tfHR.z + hrZOff, 0, _tfHR.yaw, _ikHR);
			if (env >= .9999) {
				assignLegFromIK(out, "fl", _ikFL, 1);
				assignLegFromIK(out, "fr", _ikFR, 1);
				assignLegFromIK(out, "hl", _ikHL, 1);
				assignLegFromIK(out, "hr", _ikHR, 1);
			} else {
				lerpLegFromIK(out, g0, "fl", _ikFL, 1, env);
				lerpLegFromIK(out, g0, "fr", _ikFR, 1, env);
				lerpLegFromIK(out, g0, "hl", _ikHL, 1, env);
				lerpLegFromIK(out, g0, "hr", _ikHR, 1, env);
			}
		}
		function sampleLand(pNorm, out) {
			const h0 = sampleHoverIdle(0, _poseA);
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			const desc = smootherstep01(pNorm / .58);
			const settle = smootherstep01((pNorm - .42) / .58);
			const shock = fastArc((pNorm - .34) / .5);
			const flapBrake = bellC1(pNorm / .55);
			blendPosesInto(h0, g0, desc, out);
			out.bodyY = lerp(h0.bodyY, g0.bodyY, desc) - shock * .32;
			out.bodyZ = lerp(h0.bodyZ, g0.bodyZ, desc) + shock * .14;
			out.torsoPitch = lerp(h0.torsoPitch, g0.torsoPitch, desc) - flapBrake * .22 + shock * .1;
			out.neckPitch = lerp(h0.neckPitch, g0.neckPitch, desc) + shock * .1;
			out.headPitch = lerp(h0.headPitch, g0.headPitch, desc) + shock * .08;
			out.jawAngle = lerp(h0.jawAngle, g0.jawAngle, desc) + shock * .28;
			out.wingRootZL = lerp(h0.wingRootZL, g0.wingRootZL, desc) + flapBrake * .44 - shock * .16;
			out.wingRootZR = lerp(h0.wingRootZR, g0.wingRootZR, desc) + flapBrake * .44 - shock * .16;
			out.outerZL = lerp(h0.outerZL, g0.outerZL, desc) + flapBrake * .32 - shock * .12;
			out.outerZR = lerp(h0.outerZR, g0.outerZR, desc) + flapBrake * .32 - shock * .12;
			const rearPlant = smootherstep01((pNorm - .18) / .3);
			const frontPlant = smootherstep01((pNorm - .24) / .3);
			evalTreadmillFoot(0, true, 1, _tfFL);
			evalTreadmillFoot(.5, true, -1, _tfFR);
			evalTreadmillFoot(.75, false, 1, _tfHL);
			evalTreadmillFoot(.25, false, -1, _tfHR);
			solveLegIK3D(true, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFL.x, _tfFL.y, _tfFL.z, 0, _tfFL.yaw, _ikFL);
			solveLegIK3D(true, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFR.x, _tfFR.y, _tfFR.z, 0, _tfFR.yaw, _ikFR);
			solveLegIK3D(false, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHL.x, _tfHL.y, _tfHL.z, 0, _tfHL.yaw, _ikHL);
			solveLegIK3D(false, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHR.x, _tfHR.y, _tfHR.z, 0, _tfHR.yaw, _ikHR);
			lerpLegFromIK(out, h0, "fl", _ikFL, 1, frontPlant);
			lerpLegFromIK(out, h0, "fr", _ikFR, 1, frontPlant);
			lerpLegFromIK(out, h0, "hl", _ikHL, 1, rearPlant);
			lerpLegFromIK(out, h0, "hr", _ikHR, 1, rearPlant);
			out.groundStandLock = smootherstep01(pNorm / .35);
			out.wingSlam = Math.min(1.4, flapBrake * .85 + shock * .65);
			out.downwashGain = lerp(1, g0.downwashGain, settle) + shock * .75;
			out.haloPulse = shock * .45;
			out.haloBobY = 0;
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
			const coil = coilIn * (1 - eruptSnap);
			const screamHold = eruptSnap * (1 - seg(2.96, 3.36));
			const wingStanceHold = eruptSnap * (1 - seg(3.5, 4.1));
			const glareHold = seg(2.96, 3.34) * (1 - seg(3.58, 4.14));
			const blastKick = pulse(.84, 1.42);
			const surge2 = pulse(1.66, 2.28);
			const vibEnv = seg(.92, 1.08) * (1 - seg(2.88, 3.16));
			const tremorHi = Math.sin(t * 32) * .01 * vibEnv;
			const tremorLo = Math.sin(t * 9.5) * .016 * vibEnv;
			const subtleSway = Math.sin((t - 1.05) * 2.5) * .05 * vibEnv;
			out.bodyX = lerp(g0.bodyX, subtleSway * .9, env);
			out.bodyY = lerp(g0.bodyY, GROUND_STAND_BODY_Y - .24 * coil + .04 * screamHold + .04 * blastKick - .06 * glareHold + tremorLo * .3, env);
			out.bodyZ = lerp(g0.bodyZ, .06 + .12 * coil - .1 * screamHold + .06 * glareHold, env);
			out.torsoPitch = lerp(g0.torsoPitch, .05 + .12 * coil - .15 * screamHold - .04 * blastKick + .06 * glareHold + tremorLo * .35, env);
			out.torsoYaw = lerp(g0.torsoYaw, subtleSway, env);
			out.torsoRoll = lerp(g0.torsoRoll, -subtleSway * .5 + tremorHi * .5, env);
			out.neckPitch = lerp(g0.neckPitch, -.16 + .2 * coil - .32 * screamHold - .08 * blastKick + .1 * glareHold + tremorLo * .5, env);
			out.neckYaw = lerp(g0.neckYaw, subtleSway * 1.4, env);
			out.headPitch = lerp(g0.headPitch, .1 + .08 * coil - .22 * screamHold - .05 * blastKick + .14 * glareHold + tremorHi * 1.1, env);
			out.headYaw = lerp(g0.headYaw, subtleSway, env);
			out.jawAngle = lerp(g0.jawAngle, clamp(.22 + .12 * coil + .6 * screamHold + .06 * blastKick + tremorHi * 1.8, .12, .86), env);
			const wZ = .22 - .14 * coil + .1 * wingStanceHold + .06 * blastKick + tremorHi;
			const wY = .16 + .12 * coil - .5 * wingStanceHold - .06 * blastKick;
			const oZ = -.18 - .12 * coil + .3 * wingStanceHold + .06 * blastKick;
			out.wingRootZL = lerp(g0.wingRootZL, wZ, env);
			out.wingRootZR = lerp(g0.wingRootZR, wZ, env);
			out.wingRootYL = lerp(g0.wingRootYL, wY, env);
			out.wingRootYR = lerp(g0.wingRootYR, wY, env);
			out.wingRootXL = lerp(g0.wingRootXL, -.1 - .14 * wingStanceHold, env);
			out.wingRootXR = lerp(g0.wingRootXR, -.1 - .14 * wingStanceHold, env);
			out.outerZL = lerp(g0.outerZL, oZ, env);
			out.outerZR = lerp(g0.outerZR, oZ, env);
			out.outerYL = lerp(g0.outerYL, .06 - .2 * wingStanceHold, env);
			out.outerYR = lerp(g0.outerYR, .06 - .2 * wingStanceHold, env);
			lockAllFourPawsFromGroundStart(out, g0, 1);
			const tailPh = -.65 + t * 2.8;
			out.tailPitchBase = lerp(g0.tailPitchBase, .02 + .04 * wingStanceHold, env);
			out.tailPitchCos = lerp(g0.tailPitchCos, (.04 + .04 * screamHold) * Math.cos(tailPh), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, (.04 + .04 * screamHold) * Math.sin(tailPh), env);
			out.tailYawCos = lerp(g0.tailYawCos, (.12 + .14 * screamHold) * Math.cos(tailPh), env);
			out.tailYawSin = lerp(g0.tailYawSin, (.12 + .14 * screamHold) * Math.sin(tailPh), env);
			out.groundStandLock = 1;
			out.roarTime = t;
			out.roarActive = seg(.06, .18) * (1 - seg(3.82, 4.16));
			out.roarCharge = seg(.12, .55) * (1 - seg(.9, .99));
			out.roarBlast = seg(.93, 1.01) * (1 - seg(2.96, 3.38));
			out.roarStomp = clamp((t - .94) / 3.2, 0, 1);
			out.haloEnergy = 1 + (.45 * coil + .95 * screamHold + .5 * blastKick) * env;
			out.haloPulse = (.85 * blastKick + .55 * surge2 + .3 * screamHold) * env;
			out.haloSpinSpeed = 1 + (1.8 * screamHold + 1.4 * blastKick) * env;
			out.haloTiltX = -.08 - .1 * screamHold * env;
			out.crestFlare = lerp(g0.crestFlare, .22 * coil + .92 * screamHold + .35 * blastKick, env);
			out.lifeGlow = g0.lifeGlow + (.16 * screamHold + .12 * blastKick) * env;
			out.downwashGain = g0.downwashGain * (1 - .85 * env);
			out.emberScale = g0.emberScale * (1 - .6 * env);
			return out;
		}
		function sampleGroundClawSlam(pNorm, out) {
			const t = pNorm * ANIM_CLIPS.ground_claw_slam.duration;
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(g0, out);
			const seg = (t0, t1) => smootherstep01((t - t0) / (t1 - t0));
			const pulse = (t0, t1) => bellC1((t - t0) / (t1 - t0));
			const env = seg(0, .28) * (1 - seg(3.15, 3.8));
			const lifted = seg(.1, .98) * (1 - accelSlam(t, 1.15, 1.76, 1.82, .85));
			const impactSquash = seg(1.66, 1.78) * (1 - seg(2.38, 3.35));
			const shudder = impactBounce(t, 1.76, 22, 6.2, .045);
			out.bodyX = lerp(g0.bodyX, shudder * .04, env);
			out.bodyY = lerp(g0.bodyY, GROUND_STAND_BODY_Y + lifted * .92 - impactSquash * .34 + shudder * .06, env);
			out.bodyZ = lerp(g0.bodyZ, -lifted * .56 + impactSquash * .26, env);
			out.torsoPitch = lerp(g0.torsoPitch, .045 - lifted * .68 + impactSquash * .16 + shudder * .04, env);
			out.torsoYaw = lerp(g0.torsoYaw, 0, env);
			out.torsoRoll = lerp(g0.torsoRoll, shudder * .03, env);
			out.neckPitch = lerp(g0.neckPitch, -.14 - lifted * .1 + impactSquash * .24 + shudder * .05, env);
			out.headPitch = lerp(g0.headPitch, .12 - lifted * .08 + impactSquash * .1, env);
			out.jawAngle = lerp(g0.jawAngle, clamp(.22 + lifted * .62 + impactSquash * .26 + pulse(1.66, 2.15) * .12, .18, .86), env);
			const wZ = .16 + lifted * .28 - impactSquash * .18 + shudder * .1;
			const wY = .26 - lifted * .1 - impactSquash * .18;
			const oZ = -.22 + lifted * .26 - impactSquash * .12;
			out.wingRootZL = lerp(g0.wingRootZL, wZ, env);
			out.wingRootZR = lerp(g0.wingRootZR, wZ, env);
			out.wingRootYL = lerp(g0.wingRootYL, wY, env);
			out.wingRootYR = lerp(g0.wingRootYR, wY, env);
			out.outerZL = lerp(g0.outerZL, oZ, env);
			out.outerZR = lerp(g0.outerZR, oZ, env);
			evalTreadmillFoot(.75, false, 1, _tfHL);
			evalTreadmillFoot(.25, false, -1, _tfHR);
			solveLegIK3D(false, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHL.x, _tfHL.y, _tfHL.z, 0, _tfHL.yaw, _ikHL);
			solveLegIK3D(false, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHR.x, _tfHR.y, _tfHR.z, 0, _tfHR.yaw, _ikHR);
			assignLegFromIK(out, "hl", _ikHL, 1);
			assignLegFromIK(out, "hr", _ikHR, 1);
			evalTreadmillFoot(0, true, 1, _tfFL);
			evalTreadmillFoot(.5, true, -1, _tfFR);
			const slamTargetZ = 2.08;
			const slamTargetX = 1.04;
			const zBlend = seg(.18, 1.76) * (1 - seg(2.55, 3.65));
			const flZ = lerp(_tfFL.z, slamTargetZ, zBlend) + lifted * .96;
			const frZ = lerp(_tfFR.z, slamTargetZ, zBlend) + lifted * .96;
			const flX = lerp(_tfFL.x, slamTargetX, zBlend) + lifted * .76;
			const frX = lerp(_tfFR.x, -1.04, zBlend) - lifted * .76;
			const pawLiftY = lifted * 4.95;
			const pawPitch = -lifted * .08;
			const pawFlat = 1 - lifted * .86;
			solveLegIK3D(true, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, flX, WALK_FLOOR_ANKLE_Y + pawLiftY, flZ, pawPitch, _tfFL.yaw, _ikFL);
			solveLegIK3D(true, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, frX, WALK_FLOOR_ANKLE_Y + pawLiftY, frZ, pawPitch, _tfFR.yaw, _ikFR);
			assignLegFromIK(out, "fl", _ikFL, pawFlat);
			assignLegFromIK(out, "fr", _ikFR, pawFlat);
			const tailPh = -.65 + t * 2.2;
			out.tailPitchBase = lerp(g0.tailPitchBase, .04 + lifted * .08, env);
			out.tailPitchCos = lerp(g0.tailPitchCos, .03 * Math.cos(tailPh), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, .03 * Math.sin(tailPh), env);
			out.tailYawCos = lerp(g0.tailYawCos, .08 * Math.cos(tailPh), env);
			out.tailYawSin = lerp(g0.tailYawSin, .08 * Math.sin(tailPh), env);
			out.groundStandLock = 1;
			out.haloEnergy = 1 + (lifted * .9 + impactSquash * .7) * env;
			out.haloPulse = (lifted * .38 + pulse(1.7, 2.55) * 1) * env;
			out.haloSpinSpeed = 1 + (lifted * 2.5 + impactSquash * 1.6) * env;
			out.haloTiltX = -.08 - lifted * .08;
			out.crestFlare = lerp(g0.crestFlare, lifted * 1 + impactSquash * .55, env);
			out.lifeGlow = g0.lifeGlow + (lifted * .45 + pulse(1.72, 2.35) * .65) * env;
			out.wingSlam = Math.min(1.4, g0.wingSlam + pulse(1.65, 2.35) * .95);
			const slamU = clamp((t - 1.74) / 1.85, 0, 1);
			out.slamImpact = t >= 1.74 ? slamU : 0;
			out.slamFade = t >= 1.74 ? 1 - smoothstep01((t - 3.05) / .65) : 0;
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
			const tremorLo = Math.sin(t * 9.5) * .015 * blast;
			const sweep = Math.sin((t - 1.45) * 1.85) * .05 * blast;
			out.bodyX = lerp(g0.bodyX, sweep * .35, env);
			out.bodyY = lerp(g0.bodyY, -3.42 + charge * .08 - blast * .08 - igniteKick * .06 + cutoffSnap * .06, env);
			out.bodyZ = lerp(g0.bodyZ, .04 - charge * .2 + igniteKick * .16 - blast * .16 - cutoffSnap * .08, env);
			out.torsoPitch = lerp(g0.torsoPitch, .05 - charge * .14 + blast * .01 + igniteKick * .04 - cutoffSnap * .08 + tremorLo * .3, env);
			out.torsoYaw = lerp(g0.torsoYaw, sweep * .65, env);
			out.torsoRoll = lerp(g0.torsoRoll, tremorHi * .5 - sweep * .3, env);
			out.neckPitch = lerp(g0.neckPitch, -.18 - charge * .2 + blast * .05 + igniteKick * .04 - cutoffSnap * .08 + tremorLo * .3, env);
			out.neckYaw = lerp(g0.neckYaw, sweep * .55, env);
			out.headPitch = lerp(g0.headPitch, .08 - charge * .14 + blast * .02 + tremorHi * .7 - cutoffSnap * .06, env);
			out.headYaw = lerp(g0.headYaw, sweep * .25, env);
			out.jawAngle = lerp(g0.jawAngle, clamp(.24 + charge * .36 + blast * .58 + tremorHi * 1.5 - cutoffSnap * .18, .18, .86), env);
			const wZ = .28 + charge * .44 - blast * .06 - igniteKick * .16 + cutoffSnap * .18 + tremorHi * .85;
			out.wingRootZL = lerp(g0.wingRootZL, wZ, env);
			out.wingRootZR = lerp(g0.wingRootZR, wZ, env);
			out.wingRootYL = lerp(g0.wingRootYL, .12 - charge * .14 - blast * .08, env);
			out.wingRootYR = lerp(g0.wingRootYR, .12 - charge * .14 - blast * .08, env);
			out.outerZL = lerp(g0.outerZL, -.14 + charge * .32 - blast * .04 - igniteKick * .14, env);
			out.outerZR = lerp(g0.outerZR, -.14 + charge * .32 - blast * .04 - igniteKick * .14, env);
			lockAllFourPawsFromGroundStart(out, g0, 1);
			const tailPh = -.65 + t * 2.5;
			out.tailPitchBase = lerp(g0.tailPitchBase, .02, env);
			out.tailPitchCos = lerp(g0.tailPitchCos, .032 * Math.cos(tailPh), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, .032 * Math.sin(tailPh), env);
			out.tailYawCos = lerp(g0.tailYawCos, .08 * Math.cos(tailPh) - sweep * .9, env);
			out.tailYawSin = lerp(g0.tailYawSin, .08 * Math.sin(tailPh), env);
			out.groundStandLock = 1;
			out.lifeGlow = g0.lifeGlow + (charge * .52 + blast * .8 + igniteKick * .32) * env;
			out.haloEnergy = 1 + (charge * .55 + blast * .9) * env;
			out.haloPulse = (igniteKick * .95 + blast * .28) * env;
			out.haloSpinSpeed = 1 + (charge * 1.4 + blast * 2.2) * env;
			out.crestFlare = lerp(g0.crestFlare, charge * .65 + blast * .85, env);
			out.downwashGain = g0.downwashGain + (igniteKick * .55 + blast * .3) * env;
			out.emberScale = g0.emberScale + (charge * .28 + blast * .5) * env;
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
				const u = clamp((t - tStart) / (tEnd - tStart), 0, 1);
				return -1 + 2 * (smootherstep01(u) * .72 + u * .28);
			};
			const aimEngage = seg(.1, 1.05);
			const torsoSweep = aimEngage * sweepCurve(1.26, 4.3);
			const neckSweep = aimEngage * sweepCurve(1.34, 4.36);
			const headSweep = aimEngage * sweepCurve(1.4, 4.42);
			const centerDip = Math.max(0, 1 - neckSweep * neckSweep) * blast;
			const tremorHi = Math.sin(t * 28) * .008 * blast;
			const tremorLo = Math.sin(t * 9.5) * .015 * blast;
			out.bodyX = lerp(g0.bodyX, torsoSweep * .18, env);
			out.bodyY = lerp(g0.bodyY, -3.42 + charge * .03 - blast * .06 - centerDip * .02 - igniteKick * .05 + cutoffSnap * .05, env);
			out.bodyZ = lerp(g0.bodyZ, .04 - charge * .12 + igniteKick * .14 - blast * .12 - cutoffSnap * .06, env);
			out.torsoPitch = lerp(g0.torsoPitch, .05 - charge * .13 + blast * .01 + centerDip * .015 + igniteKick * .04 - cutoffSnap * .06 + tremorLo * .3, env);
			out.torsoYaw = lerp(g0.torsoYaw, torsoSweep * .3, env);
			out.torsoRoll = lerp(g0.torsoRoll, -torsoSweep * .06 + tremorHi * .5, env);
			out.neckPitch = lerp(g0.neckPitch, -.19 - charge * .18 + blast * .05 + centerDip * .015 + igniteKick * .03 - cutoffSnap * .08 + tremorLo * .3, env);
			out.neckYaw = lerp(g0.neckYaw, neckSweep * .48, env);
			out.neckRoll = lerp(g0.neckRoll, -neckSweep * .06, env);
			out.headPitch = lerp(g0.headPitch, .07 - charge * .14 + blast * .02 + centerDip * .01 + tremorHi * .7 - cutoffSnap * .06, env);
			out.headYaw = lerp(g0.headYaw, headSweep * .24, env);
			out.headRoll = lerp(g0.headRoll, -headSweep * .05 + tremorHi * .5, env);
			out.jawAngle = lerp(g0.jawAngle, clamp(.24 + charge * .34 + blast * .58 + tremorHi * 1.5 - cutoffSnap * .18, .18, .86), env);
			const leftClear = Math.max(0, -torsoSweep);
			const rightClear = Math.max(0, torsoSweep);
			const baseWingZ = .28 + charge * .4 - blast * .05 - igniteKick * .14 + cutoffSnap * .16 + tremorHi * .85;
			const baseWingY = .14 - charge * .14 - blast * .06;
			const baseOuterZ = -.14 + charge * .3 - blast * .03 - igniteKick * .12;
			out.wingRootZL = lerp(g0.wingRootZL, baseWingZ + leftClear * .18 - rightClear * .08, env);
			out.wingRootZR = lerp(g0.wingRootZR, baseWingZ + rightClear * .18 - leftClear * .08, env);
			out.wingRootYL = lerp(g0.wingRootYL, baseWingY + leftClear * .26 - rightClear * .1, env);
			out.wingRootYR = lerp(g0.wingRootYR, baseWingY + rightClear * .26 - leftClear * .1, env);
			out.wingRootXL = lerp(g0.wingRootXL, -.1 - leftClear * .08, env);
			out.wingRootXR = lerp(g0.wingRootXR, -.1 - rightClear * .08, env);
			out.outerZL = lerp(g0.outerZL, baseOuterZ + leftClear * .14, env);
			out.outerZR = lerp(g0.outerZR, baseOuterZ + rightClear * .14, env);
			lockAllFourPawsFromGroundStart(out, g0, 1);
			const tailPh = -.65 + t * 2.4;
			out.tailPitchBase = lerp(g0.tailPitchBase, .02 + .02 * charge, env);
			out.tailPitchCos = lerp(g0.tailPitchCos, .032 * Math.cos(tailPh), env);
			out.tailPitchSin = lerp(g0.tailPitchSin, .032 * Math.sin(tailPh), env);
			out.tailYawCos = lerp(g0.tailYawCos, .06 * Math.cos(tailPh) - torsoSweep * .36, env);
			out.tailYawSin = lerp(g0.tailYawSin, .06 * Math.sin(tailPh) - torsoSweep * .18, env);
			out.groundStandLock = 1;
			out.lifeGlow = g0.lifeGlow + (charge * .54 + blast * .82 + igniteKick * .34) * env;
			out.haloEnergy = 1 + (charge * .55 + blast * .95) * env;
			out.haloPulse = (igniteKick * .95 + blast * .32) * env;
			out.haloSpinSpeed = 1 + (charge * 1.6 + blast * 2.6) * env;
			out.crestFlare = lerp(g0.crestFlare, charge * .65 + blast * .85, env);
			out.downwashGain = g0.downwashGain + (igniteKick * .6 + blast * .35) * env;
			out.emberScale = g0.emberScale + (charge * .28 + blast * .54) * env;
			return out;
		}
		function sampleGroundDeath(pNorm, out) {
			const t = pNorm * ANIM_CLIPS.ground_death.duration;
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			copyPose(g0, out);
			const seg = (t0, t1) => smootherstep01((t - t0) / (t1 - t0));
			const pulse = (t0, t1) => bellC1((t - t0) / (t1 - t0));
			const hitWhip = pulse(0, 1.25);
			const kneelDrop = seg(.75, 1.55);
			const lastRoar = pulse(1.25, 2.08);
			const topple = accelSlam(t, 2, 2.86, 2.05, .84);
			const toppleSmooth = seg(1.92, 2.86);
			const legSplay = toppleSmooth;
			const torsoRock = impactBounce(t, 2.84, 16, 5.2, .06) * .04;
			const headCrash = accelSlam(t, 2.5, 3.3, 1.95, .84);
			const headBounce = pulse(3.24, 3.58) * .03;
			const wingRDrop = seg(1.62, 2.72);
			const wingLHigh = pulse(1.92, 3);
			const wingLDrop = accelSlam(t, 2.84, 3.76, 2, .84);
			const wingLBounce = pulse(3.68, 4.04) * .03;
			const tailWhip = accelSlam(t, 2.34, 3.44, 1.9, .84);
			const legTwitch = pulse(3.62, 4.08);
			const exhale = pulse(4.15, 5.02);
			const deadSettle = seg(2.75, 5.35);
			const GD_BODY_Y = -4.98;
			const standingX = lerp(g0.bodyX, .3, hitWhip) - kneelDrop * .34;
			const standingY = g0.bodyY - kneelDrop * .22 + lastRoar * .1;
			const standingZ = g0.bodyZ - hitWhip * .22;
			out.bodyX = lerp(standingX, -.45, toppleSmooth);
			out.bodyY = lerp(standingY, GD_BODY_Y, topple) + torsoRock * .35 + exhale * .025;
			out.bodyZ = lerp(standingZ, .2, toppleSmooth);
			out.torsoPitch = lerp(g0.torsoPitch - hitWhip * .12 - lastRoar * .16 + kneelDrop * .08, .04, topple) - exhale * .015;
			out.torsoYaw = lerp(g0.torsoYaw - hitWhip * .2, -.18, toppleSmooth);
			out.torsoRoll = lerp(g0.torsoRoll - hitWhip * .05 + kneelDrop * .12, .88, topple) - torsoRock * .25;
			out.neckPitch = lerp(g0.neckPitch - lastRoar * .28, .74, headCrash) - headBounce * .2;
			out.neckYaw = lerp(g0.neckYaw + hitWhip * .22, -.78, headCrash);
			out.neckRoll = lerp(g0.neckRoll, -.24, headCrash);
			out.headPitch = lerp(g0.headPitch - lastRoar * .18, .36, headCrash) - headBounce * .2;
			out.headYaw = lerp(g0.headYaw, -.26, headCrash);
			out.headRoll = lerp(g0.headRoll, -.24, headCrash);
			out.jawAngle = lerp(g0.jawAngle + lastRoar * .6 + hitWhip * .24, .14, deadSettle) + exhale * .05;
			out.wingRootZR = lerp(g0.wingRootZR - kneelDrop * .14, -.06, wingRDrop);
			out.wingRootYR = lerp(g0.wingRootYR, .2, wingRDrop);
			out.wingRootXR = lerp(g0.wingRootXR, -.11, wingRDrop);
			out.outerZR = lerp(g0.outerZR, -.04, wingRDrop);
			out.outerYR = lerp(g0.outerYR, .08, wingRDrop);
			out.wingRootZL = lerp(g0.wingRootZL + wingLHigh * .3, -1.88, wingLDrop) + wingLBounce * .24;
			out.wingRootYL = lerp(g0.wingRootYL, .24, wingLDrop);
			out.wingRootXL = lerp(g0.wingRootXL, -.14, wingLDrop);
			out.outerZL = lerp(g0.outerZL + wingLHigh * .18, .82, wingLDrop) + wingLBounce * .16;
			out.outerYL = lerp(g0.outerYL, .08, wingLDrop);
			out.outerXL = lerp(g0.outerXL, .24, wingLDrop);
			const standP = g0.torsoPitch - hitWhip * .12 - lastRoar * .16 + kneelDrop * .08;
			const standY = g0.torsoYaw - hitWhip * .2;
			const standR = g0.torsoRoll - hitWhip * .05 + kneelDrop * .12;
			evalTreadmillFoot(0, true, 1, _tfFL);
			evalTreadmillFoot(.5, true, -1, _tfFR);
			evalTreadmillFoot(.75, false, 1, _tfHL);
			evalTreadmillFoot(.25, false, -1, _tfHR);
			solveLegIK3D(true, 1, standingX, standingY, standingZ, standP, standY, standR, _tfFL.x, _tfFL.y, _tfFL.z, 0, _tfFL.yaw, _ikFL);
			solveLegIK3D(true, -1, standingX, standingY, standingZ, standP, standY, standR, _tfFR.x, _tfFR.y, _tfFR.z, 0, _tfFR.yaw, _ikFR);
			solveLegIK3D(false, 1, standingX, standingY, standingZ, standP, standY, standR, _tfHL.x, _tfHL.y, _tfHL.z, 0, _tfHL.yaw, _ikHL);
			solveLegIK3D(false, -1, standingX, standingY, standingZ, standP, standY, standR, _tfHR.x, _tfHR.y, _tfHR.z, 0, _tfHR.yaw, _ikHR);
			const fallW = toppleSmooth;
			out.flUX = lerp(_ikFL.ux, -.22 + legTwitch * .1, fallW);
			out.flUY = lerp(_ikFL.uy, .12, fallW);
			out.flUZ = lerp(_ikFL.uz, -.55 + legTwitch * .05, fallW);
			out.flLX = lerp(_ikFL.lx, -.22, fallW);
			out.flFX = lerp(_ikFL.fx, .18, fallW);
			out.flFY = lerp(_ikFL.fy, 0, fallW);
			out.flFZ = lerp(_ikFL.fz, 0, fallW);
			out.flFlat = lerp(1, .65, fallW);
			out.frUX = lerp(_ikFR.ux, -.58, legSplay);
			out.frUY = lerp(_ikFR.uy, .08, legSplay);
			out.frUZ = lerp(_ikFR.uz, .28, legSplay);
			out.frLX = lerp(_ikFR.lx, -.14, legSplay);
			out.frFX = lerp(_ikFR.fx, .16, legSplay);
			out.frFY = lerp(_ikFR.fy, 0, legSplay);
			out.frFZ = lerp(_ikFR.fz, 0, legSplay);
			out.frFlat = lerp(1, .72, fallW);
			out.hlUX = lerp(_ikHL.ux, .16 - legTwitch * .08, fallW);
			out.hlUY = lerp(_ikHL.uy, .1, fallW);
			out.hlUZ = lerp(_ikHL.uz, -.35 + legTwitch * .05, fallW);
			out.hlLX = lerp(_ikHL.lx, .2, fallW);
			out.hlFX = lerp(_ikHL.fx, .18, fallW);
			out.hlFY = lerp(_ikHL.fy, 0, fallW);
			out.hlFZ = lerp(_ikHL.fz, 0, fallW);
			out.hlFlat = lerp(1, .65, fallW);
			out.hrUX = lerp(_ikHR.ux, .44, legSplay);
			out.hrUY = lerp(_ikHR.uy, .06, legSplay);
			out.hrUZ = lerp(_ikHR.uz, .26, legSplay);
			out.hrLX = lerp(_ikHR.lx, .14, legSplay);
			out.hrFX = lerp(_ikHR.fx, .16, legSplay);
			out.hrFY = lerp(_ikHR.fy, 0, legSplay);
			out.hrFZ = lerp(_ikHR.fz, 0, legSplay);
			out.hrFlat = lerp(1, .72, fallW);
			out.tailPitchBase = lerp(g0.tailPitchBase, -.045, tailWhip);
			out.tailPitchCos = lerp(g0.tailPitchCos, 0, tailWhip);
			out.tailPitchSin = lerp(g0.tailPitchSin, 0, tailWhip);
			out.tailYawCos = lerp(g0.tailYawCos, .05, tailWhip);
			out.tailYawSin = lerp(g0.tailYawSin, 0, tailWhip);
			out.tailFlaccid = tailWhip;
			out.groundStandLock = 1 - seg(1.62, 2.1);
			out.deathGroundLock = seg(1.2, 1.75);
			out.lifeGlow = lerp(1 + lastRoar * .45, .14, deadSettle);
			out.haloEnergy = lerp(1 + lastRoar * .5, 0, seg(1.65, 2.65));
			out.haloPulse = lastRoar * .45;
			out.haloSpinSpeed = lerp(1, .04, seg(1.6, 2.65));
			out.haloDissolve = seg(1.7, 2.74);
			out.haloBobY = 0;
			out.crestFlare = lerp(g0.crestFlare + lastRoar * .6, -.22, toppleSmooth);
			out.deathImpact = clamp((t - 2.78) / 2.2, 0, 1);
			out.deathCool = seg(3.1, 5.2);
			out.deathFade = seg(2.74, 2.86);
			out.downwashGain = 0;
			out.emberScale = lerp(.92, .14, deadSettle);
			return out;
		}
		function sampleTakeoff(pNorm, out) {
			const g0 = sampleGroundWalk(0, _poseGroundStart);
			const h0 = sampleHoverIdle(0, _poseA);
			const crouch = fastArc(pNorm / .4);
			const rise = smootherstep01((pNorm - .22) / .78);
			const wingRaise = bellC1(pNorm / .46);
			const wingThunder = bellC1((pNorm - .34) / .5);
			blendPosesInto(g0, h0, rise, out);
			out.bodyY = lerp(g0.bodyY, h0.bodyY, rise) - crouch * .28;
			out.torsoPitch = lerp(g0.torsoPitch, h0.torsoPitch, rise) + crouch * .12 - wingThunder * .2;
			out.neckPitch = lerp(g0.neckPitch, h0.neckPitch, rise) + crouch * .08 - wingThunder * .12;
			out.wingRootZL = lerp(g0.wingRootZL, h0.wingRootZL, rise) + wingRaise * .46 - wingThunder * .38;
			out.wingRootZR = lerp(g0.wingRootZR, h0.wingRootZR, rise) + wingRaise * .46 - wingThunder * .38;
			out.outerZL = lerp(g0.outerZL, h0.outerZL, rise) + wingRaise * .32 - wingThunder * .28;
			out.outerZR = lerp(g0.outerZR, h0.outerZR, rise) + wingRaise * .32 - wingThunder * .28;
			const frontStick = 1 - smootherstep01((pNorm - .18) / .34);
			const rearStick = 1 - smootherstep01((pNorm - .26) / .38);
			evalTreadmillFoot(0, true, 1, _tfFL);
			evalTreadmillFoot(.5, true, -1, _tfFR);
			evalTreadmillFoot(.75, false, 1, _tfHL);
			evalTreadmillFoot(.25, false, -1, _tfHR);
			solveLegIK3D(true, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFL.x, _tfFL.y, _tfFL.z, 0, _tfFL.yaw, _ikFL);
			solveLegIK3D(true, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfFR.x, _tfFR.y, _tfFR.z, 0, _tfFR.yaw, _ikFR);
			solveLegIK3D(false, 1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHL.x, _tfHL.y, _tfHL.z, 0, _tfHL.yaw, _ikHL);
			solveLegIK3D(false, -1, out.bodyX, out.bodyY, out.bodyZ, out.torsoPitch, out.torsoYaw, out.torsoRoll, _tfHR.x, _tfHR.y, _tfHR.z, 0, _tfHR.yaw, _ikHR);
			lerpLegFromIK(out, h0, "fl", _ikFL, 1, frontStick);
			lerpLegFromIK(out, h0, "fr", _ikFR, 1, frontStick);
			lerpLegFromIK(out, h0, "hl", _ikHL, 1, rearStick);
			lerpLegFromIK(out, h0, "hr", _ikHR, 1, rearStick);
			const rearFlatHold = 1 - smootherstep01((pNorm - .42) / .32);
			out.hlFlat = rearFlatHold;
			out.hrFlat = rearFlatHold;
			out.groundStandLock = 1 - smootherstep01((pNorm - .58) / .28);
			out.tailPitchBase = lerp(g0.tailPitchBase, h0.tailPitchBase, rise) + bellC1(pNorm) * .14;
			out.wingSlam = Math.min(1.4, wingThunder * 1.15);
			out.downwashGain = lerp(g0.downwashGain, h0.downwashGain, rise) + wingThunder * .72;
			out.haloPulse = wingThunder * .42;
			out.haloBobY = 0;
			return out;
		}
		function sampleFlyForward(pNorm, out) {
			const ph = pNorm * TAU;
			const wAmp = params.wingAmplitude;
			const flap = Math.sin(ph);
			const flapLag = Math.sin(ph - .9);
			out.bodyX = 0;
			out.bodyY = Math.sin(ph - 1.05) * .26;
			out.bodyZ = .25 + Math.cos(ph) * .1;
			out.torsoPitch = .22 + Math.cos(ph - .5) * .06;
			out.torsoYaw = 0;
			out.torsoRoll = Math.sin(ph) * .025;
			out.neckPitch = -.18 - Math.cos(ph - .6) * .05;
			out.neckYaw = 0;
			out.neckRoll = 0;
			out.headPitch = .06 + Math.cos(ph - .8) * .04;
			out.headYaw = 0;
			out.headRoll = 0;
			out.jawAngle = .26 + .06 * Math.sin(ph);
			const wZ = (.08 + flap * .6) * wAmp;
			const wY = .34 - flap * .16;
			const oZ = (-.04 + flapLag * .54) * wAmp;
			out.wingRootZL = wZ;
			out.wingRootZR = wZ;
			out.wingRootYL = wY;
			out.wingRootYR = wY;
			out.wingRootXL = -.22;
			out.wingRootXR = -.22;
			out.outerZL = oZ;
			out.outerZR = oZ;
			out.outerYL = .14;
			out.outerYR = .14;
			out.outerXL = .04;
			out.outerXR = .04;
			out.flUX = -.78;
			out.flUY = .12;
			out.flUZ = .14;
			out.flLX = -.68;
			out.flFX = .58;
			out.flFY = 0;
			out.flFZ = 0;
			out.flFlat = 0;
			out.frUX = -.78;
			out.frUY = -.12;
			out.frUZ = -.14;
			out.frLX = -.68;
			out.frFX = .58;
			out.frFY = 0;
			out.frFZ = 0;
			out.frFlat = 0;
			out.hlUX = .88;
			out.hlUY = .08;
			out.hlUZ = .1;
			out.hlLX = .42;
			out.hlFX = .62;
			out.hlFY = 0;
			out.hlFZ = 0;
			out.hlFlat = 0;
			out.hrUX = .88;
			out.hrUY = -.08;
			out.hrUZ = -.1;
			out.hrLX = .42;
			out.hrFX = .62;
			out.hrFY = 0;
			out.hrFZ = 0;
			out.hrFlat = 0;
			setTailWave(out, -.02, .06, .14, ph - .8);
			out.tailFlaccid = 0;
			out.groundStandLock = 0;
			out.deathGroundLock = 0;
			out.lifeGlow = 1.08 + Math.max(0, -flap) * .22;
			out.wingSlam = Math.max(0, -flap) * .6;
			out.downwashPhase = pNorm;
			out.downwashGain = .35;
			out.deathImpact = 0;
			out.deathCool = 0;
			out.deathFade = 0;
			out.roarTime = 0;
			out.roarActive = 0;
			out.roarCharge = 0;
			out.roarBlast = 0;
			out.roarStomp = 0;
			out.haloEnergy = 1.15;
			out.haloPulse = Math.max(0, -flap) * .16;
			out.haloSpinSpeed = 1.5;
			out.haloTiltX = -.34;
			out.haloBobY = Math.sin(ph) * .07;
			out.haloDissolve = 0;
			out.slamImpact = 0;
			out.slamFade = 0;
			out.particleSlip = 1.1;
			out.emberScale = 1.08;
			return out;
		}
		function sampleHoverToFly(pNorm, out) {
			const phH = hermitePhase(pNorm, 1.5 / 2.4, 1.5 / 1.8) % 1;
			sampleHoverIdle(phH, _poseA);
			sampleFlyForward(phH, _poseB);
			return blendPosesInto(_poseA, _poseB, smootherstep01(pNorm), out);
		}
		function sampleFlyToHover(pNorm, out) {
			const phH = hermitePhase(pNorm, 1.5 / 1.8, 1.5 / 2.4) % 1;
			sampleFlyForward(phH, _poseA);
			sampleHoverIdle(phH, _poseB);
			const w = smootherstep01(pNorm);
			blendPosesInto(_poseA, _poseB, w, out);
			const flare = bellC1(pNorm);
			out.torsoPitch -= flare * .24;
			out.wingRootZL += flare * .3;
			out.wingRootZR += flare * .3;
			return out;
		}
		function sampleCastFireball(pNorm, out) {
			sampleHoverIdle(pNorm, out);
			const t = pNorm * ANIM_CLIPS.cast_fireball.duration;
			const charge = smootherstep01(t / .72) * (1 - smootherstep01((t - .72) / .24));
			const snap = bellC1((t - .76) / .56);
			out.bodyZ += -charge * .28 + snap * .24;
			out.torsoPitch += -charge * .14 + snap * .12;
			out.neckPitch += -charge * .24 + snap * .26;
			out.headPitch += -charge * .16 + snap * .14;
			out.jawAngle = clamp(out.jawAngle + charge * .32 + snap * .48, .22, .86);
			out.lifeGlow += charge * .45 + snap * .65;
			out.haloEnergy = 1 + charge * .65 + snap * .85;
			out.haloPulse = snap * .88;
			out.haloSpinSpeed = 1 + charge * 1.8 + snap * 2.4;
			out.crestFlare = Math.max(out.crestFlare, charge * .55 + snap * .78);
			return out;
		}
		function sampleBreathAttack(pNorm, out) {
			const dur = ANIM_CLIPS.breath_attack.duration;
			const t = pNorm * dur;
			const sRatio = dur / ANIM_CLIPS.hover_idle.duration;
			sampleHoverIdle((2 * pNorm + (sRatio - 2) * pNorm * (1 - pNorm) * (1 - 2 * pNorm)) % 1, out);
			const env = smootherstep01(t / .52) * (1 - smootherstep01((t - 4.48) / 1.12));
			const charge = smootherstep01(t / 1.05) * (1 - smootherstep01((t - 1.05) / .42));
			const blast = smootherstep01((t - 1.12) / .38) * (1 - smootherstep01((t - 4.22) / .38));
			const ignite = bellC1((t - 1.18) / .7);
			const vib = Math.sin(t * 28) * .008 * blast;
			out.bodyZ = lerp(out.bodyZ, -charge * .34 - blast * .26 + ignite * .18, env);
			out.torsoPitch = lerp(out.torsoPitch, -.08 - charge * .22 + blast * .12 + vib, env);
			out.neckPitch = lerp(out.neckPitch, -.14 - charge * .2 + blast * .1 + vib, env);
			out.headPitch = lerp(out.headPitch, .12 - charge * .14 + blast * .06 + vib, env);
			out.jawAngle = lerp(out.jawAngle, clamp(.28 + charge * .34 + blast * .56 + vib * 1.5, .22, .86), env);
			out.lifeGlow += (charge * .52 + blast * .84 + ignite * .34) * env;
			out.haloEnergy = 1 + (charge * .58 + blast * .95) * env;
			out.haloPulse = (ignite * .95 + blast * .32) * env;
			out.haloSpinSpeed = 1 + (charge * 1.6 + blast * 2.5) * env;
			out.crestFlare = lerp(out.crestFlare, charge * .6 + blast * .85, env);
			return out;
		}
		function sampleDeath(pNorm, out) {
			const t = pNorm * ANIM_CLIPS.death.duration;
			const h0 = sampleHoverIdle(0, _poseDeathStart);
			copyPose(h0, out);
			const seg = (t0, t1) => smootherstep01((t - t0) / (t1 - t0));
			const pulse = (t0, t1) => bellC1((t - t0) / (t1 - t0));
			const hitRecoil = pulse(0, 1.05);
			const drop = accelSlam(t, .72, 2.12, 2.05, .84);
			const bounce = impactBounce(t, 2.08, 16, 5.2, .06) * .05;
			const headSettle = accelSlam(t, 2, 2.92, 1.95, .84);
			const wingLSettle = accelSlam(t, 2.22, 3.36, 2, .84);
			const tailDrop = accelSlam(t, 1.88, 2.94, 1.9, .84);
			const deadSettle = seg(2.08, 4.45);
			const exhale = pulse(3.65, 4.4);
			const AD_BODY_Y = -4.98;
			const freefallTumble = bellC1((t - .62) / 1.48);
			out.bodyY = lerp(h0.bodyY + hitRecoil * .36, AD_BODY_Y, drop) + bounce + exhale * .025;
			out.bodyZ = lerp(h0.bodyZ - hitRecoil * .32, .22, drop);
			out.torsoPitch = lerp(h0.torsoPitch - hitRecoil * .32, .04, drop) + freefallTumble * .36 - exhale * .015;
			out.torsoYaw = lerp(h0.torsoYaw, -.18, seg(.75, 2.08));
			out.torsoRoll = lerp(h0.torsoRoll, .88, seg(.66, 2.04));
			out.neckPitch = lerp(h0.neckPitch - hitRecoil * .3, .74, headSettle) + freefallTumble * .24;
			out.neckYaw = lerp(h0.neckYaw, -.78, headSettle);
			out.neckRoll = lerp(h0.neckRoll, -.24, headSettle) - freefallTumble * .18;
			out.headPitch = lerp(h0.headPitch - hitRecoil * .18, .36, headSettle) + freefallTumble * .16;
			out.headYaw = lerp(h0.headYaw, -.26, headSettle);
			out.headRoll = lerp(h0.headRoll, -.24, headSettle);
			out.jawAngle = lerp(h0.jawAngle + hitRecoil * .5, .14, deadSettle) + exhale * .05;
			const airDrag = bellC1((t - .72) / 1.44);
			const wingRFall = seg(1.25, 2.3);
			out.wingRootZR = lerp(h0.wingRootZR + airDrag * .44, -.06, wingRFall);
			out.wingRootYR = lerp(h0.wingRootYR, .2, wingRFall);
			out.wingRootXR = lerp(h0.wingRootXR, -.11, wingRFall);
			out.outerZR = lerp(h0.outerZR + airDrag * .24, -.04, seg(1.25, 2.35));
			out.outerYR = lerp(h0.outerYR, .08, wingRFall);
			out.wingRootZL = lerp(h0.wingRootZL + airDrag * .52, -1.88, wingLSettle);
			out.wingRootYL = lerp(h0.wingRootYL, .24, wingLSettle);
			out.wingRootXL = lerp(h0.wingRootXL, -.14, wingLSettle);
			out.outerZL = lerp(h0.outerZL + airDrag * .3, .82, wingLSettle);
			out.outerYL = lerp(h0.outerYL, .08, wingLSettle);
			out.outerXL = lerp(h0.outerXL, .24, wingLSettle);
			const legFall = seg(.76, 2.12);
			out.flUX = lerp(h0.flUX, -.22, legFall);
			out.flUY = lerp(h0.flUY, .12, legFall);
			out.flUZ = lerp(h0.flUZ, -.55, legFall);
			out.flLX = lerp(h0.flLX, -.22, legFall);
			out.flFX = lerp(h0.flFX, .18, legFall);
			out.flFlat = lerp(0, .65, legFall);
			out.frUX = lerp(h0.frUX, -.58, legFall);
			out.frUY = lerp(h0.frUY, .08, legFall);
			out.frUZ = lerp(h0.frUZ, .28, legFall);
			out.frLX = lerp(h0.frLX, -.14, legFall);
			out.frFX = lerp(h0.frFX, .16, legFall);
			out.frFlat = lerp(0, .72, legFall);
			out.hlUX = lerp(h0.hlUX, .16, legFall);
			out.hlUY = lerp(h0.hlUY, .1, legFall);
			out.hlUZ = lerp(h0.hlUZ, -.35, legFall);
			out.hlLX = lerp(h0.hlLX, .2, legFall);
			out.hlFX = lerp(h0.hlFX, .18, legFall);
			out.hlFlat = lerp(0, .65, legFall);
			out.hrUX = lerp(h0.hrUX, .44, legFall);
			out.hrUY = lerp(h0.hrUY, .06, legFall);
			out.hrUZ = lerp(h0.hrUZ, .26, legFall);
			out.hrLX = lerp(h0.hrLX, .14, legFall);
			out.hrFX = lerp(h0.hrFX, .16, legFall);
			out.hrFlat = lerp(0, .72, legFall);
			out.tailPitchBase = lerp(h0.tailPitchBase, -.045, tailDrop);
			out.tailPitchCos = lerp(h0.tailPitchCos, 0, tailDrop);
			out.tailPitchSin = lerp(h0.tailPitchSin, 0, tailDrop);
			out.tailYawCos = lerp(h0.tailYawCos, .05, tailDrop);
			out.tailYawSin = lerp(h0.tailYawSin, 0, tailDrop);
			out.tailFlaccid = tailDrop;
			out.groundStandLock = 0;
			out.deathGroundLock = seg(.15, .65);
			out.lifeGlow = lerp(1 + hitRecoil * .4, .14, deadSettle);
			out.haloEnergy = lerp(1, 0, seg(.9, 1.98));
			out.haloSpinSpeed = lerp(1, .04, seg(.85, 1.95));
			out.haloDissolve = seg(.92, 2.04);
			out.haloBobY = 0;
			out.crestFlare = lerp(h0.crestFlare + hitRecoil * .5, -.22, seg(1.1, 2.3));
			out.deathImpact = clamp((t - 2.06) / 2.25, 0, 1);
			out.deathCool = seg(2.45, 4.45);
			out.deathFade = seg(2.02, 2.14);
			out.downwashGain = 0;
			out.emberScale = lerp(1, .14, deadSettle);
			return out;
		}
		const DEMO_SEGMENTS = [
			{
				name: "hover_idle",
				dur: 2.4
			},
			{
				name: "land",
				dur: 2.1
			},
			{
				name: "ground_roar",
				dur: 4.2
			},
			{
				name: "ground_walk",
				dur: 4.8
			},
			{
				name: "ground_claw_slam",
				dur: 3.8
			},
			{
				name: "ground_breath_attack",
				dur: 5.6
			},
			{
				name: "ground_breath_sweep",
				dur: 5.6
			},
			{
				name: "takeoff",
				dur: 2.2
			},
			{
				name: "hover_to_fly",
				dur: 1.5
			},
			{
				name: "fly_forward",
				dur: 3.6
			},
			{
				name: "fly_to_hover",
				dur: 1.5
			},
			{
				name: "cast_fireball",
				dur: 2.4
			},
			{
				name: "breath_attack",
				dur: 5.6
			}
		];
		function sampleDemoSequence(localTime, out) {
			let acc = 0;
			for (let i = 0; i < DEMO_SEGMENTS.length; i++) {
				const seg = DEMO_SEGMENTS[i];
				if (localTime < acc + seg.dur || i === DEMO_SEGMENTS.length - 1) {
					const subT = Math.max(0, localTime - acc);
					const clip = ANIM_CLIPS[seg.name];
					const subNorm = clip.loop ? subT / clip.duration % 1 : clamp(subT / clip.duration, 0, 1);
					return sampleClipByName(seg.name, subT, subNorm, out);
				}
				acc += seg.dur;
			}
			return sampleHoverIdle(0, out);
		}
		function sampleClipByName(name, localTime, pNorm, out) {
			switch (name) {
				case "hover_idle": return sampleHoverIdle(pNorm, out);
				case "land": return sampleLand(pNorm, out);
				case "ground_roar": return sampleGroundRoar(pNorm, out);
				case "ground_walk": return sampleGroundWalk(pNorm, out);
				case "ground_claw_slam": return sampleGroundClawSlam(pNorm, out);
				case "ground_breath_attack": return sampleGroundBreathAttack(pNorm, out);
				case "ground_breath_sweep": return sampleGroundBreathSweep(pNorm, out);
				case "ground_death": return sampleGroundDeath(pNorm, out);
				case "takeoff": return sampleTakeoff(pNorm, out);
				case "hover_to_fly": return sampleHoverToFly(pNorm, out);
				case "fly_forward": return sampleFlyForward(pNorm, out);
				case "fly_to_hover": return sampleFlyToHover(pNorm, out);
				case "cast_fireball": return sampleCastFireball(pNorm, out);
				case "breath_attack": return sampleBreathAttack(pNorm, out);
				case "death": return sampleDeath(pNorm, out);
				case "demo_sequence": return sampleDemoSequence(localTime, out);
				default: return sampleHoverIdle(pNorm, out);
			}
		}
		const _groundTestV = new THREE.Vector3();
		const _footDeformV = new THREE.Vector3();
		const _clawMidL = new THREE.Vector3();
		const _clawMidR = new THREE.Vector3();
		function localToRootY(obj, localPt) {
			_groundTestV.copy(localPt).applyMatrix4(obj.matrixWorld);
			return _groundTestV.y - root.matrixWorld.elements[13];
		}
		function softBarrierLift(minY, floorY, pad = .28) {
			const x = floorY + pad - minY;
			if (x <= 0) return 0;
			if (x < pad * 2) return x * x / (4 * pad);
			return x - pad;
		}
		const _maceProbePts = [
			new THREE.Vector3(0, 0, -2.06),
			new THREE.Vector3(-.48, -.48, -.76),
			new THREE.Vector3(.48, -.48, -.76),
			new THREE.Vector3(-.48, .48, -.76),
			new THREE.Vector3(.48, .48, -.76),
			new THREE.Vector3(-.37, -.37, -1.52),
			new THREE.Vector3(.37, -.37, -1.52),
			new THREE.Vector3(-.37, .37, -1.52),
			new THREE.Vector3(.37, .37, -1.52),
			new THREE.Vector3(0, -.42, -.96),
			new THREE.Vector3(0, .42, -.96),
			new THREE.Vector3(-.48, 0, -.96),
			new THREE.Vector3(.48, 0, -.96)
		];
		function measureTailSegMinY(seg) {
			let minY = localToRootY(seg.group, seg.endLocal) - seg.radius * .92;
			if (seg.idx === 7) for (let k = 0; k < _maceProbePts.length; k++) {
				const y = localToRootY(seg.group, _maceProbePts[k]) - .055;
				if (y < minY) minY = y;
			}
			return minY;
		}
		function applyPose(pose, localTime, pNorm, clip) {
			dragonBody.position.set(pose.bodyX, pose.bodyY, pose.bodyZ);
			torsoGroup.rotation.set(pose.torsoPitch, pose.torsoYaw, pose.torsoRoll, "XYZ");
			neckGroup.rotation.set(pose.neckPitch, pose.neckYaw, pose.neckRoll, "XYZ");
			headGroup.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll, "XYZ");
			lowerJawGroup.rotation.x = pose.jawAngle;
			for (let i = 0; i < wingRigs.length; i++) {
				const rig = wingRigs[i];
				const isL = rig.side > 0;
				const wz = isL ? pose.wingRootZL : pose.wingRootZR;
				const wy = isL ? pose.wingRootYL : pose.wingRootYR;
				const wx = isL ? pose.wingRootXL : pose.wingRootXR;
				const oz = isL ? pose.outerZL : pose.outerZR;
				const oy = isL ? pose.outerYL : pose.outerYR;
				const ox = isL ? pose.outerXL : pose.outerXR;
				rig.wingRoot.rotation.set(wx, rig.side * wy, rig.side * wz);
				rig.outerWing.rotation.set(ox, rig.side * oy, rig.side * oz);
			}
			const applyLeg = (rig, pfx) => {
				rig.upperGroup.rotation.set(pose[pfx + "UX"], pose[pfx + "UY"], pose[pfx + "UZ"], "XYZ");
				rig.lowerGroup.rotation.set(pose[pfx + "LX"], 0, 0, "XYZ");
				rig.pawGroup.rotation.set(pose[pfx + "FX"], pose[pfx + "FY"], pose[pfx + "FZ"], "XYZ");
			};
			applyLeg(foreLegRigs[0], "fl");
			applyLeg(foreLegRigs[1], "fr");
			applyLeg(hindLegRigs[0], "hl");
			applyLeg(hindLegRigs[1], "hr");
			sharedUniforms.uFootDeformFront.value.z = pose.flFlat;
			sharedUniforms.uFootDeformFront.value.w = pose.frFlat;
			sharedUniforms.uFootDeformRear.value.z = pose.hlFlat;
			sharedUniforms.uFootDeformRear.value.w = pose.hrFlat;
			for (let i = 0; i < tailSegments.length; i++) {
				const seg = tailSegments[i];
				const pitchW = pose.tailPitchCos * seg.cosD + pose.tailPitchSin * seg.sinD;
				const yawW = pose.tailYawCos * seg.cosDY + pose.tailYawSin * seg.sinDY;
				const rootDrop = i === 0 ? -.2 * pose.tailFlaccid : i >= 5 ? -.18 * pose.tailFlaccid : i === 4 ? -.135 * pose.tailFlaccid : 0;
				seg.group.rotation.x = seg.baseRot.x * (1 - pose.tailFlaccid) + pose.tailPitchBase + rootDrop + pitchW * seg.gain;
				seg.group.rotation.y = seg.baseRot.y * (1 - pose.tailFlaccid) + yawW * seg.gain;
				seg.group.rotation.z = i === 0 ? -pose.torsoRoll * .9 * Math.max(pose.tailFlaccid, pose.deathGroundLock) : 0;
			}
			const flareAmt = pose.crestFlare || 0;
			for (let i = 0; i < shoulderCrestRigs.length; i++) {
				const cr = shoulderCrestRigs[i];
				cr.group.rotation.set(-.08 - flareAmt * .24, cr.side * (-.06 - flareAmt * .18), cr.side * (.04 + flareAmt * .3));
			}
			const vfxT = sharedUniforms.uVfxTime.value;
			const haloEnable = params.haloIntensity > .01 ? 1 : 0;
			const haloScale = Math.max(1e-4, haloEnable * smoothstep01(1 - pose.haloDissolve));
			const haloRise = pose.haloDissolve * .55;
			divineHaloMount.position.set(0, HALO_REST_Y + pose.haloBobY + haloRise, HALO_REST_Z);
			divineHaloMount.rotation.set(pose.haloTiltX - pose.torsoPitch * .26, 0, -pose.torsoRoll * .45);
			divineHaloMount.scale.setScalar(haloScale);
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
			sharedUniforms.uHaloEnergy.value = pose.haloEnergy;
			sharedUniforms.uHaloPulse.value = pose.haloPulse;
			sharedUniforms.uHaloSpin.value = vfxT * (.48 + .35 * (pose.haloSpinSpeed - 1));
			sharedUniforms.uHaloDissolve.value = pose.haloDissolve;
			sharedUniforms.uSlamImpact.value = pose.slamImpact;
			sharedUniforms.uSlamFade.value = pose.slamFade;
			sharedUniforms.uPTime.value = localTime;
			sharedUniforms.uPNorm.value = pNorm;
			sharedUniforms.uPSlip.value = pose.particleSlip;
			sharedUniforms.uPEscale.value = pose.emberScale;
			sharedUniforms.uPLoopDur.value = clip.duration;
			sharedUniforms.uPIsLoop.value = clip.loop ? 1 : 0;
			deathImpactGroup.visible = pose.deathImpact > .004 && pose.deathFade > .004;
			const roarVisible = pose.roarActive > .003;
			roarGroundGroup.visible = roarVisible;
			roarMouthGroup.visible = roarVisible;
			const slamVisible = pose.slamImpact > .003 && pose.slamFade > .003;
			clawSlamImpactGroup.visible = slamVisible;
			divineHaloGroup.visible = params.haloIntensity > .01 && pose.haloDissolve < .96;
			root.updateMatrixWorld(true);
			if (pose.groundStandLock > .001 && pose.deathGroundLock < .5) {
				const standW = smoothstep01(pose.groundStandLock) * (1 - smoothstep01(pose.deathGroundLock * 2));
				let minFootY = Infinity;
				for (let i = 0; i < allLegRigs.length; i++) {
					const rig = allLegRigs[i];
					const fFlat = rig.isFront ? rig.isLeft ? pose.flFlat : pose.frFlat : rig.isLeft ? pose.hlFlat : pose.hrFlat;
					minFootY = Math.min(minFootY, localToRootY(rig.pawGroup, deformFootPointJS(rig.talonFrontLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonOuterLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonInnerLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonRearLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, rig.solePadLocal));
				}
				if (minFootY < -4.244) {
					dragonBody.position.y += (-4.244 - minFootY) * standW;
					root.updateMatrixWorld(true);
				}
				const wingFloorY = -4.11;
				for (let iter = 0; iter < 3; iter++) {
					let wAdj = false;
					for (let i = 0; i < wingRigs.length; i++) {
						const rig = wingRigs[i];
						let minWY = Math.min(localToRootY(rig.wingRoot, rig.pElbow), localToRootY(rig.wingRoot, rig.pWrist), localToRootY(rig.outerWing, rig.innerEdgeTip));
						for (let k = 0; k < rig.memExtTips.length; k++) minWY = Math.min(minWY, localToRootY(rig.outerWing, rig.memExtTips[k]));
						if (minWY < wingFloorY) {
							rig.wingRoot.rotation.z += rig.side * (wingFloorY - minWY) * .14 * standW;
							wAdj = true;
						}
					}
					if (!wAdj) break;
					root.updateMatrixWorld(true);
				}
				for (let iter = 0; iter < 5; iter++) {
					let tailAdj = false;
					for (let i = 0; i < tailSegments.length; i++) {
						const seg = tailSegments[i];
						const minSegY = measureTailSegMinY(seg);
						const targetY = DT_GROUND_Y + (seg.idx === 7 ? .08 : .14);
						if (minSegY < targetY) {
							seg.group.rotation.x += (targetY - minSegY) / seg.len * .78 * standW;
							tailAdj = true;
							seg.group.updateMatrixWorld(true);
						}
					}
					if (!tailAdj) break;
				}
				root.updateMatrixWorld(true);
			}
			if (pose.deathGroundLock > .01 || pose.tailFlaccid > .05) {
				const groundLock = smoothstep01(pose.deathGroundLock);
				if (groundLock > .001) {
					const torsoLift = softBarrierLift(Math.min(localToRootY(torsoGroup, _groundTestV.set(0, -1.36, 1.08)), localToRootY(torsoGroup, _groundTestV.set(-1.54, -.24, 1.08)), localToRootY(torsoGroup, _groundTestV.set(-1.38, -.72, 1.08)), localToRootY(torsoGroup, _groundTestV.set(-1.26, -.22, 1.84)) - .46, localToRootY(torsoGroup, _groundTestV.set(-1.14, -.44, -1.94)) - .44, localToRootY(torsoGroup, _groundTestV.set(-1.02, -.82, -.84)), localToRootY(torsoGroup, _groundTestV.set(-.98, -.84, -2.44)), localToRootY(foreLegRigs[1].upperGroup, _groundTestV.set(-.26, -.36, -.06)) - .54, localToRootY(hindLegRigs[1].upperGroup, _groundTestV.set(-.26, -.36, .14)) - .5), -4.225, .07);
					if (torsoLift > 1e-5) {
						dragonBody.position.y += torsoLift * groundLock;
						root.updateMatrixWorld(true);
					}
					for (let iter = 0; iter < 8; iter++) {
						let adjusted = false;
						const legFloorY = -4.214;
						for (let i = 0; i < allLegRigs.length; i++) {
							const rig = allLegRigs[i];
							const fFlat = rig.isFront ? rig.isLeft ? pose.flFlat : pose.frFlat : rig.isLeft ? pose.hlFlat : pose.hrFlat;
							const legLift = softBarrierLift(Math.min(localToRootY(rig.upperGroup, rig.jointLocal) - .28, localToRootY(rig.lowerGroup, _groundTestV.set(0, -.52, .06)) - .24, localToRootY(rig.lowerGroup, rig.ankleLocal) - .2, localToRootY(rig.pawGroup, deformFootPointJS(rig.talonFrontLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonOuterLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonInnerLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonRearLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, rig.solePadLocal)), legFloorY, .07);
							if (legLift > 1e-4) {
								const liftDir = Math.sin(pose.torsoRoll + rig.upperGroup.rotation.z) >= 0 ? 1 : -1;
								rig.upperGroup.rotation.z += liftDir * legLift * .28 * groundLock;
								adjusted = true;
							}
						}
						const innerWingFloorY = -4.21;
						for (let i = 0; i < wingRigs.length; i++) {
							const rig = wingRigs[i];
							const inLift = softBarrierLift(Math.min(localToRootY(rig.wingRoot, rig.pElbow) - .36, localToRootY(rig.wingRoot, rig.pWrist) - .36, localToRootY(rig.wingRoot, _groundTestV.copy(rig.pElbow).add(new THREE.Vector3(rig.side * -.28, -.44, -1.12)))), innerWingFloorY, .09);
							if (inLift > 1e-4) {
								rig.wingRoot.rotation.z += rig.side * inLift * .22 * groundLock;
								adjusted = true;
							}
						}
						const chinLift = softBarrierLift(Math.min(localToRootY(lowerJawGroup, _groundTestV.set(0, -.38, 1.8)), localToRootY(headGroup, _groundTestV.set(-.62, .08, 1.35)), localToRootY(headGroup, _groundTestV.set(-.56, .14, .3)), localToRootY(headGroup, _groundTestV.set(0, -.04, 2.38))), -4.182, .06);
						if (chinLift > 1e-4) {
							neckGroup.rotation.x -= chinLift * .2 * groundLock;
							neckGroup.rotation.y += chinLift * .28 * groundLock;
							adjusted = true;
						}
						if (!adjusted) break;
						root.updateMatrixWorld(true);
					}
					for (let iter = 0; iter < 6; iter++) {
						let tipAdj = false;
						for (let i = 0; i < wingRigs.length; i++) {
							const rig = wingRigs[i];
							let minTipY = Infinity;
							for (let k = 0; k < rig.solidFingerTips.length; k++) {
								const tip = rig.solidFingerTips[k];
								if (tip.x * rig.side > .08) minTipY = Math.min(minTipY, localToRootY(rig.outerWing, tip));
							}
							const tipLift = softBarrierLift(minTipY, -4.225, .05);
							if (tipLift > 1e-4) {
								rig.outerWing.rotation.z += rig.side * tipLift * .15 * groundLock;
								tipAdj = true;
							}
						}
						if (!tipAdj) break;
						root.updateMatrixWorld(true);
					}
					let minDeathFootY = Infinity;
					for (let i = 0; i < allLegRigs.length; i++) {
						const rig = allLegRigs[i];
						const fFlat = rig.isFront ? rig.isLeft ? pose.flFlat : pose.frFlat : rig.isLeft ? pose.hlFlat : pose.hrFlat;
						minDeathFootY = Math.min(minDeathFootY, localToRootY(rig.upperGroup, _groundTestV.set(rig.side * .14, -.32, rig.isFront ? -.06 : .14)) - .38, localToRootY(rig.upperGroup, rig.jointLocal) - .26, localToRootY(rig.lowerGroup, _groundTestV.set(0, -.52, .06)) - .26, localToRootY(rig.pawGroup, deformFootPointJS(rig.talonFrontLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonOuterLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonInnerLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, deformFootPointJS(rig.talonRearLocal, fFlat, _footDeformV)), localToRootY(rig.pawGroup, rig.solePadLocal));
					}
					const footBodyLift = softBarrierLift(minDeathFootY, -4.222, .07);
					if (footBodyLift > 1e-4) {
						dragonBody.position.y += footBodyLift * groundLock;
						root.updateMatrixWorld(true);
					}
				}
				const tailLock = Math.max(groundLock, smoothstep01((pose.tailFlaccid - .05) / .2));
				if (tailLock > .001) {
					for (let iter = 0; iter < 10; iter++) {
						let tailAdj = false;
						for (let i = 0; i < tailSegments.length; i++) {
							const seg = tailSegments[i];
							const segLift = softBarrierLift(measureTailSegMinY(seg), DT_GROUND_Y + (seg.idx === 7 ? .025 : .032), .05);
							if (segLift > 1e-4) {
								seg.group.rotation.x += segLift / seg.len * .88 * tailLock;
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
			_clawMidL.copy(foreLegRigs[0].solePadLocal).applyMatrix4(foreLegRigs[0].pawGroup.matrixWorld).applyMatrix4(_rootInv);
			_clawMidR.copy(foreLegRigs[1].solePadLocal).applyMatrix4(foreLegRigs[1].pawGroup.matrixWorld).applyMatrix4(_rootInv);
			const slamX = (_clawMidL.x + _clawMidR.x) * .5;
			const slamY = Math.max(-4.21, (_clawMidL.y + _clawMidR.y) * .5 - .08);
			const slamZ = (_clawMidL.z + _clawMidR.z) * .5;
			clawImpactSocket.position.set(slamX, slamY, slamZ);
			clawImpactSocket.updateMatrixWorld(true);
			if (slamVisible) {
				clawSlamImpactGroup.position.set(slamX, DT_GROUND_Y, slamZ);
				clawSlamImpactGroup.updateMatrixWorld(true);
			}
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
					const hasMouth = ev.name.startsWith("fireball") || ev.name.startsWith("breath") || ev.name.startsWith("roar");
					const hasClaw = ev.name.startsWith("claw_slam");
					const payload = {
						name: ev.name,
						event: ev.name,
						animation: clipName,
						time: ev.time,
						socket: hasClaw ? clawImpactSocket : hasMouth ? fireballSocket : null
					};
					const spawn = hasClaw ? getClawSlamImpactTransform() : hasMouth ? getFireballSpawnTransform() : null;
					eventListeners.forEach((fn) => fn(payload, spawn));
				}
			}
		}
		let currentQuality = "high";
		function applyParticleCounts() {
			const qMult = currentQuality === "low" ? .45 : currentQuality === "medium" ? .72 : 1;
			const eMult = clamp(params.emberIntensity, 0, 2);
			const sMult = clamp(params.smokeIntensity, 0, 2);
			const hMult = clamp(params.haloIntensity, 0, 2);
			emberGeo.instanceCount = Math.min(EMBER_COUNT, Math.round(EMBER_COUNT * Math.min(1, eMult) * qMult));
			cinderGeo.instanceCount = Math.min(CINDER_COUNT, Math.round(CINDER_COUNT * Math.min(1, eMult) * qMult));
			smokeGeo.instanceCount = Math.min(SMOKE_COUNT, Math.round(SMOKE_COUNT * Math.min(1, sMult) * qMult));
			shardGeo.instanceCount = Math.min(SHARD_COUNT, Math.round(SHARD_COUNT * Math.min(1, hMult) * qMult));
			debrisGeo.instanceCount = Math.max(16, Math.round(DEBRIS_COUNT * qMult));
			slamDebrisGeo.instanceCount = Math.max(16, Math.round(SLAM_DEBRIS_COUNT * qMult));
			emberMesh.visible = eMult > .01 && emberGeo.instanceCount > 0;
			cinderMesh.visible = eMult > .01 && cinderGeo.instanceCount > 0;
			smokeMesh.visible = sMult > .01 && smokeGeo.instanceCount > 0;
			divineCrownShardsMesh.visible = hMult > .01 && shardGeo.instanceCount > 0;
		}
		function update(timeSec, vfxTimeSec) {
			const clip = ANIM_CLIPS[currentAnimation] || ANIM_CLIPS.hover_idle;
			const rawT = Number.isFinite(timeSec) ? timeSec : 0;
			const localTime = clip.loop ? (rawT % clip.duration + clip.duration) % clip.duration : clamp(rawT, 0, clip.duration);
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
					const autoDur = dist > 6 ? .55 : Math.min(.42, Math.max(.2, .18 + dist * .06));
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
			if (next.goldColor !== void 0) sharedUniforms.uGoldColor.value.set(params.goldColor);
			if (next.inkColor !== void 0) sharedUniforms.uInkColor.value.set(params.inkColor);
			if (next.haloIntensity !== void 0) {
				sharedUniforms.uHaloIntensity.value = params.haloIntensity;
				const haloEnable = params.haloIntensity > .01 ? 1 : 0;
				divineHaloGroup.visible = haloEnable > .5 && _lastAppliedPose.haloDissolve < .96;
				divineHaloMount.scale.setScalar(Math.max(1e-4, haloEnable * smoothstep01(1 - _lastAppliedPose.haloDissolve)));
				root.updateMatrixWorld(true);
				_rootInv.copy(root.matrixWorld).invert();
				const b29 = getBoneIndex(divineHaloMount);
				boneMatrices[b29].multiplyMatrices(_rootInv, divineHaloMount.matrixWorld);
				applyParticleCounts();
			}
			if (next.goldTrimIntensity !== void 0) sharedUniforms.uGoldTrimIntensity.value = params.goldTrimIntensity;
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
		function getClawSlamImpactTransform() {
			root.updateMatrixWorld(true);
			clawImpactSocket.getWorldPosition(_spawnPos);
			clawImpactSocket.getWorldQuaternion(_spawnQuat);
			_spawnDir.set(0, 1, 0).applyQuaternion(_spawnQuat).normalize();
			return {
				position: _spawnPos.clone(),
				quaternion: _spawnQuat.clone(),
				direction: _spawnDir.clone()
			};
		}
		function getSpawnTransform(name = "fireball") {
			if (name === "clawImpact" || name === "claw_slam") return getClawSlamImpactTransform();
			return getFireballSpawnTransform();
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
			_DivineDragonSharedTextures.release();
		}
		root.scale.setScalar(params.scale);
		applyParticleCounts();
		update(0, 0);
		return {
			group: root,
			params,
			sockets: {
				fireball: fireballSocket,
				clawImpact: clawImpactSocket
			},
			deformAuditVertex,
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
			getClawSlamImpactTransform,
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
//#region src/objects/divine-flame-dragon-spec.js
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
	const divineFlameDragonSpec = {
		model: "divine-flame-dragon",
		zh: "火焰神龍",
		english: "Divine Flame Dragon",
		category: "creatures",
		description: {
			zh: "黑金重甲配浮空神焰光輪的四足古龍頭目，含前爪砸地、出場咆哮、橫掃噴火與死亡等 16 種動畫。",
			en: "A gilded obsidian quadruped elder dragon boss with a floating solar halo, forepaw slam, roar, sweeping breath and 16 animations."
		},
		colors: [
			"#ffbe3b",
			"#242836",
			"#e8b84b"
		],
		weapon: false,
		plant: false,
		animated: true,
		materialFamily: "divine-flame-dragon",
		builderSource: "divine-flame-dragon",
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
				zh: "四足行走",
				en: "Quadruped walk"
			},
			{
				id: "ground_claw_slam",
				zh: "前爪重拍砸地衝擊",
				en: "Forepaw ground slam"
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
			color("coreColor", "核心神火", "Divine core flame", "#fffbe0"),
			color("midColor", "中層熾金", "Solar mid flame", "#ffbe3b"),
			color("outerColor", "外層緋焰", "Crimson outer flame", "#d42b08"),
			color("armorColor", "黑曜重甲", "Obsidian armor", "#242836"),
			color("goldColor", "鎏金鑲邊", "Gilded gold trim", "#e8b84b"),
			color("inkColor", "墨線輪廓", "Ink outline color", "#100c16"),
			range("haloIntensity", "神焰光輪強度", "Divine halo intensity", 0, 2, .05, 1.15),
			range("goldTrimIntensity", "古金雕紋亮度", "Gold filigree gleam", 0, 2, .05, 1.15),
			range("flameTurbulence", "火焰翻湧", "Flame turbulence", 0, 2, .05, 1),
			range("magmaIntensity", "熔岩裂紋亮度", "Magma vein glow", 0, 2.5, .05, 1.4),
			range("glowIntensity", "發光外暈強度", "Outer glow halo", 0, 2, .05, 1.1),
			range("smokeIntensity", "火山濃煙強度", "Volcanic smoke", 0, 2, .05, 1),
			range("emberIntensity", "火星與碎屑量", "Ember & cinder glow", 0, 2, .05, 1.1),
			range("outlineWidth", "描邊粗細", "Outline width", 0, .06, .002, .028),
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
//#region src/objects/divine-flame-dragon.js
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
	const defaultOptions = Object.fromEntries(divineFlameDragonSpec.controls.map((c) => [c.key, c.default]));
	const startTime = .78;
	const groundHeightOffset = 4.25;
	function createDivineFlameDragon(options = {}) {
		const settings = { ...defaultOptions };
		function apply(values) {
			for (const control of divineFlameDragonSpec.controls) {
				const value = values[control.key];
				if (control.type === "color") {
					if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) settings[control.key] = value;
				} else if (Number.isFinite(value)) settings[control.key] = Math.min(control.max, Math.max(control.min, value));
			}
		}
		apply(options);
		const initial = { ...settings };
		const asset = createDivineFlameDragon$1(three, mergeGeometries, {
			...settings,
			scale: 1
		});
		const group = new three.Group();
		group.name = divineFlameDragonSpec.model;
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
		let clipTime = startTime;
		let vfxTime = startTime;
		let disposed = false;
		asset.update(clipTime, vfxTime);
		group.updateMatrixWorld(true);
		const modelBounds = new three.Box3();
		const tmpV = new three.Vector3();
		asset.group.traverse((o) => {
			if (!o.isMesh || o.userData.objectEffect) return;
			const pos = o.geometry?.attributes?.position;
			if (!pos) return;
			const boneIdx = o.geometry.attributes.aBoneIdx;
			const boneMats = o.material?.uniforms?.uBoneMatrices?.value;
			if (boneIdx && boneMats) for (let i = 0; i < pos.count; i++) {
				const bi = Math.round(boneIdx.getX(i));
				const b = boneMats[bi];
				tmpV.fromBufferAttribute(pos, i);
				if (asset.deformAuditVertex) asset.deformAuditVertex(tmpV, bi, o.material.uniforms);
				tmpV.applyMatrix4(b).applyMatrix4(asset.group.matrixWorld);
				modelBounds.expandByPoint(tmpV);
			}
			else for (let i = 0; i < pos.count; i++) {
				tmpV.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
				modelBounds.expandByPoint(tmpV);
			}
		});
		modelBounds.min.y = Math.min(0, modelBounds.min.y);
		const animationBounds = modelBounds.clone().expandByScalar(.45);
		animationBounds.min.y = Math.min(0, animationBounds.min.y);
		const stats = Object.freeze({ triangles: countObjectTriangles(group) });
		function getActiveDuration() {
			const d = asset.cycleDuration;
			return Number.isFinite(d) && d > 0 ? d : 2.4;
		}
		function isActiveLoop() {
			const clip = asset.getAnimations().find((a) => a.name === asset.currentAnimation);
			return clip ? clip.loop !== false : true;
		}
		function getNormalizedTime() {
			const dur = getActiveDuration();
			if (isActiveLoop()) return (clipTime % dur + dur) % dur;
			return Math.max(0, Math.min(dur, clipTime));
		}
		return {
			group,
			materials,
			stats,
			modelBounds,
			animationBounds,
			sockets: asset.sockets,
			deformAuditVertex: asset.deformAuditVertex,
			get settings() {
				return { ...settings };
			},
			get currentAnimation() {
				return asset.currentAnimation;
			},
			get cycleDuration() {
				return getActiveDuration();
			},
			get currentTime() {
				return getNormalizedTime();
			},
			getAnimations() {
				return asset.getAnimations();
			},
			getAnimationEvents(name) {
				return asset.getAnimationEvents(name);
			},
			onAnimationEvent(cb) {
				return asset.onAnimationEvent(cb);
			},
			getFireballSpawnTransform() {
				return asset.getFireballSpawnTransform();
			},
			getClawSlamImpactTransform() {
				return asset.getClawSlamImpactTransform();
			},
			getSpawnTransform(name) {
				return asset.getSpawnTransform(name);
			},
			setAnimation(name, opts) {
				if (disposed) return;
				const info = asset.setAnimation(name, opts);
				clipTime = 0;
				if (opts && opts.fade === false) asset.cancelFade();
				asset.update(clipTime, vfxTime);
				return info;
			},
			setQuality(level) {
				if (disposed) return;
				asset.setQuality(level);
			},
			setOptions(next = {}) {
				if (disposed) return;
				apply(next);
				asset.setParams(settings);
				asset.update(clipTime, vfxTime);
			},
			setTime(seconds) {
				if (disposed || !Number.isFinite(seconds)) return;
				const dur = getActiveDuration();
				const target = isActiveLoop() ? (seconds % dur + dur) % dur : Math.max(0, Math.min(dur, seconds));
				asset.cancelFade();
				clipTime = target;
				vfxTime = Math.max(0, seconds);
				asset.update(clipTime, vfxTime);
			},
			update(dt = 0) {
				if (disposed || !Number.isFinite(dt) || dt <= 0) return;
				const dur = getActiveDuration();
				clipTime = isActiveLoop() ? ((clipTime + dt) % dur + dur) % dur : Math.max(0, Math.min(dur, clipTime + dt));
				vfxTime += dt;
				asset.update(clipTime, vfxTime);
			},
			reset() {
				if (disposed) return;
				apply(initial);
				asset.setParams(settings);
				asset.setAnimation("hover_idle", { fade: false });
				clipTime = startTime;
				vfxTime = startTime;
				asset.update(clipTime, vfxTime);
			},
			dispose() {
				if (disposed) return;
				disposed = true;
				asset.dispose();
				group.removeFromParent();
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
exports.createRuntimeObject = createDivineFlameDragon;
return exports;
})({}, THREE);
const buildObjectDemo = __vfxModule.buildObjectDemo;
const createRuntimeObject = __vfxModule.createRuntimeObject;

export const defaultOptions={"coreColor":"#fffbe0","midColor":"#ffbe3b","outerColor":"#d42b08","armorColor":"#242836","goldColor":"#e8b84b","inkColor":"#100c16","haloIntensity":1.15,"goldTrimIntensity":1.15,"flameTurbulence":1,"magmaIntensity":1.4,"glowIntensity":1.1,"smokeIntensity":1,"emberIntensity":1.1,"outlineWidth":0.028,"wingAmplitude":1};
export function createGameObject(options={}){return createRuntimeObject({...defaultOptions,...options});}
export default createGameObject;
