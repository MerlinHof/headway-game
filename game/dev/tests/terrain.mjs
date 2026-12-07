import assert from 'node:assert/strict';
import {Network,CITIES,shoreClear,wet} from '../../src/network.mjs';
import {reliefContours,sunlight} from '../../src/terrain.mjs';
import {MapView,roundedOutline} from '../../src/map.mjs';
for(const c of CITIES){
  const n=new Network(c.id,'Standard',642,null,{},true);
  assert.equal(n.city.water,c.water);
  assert(c.water.length>=4,c.name+' has at least four distinct waterways');
  for(const raw of c.rawWater.filter(r=>r.every(([x,y])=>Math.abs(x)<2120&&Math.abs(y)<1510))){
    const center=raw.reduce((p,q)=>[p[0]+q[0]/raw.length,p[1]+q[1]/raw.length],[0,0]);
    assert(wet(n.city,...center),'regional lakes are part of the actual route planner');
  }
  assert(n.s.stations.every(p=>shoreClear(n.city,p)));
  assert(reliefContours(c.id).every(path=>path.length===64));
}
const offsets=[];
const paint=new Proxy({}, {get(obj,key){
  if(key==='translate')return (...pt)=>offsets.push(pt);
  return obj[key]??(()=>{});
}});
const train={cars:1}, scale=1.6;
const poses=[{x:36,y:63,angle:0},{x:41,y:12,angle:Math.PI*.83}];
MapView.prototype.trainShadows.call({ctx:paint},train,poses,scale);
for(let i=0;i<offsets.length;i++){
  const [x,y]=offsets[i],p=poses[i%2];
  assert(Math.abs((x-p.x)*sunlight[1]-(y-p.y)*sunlight[0])<1e-8);
  assert(x>p.x&&y>p.y);
}
console.log('PASS playable regional lakes in all cities and a fixed directional light across train headings.');

const {cityDistricts}=await import('../../src/terrain.mjs');
const {detailedWater}=await import('../../src/camera.mjs');
const signatures=new Set();
for(const city of CITIES){
  const layers=cityDistricts(city.id);
  assert.deepEqual(layers,cityDistricts(city.id),'districts do not depend on session or zoom');
  assert.equal(layers.filter(x=>x.kind==='park').length,5);
  assert.equal(layers.filter(x=>x.kind==='housing').length,4);
  const shore=detailedWater(city);
  const dry=([x,y])=>!shore.some(poly=>poly.reduce((inside,[px,py],i)=>{
    const [qx,qy]=poly.at(i-1);
    return (py>y)!==(qy>y)&&x<(qx-px)*(y-py)/(qy-py)+px?!inside:inside;
  },false));
  for(const kind of ['park','housing']){
    assert(layers.filter(x=>x.kind===kind).some(x=>x.boundary.some(dry)),city.name+' has no visible '+kind);
  }
  assert(layers.filter(x=>x.kind==='housing').every(x=>x.buildings.length>=10));
  signatures.add(JSON.stringify(layers));
}
assert.equal(signatures.size,CITIES.length);
console.log('PASS every city has distinct, stable park and housing artwork on dry land.');

for(const c of CITIES){
  const n=new Network(c.id,'Standard',642);
  for(const bank of detailedWater(n.city)){
    const segments=[];
    let pen;
    roundedOutline({
      moveTo:(...at)=>{pen=at;},
      lineTo:(...at)=>{segments.push({start:pen,end:at});pen=at;},
      quadraticCurveTo:(x,y,...end)=>{segments.push({start:pen,end,control:[x,y]});pen=end;},
      closePath:()=>{}
    },bank,46);
    assert(segments.length>=6);
    for(const [i,a] of segments.entries()){
      const b=segments[(i+1)%segments.length];
      const p=a.control??a.start,q=b.control??b.end;
      const u=[a.end[0]-p[0],a.end[1]-p[1]],v=[q[0]-b.start[0],q[1]-b.start[1]];
      const lengths=Math.hypot(...u)*Math.hypot(...v);
      assert(lengths>0);
      assert((u[0]*v[0]+u[1]*v[1])/lengths>.999999,'shore segments join with matching tangents');
    }
  }
  const layers=cityDistricts(c.id),parks=layers.filter(d=>d.kind==='park');
  const area=({boundary:b})=>Math.abs(b.reduce((a,[x,y],i)=>a+x*b.at(i-1)[1]-y*b.at(i-1)[0],0)/2);
  assert(Math.max(...parks.map(area))>8*Math.min(...parks.map(area)));
  assert(layers.find(d=>d.kind==='downtown').buildings.length>20);
  assert(layers.find(d=>d.kind==='woods').trees.length>30);
}
console.log('PASS rounded waterways have continuous tangents, and district scales and detail vary in every city.');

const {atlasBackdrop,regionalTerrain,regionTileBounds,REGION_TILE}=await import('../../src/terrain.mjs');
// Photograph-sized portrait at the actual wide-zoom floor, plus panned views.
for(const [cx,cy] of [[0,0],[1320,900],[-1320,-900]]){
  const [x0,y0,x1,y1]=regionTileBounds(cx-2354,cy-4180,cx+2354,cy+4180);
  assert((x1-x0+1)*(y1-y0+1)<300);
  for(const [x,y] of [[x0,y0],[x1,y0],[x0,y1],[x1,y1]]){
    const terrain=regionalTerrain(1,x,y);
    assert.deepEqual(terrain,regionalTerrain(1,x,y));
    const nearby=Array.from({length:9},(_,i)=>regionalTerrain(1,x+i%3-1,y+Math.floor(i/3)-1)).flat();
    assert(nearby.some(d=>d.type==='woodland'||d.type==='farmland'));
    assert(terrain.flatMap(d=>d.ring).every(([px,py])=>
      px>x*REGION_TILE-460&&px<(x+1)*REGION_TILE+460&&py>y*REGION_TILE-460&&py<(y+1)*REGION_TILE+460));
  }
}
assert(Array.from({length:8},(_,i)=>regionalTerrain(1,i-4,-2)).flat().some(d=>d.type==='settlement')||cityDistricts(1).some(d=>d.kind==='housing'));
console.log('PASS regional terrain reaches all portrait zoom-out corners and pans, with deterministic scenery.');
const bbox=ring=>ring.reduce(([l,t,r,b],[x,y])=>
  [Math.min(l,x),Math.min(t,y),Math.max(r,x),Math.max(b,y)],[Infinity,Infinity,-Infinity,-Infinity]);
const patchArea=ring=>Math.abs(ring.reduce((s,[x,y],i)=>s+x*ring.at(i-1)[1]-y*ring.at(i-1)[0],0)/2);
for(const c of CITIES){
  const boxes=cityDistricts(c.id).map(d=>bbox(d.boundary)),areas=[];
  for(let y=-6;y<=6;y++)for(let x=-5;x<=5;x++){
    for(const {ring} of regionalTerrain(c.id,x,y)){
      areas.push(patchArea(ring));boxes.push(bbox(ring));
    }
  }
  for(const [i,[l,t,r,b]] of boxes.entries()){
    assert(!boxes.slice(0,i).some(([x,y,u,v])=>l<u&&r>x&&t<v&&b>y),
      c.name+' scenery footprints should not overlap');
  }
  areas.sort((a,b)=>a-b);
  const small=areas[Math.floor(areas.length*.15)],large=areas[Math.floor(areas.length*.95)];
  assert(large/small>=5&&large/small<=10,c.name+' mixes small and 5–10× larger regional patches');
}
console.log('PASS distinct city and regional patches do not overlap; upper patch areas are 5–10× small ones.');

const atlas=CITIES.map(c=>atlasBackdrop(c.id));
assert.equal(new Set(atlas.map(belts=>JSON.stringify(belts))).size,CITIES.length);
for(const belts of atlas){
  assert.deepEqual(new Set(belts.map(belt=>belt[5])),new Set(['forest','fields','heath']));
  assert(belts.every(([, ,rx,ry])=>rx>=650&&ry>=290));
}
console.log('PASS every city has a distinct kilometer-scale overview composition.');
