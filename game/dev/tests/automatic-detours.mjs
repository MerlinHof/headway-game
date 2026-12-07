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
const river=[[[-52,-650],[52,-650],[52,650],[-52,650]]];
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
