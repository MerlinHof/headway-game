import assert from 'node:assert/strict';
import {Network,pathOf,measuredPath,STEP} from '../../src/network.mjs';
import {curveSpeedLimit,sharpCurves} from '../../src/track-speed.mjs';
const a={x:0,y:0},b={x:150,y:0},c={x:150,y:150};
for(const track of [measuredPath([a,b,c]),pathOf([a,b,c]),pathOf([c,b,a])]){
  assert.equal(sharpCurves(track).length,1);
  const [start,end]=sharpCurves(track)[0];
  assert.equal(curveSpeedLimit(track,0,60),60);
  assert.equal(curveSpeedLimit(track,(start+end)/2,60),51);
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
assert(train.velocity<=n.city.speed*.86&&train.velocity>n.city.speed*.7,'the train moves through the bend at reduced speed');
while(train.distance<end+30){n.tick(STEP);}
assert(train.velocity>n.city.speed*.95,'train picks up speed after the corner');
