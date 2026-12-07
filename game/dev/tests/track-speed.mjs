import assert from 'node:assert/strict';
import {Network,pathOf,measuredPath,STEP} from '../../src/network.mjs';
import {curveSpeedLimit,sharpCurves} from '../../src/track-speed.mjs';
const a={x:0,y:0},b={x:150,y:0},c={x:150,y:150};
for(const track of [measuredPath([a,b,c]),pathOf([a,b,c]),pathOf([c,b,a])]){
  assert.equal(sharpCurves(track).length,1);
  const [start,end]=sharpCurves(track)[0];
  assert.equal(curveSpeedLimit(track,0,60),60);
  assert.equal(curveSpeedLimit(track,(start+end)/2,60),48);
  assert.equal(curveSpeedLimit(track,end+1,60),60);
}
assert.deepEqual(sharpCurves(pathOf([a,b,{x:300,y:150}])),[]);
const n=new Network(0,'Creative',233,null,{},true);
n.city.water=[];n.s.stations=[];n.s.nextStation=0;
for(const p of [a,c])n.addStation(p.x,p.y,n.s.nextStation,0,p);
assert.equal(n.edit(0,[0,1]),'');
const train=n.s.trains[0],track=pathOf([a,b,c]);
Object.assign(train,{exchange:null,dwell:0,distance:0,velocity:0});
n.geo.lines.get(0).set('0:1',track);
const [start,end]=sharpCurves(track)[0];
while(train.distance<start+2){n.tick(STEP);}
assert(train.velocity<=n.city.speed*.81&&train.velocity>n.city.speed*.7,'the train moves through the bend at reduced speed');
while(train.distance<end+45){n.tick(STEP);}
assert(train.velocity>n.city.speed*.95,'train picks up speed after the corner');

// A rounded platform can make its two near-platform tangents look much
// less than 90°. The planner's raw headings must still trigger braking.
const quarter=new Network(0,'Creative',233,null,{},true);
quarter.city.water=[];quarter.s.stations=[];quarter.s.nextStation=0;
for(const p of [a,b,c])quarter.addStation(p.x,p.y,quarter.s.nextStation,0,p);
assert.equal(quarter.edit(0,[0,1,2]),'');
for(const p of quarter.s.stations){p.queue=[];p.demand=1e6;}
const lead=quarter.s.trains[0];Object.assign(lead,{exchange:null,dwell:0,distance:0,velocity:0,stopPlan:false,people:[]});
const inbound=quarter.trainPath(lead);
assert(Math.abs(quarter.stationTurn(inbound,quarter.pathAfter(lead))-Math.PI/2)<.01);
for(let steps=0;lead.from===0&&lead.distance<inbound.length-14&&steps<600;steps++)quarter.tick(STEP);
assert.equal(lead.from,0);
assert(lead.velocity<=quarter.city.speed*.81,'slows visibly before reaching the platform');
for(let steps=0;lead.from===0&&steps<600;steps++)quarter.tick(STEP);
assert.equal(lead.from,1);
assert(lead.dwell===0&&!lead.exchange,'90-degree bend rolls through without a technical stop');
quarter.tick(STEP);
assert(lead.velocity<=quarter.city.speed*.81,'holds reduced speed exiting the rounded platform');
