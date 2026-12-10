import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';
import {CITY_DAY} from '../../src/daylight.mjs';

for(const mode of ['Standard','Extreme','Endless','Daily']){
  const n=new Network(0,mode,33);
  for(let id=3;id<15;id++)n.addStation(id*120,0,id%3,0);
  n.tick(STEP);
  assert.equal(n.s.stock.loco,3,'station growth never grants locomotives');
  n.s.time=CITY_DAY-STEP;
  n.tick(STEP);
  assert.equal(n.s.stock.loco,4);
  assert(n.reward(n.s.reward[0]));
  const saved=new Network(0,mode,33,structuredClone(n.s));
  saved.tick(STEP);
  assert.equal(saved.s.stock.loco,4,'reloading cannot repeat the daily grant');
}
const legacy=new Network(0,'Standard',33);
delete legacy.s.dayLength;
legacy.s.time=140-STEP;
const resumed=new Network(0,'Standard',33,legacy.s);
resumed.tick(STEP);
assert.equal(resumed.s.stock.loco,4,'older saves keep their existing clock boundary');
console.log('PASS station growth grants no locomotives; exactly one is granted per service day.');

const n=new Network(0,'Creative',33);
assert.equal(n.s.stock.loco,35,'creative inventory also respects the game-wide maximum');
n.city.water=[];
n.s.stations=[];n.s.nextStation=0;
for(let i=0;i<7;i++){
  const y=i*350;
  for(const x of [-500,500])n.addStation(x,y,0,0,{x,y});
  assert.equal(n.edit(i,[2*i,2*i+1]),'');
  for(let j=1;j<5;j++)assert(n.addTrain(i,2*i,2*i+1,j*.16));
  assert.equal(n.addTrain(i,2*i,2*i+1,.9),false,'a sixth train is refused');
}
assert.equal(n.s.trains.length,35);assert.equal(n.s.stock.loco,0);
const first=n.s.trains[0], last=n.s.trains.at(-1);
assert(!n.moveTrain(last,{line:0,from:0,to:1,fraction:.9}));
assert.notEqual(n.placement(0,0,1,.95,first),null,'a train may still move on its own full line');
n.storeTrain(first);
n.s.paused=true;
assert(n.moveTrain(last,{line:0,from:0,to:1,fraction:.92}));
assert(!n.addTrain(0,0,1,.9),'pending transfer reserves the space');
assert(n.cancelTrainMove(last));
assert(n.addTrain(0,0,1,.9),'cancel frees the place');
const old=structuredClone(n.s);old.stock.loco=6;old.mode='Endless';
const converted=new Network(0,'Endless',33,old);
assert.equal(converted.s.stock.loco,0);
assert.equal(converted.s.stock.car,n.s.stock.car+6);
assert.equal(converted.s.trains.length,35,'deployed legacy trains remain intact');

const capped=new Network(0,'Standard',33);
for(const p of capped.s.stations){p.queue=[];p.demand=Infinity;}
capped.s.stock.loco=15;capped.s.time=CITY_DAY-STEP;capped.tick(STEP);
assert.equal(capped.s.grantKind,'car');
assert.equal(capped.s.stock.loco,15);assert.equal(capped.s.stock.car,1);
capped.s.reward=['lines','car'];assert(capped.reward('lines'));
capped.s.time=2*CITY_DAY-STEP;capped.tick(STEP);
assert.equal(capped.s.grantKind,'loco','unlocking another line makes room in the fleet');
assert.equal(capped.s.stock.loco,16);
console.log('PASS five locomotives per line, 35 across seven lines, transfer reservations, and daily carriage substitution.');
