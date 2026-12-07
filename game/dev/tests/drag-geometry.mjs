import assert from 'node:assert/strict';
import {Network,geometry,trackConflicts} from '../../src/network.mjs';
import {previewLink} from '../../src/map.mjs';

const stops=[[0,255],[123,214],[222,83],[302,159]].map(([x,y],id)=>({x,y,id}));
const route={id:0,ids:[0,1,2,3],loop:false};
const remembered=new Map([[0,new Map([['1:2',5]])]]);
const geo=geometry({water:[]},stops,[route],'smooth',remembered);
const paths=['0:1','1:2','2:3'].map(key=>geo.lines.get(0).get(key));
assert.equal(trackConflicts(paths,false).count,0);
const photographed=paths[1];
const tangents=photographed.points.slice(1).map((b,i)=>{
  const a=photographed.points[i];return Math.atan2(b.y-a.y,b.x-a.x);
});
assert.equal(geo.choices.get(0).get('1:2'),2,'the old dogleg becomes a standard axial and diagonal elbow');
assert(tangents.filter(angle=>Math.abs(angle+Math.PI/4)<.001).length>0,'route keeps a 45-degree straight');
assert(photographed.length<180,'choose the broad, shorter connection even when the save remembers the old dogleg');
const a={x:0,y:0},c={x:100,y:0};
let previous;
for(let x=45;x<=55;x+=.25){
  const cursor={x,y:42},guide=previewLink(a,cursor,c);
  assert.deepEqual(guide.points[0],a);
  assert.deepEqual(guide.points.at(-1),c);
  assert(guide.points.some(p=>Math.hypot(p.x-cursor.x,p.y-cursor.y)<.001),'the guide tracks the cursor');
  assert(!previous||Math.abs(guide.length-previous.length)<1,'no jumps around the diagonal');
  previous=guide;
}
assert.equal(previewLink(a,a).length,0);
console.log('PASS smooth screenshot-like corner, unchanged endpoints, and a continuous drag guide.');

// A legal extension once exhausted the local elbow search and displayed a
// self-crossing warning even though a wider octolinear plan fits.
const extension=[[477,307],[378,3],[366,25],[260,303],[2,277],[130,63],[25,330]]
  .map(([x,y],id)=>({x,y,id,queue:[]}));
const n=new Network(0,'Creative',233);
n.city={...n.city,water:[]};
n.s.stations=extension;
assert.equal(n.edit(0,[0,1,2,3,4,5]),'');
const plan=n.planEdit(0,[0,1,2,3,4,5,6]);
assert.equal(plan.error,undefined);
assert.equal(n.commitEdit(plan),'');
const accepted=n.route(0).ids.slice(1).map((id,i)=>n.geo.lines.get(0).get(i+':'+id));
assert.equal(trackConflicts(accepted,false).count,0);
