import assert from 'node:assert/strict';
import {Network} from '../../src/network.mjs';

const n=new Network(0,'Creative',213);
n.city.water=[];n.city.islands=[];
n.s.stations=[];n.s.nextStation=0;
for(const [x,y,shape] of [[-1400,0,2],[-700,0,0],[0,0,0],[1450,0,1],[0,160,2]]){
  n.addStation(x,y,shape,0,{x,y});
}
for(const p of n.s.stations)p.queue=[];
assert.equal(n.edit(0,[0,1,2,3]),'');
const regular=n.s.trains[0];
n.s.stock.express=1;
assert(n.addTrain(0,0,1,.10,false,'express'));
const express=n.s.trains[1],origin=n.s.stations[1],rider={shape:1};
const paths=n.geo.lines.get(0);
const departing={...regular,from:1,to:2,dir:1};
function compare(distance){
  express.distance=distance;express.prev=distance;
  n.dirty=true;n.graph();
  return n.cost[1].get(origin.id);
}
const near=compare(paths.get('0:1').length-80);
assert(n.ride(departing,rider,origin)>near+10);
assert(!n.eligible(departing,rider,origin),'wait when express saves real end-to-end time');
assert(n.eligible({...departing,kind:'express'},rider,origin));
assert.equal(n.nextByShape[1].get(origin.id),'0/1/1/express');
regular.from=1;regular.to=2;regular.dir=1;regular.dwell=.5;
regular.exchange=null;
express.from=2;express.to=3;express.dir=1;express.dwell=10;
const far=compare(0);
assert(far>near+10);
assert(n.eligible(departing,rider,origin),'board now if express is much farther away');
assert.equal(n.nextByShape[1].get(origin.id),'0/1/1');
console.log('PASS riders independently compare the next express and regular service on the same line.');
express.from=0;express.to=1;express.dir=1;express.distance=0;express.dwell=0;
regular.from=0;regular.to=1;regular.dir=1;regular.distance=110;regular.dwell=0;
const blocked=n.departures(n.route(0),[regular,express],paths,true);
assert(blocked.get('0/1/1/express')>blocked.get('0/1/1'),'no impossible overtaking in the arrival estimate');
