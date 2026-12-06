import assert from 'node:assert/strict';
import {Network,DAY,STEP} from '../../src/network.mjs';
import {CITY_DAY,cityMinutes,clockLabel,serviceDay} from '../../src/daylight.mjs';
import {activity,calendar,recordWeek,serviceStats} from '../../src/service.mjs';

assert.equal(CITY_DAY,140);
assert.equal(cityMinutes(CITY_DAY),24*60);
assert.equal(clockLabel(0),'08:00');
assert.equal(clockLabel(1),'08:10');
assert.equal(clockLabel(CITY_DAY*16/24),'00:00');
assert.equal(clockLabel(CITY_DAY-STEP),'07:59');
assert.equal(clockLabel(CITY_DAY),'08:00');
assert.equal(Math.round(cityMinutes(180/16)),116); // the old clock's 3 h
assert.equal(serviceDay(CITY_DAY-STEP),0);
assert.equal(serviceDay(CITY_DAY),1);

const service=serviceStats();
assert.deepEqual([calendar(service,0,DAY).currentRate,calendar(service,0,DAY).rolling],[null,null]);
for(const elapsed of [5,25,45,65,85,105,125])activity(service,elapsed,DAY,'delivered',{line:'red',wait:2});
const earned=recordWeek(service,0);
assert.deepEqual(earned,{delivered:7,abandoned:0,waitSeconds:14});
activity(service,141,DAY,'boarded',{line:'red'});
activity(service,155,DAY,'delivered',{line:'red',wait:1});
activity(service,160,DAY,'boarded',{line:'red'});
let stats=calendar(service,160,DAY);
assert.equal(stats.current.delivered,1);
assert.deepEqual(stats.dates,[{day:1,delivered:7},{day:2,delivered:1}]);
assert.deepEqual(stats.current.lines.red,{delivered:1,boarded:2,transfers:0});
assert.equal(calendar(service,9*CITY_DAY,DAY).dates[0].day,4);
assert.equal(stats.previousRate,7);
assert.equal(stats.currentRate,7); // same pace, though day 2 is still in progress.
assert.equal(stats.rolling,7); // two arrivals in 40 simulation seconds = 7 per city day.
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
assert.equal(cityMinutes(slow.statistics().overallWait.average),36/7);
const loaded=new Network(0,'Creative',1,JSON.parse(JSON.stringify(fast.s)));
assert.equal(loaded.s.speed,12);
assert.equal(cityMinutes(loaded.statistics().overallWait.average),36/7);
assert.equal(loaded.statistics().currentRate,slow.statistics().currentRate);

// A saved game one step before each original grant boundary gets exactly
// one automatic locomotive and one grant, never a faster/slower cadence.
for(const day of [1,2,7]){
  const game=new Network(0,'Endless',994);
  game.s.time=day*CITY_DAY-2*STEP;
  game.s.week=day-1;
  game.s.service.lastWeek=day-1;
  const stock=game.s.stock.loco;
  game.tick(STEP);
  assert.equal(game.s.reward,null);
  assert.equal(game.s.stock.loco,stock);
  const resumed=new Network(0,'Endless',994,JSON.parse(JSON.stringify(game.s)));
  resumed.tick(STEP);
  assert.equal(resumed.s.week,day);
  assert.equal(serviceDay(resumed.s.time),day);
  assert.equal(clockLabel(resumed.s.time),'08:00');
  assert.equal(resumed.s.stock.loco,stock+1);
  assert.equal(resumed.events.filter(event=>event.type==='week').length,1);
  assert(resumed.reward(resumed.s.reward[0]));
  resumed.tick(STEP);
  assert.equal(resumed.s.reward,null);
  assert.equal(resumed.s.stock.loco,stock+1);
}
console.log('PASS 140-second day/grant boundaries and reload, city-clock durations, daily history and pace, speed independence.');
