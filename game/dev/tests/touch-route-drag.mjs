import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {departureDrag,routePress} from '../../src/route-drag.mjs';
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
const app=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
for(const [start,end] of [['updateDraft','outerNeighbor'],['pullOffStop','attachGesture'],['dragMove','dragEnd']]){
  const flow=app.slice(app.indexOf('function '+start),app.indexOf('function '+end));
  assert(!/\b(?:validate|edit)\s*\(/.test(flow),'drag previews do not call the full route planner');
}
console.log('PASS touch prioritizes rails and intentional grips; full geometry waits until commit.');
