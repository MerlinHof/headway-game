import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';
import {run} from '../calibrate-survival.mjs';

const n=new Network(0,'Standard',33);
for(let id=3;id<15;id++)n.addStation(id*120,0,id%3,0);
n.tick(STEP);
assert.equal(n.s.stock.loco,7);
assert.equal(n.events.find(e=>e.type==='growthGrant').extra,4);
const saved=new Network(0,'Standard',33,JSON.parse(JSON.stringify(n.s)));
assert.equal(saved.edit(0,[3,4]),'');
saved.tick(STEP);
assert.equal(saved.s.stock.loco,6,'the train on the map counts toward the entitlement');
assert(!saved.events.some(e=>e.type==='growthGrant'),'reloading cannot farm grants');
const active=run(0,137,1,'active',7);
assert(active.failed===null&&active.stops>=35&&active.served===active.stops);
assert(active.peak>=65&&active.peak<100,'one busy station should threaten the run without ending it');
console.log('PASS real Standard grants support a seven-day run with a near-failure at its busiest stop',active);
