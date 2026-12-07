import assert from 'node:assert/strict';
import {Network} from '../../src/network.mjs';

const lake=[[[-52,-40],[52,-40],[52,40],[-52,40]]];
function fixture(permits=1,water=lake,stations=[[-110,0],[110,0],[190,48]]){
  const game=new Network(0,'Creative',233,null,{},true);
  game.city.water=water;
  game.s.stations=stations.map(([x,y],id)=>({x,y,id,queue:[]}));
  game.s.nextStation=stations.length;game.s.stock.cross=permits;
  return game;
}
for(const stock of [0,1]){
  const game=fixture(stock),before=JSON.stringify(game.s);
  const plan=game.validate(0,[0,1],false);
  assert.equal(plan.remaining,stock,'dry route wins even when a bridge is affordable');
  assert.equal(JSON.stringify(game.s),before,'previewing does not build anything');
  assert.equal(game.edit(0,[0,1]),'');
  assert.equal(game.availableCross(),stock);
  assert.equal(game.route(0).alignment['0:1'],false);
  assert.deepEqual(game.geo.lines.get(0).get('0:1'),plan.geo.lines.get(0).get('0:1'));
  const saved=JSON.parse(JSON.stringify(game.s)),resumed=new Network(0,'Creative',233,saved);
  resumed.city.water=lake;
  assert.equal(resumed.edit(0,[0,1,2]),'');
  assert.equal(resumed.route(0).alignment['0:1'],false);
  assert.equal(resumed.availableCross(),stock);
  assert.equal(resumed.s.trains[0].id,game.s.trains[0].id);
}
const broadLake=[[[-52,-135],[52,-135],[52,135],[-52,135]]];
const broader=fixture(1,broadLake);
assert.equal(broader.edit(0,[0,1]),'');
assert.equal(broader.availableCross(),1,'a larger but still local detour wins');
const river=[[[-52,-1200],[52,-1200],[52,1200],[-52,1200]]];
const noDetour=fixture(1,river);
assert.equal(noDetour.edit(0,[0,1]),'');
assert.equal(noDetour.availableCross(),0);
const impossible=fixture(0,river);
assert.equal(impossible.validate(0,[0,1],false).error,'No crossing permits available');
const legacy=fixture();
assert.equal(legacy.edit(0,[0,1],false,{'0:1':true}),'');
assert.equal(legacy.edit(0,[0,1,2]),'');
assert.equal(legacy.route(0).alignment['0:1'],true,'existing explicit bridges are not torn down');
console.log('PASS automatic dry routes in preview and commit, bridge-only fallback, exact permits, and legacy alignments.');
const longLake=[[[-70,-290],[70,-290],[70,290],[-70,290]]];
const longDetour=fixture(0,longLake,[[-145,0],[145,0]]);
assert.equal(longDetour.edit(0,[0,1]),'','dry detour uses actual banks beyond fixed offsets');
assert.equal(longDetour.geo.total,0);

// Inserting a station between an existing bridge and the opposite
// terminus changes the leg ID; the train still uses the original bridge
// while the fade-out track clears. Neither preview nor commit needs a
// second permit for that same pair of banks.
const crossingEdit=fixture(1,river,[[-200,0],[220,0],[110,0],[-200,230],[220,230]]);
assert.equal(crossingEdit.edit(0,[0,1]),'');
assert.equal(crossingEdit.availableCross(),0);
const onBridge=crossingEdit.s.trains[0];
assert(onBridge);
const beforeEdit=JSON.stringify(crossingEdit.s);
const rerouted=crossingEdit.planEdit(0,[0,2,1]);
assert.equal(rerouted.error,undefined);
assert.equal(rerouted.remaining,0);
assert.equal(JSON.stringify(crossingEdit.s),beforeEdit);
assert.equal(crossingEdit.commitEdit(rerouted),'');
assert(onBridge.retiring,'a consist may still be on the old leg after committing');
assert.equal(crossingEdit.availableCross(),0);
assert.equal(crossingEdit.planEdit(1,[3,4]).error,'No crossing permits available',
  'a distinct bridge farther up the same river still requires a permit');

const retiring=fixture(1,river,[[-200,0],[220,0],[110,230],[-200,230],[220,230]]);
assert.equal(retiring.edit(0,[0,1]),'');
assert.equal(retiring.edit(0,[0,1,2]),'');
assert(retiring.s.trains[0]);
assert.equal(retiring.edit(0,[1,2]),'');
assert.equal(retiring.geo.total,0);
assert.equal(retiring.permitReservation(retiring.geo),1,'an old crossing occupied by a train remains reserved');
assert.equal(retiring.planEdit(1,[3,4]).error,'No crossing permits available');
console.log('PASS bridge permits follow physical crossings through edits and retired tracks.');
const nearby=fixture(1,river,[[-200,0],[220,0],[-200,20],[220,20]]);
assert.equal(nearby.edit(0,[0,1]),'');
assert.equal(nearby.planEdit(1,[2,3]).error,'No crossing permits available',
  'an additional parallel line still needs a permit even when its banks are nearby');
nearby.s.stock.cross=2;
assert.equal(nearby.edit(1,[2,3]),'');
assert.equal(nearby.geo.total,2,'two live lines pay separately');
for(const station of retiring.s.stations){
  station.demand=1e9;station.type=0;station.crowd=0;station.recentLoss=0;
}
const oldTrain=retiring.s.trains[0];
oldTrain.distance=oldTrain.retiring.length-.01;
oldTrain.stopPlan=false;oldTrain.velocity=50;oldTrain.exchange=null;oldTrain.dwell=0;
for(let i=0;i<120;i++)retiring.tick();
assert.equal(retiring.availableCross(),1,'permit is returned after the last train clears obsolete wet track');
assert.equal(retiring.edit(1,[3,4]),'');
