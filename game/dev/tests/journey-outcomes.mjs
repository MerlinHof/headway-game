import assert from 'node:assert/strict';
import {Network} from '../../src/network.mjs';
import {journeyOutcomes} from '../../src/service.mjs';

assert.deepEqual(journeyOutcomes(0,0),{delivered:0,failed:0,success:null});
assert.equal(journeyOutcomes(3,0).success,1);
assert.equal(journeyOutcomes(0,3).success,0);
const run=new Network(0,'Creative',499);
const [first,second]=run.s.stations;
run.s.score=3;
first.queue[0].patience=1;
second.queue[0].patience=90;
run.s.time=2;
run.expireWaiting(first);
run.expireWaiting(second);
assert.equal(first.queue.length,0);
assert.equal(second.queue.length,1);
assert.deepEqual(journeyOutcomes(run.s.score,run.s.records.abandoned),{delivered:3,failed:1,success:.75});
run.expireWaiting(first);
assert.equal(run.s.records.abandoned,1);
const reloaded=new Network(0,'Creative',1,JSON.parse(JSON.stringify(run.s)));
assert.deepEqual(journeyOutcomes(reloaded.s.score,reloaded.s.records.abandoned),{delivered:3,failed:1,success:.75});
console.log('PASS expired riders count once, waiting riders are excluded, and the success rate survives reload.');
const day=run.dayLength;
assert.deepEqual(reloaded.efficiency(),{delivered:0,failed:1,success:0,ready:false});
for(let i=0;i<19;i++)run.metric('delivered');
run.s.time=2*day;
assert.equal(run.efficiency().success,.95,'95% exactly is retained');
run.s.time=2*day+2;
assert.equal(run.efficiency().success,null,'older outcomes roll out together');
const transfer=run.s.stations[2].queue[0];
transfer.patience=100;transfer.waited=75;transfer.transferred=true;transfer.waitSince=run.s.time-39;
run.expireWaiting(run.s.stations[2]);
assert.equal(run.s.stations[2].queue.length,1,'transfer allowance counts total queue time, not time spent on a train');
run.s.time+=1;run.expireWaiting(run.s.stations[2]);
assert.equal(run.s.stations[2].queue.length,0);
const existing=JSON.parse(JSON.stringify(run.s));delete existing.efficiency;
assert.equal(new Network(0,'Creative',1,existing).efficiency().success,null,'old lifetime counts cannot bias the new window');

const visuallyCrowded=new Network(0,'Standard',2);
for(const p of visuallyCrowded.s.stations){p.queue=[];p.demand=Infinity;}
const crowded=visuallyCrowded.s.stations[0];
for(let i=0;i<30;i++)visuallyCrowded.addPassenger(crowded,1);
visuallyCrowded.s.time=2*day;visuallyCrowded.s.week=2;
for(const rider of crowded.queue)rider.waitSince=visuallyCrowded.s.time;
visuallyCrowded.s.efficiency.start=0;
visuallyCrowded.metric('delivered');
visuallyCrowded.tick();
assert(crowded.queue.length>=visuallyCrowded.crowdLimit(crowded));
assert.equal(visuallyCrowded.s.failed,null,'a full warning ring cannot end a run');

const arrival=new Network(0,'Standard',2);
for(const hub of [false,true]){
  const p=arrival.s.stations[0], limit=hub?20:10, before=arrival.s.records.abandoned;
  p.hub=hub;p.queue=[];
  assert.equal(arrival.crowdLimit(p),limit);
  for(let i=0;i<limit;i++)assert(arrival.attemptPassenger(p,1,0));
  arrival.rand=()=>.49;
  assert.equal(arrival.attemptPassenger(p,1),false);
  assert.equal(p.queue.length,limit);
  assert.equal(arrival.s.records.abandoned,before+1);
  assert.equal(arrival.efficiency().failed,before+1);
  arrival.rand=()=>.5;
  assert(arrival.attemptPassenger(p,1),'someone can still join above capacity');
  assert.equal(p.queue.length,limit+1);
  assert.equal(arrival.s.records.abandoned,before+1,'joining is not a failed trip');
}
