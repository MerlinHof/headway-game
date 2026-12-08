import assert from 'node:assert/strict';
import {Network,STEP,polishGeometry,storeRails,edgeKey,trackConflicts,geometry} from '../../src/network.mjs';
import {stationContact} from '../../src/station-symbol.mjs';

const world=(id=0)=>{
  const n=new Network(id,'Creative',233,null,{},true);
  n.city={...n.city,water:[],islands:[]};n.s.stations=[];n.s.nextStation=0;
  return n;
};
const add=(n,coords)=>coords.map(([x,y])=>(n.addStation(x,y,0,0,{x,y}),n.s.stations.at(-1).id));
const input=n=>({city:n.city,stations:n.s.stations,routes:n.s.routes,style:n.s.trackStyle,base:n.geo});
const finish=payload=>{
  const task=polishGeometry(payload);
  let result;
  do{result=task.next();}while(!result.done);
  return result.value;
};

const n=world();
// Keep this fixture in the dry opening of the actual map so that it can
// also exercise actual save/reload.
const stations=n.city.starting;
const [p,q,r,s]=add(n,[stations[0],stations[1],stations[2],[stations[2][0]+120,stations[2][1]+50]]);
assert.equal(n.edit(0,[p,q]),'');
const unchanged=n.geo.lines.get(0);
const edit=n.planEdit(1,[p,q,r],false,true);
assert.equal(edit.geo.lines.get(0),unchanged);
assert.equal(n.commitEdit(edit),'');
assert.equal(n.geo.lines.get(0),unchanged);
assert.notEqual(n.geo.lines.get(0).get(edgeKey(p,q)).lane,n.geo.lines.get(1).get(edgeKey(p,q)).lane);
assert.equal(n.acceptPolish(n.geo,edit.base),false,'stale job cannot commit');
const names=n.s.routes.map(route=>route.ids.join());
const saved=structuredClone(n.s);saved.rails=storeRails(n.geo,n.s.routes);
const loaded=new Network(0,'Creative',233,JSON.parse(JSON.stringify(saved)));
assert.deepEqual(storeRails(loaded.geo,loaded.s.routes),saved.rails);
assert.deepEqual(loaded.s.routes.map(route=>route.ids.join()),names);
assert.equal(n.commitEdit(n.planEdit(1,[q,r,s],false,true)),'');
assert.equal(n.geo.lines.get(0),unchanged,'the entire untouched rail map is reused by reference');

const m=world();
const [a,b,c,d]=add(m,[[-200,0],[0,0],[180,70],[350,70]]);
assert.equal(m.edit(0,[a,b]),'');
assert.equal(m.commitEdit(m.planEdit(1,[a,b,c,d],false,true)),'');
const base=m.geo,stock=m.s.stock.cross,trains=m.s.trains.map(t=>t.id);
const polished=finish(structuredClone(input(m)));
assert(polished,'global re-centering should shorten this shared trunk');
assert.equal(m.acceptPolish(polished,base),true);
assert.equal(m.s.stock.cross,stock);
assert.deepEqual(m.s.trains.map(t=>t.id),trains);
assert.equal(trackConflicts([...m.geo.lines.get(1)].filter(([k])=>['0:1','1:2','2:3'].includes(k)).map(([,p])=>p),false).count,0);
for(let i=0;i<600;i++)m.tick(STEP);
assert(m.s.trains.every(t=>Number.isFinite(t.distance)));
assert(m.s.trains.some(t=>t.distance>1));
console.log('PASS local edits keep unrelated tracks intact, saved geometry survives reload, and background re-centering retains moving trains and crossing stock.');

const long=world();
const longIds=add(long,Array.from({length:12},(_,i)=>[-660+i*100,i%2?40:0]));
assert.equal(long.edit(0,longIds.slice(0,-1)),'');
const stable=long.geo.lines.get(0).get('0:1');
const near=long.geo.lines.get(0).get('9:10');
const extension=long.planEdit(0,longIds,false,true);
assert(!extension.error);
assert.equal(extension.geo.lines.get(0).get('0:1'),stable,'remote part of same line is not replanned');
assert.notEqual(extension.geo.lines.get(0).get('9:10'),near,'adjacent piece may be replanned');
assert.equal(long.commitEdit(extension),'');

const interchange=[[112,139],[329,311],[145,247],[76,133],[390,383]]
  .map(([x,y],id)=>({id,x,y,shape:0}));
const branch=[{id:0,ids:[0,1,2],loop:false},{id:1,ids:[3,1,4],loop:false}];
const scene=geometry({water:[]},interchange,branch);
assert.equal(scene.conflicts.size,0);
assert(scene.choices.get(0).get('0:1')>=220,'the optimizer can choose an off-center throat');
const join=scene.lines.get(0).get('0:1').points.at(-1);
assert.deepEqual(join,scene.lines.get(0).get('1:2').points[0]);
assert(stationContact(interchange[1],join),'the train stop lies within the station symbol even at minimum symbol scale');
assert(Math.hypot(join.x-interchange[1].x,join.y-interchange[1].y)>1,'the join need not hit the center');
