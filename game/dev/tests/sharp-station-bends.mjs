import assert from 'node:assert/strict';
import {Network,STEP,measuredPath} from '../../src/network.mjs';

function fixture(departure,{rider=false,boarding=false}={}){
  const n=new Network(0,'Creative',910);
  n.city.water=[];
  const [a,b,c]=n.s.stations;
  Object.assign(a,{x:-145,y:400});
  Object.assign(b,{x:0,y:400});
  Object.assign(c,{x:145,y:400});
  for(const p of n.s.stations){p.queue=[];p.demand=1e6;p.origin={x:p.x,y:p.y};}
  assert.equal(n.edit(0,[a.id,b.id,c.id]),'');
  const route=n.route(0),paths=n.geo.lines.get(0);
  // Same lengths for both fixtures: only the station heading changes.
  for(const [from,to,approach,start] of [
    [a,b,0,0],[b,c,0,departure],[b,a,Math.PI,Math.PI],[c,b,departure+Math.PI,Math.PI]
  ])paths.set(from.id+':'+to.id,{...measuredPath([from,to]),from:from.id,to:to.id,approach,departure:start});
  const t=n.s.trains[0];
  Object.assign(t,{exchange:null,dwell:0,velocity:0,stopPlan:null});
  n.wantsOff=(_,r,p)=>r.shape===p.shape;
  n.eligible=()=>true;
  if(rider){n.addPassenger(a,c.shape);assert.equal(n.board(t,a),1);}
  if(boarding)n.addPassenger(b,c.shape);
  return {n,a,b,c,route,paths,t};
}

function atMiddle(f){
  const {n,b,t}=f;
  for(let i=0;i<1200&&t.from!==b.id;i++)n.tick(STEP);
  assert.equal(t.from,b.id,'train reached middle station');
  return n.s.time;
}

const straight=fixture(0),rightAngle=fixture(Math.PI/2),acute=fixture(3*Math.PI/4,{rider:true});
assert.equal(rightAngle.n.stationBendDelay(rightAngle.route,rightAngle.paths,rightAngle.b.id,1),0);
assert.equal(straight.n.stationBendDelay(straight.route,straight.paths,straight.b.id,1),0);
const {n,a,b,c,route,paths,t}=acute;
const delay=n.stationBendDelay(route,paths,b.id,1);
assert(delay>n.bendHold());
assert.equal(n.stationBendDelay(route,paths,b.id,-1),delay,'same hold running in reverse');
assert.equal(n.stationBendDelay(route,paths,c.id,1),0,'terminal reversal is handled separately');
assert(n.sharpStationBend(measuredPath([{x:-100,y:0},{x:0,y:0}]),
  measuredPath([{x:0,y:0},{x:-100,y:100}])), 'saved path without metadata is supported');
const eta=(f)=>f.n.departures(f.route,[f.t],f.paths).get('0/'+f.b.id+'/1');
assert(Math.abs(eta(acute)-eta(straight)-delay)<1e-8,'departure ETA includes the stop');
n.dirty=straight.n.dirty=true;n.graph();straight.n.graph();
assert(Math.abs(n.cost[c.shape].get('0/'+b.id+'/1')-
  straight.n.cost[straight.c.shape].get('0/'+straight.b.id+'/1')-delay)<1e-8,'route cost includes the stop');

const straightArrival=atMiddle(straight),bendArrival=atMiddle(acute);
assert(straight.t.velocity>0&&straight.t.passStops===1,'quiet straight station is passed normally');
assert(bendArrival>straightArrival,'train brakes on the approach');
assert.equal(t.velocity,0);
assert.equal(t.distance,0);
assert.equal(t.exchange,null,'no fake passenger exchange');
assert.equal(t.dwell,n.bendHold());
assert.deepEqual(t.people[0].intermediate,{stops:1,seconds:n.bendHold()});
for(let i=0;i<12;i++)n.tick(STEP);
assert.equal(t.velocity,0,'held at a full stop before accelerating');
for(let i=0;i<2000&&n.s.score===0;i++)n.tick(STEP);
assert.equal(n.s.score,1,'through rider still reaches the final station');
assert.equal(n.statistics().intermediateStops.average,1);

const reverse=fixture(3*Math.PI/4);
Object.assign(reverse.t,{from:reverse.c.id,to:reverse.b.id,dir:-1});
atMiddle(reverse);
assert.equal(reverse.t.velocity,0);
assert.equal(reverse.t.dwell,reverse.n.bendHold());
assert.equal(reverse.t.to,reverse.a.id);

const busy=fixture(3*Math.PI/4,{boarding:true});
atMiddle(busy);
assert.equal(busy.t.velocity,0);
assert(busy.t.exchange,'normal passenger service happens when needed');
for(let i=0;i<600&&busy.t.exchange;i++)busy.n.tick(STEP);
assert.equal(busy.t.people.length,1);
assert.equal(busy.t.exchange,null);
console.log('PASS acute turns brake to zero in both directions, dwell without fictitious exchanges, and count in ETA and through-rider statistics.');
