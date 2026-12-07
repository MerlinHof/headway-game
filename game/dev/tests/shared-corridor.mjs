import assert from 'node:assert/strict';
import {Network,atDistance,dist,project,laneGap,parallelPath,pathOf} from '../../src/network.mjs';
import {paintedRailWidth} from '../../src/map.mjs';
function fixture(stations){
  const n=new Network(0,'Creative',233,null,{},true);
  n.city.water=[];
  n.s.stations=stations.map(([x,y],id)=>({x,y,id,queue:[]}));
  n.s.nextStation=stations.length;
  return n;
}
// Vellum screenshot approximation: two branches return south from the star.
const n=fixture([[-105,200],[14,180],[0,0],[86,172],[72,218]]);
assert.equal(n.edit(0,[0,1,2,3,4]),'');
const edges=n.geo.lines.get(0),a=edges.get('2:1'),b=edges.get('2:3');
const p=atDistance(a,50),q=atDistance(b,50);
assert(Math.abs(p.x)<12,'the straighter branch no longer bows outward');
assert(dist(p,q)>7.5&&dist(p,q)<30,'distinct lanes run close together after the station');
assert(Math.abs(Math.cos(p.angle-q.angle))>.96,'the two legs use the same corridor before splitting');
assert(!n.geo.conflicts.size,'compactness cannot override crossing protection');
const parallel=fixture([[-125,0],[130,0],[-100,13],[104,15]]);
assert.equal(parallel.edit(0,[0,1]),'');
assert.equal(parallel.edit(1,[2,3]),'');
const path=(line,key)=>parallel.geo.lines.get(line).get(key);
const x=path(0,'0:1'),y=path(1,'2:3');
const midGap=dist(atDistance(x,x.length/2),atDistance(y,y.length/2));
assert(midGap>=7.5&&midGap<14,'different routes share a right of way without merging');
console.log('PASS compact Vellum-style approaches and separate parallel lanes.');

const {schematic}=await import('../../src/network.mjs');
for(const [x,y] of [[14,180],[105,96],[180,3],[-32,74],[100,-8],[0,-55]]){
  for(const bend of [0,.26,.5,.74,1]){
    const points=schematic({x:0,y:0},{x,y},bend);
    for(let i=1;i<points.length;i++){
      const dx=points[i].x-points[i-1].x,dy=points[i].y-points[i-1].y;
      assert(Math.abs(dx)<1e-8||Math.abs(dy)<1e-8||Math.abs(Math.abs(dx)-Math.abs(dy))<1e-8);
    }
  }
}

// Two geometrically coincident but independently connected legs, laid in
// reverse direction. Both must remain visible through the common straightaway.
const stacked=fixture([[-200,0],[210,0],[-180,1.2],[165,1.2]]).s.stations;
const [pa,pb,c,d]=stacked;
const first={...pathOf([pa,pb]),from:0,to:1,bounds:[pa.x,pb.x,pa.y,pb.y]};
const second=parallelPath({...pathOf([d,c]),from:3,to:2,bounds:[c.x,d.x,c.y,d.y]},
  [first],stacked);
for(let x=-110;x<=110;x+=11){
  const left=atDistance(first,x+200);
  let nearest=Infinity;
  for(let i=1;i<second.points.length;i++)
    nearest=Math.min(nearest,project(left,second.points[i-1],second.points[i]).gap);
  assert(Math.abs(nearest-laneGap)<.1,'use the minimum lane displacement, not pa second gap');
}
for(const z of [.12,.2,.4,.75,1,1.8,2.4,4.2]){
  const visibleGap=(laneGap-paintedRailWidth(z))*z;
  assert(visibleGap>0&&visibleGap<=1.601);
}
