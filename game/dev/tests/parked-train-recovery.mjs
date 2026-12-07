import assert from 'node:assert/strict';
import {Network,STEP} from '../../src/network.mjs';

function fixture(){
  const n=new Network(0,'Creative',233,null,{},true);
  n.city={...n.city,water:[]};
  const stops=[[-700,-750],[-500,-750],[-300,-750],[-100,-750]];
  n.addStation(...stops[3],3,0,{x:stops[3][0],y:stops[3][1]});
  for(const [i,p] of n.s.stations.entries()){
    [p.x,p.y]=stops[i];p.demand=1e9;p.queue=[];
  }
  assert.equal(n.edit(0,[0,1,2,3]),'');
  const train=n.s.trains[0];
  const parked=n.geo.lines.get(0).get('1:0');
  return {n,train,parked};
}
function load({n,train,parked},station){
  Object.assign(train,{from:station,to:station,dir:1,parked,recovery:[],history:[],
    distance:parked.length,prev:parked.length,exchange:null,dwell:0,cars:1,coaches:[n.s.serial+1]});
  const loaded=new Network(0,'Creative',233,JSON.parse(JSON.stringify(n.s)));
  return {n:loaded,train:loaded.s.trains[0]};
}
function ticks(n,seconds){for(let i=0;i<seconds/STEP;i++)n.tick(STEP);}
{
  const {n,train}=load(fixture(),0);
  ticks(n,2);
  assert(!train.parked&&train.distance>0,'a loaded parked train at an active station resumes service');
  assert.equal(train.cars,1);
}
{
  const base=fixture();
  assert.equal(base.n.edit(0,[1,2,3]),'');
  const {n,train}=load(base,0);
  ticks(n,8);
  assert(n.s.trains.includes(train)&&!train.parked&&!train.retiring,
    'an orphan parked at a removed station rejoins via the occupied rail');
  assert.equal(train.cars,1);
}
{
  const base=fixture();
  assert.equal(base.n.edit(0,[2,3]),'');
  const {n,train}=load(base,0);
  n.addPassenger(n.s.stations[1],3);
  const displaced=n.s.stations[1].queue.pop();
  Object.assign(displaced,{waited:4,seat:0});
  train.people.push(displaced);
  const {loco,car}=n.s.stock;
  ticks(n,2);
  assert.equal(n.s.stock.loco,loco+1);
  assert.equal(n.s.stock.car,car+1);
  assert(n.s.stations[0].queue.includes(displaced),'riders are transferred instead of lost');
  assert.equal(n.route(0).ids.join(','),'2,3','the loaded city is not reset');
}
console.log('PASS saved parked trains resume service, rejoin from retired rail or unload before recovery.');

// A short line's normal clearance can exceed the physical room when
// several long consists return from the terminal at once. In service
// the clock kept running while two trains never left their first stop.
{
  const n=new Network(0,'Creative',5,null,{},true);
  n.city={...n.city,water:[]};
  const stops=[[0,0],[70,0],[70,70],[0,70]];
  n.addStation(...stops[3],3,0,{x:0,y:70});
  for(const [i,p] of n.s.stations.entries()){
    [p.x,p.y]=stops[i];p.demand=1e9;p.queue=[];
  }
  assert.equal(n.edit(0,[0,1,2,3]),'');
  for(let i=1;i<5;i++)assert(n.addTrain(0,0,1,i*.18));
  for(const train of n.s.trains)assert(n.upgrade('car',train));
  const arrivals=new Set();
  for(let tick=0;tick<45/STEP;tick++){
    n.tick(STEP);
    arrivalsFor(n,arrivals);
  }
  assert.equal(arrivals.size,5,'all five locomotive and carriage consists take turns leaving the terminal');
  assert.equal(n.s.trains.length,5);
}
function arrivalsFor(n,arrivals){
  for(const train of n.s.trains)if(train.from===3)arrivals.add(train.id);
}
console.log('PASS compact line with five consists keeps moving without changing its fleet.');
