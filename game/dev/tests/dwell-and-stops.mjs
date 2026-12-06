import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';

function fixture(){
  const n=new Network(0,'Creative',910);
  const [a,b,c]=n.s.stations;
  for(const p of n.s.stations){p.queue=[];p.demand=1e6;}
  assert.equal(n.edit(0,[a.id,b.id,c.id]),'');
  const t=n.s.trains[0];
  t.exchange=null;
  t.dwell=0;
  n.wantsOff=(_,r,p)=>r.shape===p.shape;
  n.eligible=()=>true;
  return {n,a,b,c,t};
}
function load(n,t,station,shape,count){
  for(let i=0;i<count;i++)n.addPassenger(station,shape);
  assert.equal(n.board(t,station),count);
}
function exchange(n,t,p,arriving=true){
  const before=n.s.time;
  n.startExchange(t,p,[t.to,t.dir],arriving);
  while(t.exchange){
    n.s.time+=STEP;
    assert(n.s.time-before<20,'no train stuck at a station');
    n.exchangeTick(t);
  }
  return n.s.time-before;
}
function stopTime(off,on){
  const {n,a,b,c,t}=fixture();
  load(n,t,a,b.shape,off);
  for(let i=0;i<on;i++)n.addPassenger(b,c.shape);
  const duration=exchange(n,t,b);
  assert.equal(n.s.score,off);
  assert.equal(t.people.length,on);
  return duration;
}
const quiet=stopTime(0,0),one=stopTime(1,1),busy=stopTime(6,6);
assert(one>quiet&&busy>one+1,'more people take progressively longer to alight and board');

const {n,a,b,c,t}=fixture();
load(n,t,a,c.shape,1);
load(n,t,a,b.shape,1);
const timeAtIntermediate=exchange(n,t,b);
assert.deepEqual(n.statistics().intermediateStops,{average:0,dwell:0,complete:true},'final station not counted');
exchange(n,t,c);
let measured=n.statistics().intermediateStops;
assert.equal(measured.average,.5,'one direct trip and one with an intermediate stop');
assert(Math.abs(measured.dwell-timeAtIntermediate/2)<1e-8);
const saved=new Network(0,'Creative',1,JSON.parse(JSON.stringify(n.s)));
assert.deepEqual(saved.statistics().intermediateStops,measured);

const transfer=fixture();
const {n:next,a:origin,b:interchange,c:destination,t:service}=transfer;
load(next,service,origin,destination.shape,1);
const passenger=service.people[0];
next.startExchange(service,interchange,null,true);
next.s.time+=.4;
next.disembark(service,interchange,{type:'transfer',passenger:passenger.id});
next.s.time+=8;
next.board(service,interchange);
next.disembark(service,destination,{type:'deliver',passenger:passenger.id});
assert.deepEqual(next.statistics().intermediateStops,{average:1,dwell:.4,complete:true},'transfer dwell counts, platform wait does not');
delete passenger.intermediate;
service.people.push(passenger);
next.disembark(service,destination,{type:'deliver',passenger:passenger.id});
assert.deepEqual(next.statistics().intermediateStops,{average:1,dwell:.4,complete:false},'legacy trips do not dilute the measured average');
console.log('PASS passenger-count dwell, completed-journey stop averages, transfer dwell, and legacy save handling.');
