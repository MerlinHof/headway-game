import assert from 'node:assert/strict';
import {Network,CITIES,STEP} from '../../src/network.mjs';
import {following} from '../../src/service.mjs';

const n=new Network(0,'Creative',233);
n.city={...CITIES[0],water:[]};
for(const [i,p] of n.s.stations.entries()){
  p.x=i*500;p.y=0;p.demand=1e6;
}
assert.equal(n.edit(0,[0,1,2]),'');
const starter=n.s.trains[0];
function train(id,cars,d,from=1,to=2){
  const t={...starter,id,cars,coaches:Array.from({length:cars},(_,i)=>id*10+i),
    from,to,dir:Math.sign(to-from),distance:d,prev:d,velocity:0,exchange:null,dwell:0,
    people:[],history:[],parked:null,stopPlan:false,reverseRequest:false};
  n.primeTrail(t);
  return t;
}
const footprint=t=>n.interval(t,t.distance,true);
const brake=(f,l)=>following(f,[f,l],n.city.speed);
for(const [from,to] of [[1,2],[1,0]]){
  const f=train(1,0,70,from,to);
  const empty=train(2,0,300,from,to);
  const long=train(2,3,300,from,to);
  const shortSpace=brake(footprint(f),footprint(empty)).space;
  const longSpace=brake(footprint(f),footprint(long)).space;
  assert(shortSpace-longSpace>130,'three visible coaches move the braking boundary to the consist tail');
  long.dwell=40;
  long.velocity=60;
  assert.equal(footprint(long).velocity,0,'stopped train does not advertise stale travel speed');
  n.s.trains=[f,long];
  for(let i=0;i<STEP**-1*10;i++){
    n.tick();
    const a=footprint(f),b=footprint(long);
    assert((b.rear-a.nose)*a.dir>=15-1e-8,'follower leaves 15 world units behind the last carriage');
  }
  const a=footprint(f),b=footprint(long);
  assert((b.front-a.front)*a.dir>=230-1e-8,'an already bunched follower does not reduce its service gap while the leader dwells');
  assert.equal(f.velocity,0);
  assert(f.distance===70,'a bunched follower waits, rather than creeping up to the last coach');
  long.dwell=0;
  for(let i=0;i<60/STEP;i++)n.tick();
  assert(f.distance!==70||f.from!==from,'follower resumes once the leader moves or reverses');
}
const axis={length:900,loop:true};
const nearSeam={id:1,axis,front:820,back:820,nose:845,rear:795,dir:1,velocity:0};
const acrossSeam={id:2,axis,front:90,back:-50,nose:115,rear:-75,dir:1,velocity:0};
assert.equal(brake(nearSeam,acrossSeam).space,0,'the tail over the loop seam is not skipped');
assert.equal(brake(nearSeam,{...acrossSeam,dir:-1}).space,Infinity,'head-on trains do not brake for each other');
// All trains assigned to the line determine L/N on open track, even
// though only a same-direction train physically ahead can limit motion.
const flat={length:900,loop:false};
const unit=(id,front,dir=1,velocity=0,a=flat)=>({id,axis:a,front,back:front,dir,velocity});
const a=unit(1,20), b=unit(2,472), opposing=unit(3,200,-1);
assert(following(a,[a,b],n.city.speed).speed<2,'stationary leader limits approach at L/2');
assert(following(a,[a,b,opposing],n.city.speed).speed>40,'a third service correctly shifts the spacing target to L/3');
assert(following(a,[a,opposing],n.city.speed).speed===n.city.speed,'opposing trains never set the pace');
const ring={length:900,loop:true};
const ringFollower=unit(1,700,1,0,ring);
const ringLeader=unit(2,100,1,30,ring), ringThird=unit(3,400,1,30,ring);
assert(Math.abs(following(ringFollower,[ringFollower,ringLeader,ringThird],n.city.speed).speed-30)<1,
  'a wrapped L/3 interval holds the same pace without an artificial slow-down');
const tight={length:90,loop:true};
const tightFleet=[unit(1,0,1,0,tight),unit(2,30,1,0,tight),unit(3,60,1,0,tight)];
assert(tightFleet.every(unit=>following(unit,tightFleet,n.city.speed).speed>0),
  'a loop that is too short for the ordinary tail clearance does not deadlock at a standstill');
console.log('PASS L/N regulation, full consist clearance, both directions, loop seams, and recovery after a dwell.');
const approach=new Network(0,'Creative',233,null,{},true);
approach.city={...approach.city,water:[]};
for(const [i,p] of approach.s.stations.entries()){
  p.x=i*500;p.y=0;p.demand=1e9;
}
assert.equal(approach.edit(0,[0,1,2]),'');
assert(approach.addTrain(0,0,1,.05));
const [stopped,followerTrain]=approach.s.trains;
Object.assign(stopped,{from:1,to:2,dir:1,distance:340,exchange:null,dwell:30});
Object.assign(followerTrain,{from:0,to:1,dir:1,distance:25,exchange:null,dwell:0,velocity:approach.city.speed});
for(let i=0;i<15/STEP;i++){
  approach.tick();
  const gap=approach.interval(stopped).front-approach.interval(followerTrain).front;
  assert(gap>=approach.axis(0).length/2-.66,'an approaching train does not cut below L/N');
}
const finalGap=approach.interval(stopped).front-approach.interval(followerTrain).front;
assert(Math.abs(finalGap-approach.axis(0).length/2)<1,'the intended distance is reached, not just staying far away');
