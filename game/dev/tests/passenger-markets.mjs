import assert from 'node:assert/strict';
import {Network,CITIES,STEP} from '../../src/network.mjs';
import {neighborhoodDensity,stationMarket,tripDestination,networkDemand} from '../../src/commute.mjs';

const stops=[
  ...Array.from({length:15},(_,id)=>({x:(id%5)*55-110,y:Math.floor(id/5)*65-65,shape:id<7?0:id<12?1:2,activity:1,born:0})),
  {x:950,y:0,shape:3,activity:1,born:0},
  {x:-900,y:0,shape:4,activity:1,born:0}
];
const density=neighborhoodDensity(stops);
const market=stops.map((p,i)=>stationMarket(p,0,1,154,density[i]));
assert(density[7]>density[15],'nearby homes and jobs increase local demand');
assert(market[7].origin>2*market[15].origin,'busy core has meaningfully more origin demand');
const totals=Array(5).fill(0);
for(const [i,p] of stops.entries()){
  const weights=tripDestination(p,stops,market);
  assert(!weights.some(([shape])=>shape===p.shape));
  const all=weights.reduce((sum,[,weight])=>sum+weight,0);
  for(const [shape,weight] of weights)totals[shape]+=market[i].origin*weight/all;
}
assert(totals[0]>totals[1]&&totals[1]>totals[2]&&totals[2]>totals[3]&&totals[3]>0&&totals[4]>0);
for(const n of [3,20,45,144]){
  assert(networkDemand(n+1)>networkDemand(n));
  assert(networkDemand(n)/((n/3)**.68)<=1.34+.00001);
}
for(const {id} of CITIES){
  const n=new Network(id,'Standard',17);
  let attempts=0;
  while(n.s.stations.length<45&&attempts++<200){n.s.time+=29;n.spawn();}
  assert.equal(n.s.stations.length,45);
  const shapes=n.s.stations.map(p=>p.shape),unique=shapes.filter(s=>s>=3);
  assert.deepEqual(unique.toSorted(),[3,4,5,6,7,8,9], 'all landmarks spawn once');
  const save=JSON.parse(JSON.stringify(n.s));
  const loaded=new Network(id,'Standard',17,save);
  assert.deepEqual(loaded.s.stations.map(p=>p.shape),shapes);
}
const old=new Network(0,'Creative',28);
old.s.stations[0].shape=3;old.s.stations[1].shape=3;
const resumed=new Network(0,'Creative',28,JSON.parse(JSON.stringify(old.s)));
assert.deepEqual(resumed.s.stations.map(p=>p.shape),[3,3,2],'legacy landmark stations and queues stay intact');
resumed.tick(STEP);
console.log('PASS denser neighborhoods, common destination hierarchy, singleton landmarks, and legacy save continuity.');
