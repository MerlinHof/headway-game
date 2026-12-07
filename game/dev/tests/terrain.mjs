import assert from 'node:assert/strict';
import {Network,CITIES,shoreClear,wet} from '../../src/network.mjs';
import {lakeOutline,reliefContours,sunlight} from '../../src/terrain.mjs';
import {MapView,roundedOutline} from '../../src/map.mjs';
for(const c of CITIES){
  const n=new Network(c.id,'Standard',642);
  const old=JSON.parse(JSON.stringify(n.s));delete old.terrain;
  const previous=new Network(c.id,'Standard',642,old);
  assert.equal(previous.city.water,c.water,'old runs keep exact waterways');
  assert.equal(n.city.water.length,c.water.length+1,c.name);
  const points=lakeOutline(c.id);
  const center=points.reduce((p,q)=>[p[0]+q[0]/points.length,p[1]+q[1]/points.length],[0,0]);
  assert(!wet(c,...center)&&wet(n.city,...center),'lake participates in path planning');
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
console.log('PASS playing lakes in all cities, legacy waterways and a fixed directional light across train headings.');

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
    assert(layers.filter(x=>x.kind===kind).every(x=>x.boundary.some(dry)),city.name+' has a fully submerged '+kind);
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
