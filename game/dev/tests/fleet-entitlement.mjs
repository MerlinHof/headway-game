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
