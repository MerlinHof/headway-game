import assert from 'node:assert/strict';
import {Network,CITIES,dist,shoreClear} from '../../src/network.mjs';
import {freshCitySeed} from '../../src/opening.mjs';
const layout=n=>n.s.stations.map(({x,y,shape})=>({x,y,shape}));
for(const c of CITIES){
  const layouts=new Set();
  for(let seed=1;seed<=20;seed++){
    const run=new Network(c.id,'Standard',seed),points=layout(run);
    assert.deepEqual(points,layout(new Network(c.id,'Standard',seed)));
    assert.deepEqual(points,layout(new Network(0,'Standard',0,JSON.parse(JSON.stringify(run.s)))));
    assert(points.every((p,i)=>p.shape===i&&shoreClear(run.city,p)&&points.slice(0,i).every(q=>dist(p,q)>=83)));
    layouts.add(JSON.stringify(points));
  }
  assert.equal(layouts.size,20);
  assert.deepEqual(layout(new Network(c.id,'Daily',1)),layout(new Network(c.id,'Daily',2)));
}
assert(new Set(Array.from({length:16},freshCitySeed)).size>1);
console.log('PASS varied, separated, shore-safe city openings; reproducible seed; unchanged Daily openings and existing saves.');
for(const mode of ['Standard','Extreme','Endless','Daily']){
  const run=new Network(0,mode,667);
  while(run.s.stations.length<8){run.s.time+=24;run.spawn();}
  const before=layout(run);
  for(const station of run.s.stations)station.demand=1e7;
  run.s.spawnAt=1e7;
  for(let second=0;second<900;second++){
    run.tick(1);
    assert.deepEqual(layout(run),before,mode+' changed a station type');
    run.s.reward=null;
    run.events.length=0;
  }
}
console.log('PASS existing stops never change shape across former mutation windows in any growth mode.');
