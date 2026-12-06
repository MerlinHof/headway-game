import assert from 'node:assert/strict';
import {Network,CITIES} from '../../src/network.mjs';

const lake=[[[-52,-40],[52,-40],[52,40],[-52,40]]];
const original=CITIES[0].water;
function fixture(permits=1,water=lake){
  CITIES[0].water=water;
  const game=new Network(0,'Creative',233,null,{},true);
  game.s.stations=[[-110,0],[110,0],[190,48]].map(([x,y],id)=>({x,y,id,queue:[]}));
  game.s.nextStation=3;game.s.stock.cross=permits;
  return game;
}
try{
  const fresh=fixture(),before=JSON.stringify(fresh.s);
  const options=fresh.routeOptions(0,[0,1]);
  assert(options.bridge&&options.detour);
  assert(options.bridge.length<options.detour.length);
  assert.deepEqual([options.detour.remaining,options.bridge.remaining],[1,0]);
  assert.equal(JSON.stringify(fresh.s),before,'previewing/cancelling does not spend stock or create a route');
  for(const kind of ['detour','bridge']){
    const game=fixture(),selected=game.routeOptions(0,[0,1])[kind];
    assert.equal(game.edit(0,[0,1],false,selected.alignment),'');
    assert.equal(game.availableCross(),selected.remaining);
    const aligned=kind==='bridge';
    assert.equal(game.route(0).alignment['0:1'],aligned);
    const saved=JSON.parse(JSON.stringify(game.s));
    const resumed=new Network(0,'Creative',233,saved);
    assert.equal(resumed.availableCross(),selected.remaining);
    assert.equal(resumed.geo.conflicts.size,0);
    assert.equal(resumed.route(0).alignment['0:1'],aligned);
    assert.equal(resumed.edit(0,[0,1,2]),'');
    assert.equal(resumed.route(0).alignment['0:1'],aligned);
    assert.equal(resumed.availableCross(),selected.remaining);
    assert.equal(resumed.s.trains[0].id,game.s.trains[0].id);
    assert.equal(resumed.routeOptions(1,[0,1]).bridge,undefined,'using a shared leg does not reroute the first line');
  }
  const broke=fixture(0);
  assert.equal(broke.routeOptions(0,[0,1]).bridge,undefined);
  assert.equal(broke.edit(0,[0,1]),'');
  assert.equal(broke.availableCross(),0);
  const river=[[[-52,-650],[52,-650],[52,650],[-52,650]]];
  const noDetour=fixture(1,river);
  assert.equal(noDetour.routeOptions(0,[0,1]).detour,undefined);
  assert.equal(noDetour.edit(0,[0,1]),'');
  assert.equal(noDetour.availableCross(),0);
  const impossible=fixture(0,river);
  assert.equal(impossible.routeOptions(0,[0,1]).base.error,'No crossing permits available');
  const land=fixture(1,[]);
  assert.equal(land.routeOptions(0,[0,1]).bridge,undefined,'no chooser for an ordinary land connection');
}finally{
  CITIES[0].water=original;
}
console.log('PASS bridge/dry choice, accurate budget, cancel/reload/extension, and no chooser on single-option connections.');
