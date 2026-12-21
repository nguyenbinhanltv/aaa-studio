// Images from tools that cannot return transparency keep a plain background. To measure or
// overlay such an image, treat the background colour (from the four corners) that is connected
// to the outer edge as empty. Enclosed areas of the same colour stay part of the character.
// Images with real transparency keep using their alpha channel.

const OPAQUE=250,TOLERANCE=24,CORNER=4;

export function hasTransparency(data){
 for(let i=3;i<data.length;i+=4)if(data[i]<OPAQUE)return true;
 return false;
}

// Median of the four corner patches, per channel.
export function cornerColor(data,width,height){
 const n=Math.max(1,Math.min(CORNER,width,height)),means=[];
 for(const [x0,y0] of [[0,0],[width-n,0],[0,height-n],[width-n,height-n]]){
  const sum=[0,0,0];
  for(let y=y0;y<y0+n;y++)for(let x=x0;x<x0+n;x++){const i=(y*width+x)*4;sum[0]+=data[i];sum[1]+=data[i+1];sum[2]+=data[i+2];}
  means.push(sum.map(v=>v/(n*n)));
 }
 return [0,1,2].map(c=>{const v=means.map(m=>m[c]).sort((a,b)=>a-b);return (v[1]+v[2])/2;});
}

// 1 marks background connected to the edge; null when the image already has transparency.
export function outerBackground(data,width,height,tolerance=TOLERANCE){
 if(hasTransparency(data))return null;
 const [r,g,b]=cornerColor(data,width,height),mask=new Uint8Array(width*height),stack=[];
 const near=p=>{const i=p*4;return Math.abs(data[i]-r)<=tolerance&&Math.abs(data[i+1]-g)<=tolerance&&Math.abs(data[i+2]-b)<=tolerance;};
 const seed=p=>{if(!mask[p]&&near(p)){mask[p]=1;stack.push(p);}};
 for(let x=0;x<width;x++){seed(x);seed((height-1)*width+x);}
 for(let y=0;y<height;y++){seed(y*width);seed(y*width+width-1);}
 while(stack.length){
  const p=stack.pop(),x=p%width;
  if(x>0)seed(p-1);if(x<width-1)seed(p+1);if(p>=width)seed(p-width);if(p<width*(height-1))seed(p+width);
 }
 return mask;
}

// Rows that contain the character: alpha >= 32, or anything that is not the outer background.
export function characterRows(data,width,height){
 const mask=outerBackground(data,width,height);let top=height,bottom=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x;
  if(mask?!mask[p]:data[p*4+3]>=32){top=Math.min(top,y);bottom=Math.max(bottom,y+1);break;}
 }
 return top<bottom?{top,bottom}:null;
}

// For display only: make the outer background transparent in place. Returns the cleared count.
export function clearOuterBackground(data,width,height){
 const mask=outerBackground(data,width,height);if(!mask)return 0;let count=0;
 for(let p=0;p<mask.length;p++)if(mask[p]){data[p*4+3]=0;count++;}
 return count;
}
