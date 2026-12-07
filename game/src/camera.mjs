// The camera center stays near the city, but its viewport may show the
// surrounding land and water. This is separate from buildable geography.
const regular={left:-2120,right:2120,top:-1510,bottom:1510};
export const WATER_EXTENT=131072;
export function chartBounds(city){
  return city?.chart??regular;
}
export function cameraZoomMin(width,height){
  // Numerical/readability floor, not a crop to the authored map boundaries.
  return Math.max(.06,width/(WATER_EXTENT-1600),height/(WATER_EXTENT-1600));
}
// Reserve a little space around the symbols and fit to the limiting axis.
// The zoom-out stop always leaves 50% more room than fit, at every aspect ratio.
export function cityCameraFit(points,width,height,top=0,bottom=0){
  let left=Infinity,right=-Infinity,north=Infinity,south=-Infinity;
  for(const p of points){
    left=Math.min(left,p.x);right=Math.max(right,p.x);
    north=Math.min(north,p.y);south=Math.max(south,p.y);
  }
  if(!points.length)left=right=north=south=0;
  const usable=Math.max(1,height-top-bottom-12);
  const x=(left+right)/2,y=(north+south)/2;
  const z=Math.min(1.55,Math.max(1,width-24)/Math.max(382,right-left+124),Math.max(1,usable-16)/Math.max(220,south-north+74));
  return {x,y,z,spanX:right-left,spanY:south-north,anchor:[.5,top>0?(top+usable/2)/height:.48],minimum:Math.max(cameraZoomMin(width,height),z/1.5)};
}
export function withinChart(p,city,padding=0){
  const b=chartBounds(city);
  return p.x>=b.left+padding&&p.x<=b.right-padding&&p.y>=b.top+padding&&p.y<=b.bottom-padding;
}
export function constrainCamera(cam,width,height,_anchor,bounds,minimum=cameraZoomMin(width,height)){
  const z=Math.max(minimum,cam.z);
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
    // Broad, eased shoreline indentations instead of tiny perpendicular
    // quays. Zero displacement and slope at the ends avoid sawtooth banks.
    const variant=(i*17+bank*11+city.id*7)%13;
    const start=length*.18, width=Math.min(length*.64,130);
    const depth=(variant%4===0?-1:1)*Math.min(width*.12,5+variant*.65);
    const out=[p];
    for(let k=0;k<=10;k++){
      const t=k/10,d=start+width*t,h=depth*Math.sin(Math.PI*t)**2;
      out.push([p[0]+(dx*d-dy*h)/length,p[1]+(dy*d+dx*h)/length]);
    }
    return out;
  }));
  shoreDetailCache.set(city.water,results);
  return results;
}
const waterDisplayCache=new WeakMap();
export function displayWater(city){
  if(waterDisplayCache.has(city.water))return waterDisplayCache.get(city.water);
  const sides=city.waterSeams??[];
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
