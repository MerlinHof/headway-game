import assert from 'node:assert/strict';
import {CITIES,wet} from '../../src/network.mjs';
import {cityLandscape,regionalTerrain,reliefLandforms} from '../../src/terrain.mjs';

const bounds=ring=>ring.reduce(([l,t,r,b],[x,y])=>[
  Math.min(l,x),Math.min(t,y),Math.max(r,x),Math.max(b,y)
],[Infinity,Infinity,-Infinity,-Infinity]);
const overlaps=([l,t,r,b],[p,q,s,u])=>l<s&&r>p&&t<u&&b>q;
const footprint=ring=>Math.abs(ring.reduce((acc,[x,y],i)=>{
  const [a,b]=ring[(i+1)%ring.length];return acc+x*b-y*a;
},0))/2;
for(const city of CITIES){
  const macro=cityLandscape(city.id);
  assert.equal(macro.length,4,city.name+' retains all four macroscopic regions');
  for(const [i,region] of macro.entries()){
    assert(!macro.slice(0,i).some(other=>overlaps(region.bounds,other.bounds)),city.name+' has stacked districts');
    assert(region.ring.filter(p=>!wet(city,...p)).length>20,city.name+' buried a whole region in water');
  }
  for(const type of ['forest','urban','fields']){
    const region=macro.find(region=>region.type===type);
    assert(region&&Math.max(region.bounds[2]-region.bounds[0],region.bounds[3]-region.bounds[1])>=850);
    assert(footprint(region.ring)>=245_000,city.name+' uses small blobs for '+type);
  }
  const area=[];
  for(let y=-4;y<=3;y++)for(let x=-5;x<=4;x++)for(const r of regionalTerrain(city.id,x,y)){
    assert(!macro.some(region=>overlaps(region.bounds,bounds(r.ring))),city.name+' fills the same terrain twice');
    area.push(footprint(r.ring));
  }
  assert(Math.max(...area)>5*Math.min(...area),city.name+' loses local size variety');
  assert(reliefLandforms(city.id).some(({center:[x,y],reach,rings})=>
    Math.hypot(x,y)>850&&reach>200&&rings.length===8),'Needs hills beyond the starting map');
}
console.log('PASS 10 cities have dry kilometer-scale land-use belts, varied smaller patches, and satellite hills.');
