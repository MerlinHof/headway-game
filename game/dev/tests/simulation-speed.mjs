import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';
import {cityHour} from '../../src/daylight.mjs';
import {SimulationClock,simRate} from '../../src/sim-clock.mjs';

for(const rate of [1,2,4]){
  const clock=new SimulationClock(STEP,0);
  let steps=0;
  const advance=dt=>{assert.equal(dt,STEP);steps++;};
  for(let t=100;t<=1000;t+=100)clock.frame(t,rate,advance);
  assert.equal(steps,60*rate,'a ten-fps viewport keeps full wall-time rate');
}
for(const rate of [1,2,4]){
  let spent=0,steps=0;
  const clock=new SimulationClock(STEP,0,{workNow:()=>spent});
  for(let t=250;t<=2000;t+=250){
    clock.frame(t,rate,()=>{steps++;spent+=.09;});
    assert.equal(clock.debt<STEP,true,'a 4fps viewport does not build debt when simulation work is affordable');
  }
  assert.equal(steps,120*rate,'4fps does not slow down the game clock or simulation at any speed');
}
{
  let spent=0,steps=0;
  const clock=new SimulationClock(STEP,0,{workNow:()=>spent});
  clock.frame(250,4,()=>{steps++;spent+=1;});
  assert.equal(steps,8,'a slow processor yields to the rest of the frame');
  assert(clock.debt>.8,'unpaid simulation time stays queued');
  clock.frame(250,4,()=>{steps++;spent+=.04;});
  assert.equal(steps,60,'visible queued time is caught up when affordable');
}
assert.equal(simRate(null),1,'older saves with no speed still run');
{
  const clock=new SimulationClock(STEP,0);
  let steps=0;
  const advance=()=>{steps++;};
  clock.frame(500,4,advance);
  assert.equal(steps,48,'a slow frame caps work but retains elapsed time');
  clock.frame(500,4,advance); clock.frame(500,4,advance);
  assert.equal(steps,120,'retained visible-frame debt is drained, not discarded');

  clock.account(625,4); // Speed control is used between frames.
  clock.frame(875,2,advance);
  while(clock.debt+1e-10>=STEP)clock.frame(875,2,advance);
  assert.equal(steps,180,'old and new speeds apply only to their own wall-time segments');

  clock.frame(1050,0,advance); // Deliberate user pause.
  clock.frame(1850,0,advance);
  clock.reset(3500); // Visibility event on returning from a background tab.
  clock.frame(3550,1,advance);
  assert.equal(steps,183,'pause or a hidden tab never advances the model');
  clock.frame(10_000,4,advance);
  assert.equal(steps,183,'machine suspension without a browser visibility event is ignored');

  clock.frame(10_500,4,()=>{steps++;return false;}); // Grant or failure mid-frame.
  clock.frame(10_517,4,advance); // Instantly dismissed before the next animation frame.
  assert.equal(steps,188,'a grant drops all pre-modal debt immediately');
}

const pattern=[16,17,121,18,33,12,228,9,16,48,31,8];
function scenario(rate){
  const n=new Network(0,'Endless',585741);
  n.s.speed=rate;
  assert.equal(n.edit(0,[0,1,2]),'');
  const crowded=n.s.stations[2];
  n.addPassenger(crowded,0);
  crowded.queue.at(-1).patience=.9;
  for(let i=0;i<14;i++)n.addPassenger(crowded,0);
  const train=n.s.trains[0];
  const clock=new SimulationClock(STEP,0);
  let now=0,ticks=0,frames=0,grants=0,peakCrowd=0,peakDistance=0;
  const activity=[];
  const target=186*60;
  while(ticks<target){
    assert(frames<50_000,'simulation did not advance');
    now+=pattern[frames++%pattern.length];
    clock.frame(now,rate,step=>{
      n.tick(step);ticks++;
      peakCrowd=Math.max(peakCrowd,...n.s.stations.map(p=>p.queue.length));
      peakDistance=Math.max(peakDistance,train.distance);
      for(const event of n.events.splice(0)){
        if(['spawnPassenger','station','leave','week','deliver','arrival'].includes(event.type))
          activity.push([ticks,event.type,event.station??null,event.shape??null]);
      }
      return ticks<target&&!n.s.reward&&n.s.failed===null;
    });
    if(n.s.reward){
      grants++;
      const originalTime=n.s.time;
      clock.frame(now+=1450,0,()=>assert.fail('paused grant advanced'));
      assert.equal(n.s.time,originalTime);
      assert(n.reward(n.s.reward[0]));
      clock.reset(now);
    }
    assert.equal(n.s.failed,null);
  }
  assert(grants>=1&&n.s.stations.length>3&&peakCrowd>0);
  assert(n.s.records.abandoned>0,'waiting patience is tested');
  assert(activity.some(x=>x[1]==='deliver')&&peakDistance>100,'vehicle progress is tested');
  const snapshot=JSON.parse(JSON.stringify(n.s));
  delete snapshot.speed; // Only the player's wall-time preference differs.
  return {snapshot,hour:cityHour(n.s.time),activity,grants,peakCrowd};
}
const normal=scenario(1);
assert.deepEqual(scenario(2),normal);
assert.deepEqual(scenario(4),normal);
console.log('PASS 1×/2×/4× identical trains, trips, waiting, crowding, city clock, spawn positions and grants at the same simulation time.');

function failure(rate){
  const n=new Network(0,'Standard',114);
  const station=n.s.stations[2];
  for(let i=0;i<30;i++)n.addPassenger(station,0);
  n.s.time=2*n.dayLength-1;
  n.s.week=1;
  for(const p of n.s.stations)for(const rider of p.queue){rider.waitSince=n.s.time;rider.patience=2;}
  let now=0;
  const clock=new SimulationClock(STEP,0);
  while(n.s.failed===null){
    assert(now<10000,'efficiency did not fail');
    clock.frame(now+=160,rate,step=>{
      n.tick(step);
      if(n.s.reward)n.reward(n.s.reward[0]);
      return n.s.failed===null;
    });
  }
  assert.equal(clock.debt,0);
  return [n.s.time,n.s.failed,n.efficiency(),n.s.records.generated];
}
assert.deepEqual(failure(1),failure(2));
assert.deepEqual(failure(1),failure(4));
console.log('PASS identical network efficiency failure tick; long frames, hidden tabs, pauses, speed clicks and grant boundaries handled.');
