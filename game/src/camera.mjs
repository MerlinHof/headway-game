// The camera center stays near the city, but its viewport may show the
// surrounding land and water. This is separate from buildable geography.
const regular={left:-1320,right:1320,top:-900,bottom:900};
const charts=new Map([
  [5,{...regular,bottom:610}],
  [8,{...regular,top:-760,bottom:760}],
  [9,{...regular,bottom:850}]
]);
export const WATER_EXTENT=131072;
export function chartBounds(city){
  return charts.get(city?.id)??regular;
}
export function cameraZoomMin(width,height){
  // Numerical/readability floor, not a crop to the authored map boundaries.
  return Math.max(.075,width/(WATER_EXTENT-1600),height/(WATER_EXTENT-1600));
}
export function withinChart(p,city,padding=0){
  const b=chartBounds(city);
  return p.x>=b.left+padding&&p.x<=b.right-padding&&p.y>=b.top+padding&&p.y<=b.bottom-padding;
}
export function constrainCamera(cam,width,height,_anchor,bounds){
  const z=Math.max(cameraZoomMin(width,height),cam.z);
  return {x:Math.max(bounds.left,Math.min(bounds.right,cam.x)),
    y:Math.max(bounds.top,Math.min(bounds.bottom,cam.y)),z};
}
const waterDisplayCache=new WeakMap();
export function displayWater(city){
  if(waterDisplayCache.has(city.water))return waterDisplayCache.get(city.water);
  const {left,right,top,bottom}=chartBounds(city);
  const sides=city.id===8?[[1,top,-850],[1,bottom,850]]:
    [[0,left,-1400],[0,right,1400],...([5,9].includes(city.id)?[[1,bottom,city.id===5?650:900]]:[])];
  const polys=city.water.map(poly=>poly.flatMap((p,i)=>{
    const q=poly[(i+1)%poly.length], cuts=[0];
    for(const [axis,seam] of sides){
      const t=(seam-p[axis])/(q[axis]-p[axis]);
      if(t>0&&t<1)cuts.push(t);
    }
    // Preserve all bank segments inside the chart unchanged. Extend only
    // the outermost tails; permit calculations still use city.water.
    return cuts.sort((a,b)=>a-b).map(t=>{
      const point=p.map((v,axis)=>v+t*(q[axis]-v));
      for(const [axis,seam,oldEnd] of sides){
        const fraction=(point[axis]-seam)/(oldEnd-seam);
        if(fraction>1e-10)point[axis]=seam+fraction*(Math.sign(oldEnd)*WATER_EXTENT-seam);
      }
      return point;
    });
  }));
  waterDisplayCache.set(city.water,polys);return polys;
}
