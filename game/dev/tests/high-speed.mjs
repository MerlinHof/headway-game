import assert from 'node:assert/strict';
import {Network,STEP,pathOf} from '../../src/network.mjs';
import {vehiclePresentation} from '../../src/map.mjs';
import {expressCurveLimit,expressTripTime,EXPRESS_SPEED} from '../../src/track-speed.mjs';

const n=new Network(0,'Creative',821);
assert.equal(n.s.stock.express,0);
const day1=n.dayLength;
const live=new Network(0,'Standard',821);
for(const p of live.s.stations){p.queue=[];p.demand=Infinity;}
const advance=day=>{
  live.s.time=day*day1-STEP;
  live.tick(STEP);
  assert.equal(live.s.reward.length,2);
};
const extend=count=>{
  while(live.s.stations.length<count){
    const id=live.s.stations.length,x=800+id*110,y=720;
    live.addStation(x,y,id%3,0,{x,y});
    live.s.stations.at(-1).demand=Infinity;
  }
};
live.s.spawnAt=Infinity;
live.rand=()=>.999;
advance(1);
assert(!live.s.reward.includes('express'));
assert.equal(live.s.stock.express,0);
assert(live.reward(live.s.reward[0]));
extend(14);
advance(2);
assert(!live.s.reward.includes('express'));
assert(!live.reward('express'));
assert(live.reward(live.s.reward[0]));
extend(15);
advance(3);
assert(live.s.reward.includes('express'),'eligible at exactly 15 total stations');
assert(live.reward('express'));
live.rand=()=>0;
advance(4);
assert(!live.s.reward.includes('express'),'an express is not guaranteed');
assert(live.reward(live.s.reward[0]));
live.rand=()=>.999;
advance(5);
assert(live.reward('express'));
advance(6);
assert(!live.s.reward.includes('express'),'two in reserve are enough to hit the cap');
const old=new Network(0,'Standard',821);
old.s.reward=['car','cross','express'];
const resumed=new Network(0,'Standard',821,structuredClone(old.s));
assert.deepEqual(resumed.s.reward,['car','cross'],'old early reward cannot grant an express');
old.s.stock.express=1;
assert.equal(new Network(0,'Standard',821,structuredClone(old.s)).s.stock.express,1,'already earned trains are kept');
n.s.stock.express=2;

n.city.water=[];n.city.islands=[];
n.s.stations=[];n.s.nextStation=0;n.s.time=0;
for(const [x,y] of [[-900,0],[900,0],[900,520]])n.addStation(x,y,0,0,{x,y});
for(const p of n.s.stations){p.queue=[];p.demand=1e6;}
assert.equal(n.edit(0,[0,1]),'');
n.storeTrain(n.s.trains[0]);
assert(n.addTrain(0,0,1,0,false,'express'));
const t=n.s.trains[0];
assert(n.upgrade('car',t));
assert.equal(n.s.stock.express,1);
let top=0,previous=0,braked=false,frames=0;
while(!t.reversed&&frames++<1300){
  n.tick(STEP);
  top=Math.max(top,t.velocity);
  braked ||= previous>t.velocity+.5&&t.distance>1000&&t.from===0;
  assert(Number.isFinite(t.velocity)&&Number.isFinite(t.distance));
  previous=t.velocity;
}
assert(Math.abs(top/n.city.speed-EXPRESS_SPEED)<1e-8,'reaches 3.6× on a long straight');
assert(braked&&t.reversed&&t.velocity===0,'brakes before terminal and reverses');
assert.equal(vehiclePresentation(t,0).taperLeft,1);
assert.equal(vehiclePresentation(t,1).taperLeft,0);
assert.equal(vehiclePresentation(t,1,false,.5).taperRight,.5,'old nose fades during the reversal');
assert.equal(vehiclePresentation(t,0,false,.5).taperLeft,.5,'new nose grows during the reversal');

const paused=structuredClone(n.s);paused.paused=true;delete paused.terrainSeed;
const saved=new Network(0,'Creative',321,paused);
const loaded=saved.s.trains[0];
assert.equal(loaded.kind,'express');
assert.equal(loaded.cars,1);
assert.equal(saved.expressFleet(),2);
assert(!saved.dailyRewardOptions().includes('express'),'deployed trains count toward the cap');
assert(saved.moveTrain(loaded,{storage:true}));
saved.s.paused=false;saved.tick(STEP);
assert.equal(saved.s.stock.express,2);
assert.equal(saved.s.stock.car,n.s.stock.car+1);
const base=n.city.speed;
const plain=pathOf([{x:0,y:0},{x:900,y:0}]);
const elbow=pathOf([{x:0,y:0},{x:420,y:0},{x:420,y:420}],true);
assert.equal(expressCurveLimit(elbow,420,base),base*EXPRESS_SPEED*.8);
assert(expressCurveLimit(elbow,395,base)<base*EXPRESS_SPEED);
assert(expressTripTime(plain,base)<plain.length/base*.55);
const sameLength=pathOf([{x:0,y:0},{x:elbow.length,y:0}]);
assert(expressTripTime(elbow,base)>expressTripTime(sameLength,base),'the timetable prices a sharp curve');
console.log('PASS daily express reward choices and fleet cap, dispatch/recovery, reversal, brake curves, and timetable.');
