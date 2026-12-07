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
