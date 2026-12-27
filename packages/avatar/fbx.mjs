// three's FBXLoader with the two things the kit's own copy of it added (public/vendor/FBXLoader.js, not brought in:
// the Studio uses three from npm). It hands on the file's axes and unit as userData.fbxSettings, for sourceMatrix
// (models.mjs), and it can leave the pictures out, which Node needs: it has no window to make them in. Both are read
// from the file itself, a binary FBX 7.x, so three stays as npm gives it.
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
export function parseFBX(data,manager,{skipTextures=false}={}){
 const bytes=new Uint8Array(ArrayBuffer.isView(data)?data:data.slice(0)); // a copy either way
 // Under another name the loader passes the pictures over, and a material that points to one gets no map.
 if(skipTextures&&isBinary(bytes))for(const r of within(bytes,records(bytes,START,bytes.length),'Objects'))
  if(r.name==='Texture'||r.name==='Video')bytes[r.nameAt]=95; // _
 const root=new FBXLoader(manager).parse(bytes.buffer,'');
 root.userData.fbxSettings=fbxSettings(bytes);
 return root;
}
