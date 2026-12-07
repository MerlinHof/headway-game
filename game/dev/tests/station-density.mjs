import assert from 'node:assert/strict';
import {LAND_LIMITS} from '../../src/geography.mjs';
import {Network,CITIES,dist,shoreClear,edgeKey,edges,project} from '../../src/network.mjs';

const radius=(p,city)=>Math.hypot(p.x/1.17,p.y/(.83*city.spread));
const nearest=(p,others)=>Math.min(...others.filter(q=>q!==p).map(q=>dist(p,q)));
const positions=n=>n.s.stations.map(({x,y,shape,born})=>({x,y,shape,born}));
const average=values=>values.reduce((sum,n)=>sum+n,0)/values.length;
const newCoreGaps=[];

for(const city of CITIES){
  const center=[],outskirts=[];
  let misses=0;
  for(let seed=1;seed<=12;seed++){
    const game=new Network(city.id,'Endless',seed*7127);
    for(let k=0;k<30;k++){
      game.s.time=31+k*city.spawn;
      const previous=game.s.stations.length;
      game.spawn();
      if(game.s.stations.length===previous){misses++;continue;}
      const station=game.s.stations.at(-1);
      assert(shoreClear(game.city,station),city.name+' spawned on its riverbank');
      const gap=nearest(station,game.s.stations);
      assert(gap>=71-1e-6,city.name+' spawned stations too close');
      if(radius(station,game.city)<=260)newCoreGaps.push(gap);
      assert(station.born===game.s.time && game.events.at(-1)?.type==='station');
    }
    // Both the denser core and the wide fringe remain visible on every map.
    for(const p of game.s.stations.slice(3)){
      const r=radius(p,game.city);
      const spacing=nearest(p,game.s.stations);
      if(r<=260)center.push(spacing);
      if(r>=320)outskirts.push(spacing);
    }
    assert(game.s.stations.length<=33,'at most one station per spawn request');
  }
  assert(center.length>=65 && outskirts.length>=36,city.name+' should grow in both zones');
  assert(average(center)<.9*average(outskirts),city.name+' should have a meaningful density gradient');
  assert(misses<25,city.name+' should still place at least 93% of scheduled stations');
  console.log(`PASS ${city.name}: center ${Math.round(average(center))}, outskirts ${Math.round(average(outskirts))}; ${misses} occupied spawn slots`);
}

const tightFraction=newCoreGaps.filter(gap=>gap<77).length/newCoreGaps.length;
assert(tightFraction>.04&&tightFraction<.115,'near-minimum downtown pairs are rarer, but remain possible');
console.log(`PASS ${(tightFraction*100).toFixed(1)}% of new core stops have a neighbor within 77 units.`);

const game=new Network(0,'Standard',38572);
const sameSeed=new Network(0,'Standard',38572);
for(const n of [game,sameSeed]){
  n.s.spawnAt=.01;
  n.tick();
  assert.equal(n.s.stations.length,3,'no automatic growth while the starter stations are unserved');
  assert.equal(n.edit(0,[0,1]),'');
  n.s.spawnAt=n.s.time;
  n.tick();
  assert.equal(n.s.stations.length,4,'one unconnected station still allows a new station');
  n.s.spawnAt=n.s.time;
  n.tick();
  assert.equal(n.s.stations.length,4,'exactly two unconnected stations block growth');
  assert.equal(n.edit(0,[0,1,2]),'');
  assert.equal(n.s.stations.length,4,'connecting stations does not release a spawn backlog');
}
assert.deepEqual(positions(game),positions(sameSeed),'same map seed and actions produce same first placement');
for(let i=0;i<16;i++){
  const phase=65+game.city.spawn*i;
  for(const n of [game,sameSeed]){
    n.s.time=phase;
    const old=n.s.stations.length;
    n.spawn();
    assert(n.s.stations.length===old+1,'route does not prevent reasonable later growth');
    const station=n.s.stations.at(-1);
    for(const line of n.s.routes)for(const [a,b] of edges(line)){
      const path=n.geo.lines.get(line.id).get(edgeKey(a,b));
      for(let j=1;j<path.points.length;j++)
        assert(project(station,path.points[j-1],path.points[j]).gap>=24-1e-6,
          'new station should not snap into an existing route');
    }
  }
}
assert.deepEqual(positions(game),positions(sameSeed),'same seed must reproduce later growth');
const snapshot=JSON.parse(JSON.stringify(game.s)), restored=new Network(0,'Standard',0,snapshot);
assert.deepEqual(positions(restored),positions(game),'loading a saved layout never moves an established station');
restored.s.time+=restored.city.spawn;
game.s.time+=game.city.spawn;
restored.spawn();
game.spawn();
assert.deepEqual(positions(restored),positions(game),'resuming a save preserves deterministic future spawning');

const creative=new Network(0,'Creative',15), custom={x:-281,y:-40};
assert(creative.stationLocation(custom),'manual station validation stays independent');
assert(!creative.stationLocation(creative.s.stations[0]),'manual station still rejects overlap');
creative.addStation(custom.x,custom.y,0);
assert(creative.s.stations.length===4);
console.log('PASS seeded gameplay entry, route clearance, save/reload and Creative placement.');


const largeNetwork=220;
for(const city of CITIES){
  // Exercise authored coastlines, including the narrow Lantern Bay land
  // strip, with seeded normal delays instead of forced hourly expansion.
  for(let seed=1;seed<=4;seed++){
    const n=new Network(city.id,['Standard','Extreme','Daily','Endless'][seed-1],seed*7127);
    for(let i=0;i<330&&n.s.stations.length<largeNetwork;i++){
      n.s.time=n.s.spawnAt;
      const before=n.s.stations.length;
      n.spawn();
      n.s.spawnAt+=n.spawnDelay();
      if(n.s.stations.length===before)continue;
      const p=n.s.stations.at(-1);
      assert(shoreClear(n.city,p),city.name+' late growth must stay on the land');
      assert(nearest(p,n.s.stations)>=71-1e-6,city.name+' late growth keeps the minimum spacing');
      assert(p.x>=LAND_LIMITS.left+65&&p.x<=LAND_LIMITS.right-65&&p.y>=LAND_LIMITS.top+65&&p.y<=LAND_LIMITS.bottom-65,
        city.name+' late growth remains inside playable camera bounds');
    }
    assert.equal(n.s.stations.length,largeNetwork,city.name+' still grows beyond the old cap');
  }
  console.log(`PASS ${city.name}: all four modes can grow beyond 33 to ${largeNetwork} playable stops.`);
}

const cadence=new Network(0,'Standard',38572);
cadence.rand=()=>.5;
const opening=cadence.city.spawn*(.76+.5*.63)*1.32*(cadence.dayLength/140);
assert.equal(cadence.spawnDelay(),opening,'opening cadence remains exact');
let previousDelay=opening;
for(const size of [4,10,25,60,120,192,220,500,1000,10000]){
  cadence.s.stations.length=size;
  const delay=cadence.spawnDelay();
  assert(delay>previousDelay&&Number.isFinite(delay),'growth continues but every size increase slows it');
  previousDelay=delay;
}
console.log('PASS day-relative opening cadence and gradual large-network slowdown.');

const patient=new Network(0,'Standard',38572);
assert.equal(patient.edit(0,[0,1]),'');
patient.s.spawnAt=patient.s.time;
patient.tick();
assert.equal(patient.s.stations.length,4);
for(const p of patient.s.stations)p.demand=1e9;
patient.s.spawnAt=patient.s.time;
for(let i=0;i<100;i++)patient.tick(.1);
assert.equal(patient.s.stations.length,4,'blocked growth does not accumulate a backlog');
const link=[0,2,3].find(id=>id!==0&&patient.planEdit(1,[0,id]).error===undefined);
assert(link!==undefined);
assert.equal(patient.edit(1,[0,link]),'');
for(let i=0;i<32;i++)patient.tick(.1);
assert.equal(patient.s.stations.length,5,'automatic growth resumes after a disconnected station is served');
assert(patient.s.spawnAt>patient.s.time+10,'returning growth observes the slower cadence');


// Simulate the authored chart becoming full without allocating thousands
// of stations. The real placement search must find land on the frontier.
const frontier=new Network(0,'Endless',11);
while(frontier.s.stations.length<155){frontier.s.time+=40;frontier.spawn();}
const original=frontier.stationSite.bind(frontier);
frontier.stationSite=(p,spacing)=>p.x>LAND_LIMITS.left+65&&p.x<LAND_LIMITS.right-65&&
  p.y>LAND_LIMITS.top+65&&p.y<LAND_LIMITS.bottom-65?null:original(p,spacing);
for(let i=0;i<8&&frontier.s.stations.length===155;i++)frontier.spawn();
assert.equal(frontier.s.stations.length,156,'a full original chart can grow into the surrounding map');
const added=frontier.s.stations.at(-1);
assert(shoreClear(frontier.city,added));
const loaded=new Network(0,'Endless',0,JSON.parse(JSON.stringify(frontier.s)));
assert(shoreClear(loaded.city,added),'frontier geography survives reload');
assert.deepEqual(positions(loaded),positions(frontier));
console.log('PASS fallback beyond the authored chart and save/reload.');
