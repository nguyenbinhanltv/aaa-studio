// three's FBXLoader with the two things the kit's own copy of it added (public/vendor/FBXLoader.js, not brought in:
// the Studio uses three from npm). It hands on the file's axes and unit as userData.fbxSettings, for sourceMatrix
// (models.mjs), and it can leave the pictures out, which Node needs: it has no window to make them in. Both are read
// from the file itself, a binary FBX 7.x, so three stays as npm gives it. The clips can be left out too, for one who reads them
// better (packages/animation/fbx.ts).
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {START,isBinary,records,within,valuesOf} from './fbx-records.mjs';

/** The numbers of the file's GlobalSettings (UpAxis, FrontAxis, UnitScaleFactor…); {} when it has none. */
export function fbxSettings(bytes){
 const out={};
 if(!isBinary(bytes))return out;
 for(const p of within(bytes,within(bytes,records(bytes,START,bytes.length),'GlobalSettings'),'Properties70')){
  const [name,,,,value]=valuesOf(bytes,p);
  if(typeof value==='number')out[name]=value;
 }
 return out;
}

/** The model in an FBX file, as FBXLoader gives it, with userData.fbxSettings. The bytes given are not changed. */
export function parseFBX(data,manager,{skipTextures=false,skipClips=false}={}){
 let bytes=new Uint8Array(ArrayBuffer.isView(data)?data:data.slice(0)); // a copy either way
 // Under another name the loader passes the pictures over, and a material that points to one gets no map.
 const skipped=[...(skipTextures?['Texture','Video']:[]),...(skipClips?['AnimationCurve']:[])];
 if(isBinary(bytes)){for(const r of within(bytes,records(bytes,START,bytes.length),'Objects'))if(skipped.includes(r.name))bytes[r.nameAt]=95;} // _
 else if(skipped.length)bytes=new TextEncoder().encode(new TextDecoder().decode(bytes).replace(new RegExp(`^(\\s*)(?=(${skipped.join('|')}): )`,'gm'),'$1_'));
 const root=new FBXLoader(manager).parse(bytes.buffer,'');
 root.userData.fbxSettings=fbxSettings(bytes);
 return root;
}
