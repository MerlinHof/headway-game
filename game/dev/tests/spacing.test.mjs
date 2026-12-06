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
  assert((b.rear-a.nose)*a.dir<16,'follower approaches the last coach without occupying it');
}
const axis={length:900,loop:true};
const nearSeam={id:1,axis,front:820,back:820,nose:845,rear:795,dir:1,velocity:0};
const acrossSeam={id:2,axis,front:90,back:-50,nose:115,rear:-75,dir:1,velocity:0};
assert.equal(brake(nearSeam,acrossSeam).space,0,'the tail over the loop seam is not skipped');
assert.equal(brake(nearSeam,{...acrossSeam,dir:-1}).space,Infinity,'head-on trains do not brake for each other');
console.log('PASS full-consist separation in both directions, around loop seams, and even when the leader is stopped.');
