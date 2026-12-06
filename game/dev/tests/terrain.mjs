import assert from 'node:assert/strict';
import {Network,CITIES,shoreClear,wet} from '../../src/network.mjs';
import {lakeOutline,reliefContours,sunlight} from '../../src/terrain.mjs';
import {MapView} from '../../src/map.mjs';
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
