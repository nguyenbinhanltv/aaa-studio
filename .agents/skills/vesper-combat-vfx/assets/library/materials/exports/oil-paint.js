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
// Oil Paint / 油畫 — game post-processing pass, Three.js 0.187.0 / WebGL2.
// Linear HDR input and output. Add after scene/bloom, BEFORE OutputPass; draw HUD later.
// const oil = createOilPaintPass(); composer.addPass(oil); composer.addPass(new OutputPass());
// composer.setSize(width, height) handles pass sizes. Direct setSize uses framebuffer pixels.
// In the game's existing loop, call composer.render(); this module creates no animation loop.
// oil.setOptions({brushSize:14}); oil.enabled=false; oil.dispose();
// Only the pass's own resources are released. No scene, renderer or composer is included.
// Screen-space strokes are recalculated as the camera moves; they are not object-attached.
import * as THREE from "three";
var __vfxModule = (function(exports) {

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
//#region src/shaders/oil-paint-runtime.js
	const oilPaintControls = Object.freeze([
		{
			key: "intensity",
			label: "效果強度",
			en: "Effect strength",
			default: .75,
			min: 0,
			max: 2,
			step: .01
		},
		{
			key: "brushSize",
			label: "筆觸大小",
			en: "Brush size",
			default: 18,
			min: 2,
			max: 24,
			step: 1
		},
		{
			key: "edgePreservation",
			label: "輪廓保留",
			en: "Edge preservation",
			default: -3,
			min: -10,
			max: 1,
			step: .01
		},
		{
			key: "paintRelief",
			label: "顏料厚度",
			en: "Paint relief",
			default: 2,
			min: 0,
			max: 3,
			step: .01
		},
		{
			key: "canvasStrength",
			label: "畫布紋理",
			en: "Canvas texture",
			default: .08,
			min: 0,
			max: 1,
			step: .01
		}
	].map((control) => Object.freeze(control)));
	const defaultOptions = Object.freeze(Object.fromEntries(oilPaintControls.map((c) => [c.key, c.default])));
	function normalizeOilPaintValues(options, base, controls) {
		const values = options && typeof options === "object" ? options : {};
		const fallback = base && typeof base === "object" ? base : {};
		return Object.fromEntries(controls.map((c) => {
			const previous = Number.isFinite(fallback[c.key]) ? fallback[c.key] : c.default;
			const value = Number.isFinite(values[c.key]) ? values[c.key] : previous;
			const rounded = Math.round(Math.min(c.max, Math.max(c.min, value)) / c.step) * c.step;
			return [c.key, Number(rounded.toFixed(6))];
		}));
	}
	function buildOilPaintPass(T, BasePass, initialOptions, normalize) {
		let settings = { ...initialOptions }, disposed = false, width = 1, height = 1;
		const vertexShader = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}";
		const shared = `
    precision highp float;
    varying vec2 vUv;
    vec3 guideColor(vec3 c){c=max(c,vec3(0.0));return c/(1.0+max(max(c.r,c.g),c.b));}
    vec2 brushDirection(vec3 j){
      float energy=j.x+j.y;
      vec2 axis=vec2(j.x-j.y,2.0*j.z);
      if(energy<.000001||dot(axis,axis)<.000000000001)return vec2(.866025404,.5);
      float angle=.5*atan(axis.y,axis.x)+1.57079632679;
      // Snap to 15-degree bins immediately; no temporal interpolation.
      angle=floor(angle/.261799387799+.5)*.261799387799;
      return vec2(cos(angle),sin(angle));
    }
    float anisotropy(vec3 j){return clamp(length(vec2(j.x-j.y,2.0*j.z))/max(j.x+j.y,.000001),0.0,1.0);}
    float hash21(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
    float noise21(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
    vec2 strokeDirection(vec3 j,vec2 position,float variation,out float confidence){
      float flow=.45+(noise21(position*.105)-.5)*2.8;
      vec2 fallback=vec2(cos(2.0*flow),sin(2.0*flow));
      vec2 axis=-vec2(j.x-j.y,2.0*j.z);
      float energy=j.x+j.y;
      float trust=anisotropy(j)*smoothstep(.0000001,.000006,energy);
      axis=mix(fallback,axis/max(length(axis),.00000001),trust);
      // Opposing weak image/flow axes can cancel. Fade directional features
      // before that singularity, rather than visibly snapping their direction.
      confidence=smoothstep(.015,.16,dot(axis,axis));
      if(dot(axis,axis)<.00000001)axis=fallback;
      float angle=.5*atan(axis.y,axis.x)+(variation-.5)*mix(.9,.3,trust);
      // Snap to 15-degree bins immediately; no temporal interpolation.
      angle=floor(angle/.261799387799+.5)*.261799387799;
      return vec2(cos(angle),sin(angle));
    }
  `;
		const makeMaterial = (fragmentShader, uniforms) => new T.ShaderMaterial({
			vertexShader,
			fragmentShader: shared + fragmentShader,
			uniforms,
			depthTest: false,
			depthWrite: false,
			blending: T.NoBlending,
			toneMapped: false
		});
		const tensorMaterial = makeMaterial(`
    uniform sampler2D tInput;uniform vec2 texel;
    void main(){
      vec3 tl=guideColor(texture2D(tInput,vUv+texel*vec2(-1,1)).rgb);
      vec3 tc=guideColor(texture2D(tInput,vUv+texel*vec2(0,1)).rgb);
      vec3 tr=guideColor(texture2D(tInput,vUv+texel*vec2(1,1)).rgb);
      vec3 ml=guideColor(texture2D(tInput,vUv+texel*vec2(-1,0)).rgb);
      vec3 mr=guideColor(texture2D(tInput,vUv+texel*vec2(1,0)).rgb);
      vec3 bl=guideColor(texture2D(tInput,vUv+texel*vec2(-1,-1)).rgb);
      vec3 bc=guideColor(texture2D(tInput,vUv+texel*vec2(0,-1)).rgb);
      vec3 br=guideColor(texture2D(tInput,vUv+texel*vec2(1,-1)).rgb);
      vec3 gx=(tr+2.0*mr+br-tl-2.0*ml-bl)*.25;
      vec3 gy=(tl+2.0*tc+tr-bl-2.0*bc-br)*.25;
      gl_FragColor=vec4(dot(gx,gx),dot(gy,gy),dot(gx,gy),1.0);
    }
  `, {
			tInput: { value: null },
			texel: { value: new T.Vector2(1, 1) }
		});
		const smoothMaterial = makeMaterial(`
    uniform sampler2D tInput;uniform vec2 stepUv;
    void main(){
      vec3 j=texture2D(tInput,vUv).rgb*.2270270270;
      j+=(texture2D(tInput,vUv+stepUv*1.3846153846).rgb+texture2D(tInput,vUv-stepUv*1.3846153846).rgb)*.3162162162;
      j+=(texture2D(tInput,vUv+stepUv*3.2307692308).rgb+texture2D(tInput,vUv-stepUv*3.2307692308).rgb)*.0702702703;
      gl_FragColor=vec4(j,1.0);
    }
  `, {
			tInput: { value: null },
			stepUv: { value: new T.Vector2(1, 0) }
		});
		const paintMaterial = makeMaterial(`
    uniform sampler2D tInput,tTensor;uniform vec2 texel,resolution;uniform float radius,paintRelief;
    void main(){
      vec3 j=texture2D(tTensor,vUv).rgb;vec2 tangent=brushDirection(j),normal=vec2(-tangent.y,tangent.x);
      float a=anisotropy(j);vec2 extent=vec2(1.0+1.25*a,1.0/(1.0+.65*a));
      vec4 averages[8];vec4 moments[8];
      vec2 sectors[8];
      sectors[0]=vec2(1,0);sectors[1]=vec2(.70710678,.70710678);sectors[2]=vec2(0,1);sectors[3]=vec2(-.70710678,.70710678);
      sectors[4]=vec2(-1,0);sectors[5]=vec2(-.70710678,-.70710678);sectors[6]=vec2(0,-1);sectors[7]=vec2(.70710678,-.70710678);
      for(int k=0;k<8;k++){averages[k]=vec4(0);moments[k]=vec4(0);}
      // Fixed 29-position disk: brush size changes the footprint, never loop cost.
      for(int y=-3;y<=3;y++){for(int x=-3;x<=3;x++){
        vec2 p=vec2(float(x),float(y))/3.0;float r2=dot(p,p);if(r2>1.01)continue;
        vec2 offset=(tangent*p.x*extent.x+normal*p.y*extent.y)*radius*texel;
        vec3 c=max(texture2D(tInput,vUv+offset).rgb,vec3(0));vec3 g=guideColor(c);
        float radial=exp(-2.0*r2);
        for(int k=0;k<8;k++){
          float along=dot(p,sectors[k]);float across=dot(p,vec2(-sectors[k].y,sectors[k].x));
          float polynomial=max(0.0,along+.65-1.6*across*across);float weight=polynomial*polynomial*radial;
          averages[k]+=vec4(c,1.0)*weight;moments[k]+=vec4(g,dot(g,g))*weight;
        }
      }}
      vec3 result=vec3(0);float total=0.0;
      for(int k=0;k<8;k++){
        float weight=max(averages[k].a,.00001);vec3 mean=averages[k].rgb/weight;
        vec4 moment=moments[k]/weight;float variance=max(0.0,moment.a-dot(moment.rgb,moment.rgb));
        float confidence=max(.000001,1.0/pow(1.0+variance*80.0,4.0));result+=mean*confidence;total+=confidence;
      }
      result/=max(total,.0000001);
      // Independently seeded position, shape and paint order break the regular
      // scale-like pattern of identical stamps. The search remains fixed at 3x3.
      vec2 pixel=vUv*resolution;float cellSize=max(3.5,radius*1.08);
      vec2 cell=floor(pixel/cellSize);vec3 strokeColor=vec3(0);float strokeWeight=0.0,strokeHeight=0.0;
      vec3 localGuide=guideColor(texture2D(tInput,vUv).rgb);
      for(int cy=-1;cy<=1;cy++){for(int cx=-1;cx<=1;cx++){
        vec2 id=cell+vec2(float(cx),float(cy));
        float seed=hash21(id+vec2(8.7,19.3)),shapeSeed=hash21(id+vec2(41.8,7.2));
        float layer=hash21(id+vec2(73.1,51.7)),widthSeed=hash21(id+vec2(13.6,89.2));
        vec2 jitter=vec2(hash21(id+vec2(27.1,3.8)),hash21(id+vec2(4.3,63.9)));
        vec2 center=(id+.5+(jitter-.5)*.8)*cellSize;
        vec2 centerUv=center*texel;vec3 centerTensor=texture2D(tTensor,centerUv).rgb;
        float directionConfidence;
        vec2 dir=strokeDirection(centerTensor,center/cellSize,seed,directionConfidence),crossDir=vec2(-dir.y,dir.x);
        vec2 d=pixel-center;
        float halfLength=cellSize*(.65+.40*shapeSeed),halfWidth=cellSize*(.12+.16*widthSeed);
        vec2 brush=vec2(dot(d,dir)/halfLength,dot(d,crossDir)/halfWidth);
        // Odd curvature and even edge functions describe an undirected brush:
        // reversing the tensor eigenvector cannot flip the painted boundary.
        float bend=(seed-.5)*.48,frequency=5.0+4.0*shapeSeed;
        brush.y+=bend*sin(brush.x*2.2);
        float fiberPhase=brush.y*frequency+sin(brush.x*2.4)*.65;
        // Analytic footprint: dFdx across a cell boundary would compare two
        // different candidate stamps and invent a discontinuous AA mask.
        vec2 phaseGradient=crossDir/halfWidth*frequency+
          dir/halfLength*(bend*2.2*cos(brush.x*2.2)*frequency+1.56*cos(brush.x*2.4));
        float fiberAA=1.0-smoothstep(1.8,3.141593,2.0*(abs(phaseGradient.x)+abs(phaseGradient.y)));
        float fibers=(.5+.5*cos(fiberPhase))*(.72+.28*cos(fiberPhase*1.73))*fiberAA;
        float breakup=noise21(pixel/cellSize*vec2(3.2,4.7)+id*1.71);
        float ragged=(breakup-.5)*.38+cos(brush.y*9.0)*.055*fiberAA;
        float shape=1.0-pow(abs(brush.x),4.0)-pow(abs(brush.y),4.0)+ragged;
        // With +/-0.4-cell jitter, excluded centers are at least 1.1 cells
        // away. A <=1.0-cell support (including every bristle) prevents pops.
        float supportWidth=max(.12,min(.65,2.0/cellSize));
        float support=1.0-smoothstep(1.0-supportWidth,1.0,length(d)/cellSize);
        vec2 shapeGradient=-4.0*brush.x*brush.x*brush.x*dir/halfLength-
          4.0*brush.y*brush.y*brush.y*(crossDir/halfWidth+dir/halfLength*bend*2.2*cos(brush.x*2.2));
        float edgeAA=max(.13,2.0*(abs(shapeGradient.x)+abs(shapeGradient.y)));
        float coverage=smoothstep(-.5*edgeAA,.5*edgeAA,shape)*support*directionConfidence;
        float dry=smoothstep(.48,.86,fibers+.2*breakup)*smoothstep(.15,.9,1.0-shape);
        coverage*=max(0.0,1.0-dry*paintRelief*.88);
        float priority=.22+.78*layer;
        float weight=coverage*priority*priority*priority*priority*priority*priority;
        vec3 c=max(texture2D(tInput,centerUv).rgb,vec3(0));
        vec3 difference=guideColor(c)-localGuide;
        weight*=exp(-dot(difference,difference)*28.0);
        float valueVariation=(hash21(id+vec2(61.8,24.1))-.5)*.58;
        float rim=exp(-abs(shape-.17)*17.0)*smoothstep(.55,.95,layer);
        float body=sqrt(max(0.0,shape));
        // Broad domed height made individual stamps read as fingerprints.
        // Keep a shallow paint bed; relief belongs mainly to torn edges/grooves.
        float height=.3+body*(.025+.05*layer)-dry*.10+rim*.045+fibers*.05;
        c*=max(.6,1.0+paintRelief*(valueVariation-dry*.3));
        strokeColor+=c*weight;strokeWeight+=weight;strokeHeight+=height*weight;
      }}
      float coverage=smoothstep(.002,.035,strokeWeight);
      vec3 strokes=strokeColor/max(strokeWeight,.00001);
      result=mix(result,strokes,min(1.0,coverage*(.62+.16*paintRelief)));
      // This private target's alpha holds pigment height. Public output alpha
      // still comes directly from the input in the full-resolution composite.
      gl_FragColor=vec4(result,mix(.3,strokeHeight/max(strokeWeight,.00001),coverage));
    }
  `, {
			tInput: { value: null },
			tTensor: { value: null },
			texel: { value: new T.Vector2(1, 1) },
			resolution: { value: new T.Vector2(1, 1) },
			radius: { value: 14 },
			paintRelief: { value: 2 }
		});
		const compositeMaterial = makeMaterial(`
    uniform sampler2D tInput,tPaint,tTensor;uniform vec2 texel,resolution;
    uniform float intensity,edgePreservation,paintRelief,canvasStrength,pixelScale,brushSize;
    float draggedGrain(vec2 p,vec2 direction){
      // A symmetric line filter through fixed spatial noise makes short,
      // interrupted bristles without rotating a global UV pattern each frame.
      p+=vec2(noise21(p*.12),noise21(p*.12+vec2(17.3,6.8)))*.85;
      return noise21(p)*.28+
        (noise21(p+direction*1.4)+noise21(p-direction*1.4))*.23+
        (noise21(p+direction*2.8)+noise21(p-direction*2.8))*.13;
    }
    void main(){
      vec4 source=texture2D(tInput,vUv);
      vec2 pixel=vUv*resolution;
      vec4 pigment=texture2D(tPaint,vUv);vec3 painted=pigment.rgb;
      vec3 j=texture2D(tTensor,vUv).rgb;
      float directionConfidence;
      vec2 direction=strokeDirection(j,pixel/max(3.5,brushSize*pixelScale*1.08),.5,directionConfidence);
      float grainScale=max(1.75,pixelScale*2.2);
      float grain=draggedGrain(pixel/grainScale,direction);
      float grainMask=smoothstep(.42,.80,noise21(pixel/max(8.0,pixelScale*27.0)))*
        mix(.6,1.0,anisotropy(j))*directionConfidence;
      float scratches=smoothstep(.48,.62,grain)*grainMask;
      float fineStrength=smoothstep(3.0,10.0,brushSize);
      vec3 l=guideColor(texture2D(tInput,vUv-vec2(texel.x,0)).rgb);
      vec3 r=guideColor(texture2D(tInput,vUv+vec2(texel.x,0)).rgb);
      vec3 b=guideColor(texture2D(tInput,vUv-vec2(0,texel.y)).rgb);
      vec3 t=guideColor(texture2D(tInput,vUv+vec2(0,texel.y)).rgb);
      float edge=smoothstep(.025,.22,length(r-l)+length(t-b));
      float negativeAmount=max(0.0,-edgePreservation);
      float boost=negativeAmount*.1;
      // The smoothed tensor covers a brush-width neighborhood; raw edges are too narrow.
      float shoulder=smoothstep(.008,.12,sqrt(max(0.0,j.x+j.y)))*(1.0-edge*.85);
      float textureBoost=1.0+boost*shoulder*3.0;
      painted=mix(painted,source.rgb,min(.9,scratches*paintRelief*.18*fineStrength*textureBoost));
      painted*=max(.1,1.0-paintRelief*scratches*.24*fineStrength*textureBoost);
      float pigmentHeight=pigment.a+(grain-.5)*grainMask*.60*fineStrength;
      // Reuse the filtered height channel for relief; derivatives add no taps
      // or pass. Correct for output scale so resizing does not change thickness.
      vec2 slope=vec2(dFdx(pigmentHeight),dFdy(pigmentHeight))*pixelScale*5.0;
      vec3 paintNormal=normalize(vec3(-slope,1.0));
      vec3 light=normalize(vec3(-.55,.7,1.0));
      float relief=clamp((dot(paintNormal,light)-light.z)*1.25,-.45,.35);
      painted*=max(0.0,1.0+paintRelief*relief*(1.0+boost*shoulder*2.4)*(1.0-boost*edge*edge*.75));
      // Positive values restore source detail; negative values never extrapolate color.
      painted=mix(painted,source.rgb,edge*max(edgePreservation,0.0)*.88);
      // Coarse fibers survive compact previews; fine weave is analytically
      // attenuated instead of aliasing into moving moire patterns.
      vec2 weavePhase=pixel/max(pixelScale,.65)*vec2(.72,.81);
      vec2 weaveAA=1.0-smoothstep(vec2(2.0),vec2(3.141593),fwidth(weavePhase));
      float weave=dot(cos(weavePhase+vec2(0.0,noise21(pixel*.035)*.9)),weaveAA)*.5;
      painted*=1.0+canvasStrength*weave*.13;
      gl_FragColor=vec4(max(vec3(0),mix(source.rgb,max(painted,vec3(0)),intensity)),source.a);
    }
  `, {
			tInput: { value: null },
			tPaint: { value: null },
			tTensor: { value: null },
			texel: { value: new T.Vector2(1, 1) },
			resolution: { value: new T.Vector2(1, 1) },
			pixelScale: { value: 1 },
			intensity: { value: .75 },
			edgePreservation: { value: -3 },
			paintRelief: { value: 2 },
			canvasStrength: { value: .08 },
			brushSize: { value: 18 }
		});
		const copyMaterial = makeMaterial("uniform sampler2D tInput;void main(){gl_FragColor=texture2D(tInput,vUv);}", { tInput: { value: null } });
		const materials = [
			tensorMaterial,
			smoothMaterial,
			paintMaterial,
			compositeMaterial,
			copyMaterial
		];
		const target = () => new T.WebGLRenderTarget(1, 1, {
			type: T.HalfFloatType,
			format: T.RGBAFormat,
			minFilter: T.LinearFilter,
			magFilter: T.LinearFilter,
			depthBuffer: false,
			stencilBuffer: false,
			generateMipmaps: false
		});
		const tensorA = target(), tensorB = target(), painted = target();
		const targets = [
			tensorA,
			tensorB,
			painted
		];
		const geometry = new T.BufferGeometry();
		geometry.setAttribute("position", new T.Float32BufferAttribute([
			-1,
			3,
			0,
			-1,
			-1,
			0,
			3,
			-1,
			0
		], 3));
		geometry.setAttribute("uv", new T.Float32BufferAttribute([
			0,
			2,
			0,
			0,
			2,
			0
		], 2));
		const triangle = new T.Mesh(geometry, copyMaterial);
		triangle.frustumCulled = false;
		const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		const savedViewport = new T.Vector4(), savedScissorBox = new T.Vector4(), targetViewport = new T.Vector4();
		function apply() {
			for (const key of [
				"intensity",
				"edgePreservation",
				"paintRelief",
				"canvasStrength",
				"brushSize"
			]) compositeMaterial.uniforms[key].value = settings[key];
			paintMaterial.uniforms.radius.value = settings.brushSize * height / 1080;
			paintMaterial.uniforms.paintRelief.value = settings.paintRelief;
		}
		class OilPaintPass extends BasePass {
			constructor() {
				super();
				this.name = "OilPaintPass";
				apply();
			}
			get settings() {
				return Object.freeze({ ...settings });
			}
			get disposed() {
				return disposed;
			}
			setOptions(values) {
				if (!disposed) {
					settings = normalize(values, settings);
					apply();
				}
				return this;
			}
			setSize(w, h) {
				if (disposed) return;
				width = Number.isFinite(w) ? Math.max(1, Math.round(w)) : 1;
				height = Number.isFinite(h) ? Math.max(1, Math.round(h)) : 1;
				const hw = Math.max(1, Math.ceil(width / 2)), hh = Math.max(1, Math.ceil(height / 2));
				for (const t of targets) t.setSize(hw, hh);
				tensorMaterial.uniforms.texel.value.set(2 / width, 2 / height);
				paintMaterial.uniforms.texel.value.set(1 / width, 1 / height);
				paintMaterial.uniforms.resolution.value.set(width, height);
				compositeMaterial.uniforms.texel.value.set(1 / width, 1 / height);
				compositeMaterial.uniforms.resolution.value.set(width, height);
				compositeMaterial.uniforms.pixelScale.value = height / 1080;
				apply();
			}
			render(renderer, writeBuffer, readBuffer, deltaTime, maskActive = false) {
				if (disposed) return;
				if (maskActive) throw new Error("OilPaintPass is a full-frame effect and does not support an active MaskPass. End the mask before applying oil paint.");
				if (!readBuffer?.texture) throw new Error("OilPaintPass requires a linear-color readBuffer.");
				if (!this.renderToScreen && !writeBuffer) throw new Error("OilPaintPass requires a writeBuffer unless renderToScreen is enabled.");
				if (!this.renderToScreen && readBuffer === writeBuffer) throw new Error("OilPaintPass input and output must be different render targets.");
				if (readBuffer.width !== width || readBuffer.height !== height) this.setSize(readBuffer.width, readBuffer.height);
				const previousTarget = renderer.getRenderTarget(), previousCubeFace = renderer.getActiveCubeFace(), previousMipmap = renderer.getActiveMipmapLevel();
				const previousAutoClear = renderer.autoClear, previousScissorTest = renderer.getScissorTest(), previousXr = renderer.xr.enabled;
				const gl = renderer.getContext(), previousActualScissorTest = gl.isEnabled(gl.SCISSOR_TEST);
				savedScissorBox.fromArray(gl.getParameter(gl.SCISSOR_BOX));
				renderer.getCurrentViewport(savedViewport);
				const destination = this.renderToScreen ? null : writeBuffer;
				const draw = (material, target) => {
					triangle.material = material;
					renderer.setRenderTarget(target);
					renderer.setScissorTest(false);
					renderer.render(triangle, camera);
				};
				const finish = (material) => {
					if (maskActive) renderer.state.buffers.stencil.setTest(true);
					if (this.clear) {
						renderer.setRenderTarget(destination);
						renderer.clear(renderer.autoClearColor, renderer.autoClearDepth, renderer.autoClearStencil);
					}
					draw(material, destination);
				};
				try {
					renderer.autoClear = false;
					renderer.xr.enabled = false;
					if (maskActive) renderer.state.buffers.stencil.setTest(false);
					if (!this.enabled || settings.intensity === 0) {
						copyMaterial.uniforms.tInput.value = readBuffer.texture;
						finish(copyMaterial);
						return;
					}
					tensorMaterial.uniforms.tInput.value = readBuffer.texture;
					draw(tensorMaterial, tensorA);
					smoothMaterial.uniforms.tInput.value = tensorA.texture;
					smoothMaterial.uniforms.stepUv.value.set(1 / tensorA.width, 0);
					draw(smoothMaterial, tensorB);
					smoothMaterial.uniforms.tInput.value = tensorB.texture;
					smoothMaterial.uniforms.stepUv.value.set(0, 1 / tensorA.height);
					draw(smoothMaterial, tensorA);
					paintMaterial.uniforms.tInput.value = readBuffer.texture;
					paintMaterial.uniforms.tTensor.value = tensorA.texture;
					draw(paintMaterial, painted);
					compositeMaterial.uniforms.tInput.value = readBuffer.texture;
					compositeMaterial.uniforms.tPaint.value = painted.texture;
					compositeMaterial.uniforms.tTensor.value = tensorA.texture;
					finish(compositeMaterial);
				} finally {
					if (maskActive) renderer.state.buffers.stencil.setTest(true);
					renderer.autoClear = previousAutoClear;
					renderer.xr.enabled = previousXr;
					if (previousTarget) {
						targetViewport.copy(previousTarget.viewport);
						previousTarget.viewport.copy(savedViewport);
						try {
							renderer.setRenderTarget(previousTarget, previousCubeFace, previousMipmap);
						} finally {
							previousTarget.viewport.copy(targetViewport);
						}
					} else renderer.setRenderTarget(null, previousCubeFace, previousMipmap);
					renderer.setScissorTest(previousScissorTest);
					renderer.state.setScissorTest(previousActualScissorTest);
					renderer.state.scissor(savedScissorBox);
					renderer.state.viewport(savedViewport);
				}
			}
			dispose() {
				if (disposed) return;
				disposed = true;
				targets.forEach((t) => t.dispose());
				materials.forEach((m) => m.dispose());
				geometry.dispose();
			}
		}
		return new OilPaintPass();
	}

//#endregion
exports.buildOilPaintPass = buildOilPaintPass;
exports.normalizeOilPaintValues = normalizeOilPaintValues;
exports.oilPaintControls = oilPaintControls;
return exports;
})({});
const buildOilPaintPass = __vfxModule.buildOilPaintPass;
const normalizeOilPaintValues = __vfxModule.normalizeOilPaintValues;
const oilPaintControls = __vfxModule.oilPaintControls;

import {Pass} from 'three/addons/postprocessing/Pass.js';
export const defaultOptions=Object.freeze({"intensity":0.75,"brushSize":18,"edgePreservation":-3,"paintRelief":2,"canvasStrength":0.08});
function normalizeOilPaintOptions(options={},base=defaultOptions){return normalizeOilPaintValues(options,base,oilPaintControls);}
export default function createOilPaintPass(options={}){return buildOilPaintPass(THREE,Pass,normalizeOilPaintOptions(options),normalizeOilPaintOptions);}
