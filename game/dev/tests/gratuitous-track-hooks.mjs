import assert from 'node:assert/strict';
import {geometry} from '../../src/network.mjs';
import {localHookCost} from '../../src/route-topology.mjs';

const pts=coords=>coords.map(([x,y],id)=>({x,y,id,activity:1,queue:[]}));
assert.equal(localHookCost(pts([[0,0],[50,0],[80,30]])),0,'one necessary elbow is not a hook');
assert.equal(localHookCost(pts([[0,0],[20,0],[120,100],[130,100]])),0,'a broad in-bounds alignment is untouched');
assert.equal(localHookCost(pts([[0,0],[40,-40],[110,-40],[150,0]])),0,'broad detours are not treated as short hooks');
assert(localHookCost(pts([[0,0],[15,-15],[75,-15],[90,0]]))>0,'short overshoot that doubles back');
const stations=pts([[402,128],[43,1],[308,293],[334,117],[308,167]]);
const scene=geometry({water:[],spread:1},stations,[{id:0,ids:[0,1,2,3,4],loop:false}]);
const line=scene.lines.get(0);
const third=line.get('2:3');
// This leg formerly reached x=348.7, then doubled back to x=334.
// The option with one elbow and no overshoot is about 14.5 units shorter.
assert(third.bounds[1]<=334+1e-6);
assert(third.length<182);
assert.equal(scene.total,0);
assert.equal(scene.conflicts.size,0);
assert.equal(line.get('3:2').length,third.length);
for(const angle of [third.departure,third.approach]){
  const octant=angle/(Math.PI/4);
  assert(Math.abs(octant-Math.round(octant))<1e-8);
}
console.log('PASS short dry-track hook removed, no new crossings or permits, octolinear tangents and reverse geometry preserved.');
