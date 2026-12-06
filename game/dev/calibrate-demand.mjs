import assert from 'node:assert/strict';
import {Network,STEP} from '../src/network.mjs';
import {CITY_DAY} from '../src/daylight.mjs';
import {DEMAND_TUNING} from '../src/commute.mjs';

function makeNetwork(count,fleet,seed=89,demand=1){
  const n=new Network(0,'Creative',seed,null,{demand});
  n.city={...n.city,water:[]};
  const radius=60*count/(Math.PI*2);
  n.s.stations=[];
  n.s.nextStation=0;
  for(let i=0;i<count;i++){
    const angle=i*Math.PI*2/count,x=radius*Math.cos(angle),y=radius*Math.sin(angle);
    n.addStation(x,y,i%3,0,{x,y});
  }
  n.s.time=16*CITY_DAY;
  n.s.stock.loco=40;
  if(fleet){
    assert.equal(n.edit(0,n.s.stations.map(p=>p.id),true),'');
    for(let i=1;i<fleet;i++){
      const a=Math.floor(i*count/fleet);
      assert(n.addTrain(0,a,(a+1)%count,0));
    }
    for(const t of n.s.trains)assert(n.upgrade('car',t));
  }
  return n;
}
function measure(count,fleet,seed=89,demand=1){
  const n=makeNetwork(count,fleet,seed,demand),before=n.s.records.generated;
  let crowded=0, observations=0, busy=0, load=0, capacity=0;
  for(let i=0;i<Math.round(3*CITY_DAY/STEP);i++){
    n.tick(STEP);
    if(i>2*CITY_DAY/STEP&&i%60===0){
      crowded+=n.s.stations.filter(p=>p.queue.length>=n.crowdLimit(p)).length;
      observations+=count;
      busy+=n.s.stations.filter(p=>p.queue.length>0).length;
      load+=n.s.trains.reduce((sum,t)=>sum+t.people.length,0);
      capacity+=n.s.trains.reduce((sum,t)=>sum+n.capacity(t),0);
    }
  }
  return {generated:n.s.records.generated-before,delivered:n.s.score,crowd:crowded/observations,busy:busy/observations,load:load/(capacity||1)};
}
console.log("factor stops | frequent: busy load crowded delivered | sparse: busy load crowded delivered (mean/max % across seeds)");
const sizes=[12,24,48], seeds=(process.argv.includes('--holdout')?[43,137,827]:[31,89,701]);
for(const factor of (Number(process.argv[2])?[Number(process.argv[2])/DEMAND_TUNING]:[1,1.15,1.25,1.35,1.45].map(f=>f/DEMAND_TUNING))){
 for(const count of sizes){
  const good=seeds.map(seed=>measure(count,Math.ceil(count/9),seed,factor));
  const poor=seeds.map(seed=>measure(count,Math.max(1,Math.floor(count/21)),seed,factor));
  const summary=cases=>['busy','load','crowd','delivery'].map(key=>{
    const values=cases.map(x=>key==='delivery'?x.delivered/x.generated:x[key]);
    return [values.reduce((a,b)=>a+b)/values.length,Math.max(...values)].map(x=>Math.round(x*100)).join('/');
  }).join(' ');
  console.log((factor*DEMAND_TUNING).toFixed(2),count,summary(good),summary(poor));
 }
}
