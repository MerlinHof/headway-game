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
  let overlap=false;
  for(const path of [elbow,reverseElbow]){
    let prior;
    for(let d=150;d<243;d+=.25){
      const poses=visualFormation(base,path,d,false,null,zoom);
      for(let i=1;i<poses.length;i++){
        overlap||=gap(poses[i-1],poses[i],i,zoom)<0;
        assert(Math.abs(poses[i-1].distance-poses[i].distance-visualCouplerDistance(i,zoom))<1e-8,
          'the curve does not stretch or compress the coupler');
      }
      if(prior)for(const [i,pose] of poses.entries()){
        assert(Math.hypot(pose.x-prior[i].x,pose.y-prior[i].y)<=.250001,
          'each carriage advances smoothly even at the sharpest part of the bend');
      }
      prior=poses;
    }
  }
  assert(overlap,'inside corners can overlap without pushing the carriages apart');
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

// Exercise the actual renderer: physical bodies and riders hold their places,
// and the direction mark and nose corners switch ends.
for(const cars of [0,1,2,3]){
  const game=new Network(0,'Creative',233);
  const t={cars,history:[],line:0,people:Array.from({length:game.city.seats+cars*game.city.carSeats},(_,i)=>({id:i,shape:i%3,seat:i}))};
  function render(train,path,d){
    const bodies=[],markers=[],riders=[];let x,y,angle;
    const ctx=new Proxy({}, {get(target,key){
      if(key==='translate')return (a,b)=>{x=a;y=b;};
      if(key==='rotate')return a=>{angle=a;};
      if(key==='roundRect')return (a,b,w,h,radii)=>bodies.push({x,y,angle,w,h,radii});
      if(key==='fillRect')return a=>markers.push(x+Math.cos(angle)*(a+.725));
      if(key==='createLinearGradient')return ()=>({addColorStop(){}});
      return target[key]??(()=>{});
    }});
    const poses=visualFormation(train,path,d,!train.reversed,null,1);
    MapView.prototype.formation.call({ctx,settings:{}},game,train,poses,['#333333'],'#ffffff',1,0,riders);
    return {bodies,markers,riders:riders.sort((a,b)=>a.id-b.id)};
  }
  const inTrain={...t,coaches:Array.from({length:cars},(_,i)=>i+10)};
  const before=render(inTrain,straight,320);
  const after=render({...inTrain,reversed:true,departedTerminal:true},reverse,0);
  assert.equal(after.markers.length,1);
  assert(before.markers[0]>320&&after.markers[0]<320);
  assert.deepEqual(before.bodies.at(-1).radii,[2,4,4,2]);
  assert.deepEqual(after.bodies.at(-1).radii,[4,2,2,4]);
  assert(before.bodies.slice(0,-1).every(p=>p.radii===2));
  assert(after.bodies.slice(0,-1).every(p=>p.radii===2));
  for(const [i,p] of before.bodies.entries()){
    const q=after.bodies.at(-1-i);
    assert(Math.hypot(p.x-q.x,p.y-q.y)<1.6,'physical bodies stay in place as their silhouettes switch');
    assert(Math.cos(p.angle-q.angle)>.999999);
    assert.equal(p.w,i===cars?32.5:31);
    assert.equal(q.w,i===0?32.5:31);
  }
  for(const [i,p] of before.riders.entries()){
    const q=after.riders[i];assert.equal(p.id,q.id);
    assert(Math.hypot(p.x-q.x,p.y-q.y)<1.6,'same passenger on the same seat');
  }
}

// A reversed lead selects the entire train. The old locomotive is
// detachable as a carriage without changing the train ID or losing riders.
for(const city of [0,6,7]){
  const n=new Network(city,'Creative',233);
  const t={id:1,cars:2,coaches:[20,21],reversed:true,line:0,people:[]};
  assert.deepEqual([0,1,2].map(i=>n.coachAt(t,i)),[null,20,21]);
  assert.equal(n.coachBody(t,21),0);
  n.attachCoach(t,22);
  assert.deepEqual([0,1,2,3].map(i=>n.coachAt(t,i)),[null,20,21,22]);
  t.people=Array.from({length:n.capacity(t)},(_,seat)=>({seat})).filter(p=>!n.coachReleaseSeat(t,p.seat,22));
  t.carMove={coach:22,target:null};
  n.finishCoach(t);
  assert.equal(t.id,1);
  assert.deepEqual(t.people.map(p=>p.seat),Array.from({length:n.capacity(t)},(_,i)=>i));
  t.reversed=false;
  assert.equal(n.coachAt(t,0),null);
}

const {vehiclePresentation}=await import('../../src/map.mjs');
for(const cars of [0,1,2,3]){
  const t={cars,reversed:true};
  const start=vehiclePresentation(t,cars,false,0);
  const middle=vehiclePresentation(t,cars,false,.5);
  const end=vehiclePresentation(t,cars,false,1);
  assert.equal(start.right,1);
  assert.equal(middle.right,.5);
  assert.equal(end.right,0);
  const lead=vehiclePresentation(t,0,false,.5);
  assert.equal(lead.left,.5);
  if(cars){
    assert(start.length>middle.length&&middle.length>end.length,'the previous locomotive shrinks continuously into a carriage');
    assert(lead.length>vehicleBody(1).length&&lead.length<vehicleBody(0).length);
  }else assert.deepEqual(middle.corners,[3,3,3,3],'a solo locomotive morphs both ends without rotating');
}
const fakeView={settings:{motion:false},trainPresentation:MapView.prototype.trainPresentation};
const t={cars:2,reversed:false};
fakeView.trainPresentation(t,0);
t.reversed=true;
assert.equal(fakeView.trainPresentation(t,10)[0].left,0);
assert(fakeView.trainAnimationUntil>=330);
assert.equal(fakeView.trainPresentation(t,170)[0].left,.5);
fakeView.settings.motion=true;
assert.equal(fakeView.trainPresentation(t,175)[0].left,1,'Reduce motion snaps to the final styling');

const {MapView}=await import('../../src/map.mjs');
const renderer={settings:{motion:false}};
const reverser={cars:1,reversed:false,kind:'express'};
MapView.prototype.trainPresentation.call(renderer,reverser,0);
reverser.reversed=true;
const frames=[100,420,460,820].map(now=>MapView.prototype.trainPresentation.call(renderer,reverser,now)[0]);
assert.equal(frames[0].taperLeft,0);
assert(frames[1].taperLeft>0&&frames[1].taperLeft<.5,'direction change is still visibly in progress after 320 ms');
assert.equal(frames[2].taperLeft,.5);
assert.equal(frames[3].taperLeft,1);
