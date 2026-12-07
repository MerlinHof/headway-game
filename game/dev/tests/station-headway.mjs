import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';

function fixture(){
  const n=new Network(0,'Creative',233,null,{},true);
  n.city={...n.city,water:[]};
  const stops=[[0,0],[500,0],[1000,0]];
  for(const [i,p] of n.s.stations.entries()){
    [p.x,p.y]=stops[i];p.demand=1e9;p.queue=[];
  }
  assert.equal(n.edit(0,[0,1,2]),'');
  assert(n.addTrain(0,1,2,.15));
  const [following,leader]=n.s.trains;
  Object.assign(following,{from:1,to:2,dir:1,distance:0,prev:0,exchange:null,dwell:0});
  n.primeTrail(following);
  n.startExchange(following,n.s.stations[1],[2,1],true);
  following.exchange.stage='leave';following.exchange.ready=0;
  Object.assign(leader,{dwell:0,velocity:n.city.speed});
  return {n,following,leader};
}
const {n,following,leader}=fixture();
leader.dwell=25;
// Even old saves with a hold scheduled in the future can now depart.
following.exchange.holdUntil=20;following.exchange.holdCheck=20;
for(let i=0;i<60;i++)n.tick(STEP);
assert(!following.exchange,'a close leader does not hold a departure at the platform');
assert(following.distance>0,'the follower continues moving when physically clear');
for(let i=0;i<14/STEP;i++)n.tick(STEP);
const gap=n.interval(leader,leader.distance,true).rear-n.interval(following,following.distance,true).nose;
assert(gap>=15-1e-8,'the follower still leaves clearance behind a stopped train');

// On a shuttle a busy terminal can hold one train at every turnaround.
// Headway recovery must continue working under this repeated disturbance,
// not just after a single abnormally long stop on a circular track.
function busyShuttle(count){
  const n=new Network(0,'Creative',233,null,{},true);
  n.city={...n.city,water:[]};
  n.addStation(540,0,3,0,{x:540,y:0});
  for(const [i,p] of n.s.stations.entries()){
    p.x=i*180;p.y=0;p.demand=1e9;p.queue=[];
  }
  assert.equal(n.edit(0,[0,1,2,3]),'');
  for(let i=1;i<count;i++)assert(n.addTrain(0,0,1,.1+i*.06));
  const delayed=new WeakSet(),length=n.axis(0).length*2;
  let delayCount=0,total=0,samples=0;
  for(let tick=0;tick<240/STEP;tick++){
    const exchange=n.s.trains[0].exchange;
    if(exchange?.stage==='leave'&&!delayed.has(exchange)){
      delayed.add(exchange);exchange.ready+=3;delayCount++;
    }
    n.tick(STEP);
    if(tick>=60/STEP&&tick%60===59){
      const phases=n.s.trains.map(train=>{
        const position=n.interval(train);
        return position.dir===1?position.front:length-position.front;
      }).sort((a,b)=>a-b);
      const gaps=phases.map((point,i)=>(phases[i+1]??(phases[0]+length))-point);
      total+=Math.min(...gaps);samples++;
    }
  }
  assert(delayCount>=15,'tested repeated terminal dwell, not a single perturbation');
  return total/samples;
}
for(const [count,baseline,min] of [[2,75.4,150],[3,58,62],[5,30.6,34]]){
  const actual=busyShuttle(count);
  assert(actual>min,`${count} trains: minimum mean cycle gap ${actual.toFixed(1)} must beat ${baseline} baseline`);
  console.log(`PASS busy shuttle: ${count} trains, mean minimum cycle gap ${baseline} → ${actual.toFixed(1)}.`);
}
