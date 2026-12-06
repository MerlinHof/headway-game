import assert from 'node:assert/strict';
import {Network,DAY,STEP} from '../../src/network.mjs';
import {CITY_DAY,cityMinutes,clockLabel} from '../../src/daylight.mjs';
import {activity,calendar,recordWeek,serviceStats} from '../../src/service.mjs';

assert.equal(cityMinutes(CITY_DAY),24*60);
assert.equal(cityMinutes(1),16);
assert.equal(clockLabel(0),'08:00');
assert.equal(clockLabel(1),'08:16');
assert.equal(clockLabel(60),'00:00');
assert.equal(clockLabel(60+CITY_DAY),'00:00');
assert.equal(cityMinutes(4.5),72);

const service=serviceStats();
assert.deepEqual([calendar(service,0,DAY).currentRate,calendar(service,0,DAY).rolling],[null,null]);
for(const elapsed of [5,25,45,65,85,105,125])activity(service,elapsed,DAY,'delivered',{wait:2});
const earned=recordWeek(service,0);
assert.deepEqual(earned,{delivered:7,abandoned:0,waitSeconds:14});
activity(service,155,DAY,'delivered',{wait:1});
let stats=calendar(service,160,DAY);
assert.equal(stats.current.delivered,1);
assert.deepEqual(stats.dates.map(day=>day.delivered),[1,0,0,0,0,0,0]);
assert.equal(stats.previousRate,4.5);
assert.equal(stats.currentRate,4.5); // same pace, though only 1 of 7 counts is in.
assert.equal(stats.rolling,4.5); // two arrivals in 40 simulation units = 4.5 per city day.
assert.equal(stats.current.waitSeconds,1);

const slow=new Network(0,'Creative',876),fast=new Network(0,'Creative',876);
slow.s.speed=1;fast.s.speed=12;
for(const run of [slow,fast]){
  for(let i=0;i<60;i++)run.tick(STEP);
  run.s.records.waitMeasured={count:1,seconds:.5};run.s.score=1;
  run.metric('delivered',null,.5);
}
assert.equal(slow.s.time,fast.s.time);
assert.equal(slow.statistics().currentRate,fast.statistics().currentRate);
assert.equal(cityMinutes(slow.statistics().overallWait.average),8);
const loaded=new Network(0,'Creative',1,JSON.parse(JSON.stringify(fast.s)));
assert.equal(loaded.s.speed,12);
assert.equal(cityMinutes(loaded.statistics().overallWait.average),8);
assert.equal(loaded.statistics().currentRate,slow.statistics().currentRate);
console.log('PASS city-clock durations and throughput, same-pace week comparison, speed independence and current-save reload.');
