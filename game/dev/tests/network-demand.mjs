import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';
import {CITY_DAY} from '../../src/daylight.mjs';
import {networkDemand,stationMarket,tripDestination} from '../../src/commute.mjs';

assert.equal(networkDemand(3),1);
assert(networkDemand(48)>networkDemand(24)&&networkDemand(48)<2*networkDemand(24));
assert(networkDemand(144)>1.9*networkDemand(48),'passenger growth does not stop');
const downtown={x:0,y:0,activity:1,born:0,shape:1};
const homes={x:400,y:0,activity:1,born:0,shape:0};
const morning=0,evening=(17.6-8)*CITY_DAY/24;
assert(stationMarket(homes,morning,1).origin>stationMarket(homes,evening,1).origin);
assert(stationMarket(downtown,morning,1).attraction>stationMarket(downtown,evening,1).attraction);
assert(stationMarket({...homes,born:100},101,1).origin<stationMarket(homes,101,1).origin);
const destinations=[homes,{...downtown,x:330},{...downtown,shape:2,x:-380}];
const options=tripDestination(homes,destinations,destinations.map(p=>stationMarket(p,morning,1)));
assert(options[0][1]>options[1][1]*2.5&&options[1][1]>0);

function makeNetwork(count,fleet,seed=89){
  const n=new Network(0,'Creative',seed);
  n.city={...n.city,water:[]};
  const radius=60*count/(Math.PI*2);
  n.s.stations=[];
  n.s.nextStation=0;
  for(let i=0;i<count;i++){
    const angle=i*Math.PI*2/count,x=radius*Math.cos(angle),y=radius*Math.sin(angle);
    n.addStation(x,y,i%3,0,{x,y});
  }
  n.s.time=16*CITY_DAY;
  n.s.stock.loco=35;
  if(fleet){
    assert.equal(n.edit(0,n.s.stations.map(p=>p.id),true),'');
    const route=n.s.stations.map(p=>p.id);
    for(let i=1;i<fleet;i++){
      const a=Math.floor(i*count/fleet),line=Math.floor(i/5);
      if(i%5===0)assert.equal(n.edit(line,[...route.slice(a),...route.slice(0,a)],true),'');
      else assert(n.addTrain(line,a,(a+1)%count,0));
    }
    for(const t of n.s.trains)assert(n.upgrade('car',t));
  }
  return n;
}
function measure(count,fleet,seed=89){
  const n=makeNetwork(count,fleet,seed),before=n.s.records.generated;
  let crowded=0,observations=0;
  for(let i=0;i<Math.round(3*CITY_DAY/STEP);i++){
    n.tick(STEP);
    if(i>2*CITY_DAY/STEP&&i%60===0){
      crowded+=n.s.stations.filter(p=>p.queue.length>=n.crowdLimit(p)).length;
      observations+=count;
    }
  }
  return {generated:n.s.records.generated-before,delivered:n.s.score,crowd:crowded/observations};
}
for(const count of [12,24,48]){
  const served=measure(count,Math.ceil(count/5));
  const sparse=measure(count,0);
  console.log(count,served,sparse);
  assert(served.generated>0&&served.generated===sparse.generated,'trip demand does not adapt to the player fleet');
  assert(served.delivered>.7*served.generated,`${count} stops with frequent service delivers most riders: ${JSON.stringify(served)}`);
  assert(served.crowd<.15&&sparse.crowd>=served.crowd&&sparse.delivered===0,'good service controls queues but no service still crowds');
}
