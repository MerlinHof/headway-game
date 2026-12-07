import assert from 'node:assert/strict';
import {naturalStationShape} from '../../src/commute.mjs';

const site={x:0,y:0};
const neighbors=[{x:80,y:0,shape:1},{x:60,y:70,shape:1}];
function histogram(stations,at){
  const count=[0,0,0];
  for(let i=0;i<10000;i++)
    count[naturalStationShape((i+.5)/10000,()=>.5,stations,at)]++;
  return count;
}
assert.deepEqual(histogram(neighbors),[4800,3000,2200]);
assert.deepEqual(histogram(neighbors.slice(0,1),site),[4800,3000,2200],
  'one nearby match does not affect a second station of that shape');
const local=histogram(neighbors,site);
assert(local[1]>0&&local[1]<60,'a third nearby triangle is unlikely but still possible');
assert(local[0]>local[2]&&local[2]>0,'the other shapes still spawn randomly');
assert.deepEqual(histogram(neighbors,{x:300,y:0}),[4800,3000,2200]);
assert.equal(naturalStationShape(.9,()=>0,Array(6).fill(neighbors[0]),site),3,
  'local balance never changes landmark entitlement');
console.log('Nearby triangle probability:',local[1]/100+'% (normally 30%)');
