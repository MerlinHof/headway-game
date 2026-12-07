import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';
import {CITY_DAY} from '../../src/daylight.mjs';
import {ridershipStats,recordBoarding,recordRiderMovement,ridershipCalendar,trimRidership} from '../../src/service.mjs';

const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
const service=ridershipStats(0);
recordBoarding(service,CITY_DAY-1,CITY_DAY,0,2);
recordBoarding(service,CITY_DAY,CITY_DAY,2,1);
// 2 passengers x 4 km, equally split at 08:00.
recordRiderMovement(service,CITY_DAY-1,CITY_DAY+1,CITY_DAY,2,400);
const history=ridershipCalendar(service,CITY_DAY+1,CITY_DAY);
assert.deepEqual(history.days.map(day=>day.boardings),[[2,0,0,0,0,0,0],[0,0,1,0,0,0,0]]);
assert.deepEqual(history.days.map(day=>day.passengerKm),[4,4]);
assert.deepEqual(history.totals,[2,0,1,0,0,0,0]);
trimRidership(service,7);
assert.equal(service.days[0],undefined);
assert.deepEqual(ridershipCalendar(service,CITY_DAY*7,CITY_DAY).totals,history.totals);

const n=new Network(0,'Creative',910);
const [a,b,c]=n.s.stations;
for(const station of n.s.stations){station.queue=[];station.demand=1e6;}
assert.equal(n.edit(0,[a.id,b.id]),'');
assert.equal(n.edit(1,[b.id,c.id]),'');
const first=n.s.trains.find(t=>t.line===0),second=n.s.trains.find(t=>t.line===1);
for(const train of n.s.trains){train.exchange=null;train.dwell=0;}
n.eligible=()=>true;
n.addPassenger(a,c.shape);
assert.equal(n.board(first,a),1);
n.tick();
near(n.ridershipStatistics().days[0].passengerKm,first.distance/100);
const rider=first.people[0];
n.disembark(first,b,{type:'transfer',passenger:rider.id});
assert.equal(n.board(second,b),1);
assert.deepEqual(n.ridershipStatistics().totals,[1,1,0,0,0,0,0]);
const before=second.distance;
const pkm=n.ridershipStatistics().days[0].passengerKm;
n.tick(STEP);
near(n.ridershipStatistics().days[0].passengerKm,pkm+(second.distance-before)/100);
n.s.paused=true;n.tick();
near(n.ridershipStatistics().days[0].passengerKm,pkm+(second.distance-before)/100);
const snapshot=JSON.parse(JSON.stringify(n.s));
assert.deepEqual(new Network(0,'Creative',1,snapshot).ridershipStatistics(),n.ridershipStatistics());
delete snapshot.service.ridership;
snapshot.time=CITY_DAY*3+4;snapshot.score=37;
const loaded=new Network(0,'Creative',1,snapshot);
const old=loaded.ridershipStatistics();
assert.equal(loaded.s.score,37);
assert(old.trackedSince);
assert.deepEqual(old.days.map(day=>day.passengerKm),[undefined,undefined,undefined,0]);
assert(old.days[3].partial);
assert(old.totals.every(total=>total===0));
console.log('PASS boardings and transfers by line, exact onboard movement, 08:00 split, pause, retention, reload, and older city with no fabricated history.');
