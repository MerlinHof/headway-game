import {Network,CITIES,geometry,atDistance,pathOf,project,trackConflicts,edges,edgeKey,STEP} from '../../src/network.mjs';
import {following,intervalGap} from '../../src/service.mjs';
import {MapView} from '../../src/map.mjs';

function check(value,message){
  if(!value)throw new Error(message);
  const report=globalThis.console?.log??globalThis.print;
  report('PASS '+message);
}
function advance(network,seconds,inspect=()=>{}){
  for(let i=0;i<Math.round(seconds/STEP);i++){
    network.tick();
    inspect();
    network.events.length=0;
  }
}
function pauseDemand(network){
  for(const station of network.s.stations)station.demand=1e6;
}
function separation(path,other,ratio){
  const at=atDistance(path,path.length*ratio);
  return Math.min(...other.points.slice(1).map((p,i)=>project(at,other.points[i],p).gap));
}

const land={...CITIES[0],water:[]};
const fixture=points=>points.map(([x,y],id)=>({id,x,y}));
const routePaths=(geo,route)=>edges(route).map(([a,b])=>geo.lines.get(route.id).get(edgeKey(a,b)));
const crooked=fixture([[107,-71],[181,94],[-118,-82],[-150,76],[36,35],[159,153]]);
const crookedRoute={id:0,ids:[0,1,2,3,4,5],loop:false};
const corrected=geometry(land,crooked,[crookedRoute]);
check(!trackConflicts(routePaths(corrected,crookedRoute),false).count,
  'the planner reroutes the original stop order without a self-crossing');

const square=fixture([[0,0],[60,60],[0,60],[60,0]]);
const testNetwork=new Network(0,'Creative',233);
testNetwork.city=land;
testNetwork.s.stations=square.map(stop=>({...stop,queue:[]}));
const selfCrossMessage='This line would cross itself. Try a different stop order.';
check(testNetwork.edit(0,[0,1,2,3],true)===selfCrossMessage&&testNetwork.s.routes.length===0,
  'an unavoidable crossing is rejected without creating or changing track');
check(testNetwork.edit(0,[0,2,1,3],true)===''&&!testNetwork.geo.conflicts.size,
  'a noncrossing loop joins normally at its first stop');
const retraced=[{points:[{x:0,y:0},{x:30,y:0}]},{points:[{x:30,y:0},{x:10,y:0}]}];
check(trackConflicts(retraced,false).count===1,'overlapping backtracks are detected at shared stations');
const stations=[
  {id:0,x:0,y:0},{id:1,x:120,y:0},{id:2,x:219,y:91}
];
const shared=geometry(land,stations,[
  {id:0,ids:[0,1,2],loop:false},
  {id:1,ids:[2,1,0],loop:false},
  {id:2,ids:[0,1,2],loop:false}
]);
for(const leg of ['0:1','1:2']){
  const a=shared.lines.get(0).get(leg),b=shared.lines.get(1).get(leg),c=shared.lines.get(2).get(leg);
  check([.22,.45,.65,.79].every(t=>separation(a,b,t)>7.5&&separation(b,c,t)>7.5),
    'three lanes stay distinct on shared leg '+leg);
}
for(const style of ['smooth','angular','classic']){
  const spur={id:0,ids:[0,1,2],loop:false},separate={id:1,ids:[0,1],loop:false};
  const [approach,exit]=routePaths(geometry(land,stations,[spur,separate],style),spur);
  check(Math.hypot(approach.points.at(-1).x-exit.points[0].x,approach.points.at(-1).y-exit.points[0].y)<1e-6,
    style+' shared-to-single track meets continuously through the station');
}
const otherStops=[
  {id:0,x:-200,y:0},{id:1,x:50,y:0},{id:2,x:-60,y:4},{id:3,x:250,y:4}
];
const partial=geometry(land,otherStops,[{id:0,ids:[0,1],loop:false},{id:1,ids:[2,3],loop:false}]);
check(separation(partial.lines.get(0).get('0:1'),partial.lines.get(1).get('2:3'),.76)>7.5,
  'coincident portions between different stations get separate lanes');
function externalCrossings(a,b,shared){
  let count=0;
  a.points.slice(1).forEach((q,i)=>{
    const p=a.points[i],ax=q.x-p.x,ay=q.y-p.y;
    b.points.slice(1).forEach((s,j)=>{
      const r=b.points[j],bx=s.x-r.x,by=s.y-r.y;
      const den=ax*by-ay*bx,dx=r.x-p.x,dy=r.y-p.y;
      if(Math.abs(den)<1e-6)return;
      const t=(dx*by-dy*bx)/den,u=(dx*ay-dy*ax)/den;
      if(t>=-1e-6&&t<=1+1e-6&&u>=-1e-6&&u<=1+1e-6&&
         Math.hypot(p.x+t*ax-shared.x,p.y+t*ay-shared.y)>21)count++;
    });
  });
  return count;
}
const approaches=fixture([[0,0],[-220,60],[-125,155]]);
const red={id:0,uid:0,ids:[1,0],loop:false},cyan={id:1,uid:1,ids:[2,0],loop:false};
const approachGame=new Network(0,'Creative',233);
approachGame.city=land;approachGame.s.stations=approaches.map(stop=>({...stop,queue:[]}));
approachGame.s.routes=[red];
approachGame.geo=geometry(land,approaches,[red],'smooth',new Map([[0,new Map([['0:1',1]])]]));
approachGame.geo.choices.set(1,new Map([['0:2',1]])); // formerly crossed; loading must reconsider
check(approachGame.edit(1,cyan.ids)===''&&
  externalCrossings(...[red,cyan].map(route=>routePaths(approachGame.geo,route)[0]),approaches[0])===0,
  'a remembered bend cannot force a crossover well before a shared station');

const forks=fixture([[0,0],[150,0],[-90,75],[-90,-75]]);
const fromSouth={id:0,ids:[2,0,1],loop:false},fromNorth={id:1,ids:[1,0,3],loop:false};
const fan=geometry(land,forks,[fromSouth,fromNorth]);
const south=fan.lines.get(0).get('0:1'),north=fan.lines.get(1).get('0:1');
check(atDistance(south,60).y>0&&atDistance(north,60).y<0&&
  separation(south,north,.6)>7.5,'shared lane order follows the approach side, including reversed routes');

const diagonal=fixture([[0,0],[105,96]]);
const almostAligned={id:0,ids:[0,1],loop:false};
check(routePaths(geometry(land,diagonal,[almostAligned]),almostAligned)[0].points.length>2,
  'an almost diagonal local track corrects to the strict 45-degree grid');
const yellowStops=fixture([[100,70],[172,204]]);
const yellowRoute={id:0,ids:[0,1],loop:false};
const yellow=routePaths(geometry(land,yellowStops,[yellowRoute]),yellowRoute)[0];
const photographed=pathOf([yellowStops[0],{x:154,y:122},yellowStops[1]]);
function maximumKink(path){
  const angles=path.points.slice(1).map((b,i)=>Math.atan2(b.y-path.points[i].y,b.x-path.points[i].x));
  return Math.max(...angles.slice(1).map((b,i)=>Math.abs(Math.atan2(Math.sin(b-angles[i]),Math.cos(b-angles[i])))));
}
check([yellow,photographed].every(path=>path.points.length>=11&&maximumKink(path)<.085&&
  path.points[0].x===100&&path.points[0].y===70&&path.points.at(-1).x===172&&path.points.at(-1).y===204),
  'the photographed yellow leg keeps both endpoints and turns continuously, without a sudden correction');
for(const city of CITIES){
  check(city.water.every((poly,i)=>poly.length>city.rawWater[i].length),city.name+' uses curved banks');
}

let session=new Network(0,'Creative',121,null,{},true);
session.addStation(253,12,4);
pauseDemand(session);
session.edit(0,[0,1,2,3]);
const train=session.s.trains[0];
session.upgrade('car',train);
advance(session,1.3);
const id=train.id,coach=train.coaches[0],stock=session.s.stock.loco;
train.exchange=null;train.dwell=0;
const old=session.trainPath(train);
train.distance=old.length*.53;
train.prev=train.distance;
check(session.edit(0,[0,2,3])===''&&train.retiring,'removing the next station leaves its occupied track available');
let recovering=false;
advance(session,21,()=>{
  recovering||=train.from===1&&train.to===0&&!!train.retiring;
  if(!session.s.trains.includes(train))throw new Error('an edited route lost its train');
});
check(recovering&&train.line===0&&train.id===id&&train.coaches[0]===coach&&session.s.stock.loco===stock,
  'train backtracks from the removed stop and rejoins with its carriage');
const persisted=new Network(0,'Creative',1,JSON.parse(JSON.stringify(session.s)));
check(persisted.s.trains[0].id===id&&persisted.s.trains[0].coaches[0]===coach&&
  persisted.s.stock.loco===stock&&JSON.stringify(persisted.city.water)===JSON.stringify(session.city.water),
  'train identity, carriage, inventory and coastline persist across a current save reload');

session=new Network(0,'Creative',122,null,{},true);
session.addStation(225,14,4);
pauseDemand(session);
session.edit(0,[0,1,2,3]);
const multi=session.s.trains[0],oldPaths=session.geo.lines.get(0);
multi.from=1;multi.to=2;multi.dir=1;multi.exchange=null;multi.dwell=0;
multi.history=[oldPaths.get('0:1')];
multi.distance=oldPaths.get('1:2').length*.7;multi.prev=multi.distance;
check(session.edit(0,[0,3])===''&&multi.recovery.length>0,'train can recover when both stops of its active leg are removed');
advance(session,16);
check(session.s.trains[0]?.id===multi.id&&!multi.parked,'the surviving route receives the original train after a multi-leg recovery');

const axis={length:940,loop:false};
const follower={id:1,axis,front:50,back:13,low:13,high:50,dir:1,velocity:54};
const leader={id:2,axis,front:168,back:98,low:98,high:168,dir:1,velocity:59};
const limit=following(follower,[follower,leader],63);
check(limit.speed<leader.velocity&&limit.space>0,'closely following train slows below the moving leader');
const step=1/10;
const gap=intervalGap(follower,leader);
const travel=(t,s)=>({...t,front:t.front+s,back:t.back+s,high:t.high+s,low:t.low+s});
check(intervalGap(travel(follower,limit.speed*step),travel(leader,leader.velocity*step))>gap,
  'the gap opens without moving either train artificially');

const oncoming={...leader,dir:-1};
const crossing=following(follower,[follower,oncoming],63);
check(crossing.speed===63&&crossing.space===Infinity,'oncoming trains do not affect speed or separation');

const transforms=[];
const paint=new Proxy({}, {get(target,key){
  if(key==='scale'||key==='translate')return (...values)=>transforms.push([key,...values]);
  if(key==='createLinearGradient')return ()=>({addColorStop(){}});
  return target[key]??(()=>{});
}});
const renderer={ctx:paint,angles:new Map(),settings:{motion:true}};
const consist={id:1,cars:2,line:0,people:[]};
const center={x:60,y:13,angle:0,spacing:9};
const palette=['#D84A43'];
const render=(train,poses)=>MapView.prototype.formation.call(renderer,{city:CITIES[0],coachAt:(_,i)=>i||null},
  train,poses,palette,'#F4F4F2',.6,.02,[]);
render({...consist,cars:0},[center]);
const solo=transforms.find(([key])=>key==='scale');
transforms.length=0;
render(consist,[center,{...center,x:51},{...center,x:42}]);
check(transforms.filter(([key])=>key==='scale').every(([,x,y])=>x===solo[1]&&y===solo[2]),
  'tight carriage spacing and attachment leave the locomotive and carriage scales unchanged');
transforms.length=0;
render({...consist,cars:0},[center]);
render({...consist,id:4,cars:0},[{...center,angle:Math.PI}]);
check(transforms.filter(([key])=>key==='translate').every(([,x,y])=>x===center.x&&y===center.y),
  'opposing locomotives paint directly on top of each other without a lateral offset');
