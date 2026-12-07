import assert from 'node:assert/strict';
import {Network,STEP,pathOf} from '../../src/network.mjs';
import {vehiclePresentation} from '../../src/map.mjs';
import {expressCurveLimit,expressTripTime,EXPRESS_SPEED} from '../../src/track-speed.mjs';

const n=new Network(0,'Creative',821);
assert.equal(n.s.stock.express,0);
n.s.time=n.dayLength*3;
assert.equal(n.unlockExpress(),false,'the day alone cannot unlock an express');
n.geo.memberships=new Map(Array.from({length:18},(_,i)=>[i,[0]]));
n.s.time=n.dayLength*3-.1;
assert.equal(n.unlockExpress(),false,'a large network on day 3 does not unlock it');
n.s.time+=.1;
assert(n.unlockExpress());
assert.equal(n.s.stock.express,1);
assert(!n.unlockExpress());
n.geo.memberships=new Map(Array.from({length:30},(_,i)=>[i,[0]]));
n.s.time=n.dayLength*6;
assert(n.unlockExpress());
assert.equal(n.s.stock.express,2);
assert(!n.unlockExpress(),'there is no third grant');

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
assert.equal(saved.s.expressGranted,2);
assert(saved.moveTrain(loaded,{storage:true}));
saved.s.paused=false;saved.tick(STEP);
assert.equal(saved.s.stock.express,2);
assert.equal(saved.s.stock.car,n.s.stock.car+1);
const base=n.city.speed;
const plain=pathOf([{x:0,y:0},{x:900,y:0}]);
const elbow=pathOf([{x:0,y:0},{x:420,y:0},{x:420,y:420}],true);
assert(expressCurveLimit(elbow,420,base)<base);
assert(expressCurveLimit(elbow,330,base)<base*EXPRESS_SPEED);
assert(expressTripTime(plain,base)<plain.length/base*.55);
assert(expressTripTime(elbow,base)>expressTripTime(plain,base),'the timetable prices a curved leg more slowly');
console.log('PASS express unlocks and fleet cap, dispatch/recovery, reversal, brake curves, and timetable.');
