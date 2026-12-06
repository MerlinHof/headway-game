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
const shoreDetailCache=new WeakMap();
export function detailedWater(city){
  if(shoreDetailCache.has(city.water))return shoreDetailCache.get(city.water);
  const banks=displayWater(city);
  const results=banks.map((poly,bank)=>poly.flatMap((p,i)=>{
    const q=poly[(i+1)%poly.length], dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy);
    if(length<44||p.some(x=>Math.abs(x)>1100)||q.some(x=>Math.abs(x)>1100)||
       (Math.abs(dy)<1&&Math.min(p[1],q[1])>580))return [p];
    // Small groups of inlets and quays; leave open stretches between them.
    const variant=(i*17+bank*11+city.id*7)%13;

    const count=Math.min(variant%3+1,Math.floor(length/40)),zone=length*.52;
    const step=zone/count,start=length*(variant%2?.28:.15),out=[p];
    const at=(d,h=0)=>[p[0]+(dx*d-dy*h)/length,p[1]+(dy*d+dx*h)/length];
    for(let k=0;k<count;k++){
      const a=start+k*step,b=a+Math.min(step*.56,9+(variant+k)%5*3),depth=(variant%4===0?-1:1)*(7+(variant*3+k*5)%14);
      out.push(at(a),at(a+.85,depth*.84),at(a+2.6,depth),at(b-1.6,depth),at(b+.15,depth*.9),at(b+.8));
    }
    return out;
  }));
  shoreDetailCache.set(city.water,results);
  return results;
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
