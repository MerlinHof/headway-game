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

for(const kind of ['loco','express']){
  for(const [angle,sharp] of [[0,false],[Math.PI/4,false],[Math.PI/2,true],[3*Math.PI/4,true]]){
    const f=fixture(angle,{rider:true}),{n,a,b,c,route,paths,t}=f;
    const length=900;
    for(const [from,to,approach,start] of [
      [a,b,0,0],[b,c,0,angle],[b,a,Math.PI,Math.PI],[c,b,angle+Math.PI,Math.PI]
    ]){
      const shape=measuredPath([{x:0,y:0},{x:length,y:0}]);
      paths.set(from.id+':'+to.id,{...shape,from:from.id,to:to.id,approach,departure:start});
    }
    t.kind=kind;
    const cruise=n.trainCruise(t);
    const delay=n.stationBendDelay(route,paths,b.id,1,t);
    assert.equal(delay>0,sharp);
    assert.equal(n.stationBendDelay(route,paths,b.id,-1,t),delay);
    assert.equal(n.stationBendDelay(route,paths,c.id,1,t),0);
    atMiddle(f);
    assert(Math.abs(t.velocity/cruise-(sharp?.8:1))<.015,kind+' rolling speed at '+angle);
    assert(!t.exchange&&t.dwell===0&&t.passStops===1,'no technical stop');
    assert.deepEqual(t.people[0].intermediate,{stops:0,seconds:0});
  }
}
const busy=fixture(3*Math.PI/4,{boarding:true});
atMiddle(busy);
assert.equal(busy.t.velocity,0);
assert(busy.t.exchange,'normal passenger service happens when needed');
for(let i=0;i<600&&busy.t.exchange;i++)busy.n.tick(STEP);
assert.equal(busy.t.people.length,1);
console.log('PASS both train types coast through gentle bends, roll through 90° and 135° bends at 80%, and still stop for passengers.');
