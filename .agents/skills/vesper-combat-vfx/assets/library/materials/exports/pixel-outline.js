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
// Pixel Outline / 像素描邊 — Three.js 0.187.0 / WebGL2.
// Default export: createShaderDemo(renderer, options), for previewing the sample models.
// Game integration: assign createWebPixelToonMaterial() to rigid opaque meshes.
// const pipeline = createWebPixelOutlinePipeline(renderer, scene, camera);
// pipeline.resize(framebufferWidth, framebufferHeight); call again on resize.
// Each frame: set material.uniforms.uTime.value (seconds); call pipeline.render().
// For an offscreen target use pipeline.render(target). Draw HUD afterward.
// Supports solid scene background colors. No skinning, morphs or XR.
// Dispose the pipeline and your own materials separately; no loop is installed.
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

//#region src/shaders/common.js
	async function buildDemo(THREE, spec, renderer, initialOptions, adapter, modules) {
		const owned = /* @__PURE__ */ new Set(), cleanup = [];
		let disposed = false, time = 0, frame = 0, width = 640, height = 440, pixelRatio = 1;
		const own = (x) => (owned.add(x), x);
		const settings = { ...Object.fromEntries(spec.controls.map((c) => [c.key, c.default])) };
		const assign = (values) => {
			for (const c of spec.controls) {
				const v = values[c.key];
				if (v === void 0) continue;
				if (c.type === "color") {
					if (/^#[0-9a-f]{6}$/i.test(v)) settings[c.key] = v;
				} else if (Number.isFinite(v)) settings[c.key] = Math.min(c.max, Math.max(c.min, Math.round(v / c.step) * c.step));
			}
		};
		assign(initialOptions);
		const scene = new THREE.Scene();
		scene.background = new THREE.Color("#18212b");
		const camera = new THREE.PerspectiveCamera(42, width / height, .1, 45);
		camera.position.set(5, 3.2, 7);
		camera.lookAt(0, .35, 0);
		camera.updateMatrixWorld();
		const target = (w = width, h = height, depth = false, sampleDepth = depth) => {
			const t = own(new THREE.WebGLRenderTarget(w, h, {
				type: THREE.HalfFloatType,
				depthBuffer: depth,
				samples: 0
			}));
			if (sampleDepth) t.depthTexture = own(new THREE.DepthTexture(w, h, THREE.UnsignedIntType));
			return t;
		};
		const before = target(width, height, true), after = target(width, height, true, false);
		const quadScene = new THREE.Scene(), quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)), own(new THREE.MeshBasicMaterial()));
		quad.frustumCulled = false;
		quadScene.add(quad);
		const vertex = "varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
		const shader = (definition, extra = {}) => own(new THREE.ShaderMaterial({
			vertexShader: definition.vertexShader,
			fragmentShader: definition.fragmentShader,
			uniforms: Object.fromEntries(Object.entries(definition.uniforms ?? {}).map(([key, u]) => [key, u.value?.isTexture ? { ...u } : THREE.UniformsUtils.clone({ entry: u }).entry])),
			defines: { ...definition.defines },
			depthTest: false,
			depthWrite: false,
			...extra
		}));
		const display = shader({
			vertexShader: vertex,
			uniforms: {
				a: { value: null },
				b: { value: null },
				mode: { value: 1 },
				encoded: { value: 0 },
				inputEncoded: { value: 0 }
			},
			fragmentShader: `varying vec2 vUv;uniform sampler2D a,b;uniform float mode,encoded,inputEncoded;vec3 encode(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}void main(){bool useA=mode<.5||(mode>1.5&&vUv.x<.5);vec4 c=useA?texture2D(a,vUv):texture2D(b,vUv);if((useA&&inputEncoded<.5)||(!useA&&encoded<.5))c.rgb=encode(c.rgb);if(mode>1.5&&abs(vUv.x-.5)<.0015)c.rgb=vec3(.96,.55,.29);gl_FragColor=vec4(c.rgb,1.);}`
		});
		const copy = shader({
			vertexShader: vertex,
			uniforms: { tDiffuse: { value: null } },
			fragmentShader: "varying vec2 vUv;uniform sampler2D tDiffuse;void main(){gl_FragColor=texture2D(tDiffuse,vUv);}"
		});
		function draw(material, destination) {
			quad.material = material;
			renderer.setRenderTarget(destination);
			renderer.setViewport(0, 0, destination?.width ?? width, destination?.height ?? height);
			renderer.setScissorTest(false);
			renderer.clear();
			renderer.render(quadScene, quadCamera);
		}
		const blit = (texture, destination) => {
			copy.uniforms.tDiffuse.value = texture;
			draw(copy, destination);
		};
		const renderScene = (destination, override = null) => {
			if (!destination.depthBuffer) throw new Error("A 3D scene render target requires a depth buffer");
			const prev = scene.overrideMaterial;
			scene.overrideMaterial = override;
			renderer.setRenderTarget(destination);
			renderer.setViewport(0, 0, destination.width, destination.height);
			renderer.clear();
			renderer.render(scene, camera);
			scene.overrideMaterial = prev;
		};
		function texture(kind = "chart") {
			const canvas = document.createElement("canvas");
			canvas.width = 256;
			canvas.height = 256;
			const c = canvas.getContext("2d");
			if (kind === "matcap") {
				const g = c.createRadialGradient(85, 65, 5, 130, 130, 160);
				g.addColorStop(0, "#ffffff");
				g.addColorStop(.25, "#ffe5b4");
				g.addColorStop(.55, "#c46740");
				g.addColorStop(1, "#101e35");
				c.fillStyle = g;
				c.fillRect(0, 0, 256, 256);
			} else if (kind === "height") for (let y = 0; y < 256; y += 2) for (let x = 0; x < 256; x += 2) {
				const n = Math.round(127 + 100 * Math.sin(x * .065) * Math.cos(y * .065));
				c.fillStyle = `rgb(${n},${n},${n})`;
				c.fillRect(x, y, 2, 2);
			}
			else {
				const colors = [
					"#f28d55",
					"#63b8d8",
					"#e7ce69",
					"#72b89b",
					"#b18ac9",
					"#f0ece2"
				];
				for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
					c.fillStyle = colors[(x + y) % colors.length];
					c.fillRect(x * 32, y * 32, 32, 32);
				}
				c.strokeStyle = "#121b27";
				c.lineWidth = 2;
				for (let x = 0; x < 256; x += 16) {
					c.beginPath();
					c.moveTo(x, 0);
					c.lineTo(256 - x, 256);
					c.stroke();
				}
				c.fillStyle = "white";
				c.font = "bold 40px sans-serif";
				c.fillText("THREE", 18, 142);
			}
			const t = own(new THREE.CanvasTexture(canvas));
			t.colorSpace = kind === "height" ? THREE.NoColorSpace : THREE.SRGBColorSpace;
			return t;
		}
		const environment = own(new THREE.CubeTexture(Array.from({ length: 6 }, (_, i) => {
			const c = document.createElement("canvas");
			c.width = c.height = 64;
			const ctx = c.getContext("2d"), g = ctx.createLinearGradient(0, 0, 0, 64);
			g.addColorStop(0, [
				"#e9efff",
				"#c3e1ff",
				"#ffffff",
				"#39454e",
				"#f7cbaa",
				"#8ba9b1"
			][i]);
			g.addColorStop(1, "#263947");
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, 64, 64);
			ctx.fillStyle = "#ffffff";
			ctx.fillRect(14, 8, 14, 38);
			return c;
		})));
		environment.colorSpace = THREE.SRGBColorSpace;
		environment.needsUpdate = true;
		scene.environment = environment;
		const group = new THREE.Group();
		scene.add(group);
		const objects = [];
		const mesh = (geometry, color, x, y, z) => {
			const m = new THREE.Mesh(own(geometry), own(new THREE.MeshStandardMaterial({
				color,
				roughness: .33,
				metalness: .12
			})));
			m.position.set(x, y, z);
			m.castShadow = m.receiveShadow = true;
			group.add(m);
			objects.push(m);
			return m;
		};
		mesh(new THREE.TorusKnotGeometry(.72, .24, 96, 16), "#eb8953", -1.5, .25, 0);
		mesh(new THREE.SphereGeometry(.8, 40, 24), "#6ebfd3", .55, .1, .15);
		mesh(new THREE.BoxGeometry(1, 1.7, 1), "#dec16b", 1.75, .15, -1.3);
		const floor = new THREE.Mesh(own(new THREE.CylinderGeometry(3.7, 3.7, .35, 64)), own(new THREE.MeshStandardMaterial({
			color: "#8b99a5",
			roughness: .35,
			metalness: .35
		})));
		floor.position.y = -1.025;
		floor.receiveShadow = true;
		floor.visible = spec.name === "shadow" || spec.name.startsWith("SSR");
		floor.name = "shadow-reflection-stand";
		scene.add(floor);
		const chart = new THREE.Mesh(own(new THREE.SphereGeometry(.85, 32, 24)), own(new THREE.MeshBasicMaterial({ map: texture() })));
		chart.position.set(.1, .6, -2.5);
		chart.visible = spec.adapter !== "material" || spec.name === "physical";
		chart.name = "patterned-sphere";
		scene.add(chart);
		const light = new THREE.DirectionalLight(16777215, 3.2);
		light.position.set(-3, 6, 4);
		light.castShadow = true;
		light.shadow.mapSize.set(512, 512);
		light.shadow.camera.left = -7;
		light.shadow.camera.right = 7;
		light.shadow.camera.top = 7;
		light.shadow.camera.bottom = -7;
		scene.add(light);
		scene.add(new THREE.HemisphereLight("#d8e8ff", "#515165", 2));
		const backlight = new THREE.PointLight("#ffb06b", 45);
		backlight.position.set(0, 1.2, -2);
		scene.add(backlight);
		const ctx = {
			THREE,
			spec,
			renderer,
			scene,
			camera,
			objects,
			group,
			floor,
			chart,
			light,
			backlight,
			environment,
			settings,
			own,
			cleanup,
			target,
			shader,
			vertex,
			draw,
			blit,
			renderScene,
			texture,
			before,
			after,
			modules,
			get time() {
				return time;
			},
			get frame() {
				return frame;
			},
			get width() {
				return width;
			},
			get height() {
				return height;
			}
		};
		let pipeline;
		try {
			pipeline = await adapter(ctx);
			pipeline.apply?.();
		} catch (error) {
			dispose();
			throw error;
		}
		function snapshot() {
			return {
				target: renderer.getRenderTarget(),
				viewport: renderer.getViewport(new THREE.Vector4()),
				scissor: renderer.getScissor(new THREE.Vector4()),
				scissorTest: renderer.getScissorTest(),
				color: renderer.getClearColor(new THREE.Color()),
				alpha: renderer.getClearAlpha(),
				tone: renderer.toneMapping,
				exposure: renderer.toneMappingExposure,
				space: renderer.outputColorSpace,
				auto: renderer.autoClear,
				shadow: renderer.shadowMap.enabled
			};
		}
		function restore(s) {
			renderer.setRenderTarget(s.target);
			renderer.setViewport(s.viewport);
			renderer.setScissor(s.scissor);
			renderer.setScissorTest(s.scissorTest);
			renderer.setClearColor(s.color, s.alpha);
			renderer.toneMapping = s.tone;
			renderer.toneMappingExposure = s.exposure;
			renderer.outputColorSpace = s.space;
			renderer.autoClear = s.auto;
			renderer.shadowMap.enabled = s.shadow;
		}
		function render({ view = "after" } = {}) {
			if (disposed) return;
			if (renderer.domElement.width !== width || renderer.domElement.height !== height) {
				renderer.setPixelRatio(1);
				renderer.setSize(width, height, false);
			}
			const saved = snapshot();
			try {
				renderer.toneMapping = THREE.NoToneMapping;
				renderer.toneMappingExposure = 1;
				renderer.outputColorSpace = THREE.SRGBColorSpace;
				renderer.autoClear = true;
				renderer.shadowMap.enabled = spec.name === "shadow";
				renderer.setScissorTest(false);
				renderer.setClearColor("#18212b", 1);
				camera.updateMatrixWorld();
				pipeline.before?.();
				renderScene(before);
				pipeline.render();
				display.uniforms.a.value = pipeline.input?.() ?? before.texture;
				display.uniforms.b.value = after.texture;
				display.uniforms.mode.value = view === "before" ? 0 : view === "split" ? 2 : 1;
				display.uniforms.encoded.value = pipeline.encoded ? 1 : 0;
				display.uniforms.inputEncoded.value = pipeline.inputEncoded ? 1 : 0;
				draw(display, null);
			} finally {
				restore(saved);
			}
		}
		function update(dt) {
			if (disposed) return;
			const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .1)) : 0;
			time += delta;
			frame++;
			pipeline.prepareUpdate?.();
			objects[0].rotation.set(time * .17, time * .3, 0);
			objects[1].position.x = .55 + Math.sin(time * 1.1) * .4;
			scene.updateMatrixWorld(true);
			pipeline.update?.(delta);
		}
		function resize(w, h, ratio = 1) {
			width = Math.max(1, Math.round(w * ratio));
			height = Math.max(1, Math.round(h * ratio));
			pixelRatio = ratio;
			renderer.setPixelRatio(1);
			renderer.setSize(width, height, false);
			before.setSize(width, height);
			after.setSize(width, height);
			camera.aspect = width / height;
			camera.updateProjectionMatrix();
			pipeline.resize?.(width, height);
			pipeline.clear?.();
		}
		function reset() {
			time = 0;
			frame = 0;
			objects[0].rotation.set(0, 0, 0);
			objects[1].position.x = .55;
			camera.position.set(5, 3.2, 7);
			camera.lookAt(0, .35, 0);
			camera.updateMatrixWorld();
			pipeline.reset?.();
			pipeline.clear?.();
		}
		function dispose() {
			if (disposed) return;
			disposed = true;
			pipeline?.dispose?.();
			cleanup.forEach((fn) => fn());
			scene.traverse((o) => {
				if (o.geometry) owned.add(o.geometry);
				for (const m of o.material ? Array.isArray(o.material) ? o.material : [o.material] : []) {
					owned.add(m);
					for (const value of Object.values(m)) if (value?.isTexture) owned.add(value);
				}
			});
			if (light.shadow.map) owned.add(light.shadow.map);
			owned.forEach((x) => x.dispose?.());
			scene.clear();
			quadScene.clear();
		}
		resize(640, 440);
		return {
			scene,
			camera,
			update,
			render,
			resize,
			reset,
			dispose,
			get orbitTarget() {
				return pipeline.orbitTarget;
			},
			setOptions(values) {
				assign(values);
				pipeline.apply?.();
				pipeline.clear?.();
			},
			get settings() {
				return { ...settings };
			},
			get elapsed() {
				return time;
			},
			get disposed() {
				return disposed;
			},
			get dimensions() {
				return {
					width,
					height,
					pixelRatio
				};
			},
			get output() {
				return after;
			},
			get baseline() {
				return before;
			},
			get pipeline() {
				return pipeline;
			}
		};
	}

//#endregion
//#region src/shaders/pixel-outline-runtime.js
	const pixelOutlineControls = [
		{
			key: "pixelSize",
			label: "像素大小",
			en: "Pixel size",
			default: 2,
			min: 1,
			max: 8,
			step: 1
		},
		{
			key: "depthEdge",
			label: "外框強度",
			en: "Silhouette strength",
			default: .95,
			min: 0,
			max: 2,
			step: .01
		},
		{
			key: "normalEdge",
			label: "轉角描邊",
			en: "Crease strength",
			default: .68,
			min: 0,
			max: 2,
			step: .01
		},
		{
			key: "bevelStrength",
			label: "轉角亮邊",
			en: "Edge highlights",
			default: .24,
			min: 0,
			max: 1,
			step: .01
		},
		{
			key: "glowIntensity",
			label: "光暈強度",
			en: "Glow strength",
			default: .36,
			min: 0,
			max: 2,
			step: .01
		},
		{
			key: "outlineColor",
			label: "描邊顏色",
			en: "Outline color",
			type: "color",
			default: "#120f1c"
		}
	];
	const pixelOutlineDefaults = Object.freeze({
		...Object.fromEntries(pixelOutlineControls.map(({ key, default: value }) => [key, value])),
		maxWidth: 640
	});
	function normalizePixelOutlineOptions(options = {}, base = pixelOutlineDefaults) {
		const next = { ...base };
		for (const { key, type, min, max } of pixelOutlineControls) {
			const value = options[key];
			if (type === "color") {
				if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) next[key] = value;
			} else if (Number.isFinite(value)) next[key] = Math.min(max, Math.max(min, key === "pixelSize" ? Math.round(value) : value));
		}
		if (Number.isFinite(options.maxWidth)) next.maxWidth = Math.max(120, Math.round(options.maxWidth));
		return next;
	}
	function createWebPixelToonMaterial(colorHex = "#9c5cff", shadowHex = "#241f3d", rimHex = "#f0c8ff") {
		return new three.ShaderMaterial({
			toneMapped: false,
			blending: three.NoBlending,
			uniforms: {
				uColor: { value: new three.Color(colorHex) },
				uShadowColor: { value: new three.Color(shadowHex) },
				uRimColor: { value: new three.Color(rimHex) },
				uLightDir: { value: new three.Vector3(-.62, .78, .45).normalize() },
				uCelSteps: { value: 3 },
				uDither: { value: .22 },
				uRimStrength: { value: .55 },
				uTime: { value: 0 }
			},
			vertexShader: `
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec4 mv = viewMatrix * wp;
          vWorldPos = wp.xyz;
          vViewPos = -mv.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }`,
			fragmentShader: `
        precision highp float;
        uniform vec3 uColor;
        uniform vec3 uShadowColor;
        uniform vec3 uRimColor;
        uniform vec3 uLightDir;
        uniform float uCelSteps;
        uniform float uDither;
        uniform float uRimStrength;
        uniform float uTime;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;

        float bayer4x4(vec2 p) {
          vec2 m = mod(floor(p), 4.0);
          int idx = int(m.y) * 4 + int(m.x);
          if (idx == 0) return 0.0 / 16.0;  if (idx == 1) return 8.0 / 16.0;
          if (idx == 2) return 2.0 / 16.0;  if (idx == 3) return 10.0 / 16.0;
          if (idx == 4) return 12.0 / 16.0; if (idx == 5) return 4.0 / 16.0;
          if (idx == 6) return 14.0 / 16.0; if (idx == 7) return 6.0 / 16.0;
          if (idx == 8) return 3.0 / 16.0;  if (idx == 9) return 11.0 / 16.0;
          if (idx == 10) return 1.0 / 16.0; if (idx == 11) return 9.0 / 16.0;
          if (idx == 12) return 15.0 / 16.0;if (idx == 13) return 7.0 / 16.0;
          if (idx == 14) return 13.0 / 16.0;return 5.0 / 16.0;
        }

        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewPos);
          vec3 L = normalize((viewMatrix * vec4(uLightDir, 0.0)).xyz);
          vec3 H = normalize(L + V);

          float ndl = dot(N, L) * 0.5 + 0.5;
          float dither = (bayer4x4(gl_FragCoord.xy) - 0.5) * uDither / max(uCelSteps, 2.0);
          float band = floor(clamp(ndl + dither, 0.0, 0.999) * uCelSteps) / max(uCelSteps - 1.0, 1.0);

          vec3 col = mix(uColor * uShadowColor * 1.48, uColor * 1.06, band);

          // Crisp stylized specular glint + subtle animated iridescent sheen band
          float spec = step(0.92, pow(max(dot(N, H), 0.0), 28.0));
          float sheen = step(0.94, sin(vWorldPos.y * 4.2 - uTime * 2.2 + vWorldPos.x * 1.5)) * 0.25;
          float rim = step(0.56, pow(1.0 - max(dot(N, V), 0.0), 2.6)) * uRimStrength;

          col = mix(col, uRimColor, clamp(rim * 0.65 + sheen, 0.0, 0.85));
          col += vec3(0.32) * spec;

          // Pack selective glow intensity into Alpha channel (0 extra Glow RenderTarget pass!)
          float glowMask = clamp(rim * 0.65 + spec * 0.95 + sheen * 0.8, 0.0, 1.0);
          gl_FragColor = vec4(col, glowMask);
        }`,
			side: three.FrontSide
		});
	}
	function createWebPixelOutlinePipeline(renderer, scene, camera, options = {}) {
		let cfg = normalizePixelOutlineOptions(options);
		const normalDepthOverrideMat = new three.ShaderMaterial({
			toneMapped: false,
			blending: three.NoBlending,
			uniforms: {
				uCameraNear: { value: camera.near },
				uCameraFar: { value: camera.far }
			},
			vertexShader: `
      varying vec3 vN;
      varying float vLinearDepth;
      uniform float uCameraNear;
      uniform float uCameraFar;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vLinearDepth = clamp((-mv.z - uCameraNear) / (uCameraFar - uCameraNear), 0.0, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
			fragmentShader: `
      precision highp float;
      varying vec3 vN;
      varying float vLinearDepth;

      // Fast Octahedral Normal Encode -> RG [0, 1]
      vec2 encodeNormal(vec3 n) {
        n /= (abs(n.x) + abs(n.y) + abs(n.z));
        if (n.z < 0.0) {
          vec2 s = vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
          n.xy = (1.0 - abs(n.yx)) * s;
        }
        return n.xy * 0.5 + 0.5;
      }

      // 16-bit Linear Depth Pack -> BA [0, 1]
      vec2 packDepth16(float d) {
        float scaled = clamp(d, 0.0, 0.9999) * 255.0;
        float hi = floor(scaled) / 255.0;
        float lo = fract(scaled);
        return vec2(hi, lo);
      }

      void main() {
        vec2 nEnc = encodeNormal(normalize(vN));
        vec2 dEnc = packDepth16(vLinearDepth);
        gl_FragColor = vec4(nEnc, dEnc);
      }`,
			side: three.FrontSide
		});
		const compositeScene = new three.Scene();
		const compositeCam = new three.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		const compositeMat = new three.ShaderMaterial({
			uniforms: {
				tColor: { value: null },
				tNormalDepth: { value: null },
				uResolution: { value: new three.Vector2(320, 180) },
				uDepthEdge: { value: cfg.depthEdge },
				uNormalEdge: { value: cfg.normalEdge },
				uBevelStrength: { value: cfg.bevelStrength },
				uGlowIntensity: { value: cfg.glowIntensity },
				uOutlineColor: { value: new three.Color(cfg.outlineColor) },
				uBackground: { value: new three.Color() }
			},
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
			fragmentShader: `
      precision highp float;
      uniform sampler2D tColor;
      uniform sampler2D tNormalDepth;
      uniform vec2 uResolution;
      uniform float uDepthEdge;
      uniform float uNormalEdge;
      uniform float uBevelStrength;
      uniform float uGlowIntensity;
      uniform vec3 uOutlineColor;
      uniform vec3 uBackground;
      varying vec2 vUv;

      vec3 decodeNormal(vec2 e) {
        vec2 f = e * 2.0 - 1.0;
        vec3 n = vec3(f.x, f.y, 1.0 - abs(f.x) - abs(f.y));
        if (n.z < 0.0) {
          vec2 s = vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
          n.xy = (1.0 - abs(n.yx)) * s;
        }
        return normalize(n);
      }

      float unpackDepth16(vec2 d) {
        return d.x + d.y / 255.0;
      }

      void main() {
        vec2 texel = 1.0 / uResolution;
        vec2 pUv = (floor(vUv * uResolution) + 0.5) * texel;

        vec4 cCenter = texture2D(tColor, pUv);
        vec4 ndC = texture2D(tNormalDepth, pUv);
        float dC = unpackDepth16(ndC.zw);
        vec3 nC = decodeNormal(ndC.xy);
        // Background has depth == 0 (clear color 0,0,0,0 -> treat as far = 1.0)
        float isBgC = step(dot(ndC, ndC), 0.0001);
        if (isBgC > 0.5) dC = 1.0;

        vec2 offs[4];
        offs[0] = vec2( texel.x, 0.0);
        offs[1] = vec2(-texel.x, 0.0);
        offs[2] = vec2(0.0,  texel.y);
        offs[3] = vec2(0.0, -texel.y);

        float depthDiff = 0.0;
        float normalDiff = 0.0;
        float normalHighlight = 0.0;
        vec3 normalBias = vec3(1.0, 1.0, 1.0);

        // Single-pass 5-tap selective glow accumulation using Color.a mask (0 extra RT!)
        vec3 glowAcc = cCenter.rgb * cCenter.a * 0.36;

        for (int i = 0; i < 4; i++) {
          vec2 nUv = pUv + offs[i];
          vec4 ndN = texture2D(tNormalDepth, nUv);
          float dN = unpackDepth16(ndN.zw);
          if (step(dot(ndN, ndN), 0.0001) > 0.5) dN = 1.0;

          float dd = dN - dC;
          if (dd > 0.0 && isBgC < 0.5) {
            depthDiff += clamp(dd / max(dC * 0.14, 0.008), 0.0, 1.0);
          }

          vec3 nN = decodeNormal(ndN.xy);
          vec3 diffN = nC - nN;
          float nLen = length(diffN);
          float sameDepth = 1.0 - step(0.015, abs(dN - dC));
          if (nLen > 0.36 && sameDepth > 0.5 && isBgC < 0.5) {
            float nDot = dot(diffN, normalBias);
            if (nDot < -0.05) normalDiff += smoothstep(0.36, 0.92, nLen);
            else if (nDot > 0.12) normalHighlight += smoothstep(0.40, 0.95, nLen);
          }

          // Wide-offset sample for soft Level-2 halo around glowing rim/specular pixels
          vec4 cGlow = texture2D(tColor, pUv + offs[i] * 2.0);
          glowAcc += cGlow.rgb * cGlow.a * 0.16;
        }

        float depthInk = step(0.42, depthDiff * uDepthEdge);
        float creaseInk = step(0.50, normalDiff * uNormalEdge) * 0.72;
        float bevelHi = step(0.58, normalHighlight * uNormalEdge) * uBevelStrength;

        vec3 col = mix(cCenter.rgb, uBackground, isBgC) + vec3(bevelHi);
        col = mix(col, uOutlineColor, clamp(max(depthInk, creaseInk), 0.0, 0.98));

        // Bounded soft Level-2 glow (mathematically cannot wash out the screen)
        vec3 softGlow = (glowAcc * uGlowIntensity) / (vec3(1.0) + glowAcc * uGlowIntensity * 0.8);
        col += softGlow;

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
			toneMapped: false,
			blending: three.NoBlending,
			depthTest: false,
			depthWrite: false
		});
		const quad = new three.Mesh(new three.PlaneGeometry(2, 2), compositeMat);
		quad.frustumCulled = false;
		compositeScene.add(quad);
		const targetOptions = {
			minFilter: three.NearestFilter,
			magFilter: three.NearestFilter,
			type: three.UnsignedByteType,
			depthBuffer: true,
			stencilBuffer: false,
			generateMipmaps: false
		};
		const colorRT = new three.WebGLRenderTarget(1, 1, targetOptions);
		const normalDepthRT = new three.WebGLRenderTarget(1, 1, targetOptions);
		compositeMat.uniforms.tColor.value = colorRT.texture;
		compositeMat.uniforms.tNormalDepth.value = normalDepthRT.texture;
		const previousColor = new three.Color();
		let width = 0, height = 0, disposed = false;
		function resize(w, h) {
			if (disposed) return;
			width = Math.max(1, Math.floor(w));
			height = Math.max(1, Math.floor(h));
			const rawW = Math.max(120, Math.floor(width / cfg.pixelSize));
			const scale = Math.min(1, cfg.maxWidth / rawW);
			const rtW = Math.max(120, Math.floor(rawW * scale));
			const rtH = Math.max(80, Math.floor(height / cfg.pixelSize * scale));
			colorRT.setSize(rtW, rtH);
			normalDepthRT.setSize(rtW, rtH);
			compositeMat.uniforms.uResolution.value.set(rtW, rtH);
		}
		function setOptions(options) {
			if (disposed) return;
			const previous = cfg;
			cfg = normalizePixelOutlineOptions(options, previous);
			for (const [key, uniform] of Object.entries({
				depthEdge: "uDepthEdge",
				normalEdge: "uNormalEdge",
				bevelStrength: "uBevelStrength",
				glowIntensity: "uGlowIntensity"
			})) compositeMat.uniforms[uniform].value = cfg[key];
			compositeMat.uniforms.uOutlineColor.value.set(cfg.outlineColor);
			if (width && (cfg.pixelSize !== previous.pixelSize || cfg.maxWidth !== previous.maxWidth)) resize(width, height);
		}
		function render(destination = null) {
			if (disposed) return;
			if (!width) {
				const size = destination ?? renderer.getDrawingBufferSize(new three.Vector2());
				resize(destination ? size.width : size.x, destination ? size.height : size.y);
			}
			const previousTarget = renderer.getRenderTarget();
			const previousFace = renderer.getActiveCubeFace(), previousMip = renderer.getActiveMipmapLevel();
			const previousBackground = scene.background, previousOverride = scene.overrideMaterial;
			const previousAlpha = renderer.getClearAlpha(), previousAutoClear = renderer.autoClear, previousXR = renderer.xr.enabled;
			const previousColorClear = renderer.autoClearColor, previousDepthClear = renderer.autoClearDepth;
			renderer.getClearColor(previousColor);
			try {
				renderer.autoClear = false;
				renderer.autoClearColor = renderer.autoClearDepth = true;
				renderer.xr.enabled = false;
				scene.background = null;
				renderer.setRenderTarget(colorRT);
				compositeMat.uniforms.uBackground.value.copy(previousBackground?.isColor ? previousBackground : previousColor);
				renderer.setClearColor(0, 0);
				renderer.clear(true, true, false);
				renderer.render(scene, camera);
				normalDepthOverrideMat.uniforms.uCameraNear.value = camera.near;
				normalDepthOverrideMat.uniforms.uCameraFar.value = camera.far;
				scene.overrideMaterial = normalDepthOverrideMat;
				renderer.setRenderTarget(normalDepthRT);
				renderer.clear(true, true, false);
				renderer.render(scene, camera);
				renderer.setRenderTarget(destination);
				renderer.render(compositeScene, compositeCam);
			} finally {
				scene.background = previousBackground;
				scene.overrideMaterial = previousOverride;
				renderer.setRenderTarget(previousTarget, previousFace, previousMip);
				renderer.setClearColor(previousColor, previousAlpha);
				renderer.autoClear = previousAutoClear;
				renderer.autoClearColor = previousColorClear;
				renderer.autoClearDepth = previousDepthClear;
				renderer.xr.enabled = previousXR;
			}
		}
		function dispose() {
			if (disposed) return;
			disposed = true;
			colorRT.dispose();
			normalDepthRT.dispose();
			normalDepthOverrideMat.dispose();
			compositeMat.dispose();
			quad.geometry.dispose();
			compositeScene.clear();
		}
		return {
			get cfg() {
				return { ...cfg };
			},
			compositeMat,
			resize,
			render,
			setOptions,
			dispose
		};
	}

//#endregion
//#region src/shaders/pixel-outline-adapter.js
	function pixelOutlineAdapter(ctx) {
		const { THREE: T, renderer, scene, camera, objects, chart, floor, settings } = ctx;
		scene.background = new T.Color("#2b2939");
		scene.environment = null;
		camera.zoom = 1.5;
		camera.updateProjectionMatrix();
		chart.visible = false;
		floor.visible = false;
		const colors = [
			"#9c5cff",
			"#48b5ce",
			"#f3a25f"
		];
		const originals = objects.map((object, i) => {
			object.material.color.set(colors[i]);
			object.material.roughness = .85;
			object.material.metalness = 0;
			return object.material;
		});
		const materials = colors.map((color) => ctx.own(createWebPixelToonMaterial(color)));
		const pipeline = createWebPixelOutlinePipeline(renderer, scene, camera, settings);
		return {
			orbitTarget: new T.Vector3(0, .1, 0),
			apply() {
				pipeline.setOptions(settings);
			},
			resize(w, h) {
				pipeline.resize(w, h);
			},
			render() {
				objects.forEach((object, i) => {
					object.material = materials[i];
					materials[i].uniforms.uTime.value = ctx.time;
				});
				try {
					pipeline.render(ctx.after);
				} finally {
					objects.forEach((object, i) => {
						object.material = originals[i];
					});
				}
			},
			dispose() {
				pipeline.dispose();
			}
		};
	}

//#endregion
exports.buildDemo = buildDemo;
exports.buildPipeline = createWebPixelOutlinePipeline;
exports.createWebPixelToonMaterial = createWebPixelToonMaterial;
exports.pixelOutlineAdapter = pixelOutlineAdapter;
return exports;
})({}, THREE);
const buildDemo = __vfxModule.buildDemo;
const buildPipeline = __vfxModule.buildPipeline;
const createWebPixelToonMaterial = __vfxModule.createWebPixelToonMaterial;
const pixelOutlineAdapter = __vfxModule.pixelOutlineAdapter;

const spec={"id":"pixel-outline","name":"PixelOutline","english":"Pixel Outline","zh":"像素描邊","purpose":"Give 3D models a pixel-art look","source":"00GameDevs","category":"material","adapter":"pixelOutline","core":false,"controls":[{"key":"pixelSize","label":"像素大小","en":"Pixel size","default":2,"min":1,"max":8,"step":1},{"key":"depthEdge","label":"外框強度","en":"Silhouette strength","default":0.95,"min":0,"max":2,"step":0.01},{"key":"normalEdge","label":"轉角描邊","en":"Crease strength","default":0.68,"min":0,"max":2,"step":0.01},{"key":"bevelStrength","label":"轉角亮邊","en":"Edge highlights","default":0.24,"min":0,"max":1,"step":0.01},{"key":"glowIntensity","label":"光暈強度","en":"Glow strength","default":0.36,"min":0,"max":2,"step":0.01},{"key":"outlineColor","label":"描邊顏色","en":"Outline color","type":"color","default":"#120f1c"}],"dependencies":[],"description":{"zh":"讓立體模型像像素畫，帶有卡通明暗、深色輪廓和柔光。","en":"Makes 3D models look like pixel art, with cartoon shading, dark outlines and a soft glow."}};
export const defaultOptions=Object.freeze({"pixelSize":2,"depthEdge":0.95,"normalEdge":0.68,"bevelStrength":0.24,"glowIntensity":0.36,"outlineColor":"#120f1c"});
export {createWebPixelToonMaterial};
export function createWebPixelOutlinePipeline(renderer,scene,camera,options={}){
 return buildPipeline(renderer,scene,camera,{...defaultOptions,...options});
}
export default async function createShaderDemo(renderer,options={}){
 return buildDemo(THREE,spec,renderer,{...defaultOptions,...options},pixelOutlineAdapter,{});
}
