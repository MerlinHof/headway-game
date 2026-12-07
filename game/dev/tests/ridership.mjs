import assert from 'node:assert/strict';
import {Network,DAY,STEP} from '../../src/network.mjs';
import {CITY_DAY,cityHour} from '../../src/daylight.mjs';
import {DEMAND_TUNING,ridershipAt,ridershipAtHour,stationMarket,neighborhoodDensity} from '../../src/commute.mjs';

const near=(a,b,tolerance=1e-8)=>Math.abs(a-b)<=tolerance;
assert(near(cityHour(0),8)&&near(cityHour(CITY_DAY),8),'clock and commute cycle agree');
assert.equal(DAY,CITY_DAY/7);
assert(near(ridershipAtHour(0),ridershipAtHour(24))&&
       near(ridershipAtHour(-.001),ridershipAtHour(.001),.00001),'no jump at midnight');
const points=Array.from({length:1440},(_,i)=>ridershipAtHour(i/60));
assert(near(points.reduce((sum,p)=>sum+p,0)/points.length,1,.00001),'daylong average remains one');
const prior=[[0,.49],[3,.39],[5,.57],[6.5,.90],[8,2.38],[9.5,1.21],[11,.95],
  [14,.99],[16,1.11],[17.5,2.49],[19.25,1.18],[20.75,.86],[22,.65],[24,.49]];
const oldMean=prior.slice(1).reduce((sum,[h,p],i)=>sum+(h-prior[i][0])*(p+prior[i][1])/2,0)/24;
for(const [hour,rate] of prior){
  const before=1.44*rate/oldMean;
  const ratio=DEMAND_TUNING*ridershipAtHour(hour)/before;
  assert(near(ratio,1.10*(hour===8||hour===17.5?1.8:[6.5,9.5,16,19.25].includes(hour)?1.52:1.4)),
    'raise baseline and both rush peaks by 10% without changing their relative shape');
}
assert(points.every((n,i)=>near(n,points[(i+1)%points.length],.05)),'commute changes gradually');
assert(ridershipAt(0)>1 && ridershipAt(0)<1.5,'opening rush is gently eased in');
assert(near(ridershipAt(CITY_DAY),ridershipAtHour(8)),'following cycles use the full profile');

function atHour(hour){
  return CITY_DAY*4+((hour-8+24)%24)/24*CITY_DAY;
}
function countTrips(hour){
  let count=0;
  for(let seed=1;seed<=12;seed++){
    // Isolate normal trip generation while keeping the actual gameplay tick.
    const n=new Network(0,'Creative',seed*723);
    n.s.time=atHour(hour)-4;
    for(const station of n.s.stations)station.demand=.2+((seed*19+station.id*31)%120)*.1;
    const before=n.s.records.generated;
    for(let i=0;i<480;i++)n.tick(STEP);
    count+=n.s.records.generated-before;
  }
  return count;
}

const overnight=countTrips(3),morning=countTrips(8),evening=countTrips(17.5);
assert(overnight>0 && morning>1.2*overnight && evening>1.2*overnight,
       'trips continue overnight but both rushes are substantially busier');
const original=new Network(0,'Creative',17);
original.s.time=atHour(10);
const snapshot=JSON.parse(JSON.stringify(original.s));
const resumed=new Network(0,'Creative',17,snapshot);
const initial=resumed.s.stations[0].demand;
const twin=new Network(0,'Creative',17,JSON.parse(JSON.stringify(original.s)));
assert.equal(initial,original.s.stations[0].demand);
resumed.tick(STEP);twin.tick(STEP);
const density=neighborhoodDensity(resumed.s.stations);
const markets=resumed.s.stations.map((p,i)=>stationMarket(p,Math.floor(resumed.s.time),resumed.city.spread,resumed.dayLength,density[i]));
const expected=STEP*DEMAND_TUNING*ridershipAt(resumed.s.time)*resumed.city.demand*3*markets[0].origin/
  markets.reduce((sum,p)=>sum+p.origin,0)/resumed.s.stations[0].activity;
assert(near(initial-resumed.s.stations[0].demand,expected),'saved countdown advances at the new local rate');
assert.deepEqual(resumed.s,twin.s,'seeded market and timers are replayable');
resumed.s.paused=true;
const waiting=resumed.s.stations[0].demand;
resumed.tick(10);
assert(resumed.s.stations[0].demand===waiting,'pausing does not consume any demand time');
console.log(`PASS gradual averaged commute, saved timers, and gameplay trips overnight ${overnight} vs AM ${morning} / PM ${evening}.`);
