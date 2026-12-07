// The camera center stays near the city, but its viewport may show the
// surrounding land and water. This is separate from buildable geography.
import {LAND_LIMITS} from './geography.mjs';
const regular=LAND_LIMITS;
export const WATER_EXTENT=131072;
export function chartBounds(city){
  return city?.chart??regular;
}
export function cameraZoomMin(width,height){
  // Numerical/readability floor, not a crop to the authored map boundaries.
  return Math.max(Math.min(.06,(width-48)/(regular.right-regular.left)),width/(WATER_EXTENT-1600),height/(WATER_EXTENT-1600));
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
    if(length<44||length>2400||p.some(x=>Math.abs(x)>21000)||q.some(x=>Math.abs(x)>21000))return [p];
    // Broad, eased shoreline indentations instead of tiny perpendicular
    // quays. Zero displacement and slope at the ends avoid sawtooth banks.
    const variant=(i*17+bank*11+city.id*7)%13;
    const outside=Math.hypot(...p)>1500&&Math.hypot(...q)>1500;
    const start=length*.14,width=Math.min(length*.65,outside?550:145);
    const depth=(variant%4===0?-1:1)*Math.min(width*.085,outside?Math.min(city.id===1||city.id===9?10:29,12+variant*2):5+variant*.65);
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
    const q=poly[(i+1)%poly.length], cuts=[0,1];
    for(const [axis,seam] of sides){
      const t=(seam-p[axis])/(q[axis]-p[axis]);
      if(t>0&&t<1)cuts.push(t);
    }
    const parts=cuts.sort((a,b)=>a-b).map(t=>p.map((v,axis)=>v+t*(q[axis]-v)));
    const extend=point=>{
      const result=[...point];
      for(const [axis,seam,oldEnd] of sides){
        // Keep real shore geometry close to the chart; only the terminal
        // cross-section goes to the horizon. Spread far reaches along their
        // outgoing direction while leaving the first seam exactly unchanged.
        const fraction=(point[axis]-seam)/(oldEnd-seam);
        if(fraction>1e-10){
          const t=Math.min(1,fraction);
          result[axis]=seam+(Math.sign(oldEnd)*WATER_EXTENT-seam)*(t);
        }
      }
      return result;
    };
    return parts.slice(0,-1).flatMap((a,k)=>{
      const b=parts[k+1],u=extend(a),v=extend(b),out=[u];
      const side=sides.find(([axis,seam])=>Math.min(u[axis]*Math.sign(seam),v[axis]*Math.sign(seam))>=Math.abs(seam)-.01
        &&Math.abs(u[axis]-v[axis])>220&&Math.max(Math.abs(u[1-axis]),Math.abs(v[1-axis]))<3400);
      if(!side)return out;
      const [axis,seam]=side,sign=Math.sign(seam);
      // All nearby channels on the same side share the same eased drift:
      // each pair of banks remains parallel in the far reach and separate
      // channels cannot cross just because they continue off the chart.
      for(const d of [220,480,810,1220,1750,2500,3500,5100,7400,10800,15200,21900]){
        const position=seam+sign*d,t=(position-u[axis])/(v[axis]-u[axis]);
        if(t<=0||t>=1)continue;
        out.push(u.map((x,j)=>j===axis?position:x+(v[j]-x)*t));
      }
      out.splice(1,out.length-1,...out.slice(1).sort((a,b)=>(a[axis]-b[axis])*Math.sign(v[axis]-u[axis])));
      return out;
    });
  })).map(poly=>poly.map(p=>{
    const result=[...p];
    for(const [axis,seam] of sides){
      const d=(p[axis]-seam)*Math.sign(seam);
      if(d<1e-8||Math.abs(p[1-axis])>3400)continue;
      const phase=city.id*.91+(seam<0?1.39:0)+(axis?1.25:0);
      const envelope=(1-Math.exp(-d/1200))*Math.max(0,1-d/21900);
      result[1-axis]+=envelope*(510*Math.sin(d/1730+phase)+275*Math.sin(d/755+phase*.6));
    }
    return result;
  }));
  waterDisplayCache.set(city.water,polys);return polys;
}
