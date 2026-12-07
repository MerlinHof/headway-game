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
  assert((b.front-a.front)*a.dir<229,'the advisory target does not halt a train well before physical clearance');
  long.dwell=0;
  for(let i=0;i<60/STEP;i++)n.tick();
  assert(f.distance!==70||f.from!==from,'follower resumes once the leader moves or reverses');
}
const axis={length:900,loop:true};
const nearSeam={id:1,axis,front:820,back:820,nose:845,rear:795,dir:1,velocity:0};
const acrossSeam={id:2,axis,front:90,back:-50,nose:115,rear:-75,dir:1,velocity:0};
assert.equal(brake(nearSeam,acrossSeam).space,0,'the tail over the loop seam is not skipped');
assert.equal(brake(nearSeam,{...acrossSeam,dir:-1}).space,Infinity,'head-on trains do not brake for each other');
// The directional fleet counts both ahead and behind; opposing and
// inactive vehicles do not shrink the target.
const flat={length:900,loop:false};
const unit=(id,front,dir=1,velocity=0,a=flat)=>({id,axis:a,front,back:front,dir,velocity});
const a=unit(1,120), b=unit(2,420), opposing=unit(3,530,-1), behind=unit(4,70);
const cruise=n.city.speed;
const pace=(fleet)=>following(a,fleet,cruise).speed;
assert(pace([a,b])<cruise,'300 is below the tolerance on a 450-unit target');
assert.equal(pace([a,b,opposing]),pace([a,b]),'opposing service does not shrink the target');
assert.equal(pace([a,b,{...behind,active:false}]),pace([a,b]),'inactive service does not shrink the target');
assert.equal(pace([a,b,behind]),cruise,'a third active service behind shifts the target to 300');
assert.equal(pace([a,opposing]),cruise,'one active train in a direction has no headway to regulate');
assert(pace([a,b])>=cruise*.85,'the advisory correction is gentle');
const closer={...b,front:320,back:320};
assert(pace([a,closer])<pace([a,b]),'speed eases off progressively at smaller gaps');
const tolerated={...b,front:520,back:520};
assert.equal(pace([a,tolerated]),cruise,'a gap within 12% of target needs no correction');
const ring={length:900,loop:true};
const ringFollower=unit(1,700,1,0,ring);
const ringLeader=unit(2,100,1,30,ring), ringThird=unit(3,400,1,30,ring);
assert.equal(following(ringFollower,[ringFollower,ringLeader,ringThird],cruise).speed,cruise,
  'a wrapped L/3 interval has no artificial slow-down');
const tight={length:90,loop:true};
const tightFleet=[unit(1,0,1,0,tight),unit(2,30,1,0,tight),unit(3,60,1,0,tight)];
assert(tightFleet.every(unit=>following(unit,tightFleet,cruise).speed>0),
  'a loop that is too short for the ordinary tail clearance does not deadlock at a standstill');
console.log('PASS directional headway, mild speed correction, full consist clearance and loop seams.');

// A busy leader loses a quarter of its time to station dwell. Compare the
// spacing controller against Build 36 at the same initial gap and demand.
function busyLeader(legacy){
  const axis={length:1200,loop:true};
  const follower=unit(1,0,1,cruise,axis),leader=unit(2,180,1,cruise,axis);
  const dt=STEP;
  let filtered=cruise,gap=0;
  for(let i=0;i<32/dt;i++){
    leader.velocity=(i*dt)%8<2?0:cruise;
    const limit=following(follower,[follower,leader],cruise);
    gap=(leader.front-follower.front+axis.length)%axis.length;
    const t=Math.max(0,1-gap/(.8*600));
    const chosen=legacy?cruise*(1-.15*t*t*(3-2*t)):limit.pace;
    filtered+=(chosen-filtered)*(1-Math.exp(-dt/1.05));
    follower.front=(follower.front+Math.min(filtered*dt,limit.space))%axis.length;
    follower.back=follower.front;
    leader.front=(leader.front+leader.velocity*dt)%axis.length;
    leader.back=leader.front;
  }
  return gap;
}
assert(busyLeader(false)>busyLeader(true)+100,'stronger progressive braking rebuilds spacing through repeated busy stops');
assert(busyLeader(false)>250,'busy-stop spacing improves from an initial 180-unit gap');
