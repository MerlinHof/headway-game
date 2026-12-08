import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {departureDrag,routePress,draftPlan} from '../../src/route-drag.mjs';
const m=Infinity;
assert.equal(routePress(6,0,m,m,true),'stop','direct touch edits the stop');
assert.equal(routePress(14,1,m,m,true),'track','rail just outside the station is editable');
assert.equal(routePress(25,2,m,m,true),'track','nearby stop does not capture the rail');
assert.equal(routePress(24,m,m,m,true),null,'blank space does not accidentally start a new route');
assert.equal(routePress(24,7,3,m,true),'end','terminal handles still extend their route');
assert.equal(routePress(13,1,m,3,true),'train','a deliberate train grab still wins');
assert.equal(routePress(20,1,m,m,false),'stop','mouse behavior is preserved');
for(const z of [.3,1,2.4]){
  const anchor={x:15/z,y:0,angle:0},stop={x:0,y:0};
  assert(!departureDrag(anchor,stop,{x:60/z,y:2/z},z,true),'pulling along a track does not unhook');
  assert(!departureDrag(anchor,stop,{x:15/z,y:12/z},z,true),'small jitter does not unhook');
  assert(departureDrag(anchor,stop,{x:15/z,y:22/z},z,true),'sideways pull unhooks with less travel');
}
import {Network} from "../../src/network.mjs";
const app=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
for(const [start,end] of [['updateDraft','outerNeighbor'],['pullOffStop','attachGesture'],['dragMove','dragEnd']]){
  const flow=app.slice(app.indexOf('function '+start),app.indexOf('function '+end));
  assert(!/\b(?:validate|edit)\s*\(/.test(flow),'drag previews do not call the full route planner');
}
console.log('PASS touch prioritizes rails and intentional grips; full geometry is not run in pointer samples.');

const n=new Network(0,'Creative',233,null,{},true);
n.city.water=[[[-52,-40],[52,-40],[52,40],[-52,40]]];
n.s.stations=[[-110,0],[110,0],[190,48],[240,60]].map(([x,y],id)=>({x,y,id,queue:[]}));
n.s.nextStation=4;
assert.equal(n.edit(1,[1,2]),'');
const g={id:0,ids:[0,1,2],loop:false,changed:true};
const before=JSON.stringify(n.s),oldGeo=n.geo;
const p=draftPlan(n,g);
assert(!p.error);assert.equal(p.geo.total,0,'preview takes the actual dry route');
assert.equal(draftPlan(n,g),p,'pointer samples of same snapped route do not replan');
assert.equal(n.geo,oldGeo);assert.equal(JSON.stringify(n.s),before);
assert.equal(p.geo.lines.get(1),oldGeo.lines.get(1),'preview leaves the companion line alone');
assert.notEqual(p.geo.lines.get(0).get('1:2').lane,p.geo.lines.get(1).get('1:2').lane,'only the edited line takes a new lane');
assert.equal(n.commitEdit(p),'');
assert.equal(n.geo,p.geo,'commit installs the exact geometry rendered in the preview');

const removal={id:0,changed:false,unhook:{id:1,ids:[0,2],loop:false}};
const removed = draftPlan(n,removal);
assert(!removed.error);assert.equal(n.commitEdit(removed),'');
assert.equal(n.geo,removed.geo);
assert.equal(n.commitEdit(p),'Choose a different stop','cannot reinstall a stale plan');
