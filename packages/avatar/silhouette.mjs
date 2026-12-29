// The LOD gate and the workshop sample pixel centres in the same orthographic projection.
export function silhouette(points,lists,yaw,box,SIZE=512){
 const mask=new Uint8Array(SIZE*SIZE),c=Math.cos(yaw),s=Math.sin(yaw),k=SIZE*.96/box.span;
 lists.forEach((list,n)=>{
  const p=points[n],X=new Float32Array(p.length/3),Y=new Float32Array(p.length/3);
  for(let i=0;i<X.length;i++){X[i]=SIZE/2+((p[i*3]-box.x)*c+(p[i*3+2]-box.z)*s)*k;Y[i]=SIZE/2-(p[i*3+1]-box.y)*k;}
  for(let t=0;t<list.length;t+=3){
   const [i,j,l]=[list[t],list[t+1],list[t+2]],x0=Math.max(0,Math.floor(Math.min(X[i],X[j],X[l]))),x1=Math.min(SIZE-1,Math.ceil(Math.max(X[i],X[j],X[l]))),y0=Math.max(0,Math.floor(Math.min(Y[i],Y[j],Y[l]))),y1=Math.min(SIZE-1,Math.ceil(Math.max(Y[i],Y[j],Y[l])));
   const A=(X[j]-X[i])*(Y[l]-Y[i])-(X[l]-X[i])*(Y[j]-Y[i]);if(!A)continue;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const px=x+.5,py=y+.5,u=((X[j]-px)*(Y[l]-py)-(X[l]-px)*(Y[j]-py))/A,v=((X[l]-px)*(Y[i]-py)-(X[i]-px)*(Y[l]-py))/A;
    if(u>=0&&v>=0&&u+v<=1)mask[y*SIZE+x]=1;
   }
  }
 });
 return mask;
}

/** Reference only, model only and their intersection. No penalty for empty background. */
export function coverage(reference, model) {
  if (model.length !== reference.length) throw RangeError('Inconsistent masks')
  let missing = 0, extra = 0, both = 0
  for (let i = 0; i < model.length; i++) {
    if (reference[i]) {
      if (model[i]) both++
      else missing++
    } else if (model[i]) extra++
  }
  const union = missing + extra + both
  return { iou: union ? both / union : 1, both, missing, extra }
}
