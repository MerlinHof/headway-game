import assert from 'node:assert/strict';
import {MapView} from '../../src/map.mjs';
import {Network,pathOf,vehiclePose,visualFormation,vehicleBody,vehicleBodyScale,visualCouplerDistance} from '../../src/network.mjs';

const p=(x,y)=>({x,y});
const straight=pathOf([p(0,0),p(320,0)]),reverse=pathOf([p(320,0),p(0,0)]);
const elbow=pathOf([p(0,0),p(185,0),p(185,180)]);
const reverseElbow=pathOf([p(185,180),p(185,0),p(0,0)]);
const base={cars:3,history:[]};
function gap(a,b,i,zoom){
  const axis=Math.atan2(a.y-b.y,a.x-b.x),scale=vehicleBodyScale(zoom);
  const half=(body,angle)=>(body.length*Math.abs(Math.cos(angle-axis))+body.height*Math.abs(Math.sin(angle-axis)))*scale/2;
  return (Math.hypot(a.x-b.x,a.y-b.y)-half(vehicleBody(i-1),a.angle)-half(vehicleBody(i),b.angle))*zoom;
}
for(const zoom of [.26,.6,1,1.55,3.8]){
  for(const path of [straight,reverse]){
    const train={...base,departedTerminal:false,incomingSpacing:13};
    for(const d of [135,200,path.length]){
      const lead=vehiclePose(train,path,d,0,true);
      for(const cars of [1,2,3]){
        const poses=visualFormation({...train,cars},path,d,true,null,zoom);
        assert.equal(poses[0].x,lead.x);
        for(let i=1;i<poses.length;i++){
          const actual=gap(poses[i-1],poses[i],i,zoom);
          assert(actual>.8&&actual<3.21,'each straight joint remains close');
          assert(Math.abs(poses[i-1].distance-poses[i].distance-visualCouplerDistance(i,zoom))<1e-8);
        }
      }
    }
  }
  for(const path of [elbow,reverseElbow]){
    for(let d=150;d<243;d+=3){
      const poses=visualFormation(base,path,d,false,null,zoom);
      for(let i=1;i<poses.length;i++){
        const actual=gap(poses[i-1],poses[i],i,zoom);
        assert(actual>.15&&actual<4.2,`curve clearance ${actual} at zoom ${zoom} distance ${d}`);
      }
    }
  }
  // At a normal terminus a reversed train uses nearly the same painted
  // footprint. The two vehicle lengths only differ by 1.5 units.
  const inbound=visualFormation(base,straight,straight.length,true,reverse,zoom);
  const outbound=visualFormation({...base,departedTerminal:true},reverse,0,false,null,zoom);
  for(let i=0;i<inbound.length;i++)assert(
    Math.hypot(inbound[i].x-outbound.at(-1-i).x,inbound[i].y-outbound.at(-1-i).y)<1.1);
  // Very short terminal edges run out of rails. Compression is even rather
  // than being dumped on the last carriage and shapes remain full size.
  const short=pathOf([p(30,0),p(0,0)]);
  const packed=visualFormation({...base,departedTerminal:true},short,0,false,null,zoom);
  const spacings=packed.slice(1).map((pose,i)=>packed[i].distance-pose.distance);
  assert(spacings.every(d=>d>5&&Math.abs(d-spacings[0])<.6));
  const shortInbound=visualFormation(base,pathOf([p(0,0),p(30,0)]),30,true,short,zoom);
  for(let i=0;i<packed.length;i++)assert(
    Math.hypot(packed[i].x-shortInbound.at(-1-i).x,packed[i].y-shortInbound.at(-1-i).y)<1.1,
    'short terminal compression stays anchored when direction flips');
}
const n=new Network(0,'Creative',233);
n.edit(0,[0,1,2]);
const train=n.s.trains[0];
assert(n.upgrade('car',train));
const path=n.trainPath(train),before=n.interval(train);
visualFormation(train,path,train.distance,n.reversesNext(train),n.pathAfter(train),3.7);
assert.deepEqual(n.interval(train),before,'visual spacing cannot affect headway or service intervals');
assert.equal(vehicleBody(0).length,32.5);
assert.equal(vehicleBody(1).length,31);
// The former version painted every translucent preview vehicle with the
// locomotive-sized glyph; closing gaps must not shrink those previews.
const rectangles=[];
const renderer={ctx:new Proxy({}, {get(target,key){
  if(key==='roundRect')return (x,y,w,h)=>rectangles.push([w,h]);
  return target[key]??(()=>{});
}})};
for(const i of [0,1,2,3])
  MapView.prototype.ghostVehicle.call(renderer,{x:0,y:0,angle:0},'#000000',.79,.4,i);
assert.deepEqual(rectangles,Array.from({length:4},()=>[32.5,15.2]));
for(const z of [.61,1.3,1.55,3.8]){
  const ghost=visualFormation(base,straight,220,false,null,z,true),size=vehicleBodyScale(z);
  for(let i=1;i<ghost.length;i++){
    const gap=(ghost[i-1].distance-ghost[i].distance-32.5*size)*z;
    assert(gap>2.3&&gap<3.3,'full-size ghosts retain the visual coupler gap');
  }
}
console.log('PASS equal visual carriage gaps, both directions, curves, terminal reversals, three coaches, zoom and untouched service intervals.');
