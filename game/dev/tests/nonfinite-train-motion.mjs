import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';
import {Sound} from '../../src/sound.mjs';

const n=new Network(0,'Creative',233,null,{},true);
assert.equal(n.edit(0,[0,1,2]),'');
const starter=n.s.trains[0];
assert(n.addTrain(0,0,1,.65));
const second=n.s.trains[1];
const last=second.distance;
second.velocity=second.distance=NaN;
second.prev=last;
const loaded=new Network(0,'Creative',233,JSON.parse(JSON.stringify(n.s)));
assert.equal(loaded.s.trains[1].distance,last);
assert.equal(loaded.s.trains[1].velocity,0);

// A second train with invalid motion must not poison its followers
// before the audio poll sees their velocities.
loaded.s.trains[1].distance=NaN;
loaded.s.trains[1].velocity=NaN;
for(let i=0;i<600;i++)loaded.tick(STEP);
for(const t of loaded.s.trains){
  assert(Number.isFinite(t.distance)&&Number.isFinite(t.velocity));
  assert(t.from!==0||t.distance>20,'the affected train resumes');
}
assert.equal(loaded.s.trains.length,2);
assert.equal(starter.line,0);

const sound=new Sound({music:true,effects:true,volume:.6});
sound.ctx={state:'running',currentTime:0};
sound.update(loaded,true,{x:0});
sound.next=1;sound.city=loaded.city.id;sound.network=loaded;
const scheduled=[];
const param={setTargetAtTime(value){assert(Number.isFinite(value));scheduled.push(value);}};
sound.engines.set(0,{gain:{gain:param},filter:{frequency:param},blend:{gain:param}});
loaded.s.trains[0].velocity=NaN;
loaded.s.trains[1].velocity=24;
sound.schedule();
assert.equal(scheduled.length,3,'invalid train cannot silence a healthy train voice');
console.log('PASS saved non-finite train recovery, live train isolation, and finite audio schedules.');
