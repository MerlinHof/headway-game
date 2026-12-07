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
const held=fixture(),unregulated=fixture();
unregulated.n.holdDeparture=()=>false;
for(let i=0;i<60;i++){
  held.n.tick(STEP);
  unregulated.n.tick(STEP);
}
assert.equal(held.following.distance,0);
assert(unregulated.following.distance>0);
for(let i=0;i<120;i++){
  held.n.tick(STEP);
  unregulated.n.tick(STEP);
}
const gap=fixture=>fixture.leader.distance-fixture.following.distance;
assert(!held.following.exchange,'the follower released');
assert(gap(held)>gap(unregulated)+22,'holding opens meaningful service spacing');
console.log('After busy stop model: observed front-to-front spacing',gap(unregulated).toFixed(1),'→',gap(held).toFixed(1));

const opposing=fixture();
Object.assign(opposing.leader,{from:2,to:1,dir:-1,distance:460});
opposing.n.primeTrail(opposing.leader);
opposing.n.tick(STEP);
assert(!opposing.following.exchange,'passing opposing service never triggers holds');

const blocked=fixture();
blocked.leader.dwell=10;
blocked.n.tick(STEP);
assert(blocked.following.exchange.holdUntil>0);
const snap=structuredClone(blocked.n.s);
const resumed=new Network(0,'Creative',233,snap);
resumed.city.water=[];
for(let i=0;i<175;i++)blocked.n.tick(STEP);
assert(!blocked.following.exchange,'hold expires even when leader remains stopped');
assert(resumed.s.trains[0].exchange.holdUntil===snap.trains[0].exchange.holdUntil,'remaining hold can be restored');
