import assert from 'node:assert/strict';
import {CITY_DAY,cityHour,clockLabel} from '../../src/daylight.mjs';

assert.equal(cityHour(0),8);
assert.equal(cityHour(CITY_DAY),8);
assert.equal(clockLabel(0),'08:00');
assert.equal(clockLabel(CITY_DAY*16/24),'00:00');
assert.equal(clockLabel(CITY_DAY*16/24-.01),'23:59');
for(let h=0;h<24;h++){
  const elapsed=((h+16)%24)*CITY_DAY/24;
  assert.equal(clockLabel(elapsed),String(h).padStart(2,'0')+':00');
}
console.log('PASS city clock follows simulation time and wraps independently of appearance.');
