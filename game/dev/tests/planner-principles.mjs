import assert from 'node:assert/strict';
import {Network,geometry,atDistance,dist,edgeKey,laneGap,maxRailWidth,bendCost} from '../../src/network.mjs';
const water=[];
const fixture=(arr)=>arr.map(([x,y,activity],id)=>({x,y,id,activity,queue:[]}));
const plan=(stops,routes,style)=>geometry({water,spread:1},stops,routes,style);
const route={id:0,ids:[0,1],loop:false};
const quiet=fixture([[0,0],[360,200],[75,-55,1.4],[285,255,.5]]);
const busy=fixture([[0,0],[360,200],[75,-55,.5],[285,255,1.4]]);
const q=plan(quiet,[route]),b=plan(busy,[route]);
assert.notEqual(q.choices.get(0).get('0:1'),b.choices.get(0).get('0:1'),'alignment responds to stable demand');
const qPath=q.lines.get(0).get('0:1'),bPath=b.lines.get(0).get('0:1');
const near=path=>Math.min(...Array.from({length:48},(_,i)=>dist(atDistance(path,path.length*i/47),busy[3])));
assert(near(bPath)<near(qPath),'busier catchment gets the closer feasible corridor');
assert(bPath.length<qPath.length*1.07,'demand cannot justify a long diversion');
assert(!b.lines.get(0).has('0:2'),'passing near a potential catchment never inserts a stop');
const hub=fixture([[-180,0],[0,0],[170,110],[0,-110]]);
const trunk={id:0,ids:[0,1,2],loop:false},cross={id:1,ids:[3,1],loop:false};
const junction=plan(hub,[trunk,cross]);
const incoming=junction.lines.get(0).get('0:1'),outgoing=junction.lines.get(0).get('1:2');
const directionChange=Math.abs(Math.atan2(Math.sin(incoming.approach-outgoing.departure),Math.cos(incoming.approach-outgoing.departure)));
assert(directionChange<.01,'where a short clean option exists, track runs straight through the interchange');
for(const a of [incoming,outgoing,bPath])for(const heading of [a.departure,a.approach]){
  const oct=heading/(Math.PI/4);
  assert(Math.abs(oct-Math.round(oct))<1e-8,'station tangents follow the octilinear grid');
}
const reverse=junction.lines.get(0).get('1:0');
assert(Math.abs(Math.cos(reverse.departure-incoming.approach)+1)<1e-8);
const pair=plan(fixture([[0,0],[300,0]]),[route,{...route,id:1}]);
const rails=[0,1].map(id=>atDistance(pair.lines.get(id).get('0:1'),130));
assert(Math.abs(dist(...rails)-laneGap)<1e-8);
assert(laneGap-maxRailWidth>0&&laneGap-6.6<2,'focused lines have at most a small gap at normal zoom');
const game=new Network(0,'Creative',233,null,{},true);
game.city.water=[];game.s.stations=hub;game.s.nextStation=hub.length;
const staged=game.planEdit(0,trunk.ids,false);
assert.equal(game.commitEdit(staged),'');
assert.equal(game.geo.lines.get(0).get(edgeKey(0,1)),staged.geo.lines.get(0).get('0:1'));
console.log('PASS demand-aware, bounded corridors; clean interchange tangents; compact rails; identical preview and commit.');

// A remembered mid-leg dogleg used to force a needless right angle
// at the next station. Move the bend to the end of the leg instead.
const staggered=fixture([[0,-120],[125,80],[260,0],[410,40]]);
const zig={id:0,ids:[0,1,2,3],loop:false};
const remembered=new Map([[0,new Map([['0:1',0],['1:2',0],['2:3',0]])]]);
const revised=geometry({water,spread:1},staggered,[zig],'smooth',remembered);
assert.equal(revised.choices.get(0).get('0:1'),2,'a single near-end turn replaces the midpoint dogleg');
const paths=zig.ids.slice(1).map((id,i)=>revised.lines.get(0).get(edgeKey(zig.ids[i],id)));
for(let i=1;i<paths.length;i++){
  const delta=paths[i].departure-paths[i-1].approach;
  assert(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=Math.PI/4+.01);
}
assert.equal(revised.conflicts.size,0);

// Screenshot: a straight west approach, an axial-diagonal leg, and a
// southeast continuation. The middle leg should have one elbow, not two.
assert(bendCost(1)<2*bendCost(1)&&2*bendCost(1)<bendCost(2));
const screenshot=fixture([[-130,0],[0,0],[210,83],[310,183]]);
const savedMiddle=new Map([[0,new Map([['1:2',0]])]]);
for(const ids of [[0,1,2,3],[3,2,1,0]]){
  const scene=geometry({water,spread:1},screenshot,[{id:0,ids}], 'smooth', savedMiddle);
  const line=scene.lines.get(0),a=line.get('0:1'),leg=line.get('1:2'),b=line.get('2:3');
  assert.equal(scene.choices.get(0).get('1:2'),2);
  assert(Math.abs(leg.departure-a.approach)<.001);
  assert(Math.abs(leg.approach-b.departure)<.001);
  assert.equal(scene.conflicts.size,0);
}

// Two lines meet at a station, but should not cross again just outside
// the station marker. Previously the smoother candidate accepted this swap.
const fork=fixture([[194,7],[62,195],[268,270],[344,120],[212,189]]);
const branch=plan(fork,[{id:0,ids:[0,1,2],loop:false},{id:1,ids:[3,1,4],loop:false}]);
const segments=line=>[...branch.lines.get(line).values()].filter(p=>p.from<p.to)
  .flatMap(p=>p.points.slice(1).map((b,i)=>[p.points[i],b]));
for(const [a,b] of segments(0))for(const [c,d] of segments(1)){
  const ux=b.x-a.x,uy=b.y-a.y,vx=d.x-c.x,vy=d.y-c.y,det=ux*vy-uy*vx;
  if(Math.abs(det)<1e-8)continue;
  const dx=c.x-a.x,dy=c.y-a.y,t=(dx*vy-dy*vx)/det,u=(dx*uy-dy*ux)/det;
  if(t<0||t>1||u<0||u>1)continue;
  assert(dist({x:a.x+t*ux,y:a.y+t*uy},fork[1])<18,'no crossover outside the shared station');
}
