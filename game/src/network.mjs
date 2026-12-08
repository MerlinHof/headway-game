import {stationContact} from './station-symbol.mjs';
import {curveSpeedLimit,isQuarterTurn,stationCornerLimit,EXPRESS_SPEED,EXPRESS_ACCEL,EXPRESS_BRAKE,expressCurveLimit,expressTripTime,quarterTurnDelay} from './track-speed.mjs';
import {Heap} from './priority-queue.mjs';
import {routeTopology,nextStop,direction,connectedRoutes,localHookCost} from './route-topology.mjs';
import {cityGeography,LAND_LIMITS,MAP_REVISION} from './geography.mjs';
import {displayWater} from './camera.mjs';
import {openingLayout} from './opening.mjs';
import {LOCOS_PER_LINE as lineCapacity} from './fleet-limit.mjs';
export const LOCOS_PER_LINE=lineCapacity;
import {routeAxis,formationInterval,following,intervalGap,serviceStats,activity,calendar,recordWeek,ridershipStats,recordBoarding,recordRiderMovement,ridershipCalendar,trimRidership} from './service.mjs';
import {DEMAND_TUNING,networkDemand,ridershipAt,stationMarket,tripDestination,neighborhoodDensity,naturalStationShape} from './commute.mjs';
import {CITY_DAY,SERVICE_BUCKET,serviceDay} from './daylight.mjs';

export const SHAPES=['circle','triangle','square','diamond','star','cross','pentagon','shield','crescent','heart'];
export const MODES=['Standard','Extreme','Endless','Creative','Daily'];
export const DAY=SERVICE_BUCKET, STEP=1/60;
export const RULES_VERSION=25;
export const MAX_LINES=7;
export const MAX_EXPRESS=2;
export const EXPRESS_MIN_STATIONS=15;
export const BALANCE=Object.freeze({
  demand:1, patience:1, firstSpawn:45, seats:1, grace:1, speed:1,
  impatience:[[.10,50,100],[.65,100,180],[.95,180,300],[1,300,420]],
  lateWaitWeight:.6, lateWaitDecay:40, boardingWindow:2.6
});
const CAR_SPACING=34;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=(x,y)=>({x,y});
const shoreRadius=156;
function naturalWater(polygons,radius){
  if(radius===0)return polygons;
  return polygons.map(poly=>poly.flatMap(([x,y],i)=>{
    const [ax,ay]=poly[(i-1+poly.length)%poly.length], [bx,by]=poly[(i+1)%poly.length];
    const a=Math.hypot(ax-x,ay-y),b=Math.hypot(bx-x,by-y);
    const round=Math.min(a*.42,b*.42,radius*(.73+.27*Math.sin(i*1.63)**2));
    const x0=mix(x,ax,round/a),y0=mix(y,ay,round/a);
    const x2=mix(x,bx,round/b),y2=mix(y,by,round/b);
    const samples=Math.max(3,Math.min(11,Math.ceil(round/13)));
    return Array.from({length:samples+1},(_,j)=>{
      const t=j/samples,u=1-t;
      return [u*u*x0+2*u*t*x+t*t*x2,u*u*y0+2*u*t*y+t*t*y2];
    });
  }));
}
const palettes=[
  ['#fb8866','#64ced4','#edc663','#83c692','#c5a2ed','#f29fca','#adbad8'],
  ['#D84A43','#49B4B6','#E8BC38','#4E9D71','#9163AC','#E58B3B','#387BB8'],
  ['#E69F00','#56B4E9','#009E73','#F0E442','#0072B2','#D55E00','#CC79A7'],
  ['#996a00','#007eae','#007751','#706600','#004a91','#ae4700','#954180']
];
const maps=[
  ['Bracken Ferry',0,1,84,0],['Vellum',4,1.17,92,0],['Gull Sound',2,1.04,80,35],
  ['Brickmark',3,1.08,88,55],['Skerry Reach',1,1.02,75,75],['Lantern Bay',5,1.24,97,90],
  ['Swiftbank',6,1.24,100,105],['Wattle Junction',3,1.12,86,120],
  ['Siltgate',2,1.12,77,140],['Rainport',6,1.28,95,160]
];
export const CITIES=maps.map(([name,palette,demand,bpm,unlock],id)=>{
  const {description,water:rawWater,waterSeams,chart}=cityGeography(id);
  return {
  id,name,description,rawWater,water:naturalWater(rawWater,shoreRadius),waterSeams,chart,palette,demand,bpm,unlock,
  root:[45,48,50,43,47,51,46,49,44,52][id],
  notes:[[0,2,5,7,9],[0,3,5,7,10],[0,2,4,7,9]][id%3],
  starting:[
    [[-158,-53],[-12,50],[151,-50]], [[-145,-47],[5,-38],[125,112]],
    [[-163,-93],[-7,-116],[134,28]], [[-172,-62],[-19,27],[151,40]],
    [[-165,-74],[0,-3],[140,69]], [[-170,-48],[-16,22],[140,-58]],
    [[-155,-17],[0,-7],[151,44]], [[-164,-65],[-41,10],[153,32]],
    [[-169,-84],[-147,75],[121,21]], [[-184,-32],[-42,45],[117,-33]]
  ][id],
  stock:{loco:3,car:0,cross:id===4?1:2,hub:0,lines:3},
  speed:id===6?91:id===7?48:63,seats:id===6||id===7?5:6,carSeats:id===7?8:6,dwell:id===7?.42:.6,
  crowd:id===1?8:id===4?6:7,limit:id===4?52:58,
  spawn:id===1?19:id===5||id===8?28:24,spread:id===5||id===8?.72:1
};
});
export function colors(city,light,safe){
  const palette=palettes[Number(light)+Number(safe)*2];
  return Array.from({length:7},(_,i)=>palette[(i+city.palette)%7]);
}
// Coastlines are immutable for a city. Cull disjoint polygons and bank
// segments before solving intersections, especially on large saved networks.
const bankIndex=new WeakMap();
function banks(water){
  let index=bankIndex.get(water);
  if(!index){
    index=water.map(poly=>{
      const segments=poly.map(([x,y],i)=>{
        const [ex,ey]=poly[(i+1)%poly.length];
        return {x,y,px:ex-x,py:ey-y,l:Math.min(x,ex),r:Math.max(x,ex),t:Math.min(y,ey),b:Math.max(y,ey)};
      });
      return {poly,segments,l:Math.min(...segments.map(s=>s.l)),r:Math.max(...segments.map(s=>s.r)),
        t:Math.min(...segments.map(s=>s.t)),b:Math.max(...segments.map(s=>s.b))};
    });
    bankIndex.set(water,index);
  }
  return index;
}
function insideBanks(index,x,y){
  return index.some(({poly,l,r,t,b})=>{
    if(x<l||x>r||y<t||y>b)return false;
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [ax,ay]=poly[i],[bx,by]=poly[j];
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    }
    return inside;
  });
}
const emptyIslands=[];
export function wet(city,x,y){
  return insideBanks(banks(city.water),x,y)&&!insideBanks(banks(city.islands??emptyIslands),x,y);
}
const waterCache=new WeakMap();
export function waterSpans(city,path){
  const cached=waterCache.get(path);
  if(cached)return cached;
  const pts=path.points,spans=[],index=banks(city.water);
  const islands=banks(city.islands??emptyIslands),edges=islands.length?[...index,...islands]:index;
  let open=null;
  for(let n=1;n<pts.length;n++){
    const a=pts[n-1],b=pts[n],dx=b.x-a.x,dy=b.y-a.y, intervals=[0,1];
    const l=Math.min(a.x,b.x),r=Math.max(a.x,b.x),t=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
    for(const bank of edges){
      if(r<bank.l||l>bank.r||bottom<bank.t||t>bank.b)continue;
      for(const edge of bank.segments){
        if(r<edge.l||l>edge.r||bottom<edge.t||t>edge.b)continue;
        const {x,y,px,py}=edge,det=dx*py-dy*px;
        if(Math.abs(det)<1e-8)continue;
        const at=((x-a.x)*py-(y-a.y)*px)/det,u=((x-a.x)*dy-(y-a.y)*dx)/det;
        if(at>0&&at<1&&u>=0&&u<=1)intervals.push(at);
      }
    }
    intervals.sort((x,y)=>x-y);
    for(let i=1;i<intervals.length;i++){
      if(intervals[i]-intervals[i-1]<1e-8)continue;
      const [from,to]=[intervals[i-1],intervals[i]], t=(from+to)/2;
      if(insideBanks(index,a.x+dx*t,a.y+dy*t)&&!insideBanks(islands,a.x+dx*t,a.y+dy*t)){
        if(!open){
          open=[mix(path.lengths[n-1],path.lengths[n],from),0];
          spans.push(open);
        }
        open[1]=mix(path.lengths[n-1],path.lengths[n],to);
      }else open=null;
    }
  }
  waterCache.set(path,spans);
  return spans;
}
// A stop edit may replace the leg IDs while following the same crossing.
// Match both banks (in either direction), not just a midpoint, when
// reusing a permit between an old retiring leg and its live replacement.
// Distinct live pieces of track each still require their own permit.
const crossingMatchDistance=36;
function crossingBanks(path,start,end){
  return [atDistance(path,start),atDistance(path,end)];
}
function sameCrossing([a,b],[c,d],maxDistance=crossingMatchDistance){
  // Scale tolerance down on short water runs: opposite banks of two
  // separate narrow crossings must not collapse into one permit.
  const tolerance=Math.min(maxDistance,Math.max(3,Math.min(dist(a,b),dist(c,d))*.45));
  return Math.min(Math.max(dist(a,c),dist(b,d)),Math.max(dist(a,d),dist(b,c)))<=tolerance;
}
export function shoreClear(city,p,margin=17){
  if(wet(city,p.x,p.y))return false;
  return [...city.water,...(city.islands??emptyIslands)].every(poly=>poly.every(([x,y],i)=>{
    const [ex,ey]=poly[(i+1)%poly.length];
    return project(p,{x,y},{x:ex,y:ey}).gap>=margin;
  }));
}
// Distances for density follow each city's elongated footprint, while actual
// clearances are measured in world units so symbols stay independently tappable.
const cityRadius=(city,p)=>Math.hypot(p.x/1.17,p.y/(.83*city.spread));
const stationSpacing=(city,p)=>{
  const t=clamp((cityRadius(city,p)-150)/350,0,1);
  return mix(71,110,t*t*(3-2*t));
};
function alignStation(city,origin,stations,usable=null){
  const alternatives=[];
  for(const other of stations){
    const gap=dist(origin,other);
    if(gap>250)continue;
    const dx=origin.x-other.x,dy=origin.y-other.y;
    const add=(x,y)=>alternatives.push({x,y,cost:gap*.036+dist(origin,{x,y})*.65});
    if(Math.abs(dx)<=7)add(other.x,origin.y);
    if(Math.abs(dy)<=7)add(origin.x,other.y);
    const axis=Math.sign(dx)*Math.sign(dy)||1, error=(dy-axis*dx)/2;
    if(Math.abs(error)<=4)add(origin.x+axis*error,origin.y-error);
  }
  alternatives.sort((a,b)=>a.cost-b.cost);
  return alternatives.find(usable??(p=>shoreClear(city,p)&&stations.every(q=>dist(p,q)>=46)))??origin;
}
export function schematic(a,b,bend=.5){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.min(Math.abs(dx),Math.abs(dy));
  const flatX=dx-Math.sign(dx)*d,flatY=dy-Math.sign(dy)*d;
  return [point(a.x,a.y),point(a.x+flatX*bend,a.y+flatY*bend),
    point(b.x-flatX*(1-bend),b.y-flatY*(1-bend)),point(b.x,b.y)]
    .filter((p,i,list)=>!i||dist(p,list[i-1])>.001);
}
function offset(pts,amount){
  if(!amount)return pts;
  const normal=(a,b)=>{const d=dist(a,b);return point((a.y-b.y)/d,(b.x-a.x)/d)};
  return pts.map((p,i)=>{
    const a=i?normal(pts[i-1],p):normal(p,pts[1]), b=i<pts.length-1?normal(p,pts[i+1]):a;
    const denominator=1+a.x*b.x+a.y*b.y;
    // A lane offset at a hairpin cannot use a miter with zero denominator.
    const m=Math.abs(denominator)<1e-6?0:amount/denominator;
    return point(p.x+m*(a.x+b.x),p.y+m*(a.y+b.y));
  });
}
export function pathOf(pts,smooth=true){
  const points=[pts[0]];
  for(let i=1;i<pts.length-1;i++){
    const a=pts[i-1],p=pts[i],b=pts[i+1];
    const incoming=heading(a,p),outgoing=heading(p,b);
    const turn=Math.atan2(Math.sin(outgoing-incoming),Math.cos(outgoing-incoming));
    const abs=Math.abs(turn),lenIn=dist(a,p),lenOut=dist(p,b);
    if(abs<.001){points.push(p);continue;}
    if(smooth&&abs<Math.PI*.93){
      // A true circular fillet keeps curvature uniform and matches both
      // tangents. Use more of the available run than the old 9-unit nib.
      // The .42 cap leaves room for a second fillet at the other end.
      const tangent=Math.tan(abs/2);
      const cut=Math.min(34,58*tangent,lenIn*.42,lenOut*.42);
      const start=point(p.x-Math.cos(incoming)*cut,p.y-Math.sin(incoming)*cut);
      const radius=cut/tangent;
      const count=Math.max(4,Math.ceil(abs/.065),Math.ceil(radius*abs/4));
      for(let j=0;j<=count;j++){
        const step=turn*j/count,mid=incoming+step/2;
        const chord=2*radius*Math.sin(Math.abs(step)/2);
        points.push(point(start.x+Math.cos(mid)*chord,start.y+Math.sin(mid)*chord));
      }
      continue;
    }
    const r=Math.min(9,lenIn*.33,lenOut*.33);
    const before=point(mix(p.x,a.x,r/lenIn),mix(p.y,a.y,r/lenIn));
    const after=point(mix(p.x,b.x,r/lenOut),mix(p.y,b.y,r/lenOut));
    points.push(before);
    for(let j=1;j<=4;j++){
      const t=j/4,u=1-t;
      points.push(point(u*u*before.x+2*u*t*p.x+t*t*after.x,u*u*before.y+2*u*t*p.y+t*t*after.y));
    }
  }
  if(pts.length>1)points.push(pts.at(-1));
  return measuredPath(points);
}
export function measuredPath(raw){
  const points=raw.filter((p,i)=>!i||dist(p,raw[i-1])>.001);
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths.at(-1)+dist(points[i-1],points[i]));
  return {points,lengths,length:lengths.at(-1)};
}
export function atDistance(path,d){
  const {points,lengths,length}=path;
  if(points.length<2)return {...points[0],angle:0};
  d=clamp(d,0,length);
  let i=1;
  if(points.length<=12){
    while(i<points.length-1&&lengths[i]<d)i++;
  }else{
    // First segment ending at or after d, including exact-vertex tangents.
    let hi=points.length-1;
    while(i<hi){
      const mid=(i+hi)>>>1;
      if(lengths[mid]<d)i=mid+1;else hi=mid;
    }
  }
  const a=points[i-1],b=points[i],f=(d-lengths[i-1])/(lengths[i]-lengths[i-1]||1);
  return {x:mix(a.x,b.x,f),y:mix(a.y,b.y,f),angle:Math.atan2(b.y-a.y,b.x-a.x)};
}
function historicalPosition(history,d){
  for(const path of history){
    d+=path.length;
    if(d>=0)return atDistance(path,d);
  }
  return null;
}
export function vehiclePose(train,path,logicalDistance,index,terminalApproach=false,nextPath=null){
  const d=clamp(logicalDistance,0,path.length), cars=train.cars;
  const minSpacing=cars?Math.min(CAR_SPACING,(path.length-4)/cars):CAR_SPACING;
  const transition=Math.max(CAR_SPACING*cars+15,30);
  const approach=terminalApproach?clamp(1-(path.length-d)/transition,0,1):0;
  const fromPrevious=mix(train.incomingSpacing??CAR_SPACING,CAR_SPACING,clamp(d/transition,0,1));
  const lead=train.departedTerminal?mix(minSpacing*cars,path.length,d/path.length):d;
  const maxSpacing=train.departedTerminal&&cars?lead/cars:CAR_SPACING;
  const spacing=Math.min(mix(fromPrevious,minSpacing,approach),maxSpacing);
  const target=lead-spacing*index;
  const center=paintPose(train,path,nextPath,target);
  return {...center,spacing,distance:target};
}
function paintPose(train,path,nextPath,distance){
  const onTrack=d=>{
    if(d>path.length&&nextPath&&d-path.length<=nextPath.length)return atDistance(nextPath,d-path.length);
    if(d>=0)return atDistance(path,d);
    const previous=historicalPosition(train.history??[],d);
    if(previous)return previous;
    const history=train.history??[],earliest=history.at(-1)??path;
    const toEarliest=d+history.reduce((sum,p)=>sum+p.length,0);
    const start=atDistance(earliest,0);
    return {x:start.x+Math.cos(start.angle)*toEarliest,y:start.y+Math.sin(start.angle)*toEarliest,angle:start.angle};
  };
  const center=onTrack(distance),front=onTrack(distance+9),rear=onTrack(distance-9);
  return {...center,angle:dist(front,rear)>.5?heading(rear,front):center.angle,distance};
}
export const mapSymbolScale=zoom=>clamp(1/zoom,.79,1.4);
export const vehicleBodyScale=mapSymbolScale;
// Use the largest painted consist for rail clearance, even when the map is
// zoomed in. Zoom should never change how a train drives.
const CLEARANCE_ZOOM=.5;
function bodyReach(index){
  const body=vehicleBody(index);
  return Math.hypot(body.length,body.height)*vehicleBodyScale(CLEARANCE_ZOOM)/2;
}
const locomotiveBody=Object.freeze({length:32.5,height:15.2});
const carriageBody=Object.freeze({length:31,height:14});
export const vehicleBody=index=>index===0?locomotiveBody:carriageBody;
export const physicalVehicleIndex=(train,index)=>train.reversed?train.cars-index:index;
export const physicalVehicleAngle=(train,angle)=>angle+(train.reversed?Math.PI:0);
const bodyGap=(zoom,scale)=>Math.min(3.2/zoom,4.0*scale);
export function visualCouplerDistance(index,zoom,ghost=false,train=null){
  const scale=vehicleBodyScale(zoom);
  return (ghost?locomotiveBody.length:(vehicleBody(index-1).length+vehicleBody(index).length)/2)*scale+bodyGap(zoom,scale);
}
const couplerLayouts=new Map();
function couplerLayout(cars,zoom,ghost){
  const key=cars+'/'+zoom+'/'+ghost;
  if(couplerLayouts.has(key))return couplerLayouts.get(key);
  const desired=Array.from({length:cars},(_,i)=>visualCouplerDistance(i+1,zoom,ghost));
  const result={desired,span:desired.reduce((a,b)=>a+b,0)};
  if(couplerLayouts.size>=96)couplerLayouts.delete(couplerLayouts.keys().next().value);
  couplerLayouts.set(key,result);
  return result;
}
const clearanceLayouts=Array.from({length:4},(_,cars)=>couplerLayout(cars,CLEARANCE_ZOOM,false));
function consistSpacing(train,path,d,span,terminalApproach){
  const fit=Math.max(0,path.length-4);
  // Paint from the same terminal anchor at the reversal, but use the
  // visual footprint rather than the larger service-spacing footprint.
  const lead=train.departedTerminal&&path.length?mix(Math.min(span,fit),path.length,d/path.length):d;
  const phase=terminalApproach?clamp(1-(path.length-d)/Math.max(span+15,30),0,1):0;
  const approach=phase*phase*(3-2*phase);
  const squeeze=Math.min(train.departedTerminal?lead/span:1,span>fit?mix(1,fit/span,approach):1);
  return {lead,squeeze};
}
export function visualFormation(train,path,logicalDistance,terminalApproach=false,nextPath=null,zoom=1,ghost=false){
  const d=clamp(logicalDistance,0,path.length),cars=train.cars;
  if(!cars)return [paintPose(train,path,nextPath,d)];
  const {desired,span}=couplerLayout(cars,zoom,ghost);
  const {lead,squeeze}=consistSpacing(train,path,d,span,terminalApproach);
  const onward=terminalApproach?null:nextPath;
  const poses=[paintPose(train,path,onward,lead)];
  let offset=0;
  // Fixed distances along the rail act like coupled carriages. Inside
  // corners can overlap visually rather than forcing each car back and forth.
  for(const distance of desired){
    offset+=distance*squeeze;
    poses.push(paintPose(train,path,onward,lead-offset));
  }
  return poses;
}
export function project(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return {t,gap:Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y)};
}
function projectPath(p,path){
  let best={gap:Infinity,distance:0};
  for(let i=1;i<path.points.length;i++){
    const hit=project(p,path.points[i-1],path.points[i]);
    if(hit.gap<best.gap)best={gap:hit.gap,distance:mix(path.lengths[i-1],path.lengths[i],hit.t)};
  }
  return best;
}
const pair=(a,b)=>Math.min(a,b)+':'+Math.max(a,b);
export const edges=r=>routeTopology(r).legs;
export const edgeKey=(a,b)=>a+':'+b;
function heading(a,b){return Math.atan2(b.y-a.y,b.x-a.x);}
const angleBetween=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
function corridorDemand(city,p){
  const radius=Math.hypot(p.x/1.17,p.y/(.83*(city.spread??1)));
  const center=Math.exp(-radius/270);
  return clamp((p.activity??1)*(.78+.46*center),.45,1.8);
}
function demandCredit(points,catchments,direct){
  if(!catchments.length||direct<45)return 0;
  let coverage=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=dist(a,b),steps=Math.max(1,Math.ceil(length/32));
    for(let k=0;k<steps;k++){
      const t=(k+.5)/steps,x=mix(a.x,b.x,t),y=mix(a.y,b.y,t);
      let value=0;
      for(const stop of catchments){
        const d=Math.hypot(x-stop.x,y-stop.y);
        if(d>22&&d<105)value=Math.max(value,stop.weight*Math.max(0,1-Math.abs(d-52)/53));
      }
      coverage+=value*length/steps;
    }
  }
  // Favor comparable alignments in an active corridor, not an extra
  // block of track. This reward never offsets a long deviation.
  return Math.min(7,7*coverage/direct);
}
// One shared objective for bends inside a leg and across stations.
export function bendCost(turn){
  return turn<.06?0:1.6+1.65*turn*turn;
}
function turnCost(a,b){
  const turn=angleBetween(a.exit,b.entry)/(Math.PI/4);
  // A tidy arrival is a preference, not a reason to run wide for a
  // block. Keep a little extra resistance to near hairpins.
  let compact=0;
  if(turn>1.8&&a.path&&b.path&&Math.min(a.path.length,b.path.length)>80){
    const sample=Math.min(45,a.path.length*.29,b.path.length*.29);
    const p=atDistance(a.path,a.path.length-sample),q=atDistance(b.path,sample);
    const gap=dist(p,q);
    if(gap>=9&&gap<=40&&Math.abs(Math.cos(p.angle-q.angle))>.965)compact=5.1;
  }
  const throat=Math.min(a.exitRun,b.entryRun);
  const stationWeight=Math.max(a.toWeight,b.fromWeight);
  // Favor straight station approaches, but do not spend a block of
  // extra rail just to straighten a station throat.
  const short=Number.isFinite(throat)?Math.max(0,18-throat):0;
  const collar=turn>.1?short*.12:0;
  return bendCost(turn)+turn*stationWeight*.30+collar-compact;
}
function chooseRoute(candidates,loop){
  let winner;
  for(const initial of loop?candidates[0].keys():[null]){
    const layers=[candidates[0].map((o,i)=>({cost:initial===null||i===initial?o.cost:Infinity}))];
    for(let i=1;i<candidates.length;i++){
      layers.push(candidates[i].map(option=>{
        let best={cost:Infinity,prev:0};
        layers.at(-1).forEach(({cost},j)=>{
          const score=cost+option.cost+turnCost(candidates[i-1][j],option);
          if(score<best.cost)best={cost:score,prev:j};
        });
        return best;
      }));
    }
    layers.at(-1).forEach(({cost},last)=>{
      const score=cost+(loop?turnCost(candidates.at(-1)[last],candidates[0][initial]):0);
      if(!Number.isFinite(score)||winner&&score>=winner.score)return;
      const chosen=[];
      let pick=last;
      for(let i=layers.length-1;i>=0;i--){
        chosen.unshift(candidates[i][pick]);
        pick=layers[i][pick].prev;
      }
      winner={score,chosen};
    });
  }
  return winner.chosen;
}

function junction(before,after){
  const b=before.at(-1),a=before.at(-2),c=after[0],d=after[1];
  const turn=angleBetween(heading(a,b),heading(c,d));
  if((turn>Math.PI*.94||turn<.015)&&dist(b,c)<.01)return null;
  const cap=clamp(10+turn*9,13,35);
  const approach=Math.min(cap/dist(a,b),.43), departure=Math.min(cap/dist(c,d),.43);
  const p=point(mix(b.x,a.x,approach),mix(b.y,a.y,approach));
  const q=point(mix(c.x,d.x,departure),mix(c.y,d.y,departure));
  const curve=Array.from({length:17},(_,i)=>{
    const t=i/16,u=1-t;
    return point(u**3*p.x+3*u*u*t*b.x+3*u*t*t*c.x+t**3*q.x,
      u**3*p.y+3*u*u*t*b.y+3*u*t*t*c.y+t**3*q.y);
  });
  return {out:curve.slice(0,9),in:curve.slice(8)};
}

const crossingCost=38;
function crossingCount(path,other,stations){
  if(pair(path.from,path.to)===pair(other.from,other.to))return 0;
  const [x0,x1,y0,y1]=path.bounds,[a0,a1,b0,b1]=other.bounds;
  if(a1<x0||a0>x1||b1<y0||b0>y1)return 0;
  const common=[path.from,path.to].filter(id=>id===other.from||id===other.to).map(id=>stations[id]);
  const hits=[];
  for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i],dx=b.x-a.x,dy=b.y-a.y;
    if(Math.max(a.x,b.x)<a0||Math.min(a.x,b.x)>a1||Math.max(a.y,b.y)<b0||Math.min(a.y,b.y)>b1)continue;
    for(let j=1;j<other.points.length;j++){
      const c=other.points[j-1],d=other.points[j],ex=d.x-c.x,ey=d.y-c.y;
      const cross=dx*ey-dy*ex;
      if(Math.abs(cross)<.00001)continue; // parallel sections are handled separately
      const rx=c.x-a.x,ry=c.y-a.y,t=(rx*ey-ry*ex)/cross,u=(rx*dy-ry*dx)/cross;
      if(t<-.00001||t>1.00001||u<-.00001||u>1.00001)continue;
      const hit=point(a.x+t*dx,a.y+t*dy);
      // The meeting under a shared symbol is intended. A crossover in
      // its approach is not, even when it happens at a sampled vertex.
      if(common.some(p=>dist(p,hit)<12)||hits.some(p=>dist(p,hit)<5))continue;
      hits.push(hit);
    }
  }
  return hits.length;
}
function corridorCost(path,others,stations){
  const [x1,x2,y1,y2]=path.bounds;
  const samples=[.18,.34,.50,.66,.82].map(f=>atDistance(path,path.length*f));
  let cost=0,shared=0;
  for(const other of others){
    const [a,b,c,d]=other.bounds;
    if(b+32<x1||a-32>x2||d+32<y1||c-32>y2)continue;
    let aligned=0;
    for(const pos of samples){
      const hit=projectPath(pos,other);
      if(hit.gap>=32)continue;
      // Do not reward a perpendicular crossing or two tracks simply
      // converging on the same station. Look for an actual parallel run.
      if(hit.distance<12||hit.distance>other.length-12)continue;
      const along=atDistance(other,hit.distance).angle;
      if(Math.abs(Math.cos(pos.angle-along))>.975)aligned++;
    }
    if(aligned>=2)shared=Math.max(shared,aligned);
    cost+=crossingCost*crossingCount(path,other,stations);
  }
  return {crossings:cost,corridor:shared*Math.min(2.2,path.length*.018)};
}
export const laneGap=8.2;
export const maxRailWidth=laneGap-.7;
export function parallelPath(path,others,stations){
  const omit=pair(path.from,path.to);
  const neighbors=others.filter(other=>pair(other.from,other.to)!==omit&&
    other.bounds[1]+13>=path.bounds[0]&&other.bounds[0]-13<=path.bounds[1]&&
    other.bounds[3]+13>=path.bounds[2]&&other.bounds[2]-13<=path.bounds[3]);
  if(!neighbors.length||path.length<18)return path;
  const marks=[...new Set([...path.lengths,...Array.from({length:Math.ceil(path.length/7)},(_,i)=>i*7)])].sort((a,b)=>a-b);
  const projections=marks.map(s=>{
    const p=atDistance(path,s);
    const angle=heading(atDistance(path,s-4),atDistance(path,s+4));
    const sin=Math.sin(angle),cos=Math.cos(angle),occupied=[];
    for(const other of neighbors){
      const [x0,x1,y0,y1]=other.bounds;
      if(p.x<x0-52||p.x>x1+52||p.y<y0-52||p.y>y1+52)continue;
      for(let j=1;j<other.points.length;j++){
        const a=other.points[j-1],b=other.points[j];
        const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy);
        if(Math.abs((vx*cos+vy*sin)/len)<.989)continue;
        const t=((p.x-a.x)*vx+(p.y-a.y)*vy)/(len*len);
        if(t<0||t>1)continue;
        const lateral=(mix(a.y,b.y,t)-p.y)*cos-(mix(a.x,b.x,t)-p.x)*sin;
        if(Math.abs(lateral)<50)occupied.push(lateral);
      }
    }
    return {p,sin,cos,occupied};
  });
  const overlaps=projections.map((q,i)=>q.occupied.some(n=>Math.abs(n)<maxRailWidth)?i:-1)
    .filter(i=>i>=0);
  if(!overlaps.length)return path;
  // Solve the smallest displacement on each side, relative to the actual
  // neighboring rail (not to this leg's original centerline). Otherwise
  // partly stacked tracks are either left stacked or shoved a lane too far.
  const shifts=dir=>{
    const required=overlaps.map(i=>{
      let value=0;
      const occupied=projections[i].occupied.map(n=>n*dir).sort((a,b)=>a-b);
      for(const center of occupied)if(Math.abs(center-value)<laneGap-1e-5)value=center+laneGap;
      return value;
    });
    let cursor=0;
    return marks.map((s,i)=>{
      while(cursor<overlaps.length-1&&marks[overlaps[cursor+1]]<=s)cursor++;
      let displacement=0;
      // Preserve the full separation across an actual shared run. A
      // smooth shoulder outside that run rejoins the original centerline.
      for(let k=Math.max(0,cursor-5);k<overlaps.length&&k<=cursor+6;k++){
        const d=Math.abs(marks[overlaps[k]]-s);
        const t=clamp(1-d/30,0,1);
        displacement=Math.max(displacement,required[k]*t*t*(3-2*t));
      }
      const t=clamp(Math.min(s,path.length-s)/12,0,1);
      const shift=dir*displacement*t*t*(3-2*t);
      const {p,sin,cos}=projections[i];
      return {p:point(p.x-sin*shift,p.y+cos*shift),shift};
    });
  };
  const make=dir=>{
    const shifted=shifts(dir),result={...measuredPath(shifted.map(q=>q.p)),
      from:path.from,to:path.to,approach:path.approach,departure:path.departure};
    result.bounds=pathBounds(result);
    const extra=neighbors.reduce((sum,other)=>sum+Math.max(0,
      crossingCount(result,other,stations)-crossingCount(path,other,stations)),0);
    const residual=overlaps.reduce((sum,i)=>sum+projections[i].occupied
      .filter(n=>Math.abs(n-shifted[i].shift)<maxRailWidth&&Math.min(marks[i],path.length-marks[i])>12).length,0);
    return {result,extra,residual,cost:shifted.reduce((sum,q)=>sum+Math.abs(q.shift),0)};
  };
  const orientation=path.from<path.to?1:-1;
  const [best]=[make(orientation),make(-orientation)].sort((a,b)=>
    a.extra-b.extra||a.residual-b.residual||a.cost-b.cost);
  return best.result;

}
const pathBounds=path=>[
  Math.min(...path.points.map(p=>p.x)),Math.max(...path.points.map(p=>p.x)),
  Math.min(...path.points.map(p=>p.y)),Math.max(...path.points.map(p=>p.y))
];
function cleanTrack(points){
  const clean=[];
  for(const p of points){
    if(clean.length&&dist(p,clean.at(-1))<.001)continue;
    if(clean.length>1&&angleBetween(heading(clean.at(-2),clean.at(-1)),heading(clean.at(-1),p))<.001)clean.pop();
    clean.push(p);
  }
  return clean;
}
function trackShapeCost(points){
  let cost=0,lastTurn=0;
  for(let i=1;i<points.length-1;i++){
    const [a,b,c]=points.slice(i-1,i+2);
    const delta=heading(b,c)-heading(a,b);
    const signed=Math.atan2(Math.sin(delta),Math.cos(delta))/(Math.PI/4);
    const turn=Math.abs(signed),stub=Math.min(dist(a,b),dist(b,c));
    cost+=bendCost(turn)+Math.max(0,20-stub)*turn*.24;
    // A rapid reversal reads as a kink, even with fillets on both corners.
    if(lastTurn*signed<0){
      const run=dist(a,b);
      cost+=Math.min(-lastTurn*signed,2)*Math.max(0,60-run)*.25;
      if(Math.max(Math.abs(lastTurn),turn)>1.5)cost+=Math.max(0,85-run)*.52;
    }
    lastTurn=signed;
  }
  return cost;
}
const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function trackIntersects(a,b,c,d,adjacent){
  const e=1e-6;
  const sign=(p,q,r)=>{const s=side(p,q,r);return Math.abs(s)<=e?0:Math.sign(s);};
  if(adjacent&&dist(b,c)<e){
    // Consecutive pieces may meet once, but may not double back over one another.
    return !sign(a,b,d)&&(a.x-b.x)*(d.x-c.x)+(a.y-b.y)*(d.y-c.y)>e;
  }
  if(Math.max(a.x,b.x)+e<Math.min(c.x,d.x)||Math.max(c.x,d.x)+e<Math.min(a.x,b.x)||
     Math.max(a.y,b.y)+e<Math.min(c.y,d.y)||Math.max(c.y,d.y)+e<Math.min(a.y,b.y))return false;
  return sign(a,b,c)*sign(a,b,d)<=0&&sign(c,d,a)*sign(c,d,b)<=0;
}
export function trackConflicts(paths,loop){
  const segments=[],conflicts=new Set();
  for(const [leg,path] of paths.entries())for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i];
    segments.push({a,b,leg,order:segments.length,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x)});
  }
  segments.sort((a,b)=>a.minX-b.minX);
  // Count conflicting leg pairs, not the number of samples in a rounded join.
  const pairs=new Set();
  for(let i=0;i<segments.length;i++){
    for(let j=i+1;j<segments.length;j++){
      if(segments[j].minX>segments[i].maxX+1e-6)break;
      const [first,second]=segments[i].order<segments[j].order?[segments[i],segments[j]]:[segments[j],segments[i]];
      const {a,b,leg,order}=first,{a:c,b:d,leg:other}=second;
      const key=leg+':'+other;
      if(pairs.has(key))continue;
      const closing=loop&&order===0&&second.order===segments.length-1;
      if(!(closing?trackIntersects(c,d,a,b,true):trackIntersects(a,b,c,d,second.order===order+1)))continue;
      pairs.add(key);
      conflicts.add(leg);conflicts.add(other);
    }
  }
  return {count:pairs.size,legs:conflicts};
}
function buildTrack(plan,legs,loop,smooth,stations){
  const joins=plan.map((option,i)=>{
    if(!loop&&i===plan.length-1)return null;
    const next=plan[(i+1)%plan.length];
    if(option.frozen||next.frozen){
      const a=option.pts.at(-1),b=next.pts[0];
      if(dist(a,b)<.001||option.frozen&&next.frozen)return null;
      const link=schematic(a,b,0);
      return option.frozen?{out:[a],in:link}:{out:link,in:[b]};
    }
    if(smooth){
      const stop=stations[legs[i][1]],curve=junction(option.pts,next.pts);
      const seam=curve?.in[0];
      if(!seam||stationContact(stop,seam)||!option.flexTo&&!next.flexFrom)return curve;
      // Use the short interchange connector if rounding would cut across
      // the outside of the station instead of reaching its symbol.
    }
    // At a shared station, angular fallback must still connect offset lanes.
    const a=option.pts.at(-1),b=next.pts[0];
    if(dist(a,b)<.001)return null;
    const connector=schematic(a,b);
    // Split the octilinear connector along one of its straight pieces.
    const path=measuredPath(connector), half=path.length*.5;
    const seam=atDistance(path,half);
    return {out:[...connector.filter((p,i)=>path.lengths[i]<half),seam],
      in:[seam,...connector.filter((p,i)=>path.lengths[i]>half)]};
  });
  return legs.map(([from,to],i)=>{
    if(plan[i].frozen)return plan[i].path;
    const {pts}=plan[i],entry=joins[(i+joins.length-1)%joins.length],exit=joins[i];
    const core=pts.slice();
    if(entry)core[0]=entry.in.at(-1);
    if(exit)core[core.length-1]=exit.out[0];
    const path={...measuredPath([...(entry?.in.slice(0,-1)??[]),...pathOf(cleanTrack(core),smooth).points,...(exit?.out.slice(1)??[])]),from,to,
      approach:plan[i].exit,departure:plan[i].entry};
    path.bounds=pathBounds(path);
    return path;
  });
}
function uncrossTrack(initial,candidates,legs,loop,smooth,rendered,stations,city,preferDry,searchBudget=108){
  const seen=new Set();
  function evaluate(plan){
    const key=plan.map(o=>o.index).join();
    if(seen.has(key))return null;
    seen.add(key);
    const paths=buildTrack(plan,legs,loop,smooth,stations);
    const conflict=trackConflicts(paths,loop);
    const crossed=new Set(),wetLegs=new Set();
    let crossings=0,wetCount=0;
    for(const [i,path] of paths.entries()){
      if(!preferDry.has(pair(...legs[i])))continue;
      const spans=waterSpans(city,path).length;
      if(spans){wetLegs.add(i);wetCount+=spans;}
    }
    for(const [i,path] of paths.entries()){
      const n=rendered.reduce((sum,other)=>sum+crossingCount(path,other,stations),0);
      if(n){crossed.add(i);crossings+=n;}
    }
    const cost=plan.reduce((sum,o,i)=>sum+o.baseCost+(i?turnCost(plan[i-1],o):0),loop?turnCost(plan.at(-1),plan[0]):0);
    return {plan,paths,conflict,crossed,crossings,wetLegs,wetCount,cost:cost+crossings*crossingCost};
  }
  const compare=(a,b)=>a.conflict.count-b.conflict.count||a.wetCount-b.wetCount||a.crossings-b.crossings||a.cost-b.cost;
  let best=evaluate(initial),front=[best];
  if(!best.conflict.count&&!best.crossings&&!best.wetCount)return best;
  // Preview runs during a drag. Bound the work on a long, tangled route.
  for(let step=0;step<4&&front.length&&seen.size<searchBudget;step++){
    const next=[];
    search: for(const state of front){
      for(const i of new Set([...state.conflict.legs,...state.wetLegs,...state.crossed]))for(const option of candidates[i]){
        if(seen.size>=searchBudget)break search;
        if(option===state.plan[i])continue;
        const plan=state.plan.slice();plan[i]=option;
        const trial=evaluate(plan);
        if(!trial)continue;
        if(compare(trial,best)<0)best=trial;
        if(trial.conflict.count||trial.crossings||trial.wetCount)next.push(trial);
      }
    }
    if(!best.conflict.count&&!best.crossings&&!best.wetCount)break;
    front=next.sort(compare).slice(0,3);
  }
  return best;
}
// Candidate centerlines depend on the map and station positions, not the
// rest of the route. Reuse them across successive snapped drag previews.
const candidateCache=new WeakMap();
function candidateStore(city,stations,style){
  let entry=candidateCache.get(city);
  if(!entry||entry.stations!==stations||entry.count!==stations.length||entry.water!==city.water){
    entry={stations,count:stations.length,water:city.water,styles:new Map()};
    candidateCache.set(city,entry);
  }
  if(!entry.styles.has(style))entry.styles.set(style,new Map());
  return entry.styles.get(style);
}
export function geometry(city,stations,routes,style='smooth',previous=null,preferDry=new Set(),fixed=null,editId=null,freeze=true){
  // During an edit, reuse every other line's actual rails and crossing spans.
  // Reserve their lanes first so the preview never draws through their rails.
  const groups=new Map(),lines=new Map(),canonical=new Map(),shared=new Map(),cached=candidateStore(city,stations,style);
  const classic=style==='classic',separated=!classic;
  const conflicts=new Set();
  const memberships=connectedRoutes(routes);
  const stopWeight=id=>stations[id].hub||(memberships.get(id)?.length??0)>1?1.8:.7;
  let pressure=null;
  const choices=new Map(), rendered=[], alignment=new Map();
  for(const route of routes)for(const [key,water] of Object.entries(route.alignment??{})){
    alignment.set(key,water);
  }
  const crossings=new Map();
  let total=0;
  for(const route of routes)for(const [i,[a,b]] of edges(route).entries()){
    const k=pair(a,b);
    if(!groups.has(k))groups.set(k,{ids:[],forks:new Map()});
    const group=groups.get(k);
    group.ids.push(route.id);
    const start=stations[Math.min(a,b)],end=stations[Math.max(a,b)],length=dist(start,end);
    const previous=i||route.loop?route.ids[(i+route.ids.length-1)%route.ids.length]:null;
    const next=i+2<route.ids.length||route.loop?route.ids[(i+2)%route.ids.length]:null;
    const fork=(id,at)=>{
      if(id===null)return 0;
      const station=stations[id];
      // Base the ordering on the fork angle, not how far away its stop is.
      return side(start,end,station)/(length*dist(at,station)||1);
    };
    group.forks.set(route.id,fork(previous,stations[a])+fork(next,stations[b]));
  }
  if(separated)for(const group of groups.values()){
    group.ids.sort((a,b)=>group.forks.get(a)-group.forks.get(b)||a-b);
  }
  if(fixed){
    for(const route of routes){
      if(route.id===editId)continue;
      const rails=fixed.lines.get(route.id);
      lines.set(route.id,rails);
      choices.set(route.id,fixed.choices.get(route.id));
      for(const [a,b] of edges(route)){
        const path=rails.get(edgeKey(a,b));
        rendered.push(path);
        shared.set(pair(a,b),fixed.choices.get(route.id)?.get(pair(a,b)));
      }
      const spans=fixed.crossings.get(route.id);
      if(spans){crossings.set(route.id,spans);total+=spans.length;}
      if(fixed.conflicts.has(route.id))conflicts.add(route.id);
    }
  }
  for(const route of routes){
    if(fixed&&route.id!==editId)continue;
    const paths=new Map(),legs=edges(route),lanes=new Map();
    const previousRoute=fixed?.memberships.get(route.ids.find(id=>fixed.memberships.get(id)?.some(r=>r.id===editId)))
      ?.find(r=>r.id===editId);
    const previousLegs=previousRoute?edges(previousRoute):[],previousKeys=new Set(previousLegs.map(([a,b])=>pair(a,b)));
    const newKeys=new Set(legs.map(([a,b])=>pair(a,b)));
    const removed=new Set(previousLegs.filter(([a,b])=>!newKeys.has(pair(a,b))).flat());
    const changed=legs.map(([a,b])=>!previousKeys.has(pair(a,b))||removed.has(a)||removed.has(b));
    const affected=legs.map((_,i)=>changed[i]||changed[i-1]||changed[i+1]||
      route.loop&&(i===0&&changed.at(-1)||i===legs.length-1&&changed[0]));
    const makeCandidates=(extra=false)=>legs.map((leg,i)=>{
      const [a,b]=leg,key=pair(a,b),group=groups.get(key);
      const prior=fixed?.lines.get(editId)?.get(edgeKey(a,b));
      if(freeze&&prior&&!affected[i]){
        const {points:pts}=prior;
        const index=previous.get(route.id)?.get(key)??0;
        lanes.set(key,prior.lane??0);
        const path=prior.bounds?prior:{...prior,bounds:pathBounds(prior)};
        return [{pts,path,index,frozen:true,baseCost:0,cost:0,
          entry:prior.departure,exit:prior.approach,entryRun:22,exitRun:22,
          fromWeight:stopWeight(a),toWeight:stopWeight(b)}];
      }
      const cacheKey=key+(extra?'/rescue':'')+'/'+(alignment.get(key)===true?'bridge':preferDry.has(key)||alignment.get(key)===false?'dry':'normal');
      if(!canonical.has(key)&&cached.has(cacheKey))canonical.set(key,cached.get(cacheKey));
      if(!canonical.has(key)){
        const start=stations[Math.min(a,b)],end=stations[Math.max(a,b)];
        const direct=dist(start,end);
        const dxAxis=Math.abs(end.x-start.x),dyAxis=Math.abs(end.y-start.y);
        const shortest=Math.max(dxAxis,dyAxis)+(Math.SQRT2-1)*Math.min(dxAxis,dyAxis);
        pressure??=stations.map(p=>({...p,weight:corridorDemand(city,p)}));
        const nearby=pressure.filter(p=>p.id!==a&&p.id!==b&&project(p,start,end).gap<140);
        const catchments=nearby.filter(p=>project(p,start,end).gap<115);
        const blocking=pts=>nearby.reduce((score,p)=>score+(pts.slice(1).some((q,i)=>project(p,pts[i],q).gap<12)?1:0),0);
        const variants=[.5,0,1].map(bend=>schematic(start,end,bend));
        if(!classic){
          const dx=end.x-start.x,dy=end.y-start.y,len=dist(start,end);
          const mid=point((start.x+end.x)/2,(start.y+end.y)/2);
          const blocked=variants.every(points=>blocking(points)>0);
          const wetDirect=variants.slice(0,3).some(points=>waterSpans(city,pathOf(points,style==='smooth')).length);
          const shifts=blocked?[32,-32,52,-52,76,-76]:
            len>95||wetDirect?[28,-28,48,-48]:[];
          if(wetDirect)shifts.push(84,-84,118,-118);
          // Keep the search local. A viable lakeshore route can need more
          // room than the small offsets used for clearing a station.
          if(wetDirect&&(preferDry.has(key)||alignment.get(key)===false))shifts.push(156,-156,200,-200,250,-250);
          // Try the actual bank extrema, not just fixed offsets from the
          // chord. This handles long and off-center lakes without letting
          // a river crossing turn into a map-wide detour.
          if(wetDirect&&(preferDry.has(key)||alignment.get(key)===false)){
            const horizontal=Math.abs(dx)>=Math.abs(dy);
            const axis=p=>horizontal?p.x:p.y, normal=p=>horizontal?p.y:p.x;
            const from=(u,v)=>horizontal?point(u,v):point(v,u);
            const p=axis(start),q=axis(end),dir=Math.sign(q-p);
            const direct=pathOf([start,end]);
            const obstacles=city.water.filter(poly=>waterSpans({water:[poly]},pathOf(direct.points)).length);
            if(obstacles.length){
              const normals=obstacles.flatMap(poly=>poly.map(([x,y])=>horizontal?y:x));
              for(const [i,level] of [Math.min(...normals)-30,Math.max(...normals)+30].entries()){
                if(Math.max(Math.abs(level-normal(start)),Math.abs(level-normal(end)))>Math.min(600,2.4*len+90))continue;
                const d1=level-normal(start),d2=level-normal(end);
                const cut=Math.min(Math.abs(q-p)*.23,Math.abs(d1),Math.abs(d2),42);
                if(cut>2&&d1*d2>0)variants[101+i]=[start,from(p,level-Math.sign(d1)*cut),
                  from(p+dir*cut,level),from(q-dir*cut,level),from(q,level-Math.sign(d2)*cut),end];
              }
            }
          }
          for(const [j,d] of shifts.entries()){
            const via=point(mid.x-dy*d/len,mid.y+dx*d/len);
            if(wetDirect){
              // A long lake bypass can run parallel to a map axis, with
              // short 45° shoulders. A single waypoint cannot clear a wide bank.
              const horizontal=Math.abs(dx)>=Math.abs(dy);
              const axis=p=>horizontal?p.x:p.y, normal=p=>horizontal?p.y:p.x;
              const from=(u,v)=>horizontal?point(u,v):point(v,u);
              const p=axis(start),q=axis(end),level=normal(via),direction=Math.sign(q-p);
              const heightA=level-normal(start),heightB=level-normal(end);
              const cut=Math.min(Math.abs(q-p)*.23,Math.abs(heightA),Math.abs(heightB),42);
              if(cut>2&&heightA*heightB>0){
                variants[60+j]=[start,from(p,level-Math.sign(heightA)*cut),
                  from(p+direction*cut,level),from(q-direction*cut,level),
                  from(q,level-Math.sign(heightB)*cut),end];
              }
            }
            if(!blocked&&!wetDirect&&Math.min(Math.abs(dx),Math.abs(dy))<22)continue;
            const detour=cleanTrack([...schematic(start,via,0,false).slice(0,-1),...schematic(via,end,1,false)]);
            if(!blocked){
              const distances=detour.slice(1).map((p,i)=>dist(p,detour[i]));
              const length=distances.reduce((sum,d)=>sum+d,0);
              // Avoid a shortcut that has to run backward or adds a short
              // return jog. Still allow bigger bends to route around stations.
              if((!wetDirect&&length>len*1.35)||detour.slice(1).some((p,i)=>
                (p.x-detour[i].x)*dx+(p.y-detour[i].y)*dy<-.03*len*distances[i])){variants[3+j]=null;continue;}
            }
            variants[3+j]=detour;
          }
        }
        if(extra){
          // A route that cannot be laid with the usual candidates may need
          // an elbow closer to a station, or a wider octolinear bypass.
          for(let i=1;i<20;i++)variants[140+i]=schematic(start,end,i/20);
          const dx=end.x-start.x,dy=end.y-start.y,len=dist(start,end);
          const mid=point((start.x+end.x)/2,(start.y+end.y)/2);
          for(const [i,d] of [15,-15,22,-22,38,-38,62,-62,95,-95,140,-140].entries()){
            if(Math.abs(d)>len*.55)continue;
            const via=point(mid.x-dy*d/len,mid.y+dx*d/len);
            variants[170+i]=[...schematic(start,via,0).slice(0,-1),...schematic(via,end,1)];
            variants[190+i]=[...schematic(start,via,1).slice(0,-1),...schematic(via,end,0)];
          }
        }
        if(!classic){
          const dx=Math.abs(end.x-start.x),dy=Math.abs(end.y-start.y);
          variants[112]=schematic(start,end,.26);
          variants[113]=schematic(start,end,.74);
          // Retain original variant IDs in saves. Near-end bends may keep
          // both station tangents while avoiding two broad mid-leg kinks.
          variants[116]=schematic(start,end,.10);
          variants[117]=schematic(start,end,.90);
          // A short diagonal fan-out can put two returning branches in
          // adjacent lanes before they split toward different stations.
          if(Math.min(dx,dy)>28&&Math.max(dx,dy)-Math.min(dx,dy)>48){
            const horizontal=dx>dy;
            const fan=(a,b)=>{
              const x=b.x-a.x,y=b.y-a.y,short=Math.min(Math.abs(x),Math.abs(y));
              const spare=Math.max(Math.abs(x),Math.abs(y))-short;
              const lead=22,tail=Math.min(18,spare*.22),middle=spare-tail;
              const from=(u,v)=>horizontal?point(a.x+Math.sign(x)*u,a.y+Math.sign(y)*v):
                point(a.x+Math.sign(x)*v,a.y+Math.sign(y)*u);
              return [a,from(lead,lead),from(lead+middle,lead),from(short+middle,short),b];
            };
            variants[114]=fan(start,end);
            variants[115]=fan(end,start).reverse();
          }
        }
        // Explicit bridges may take the direct chord where normal track
        // geometry prefers to follow the bank. Keep legacy variant IDs.
        if(alignment.get(key)===true&&!classic)variants[100]=schematic(start,end,0);
        canonical.set(key,variants.flatMap((variant,index)=>{
          if(!variant)return [];
          const pts=cleanTrack(variant);
          const path=pathOf(pts,style==='smooth'),spans=waterSpans(city,path);
          const used=spans.length, collision=blocking(pts);
          const submersion=spans.reduce((sum,[from,to])=>sum+to-from,0);
          // A midpoint dogleg and a single elbow can have identical
          // octilinear length. Distance from the diagonal chord is not
          // a detour in that case, and fillets must not reward extra bends.
          const polylineLength=pts.slice(1).reduce((sum,p,i)=>sum+dist(p,pts[i]),0);
          const excess=Math.max(0,polylineLength-shortest);
          const deviation=Math.max(...pts.map(p=>project(p,start,end).gap));
          const cost=used*420+collision*75+submersion*.022+excess*.29+
            trackShapeCost(pts)+(!classic&&!used&&!collision?localHookCost(pts):0)+Math.min(excess,deviation)*.14-
            demandCredit(pts,catchments,direct);
          return [{pts,cost,index,used}];
        }));
        if(cached.size>=512)cached.delete(cached.keys().next().value);
        cached.set(cacheKey,canonical.get(key));
      }
      let lane=(group.ids.indexOf(route.id)-(group.ids.length-1)/2)*laneGap;
      if(fixed){
        const occupied=group.ids.filter(id=>id!==route.id)
          .map(id=>fixed.lines.get(id)?.get(edgeKey(Math.min(a,b),Math.max(a,b)))?.lane??0);
        const oldLane=fixed.lines.get(editId)?.get(edgeKey(a,b))?.lane;
        lane=Number.isFinite(oldLane)&&occupied.every(x=>Math.abs(x-oldLane)>=laneGap-.001)?oldLane:
          !occupied.length?0:group.ids.indexOf(route.id)===0?Math.min(...occupied)-laneGap:Math.max(...occupied)+laneGap;
      }
      lanes.set(key,lane);
      const old=previous?.get(route.id)?.get(key);
      let eligible=canonical.get(key).filter(o=>!shared.has(key)||o.index===shared.get(key));
      const requested=alignment.get(key);
      if(requested!==undefined){
        const matching=eligible.filter(o=>Boolean(o.used)===requested);
        if(matching.length)eligible=matching;
      }
      if(!eligible.length)eligible=canonical.get(key);
      if(!classic&&group.ids.length===1){
        const start=stations[Math.min(a,b)],end=stations[Math.max(a,b)];
        const flex=p=>(memberships.get(p.id)?.length??0)>1;
        if(flex(start)||flex(end)){
          const [dx,dy]=[end.x-start.x,end.y-start.y],direct=Math.hypot(dx,dy);

          const shift=(p,k)=>point(p.x-dy*k/direct,p.y+dx*k/direct);
          const addons=[];
          for(const [i,[startOffset,endOffset]] of [[-5,-5],[5,5],[-5,0],[5,0],[0,-5],[0,5]].entries()){
            if(startOffset&&!flex(start)||endOffset&&!flex(end))continue;
            for(const [j,bend] of [0,1,.5].entries()){
              const pts=cleanTrack(schematic(shift(start,startOffset),shift(end,endOffset),bend));
              const path=pathOf(pts,style==='smooth'),used=waterSpans(city,path).length;
              if(used||alignment.get(key)===true)continue;
              if(startOffset&&!stationContact(start,pts[0])||endOffset&&!stationContact(end,pts.at(-1)))continue;
              const excess=Math.max(0,path.length-direct);
              const collision=stations.some(p=>p.id!==a&&p.id!==b&&project(p,start,end).gap<24&&projectPath(p,path).gap<12);
              if(collision)continue;
              addons.push({pts,index:220+i*3+j,used,cost:excess*.29+trackShapeCost(pts)+
                localHookCost(pts)+.18*(Math.abs(startOffset)+Math.abs(endOffset))});
            }
          }
          eligible=[...eligible,...addons];
        }
      }
      return eligible.map(option=>{
        const pts=offset(option.pts,lane);
        const directed=a>b?pts.slice().reverse():pts;
        const path={...pathOf(directed,style==='smooth'),from:a,to:b};
        path.bounds=pathBounds(path);
        const sharing=classic||group.ids.length>1?{crossings:0,corridor:0}:corridorCost(path,rendered,stations);
        const stability=old!=null&&old!==option.index?.65:0;
        const baseCost=option.cost+stability-sharing.corridor+(preferDry.has(key)?option.used*10000:0);
        return {...option,path,baseCost,cost:baseCost+sharing.crossings,pts:directed,
          entry:heading(directed[0],directed[1]),exit:heading(directed.at(-2),directed.at(-1)),
          entryRun:dist(directed[0],directed[1]),exitRun:dist(directed.at(-2),directed.at(-1)),
          fromWeight:stopWeight(a),toWeight:stopWeight(b),
          flexFrom:(memberships.get(a)?.length??0)>1,flexTo:(memberships.get(b)?.length??0)>1};
      });
    });
    if(!legs.length){lines.set(route.id,paths);continue;}
    const smooth=style==='smooth';
    canonical.clear();
    const candidates=makeCandidates(legs.some(([a,b])=>(shared.get(pair(a,b))??0)>=140));
    const context=[legs,route.loop,smooth,classic?[]:rendered,stations,city,preferDry];
    let track=uncrossTrack(chooseRoute(candidates,route.loop),candidates,...context);
    if(track.conflict.count||track.crossings){
      canonical.clear();
      const rescue=makeCandidates(true);
      const expanded=rescue.map((options,i)=>options.sort((a,b)=>a.baseCost-b.baseCost)
        .filter((o,k,all)=>all.findIndex(p=>o.pts.length===p.pts.length&&o.pts.every((q,n)=>dist(q,p.pts[n])<.001))===k));
      const alternative=uncrossTrack(chooseRoute(expanded,route.loop),expanded,...context,track.conflict.count?320:108);
      if(alternative.conflict.count<track.conflict.count||
         (alternative.conflict.count===track.conflict.count&&alternative.wetCount<=track.wetCount&&
          alternative.crossings<track.crossings))track=alternative;
      canonical.clear();
    }
    const planned=track.plan;
    const usedChoices=new Map();
    for(let i=0;i<legs.length;i++){
      const k=pair(...legs[i]);
      usedChoices.set(k,planned[i].index);
      if(groups.get(k).ids.length>1)shared.set(k,planned[i].index);
    }
    choices.set(route.id,usedChoices);
    const others=separated?rendered.slice():[];
    const final=track.paths.slice();
    for(const [i,[a,b]] of legs.entries()){
      const path=track.paths[i];
      if(!planned[i].frozen&&separated&&groups.get(pair(a,b)).ids.length===1){
        final[i]=parallelPath(path,others,stations);
        final[i].bounds??=pathBounds(final[i]);
        const requested=alignment.get(pair(a,b));
        if(final[i]!==path&&(trackConflicts(final,route.loop).count>track.conflict.count||
           (requested!==undefined&&Boolean(waterSpans(city,final[i]).length)!==requested)||
           waterSpans(city,final[i]).length>waterSpans(city,path).length||
           others.some(other=>crossingCount(final[i],other,stations)>crossingCount(path,other,stations))))final[i]=path;
      }
    }
    if(trackConflicts(final,route.loop).count)conflicts.add(route.id);
    for(const [i,[a,b]] of legs.entries()){
      const path=final[i];
      if(!planned[i].frozen)path.lane=lanes.get(pair(a,b))??0;
      const spans=waterSpans(city,path);
      const requested=alignment.get(pair(a,b));
      if(requested!==undefined&&Boolean(spans.length)!==requested)conflicts.add(route.id);
      if(spans.length){
        if(!crossings.has(route.id))crossings.set(route.id,[]);
        for(const [start,end] of spans)crossings.get(route.id).push(crossingBanks(path,start,end));
        total+=spans.length;
      }
      rendered.push(path);
      paths.set(edgeKey(a,b),path);
      paths.set(edgeKey(b,a),{points:path.points.slice().reverse(),lengths:path.lengths.slice().reverse().map(d=>path.length-d),length:path.length,from:b,to:a,lane:path.lane,approach:path.departure+Math.PI,departure:path.approach+Math.PI});
    }
    lines.set(route.id,paths);
  }
  return {lines,total,crossings,choices,conflicts,memberships};
}

function sameRail(a,b){
  return a.points.length===b.points.length&&a.points.every((p,i)=>dist(p,b.points[i])<.001);
}
function unchangedWater(before,after){
  if(before.total!==after.total)return false;
  for(const [id,spans] of before.crossings){
    const choices=after.crossings.get(id)??[],used=new Set();
    if(choices.length!==spans.length)return false;
    for(const span of spans){
      const index=choices.findIndex((other,i)=>!used.has(i)&&sameCrossing(span,other,12));
      if(index<0)return false;
      used.add(index);
    }
  }
  return true;
}
function layoutScore(geo,routes,stations){
  const paths=routes.flatMap(route=>edges(route).map(([a,b])=>geo.lines.get(route.id).get(edgeKey(a,b))));
  let cross=0,overlap=0,length=0,bends=0;
  // Sweep along X so separated legs don't need intersection tests.
  paths.sort((a,b)=>a.bounds[0]-b.bounds[0]);
  for(const [i,p] of paths.entries()){
    length+=p.length;
    for(let n=2;n<p.points.length;n++){
      const a=p.points[n-2],b=p.points[n-1],c=p.points[n];
      bends+=Math.abs(angleBetween(heading(a,b),heading(b,c)))*4;
    }
    for(let j=i+1;j<paths.length&&paths[j].bounds[0]<=p.bounds[1]+laneGap;j++){
      const other=paths[j];
      if(p.bounds[3]+laneGap<other.bounds[2]||other.bounds[3]+laneGap<p.bounds[2])continue;
      cross+=crossingCount(p,other,stations);
      for(const f of [.22,.40,.60,.78]){
        const sample=atDistance(p,p.length*f),hit=projectPath(sample,other);
        if(hit.gap<maxRailWidth-.9&&hit.distance>14&&hit.distance<other.length-14&&
           Math.abs(Math.cos(sample.angle-atDistance(other,hit.distance).angle))>.985)overlap++;
      }
    }
  }
  return {cross,overlap,cost:length*.28+bends};
}
function improves(a,b){
  // Avoid a long reroute solely to hide one crossing or avoid a small overlap.
  if(a.cross>b.cross||a.overlap>b.overlap)return false;
  if(a.cross<b.cross||a.overlap<b.overlap)return a.cost<=b.cost+(b.cross-a.cross)*28+(b.overlap-a.overlap)*8;
  return a.cost<b.cost-2;
}
export function* polishGeometry({city,stations,routes,style,base}){
  if(routes.length<2)return null;
  let best=base,score=layoutScore(base,routes,stations);
  const variants=[routes,[...routes].reverse(),[...routes].sort((a,b)=>b.ids.length-a.ids.length||a.id-b.id)];
  const orders=new Set();
  for(const order of variants){
    const key=order.map(r=>r.id).join();
    if(orders.has(key))continue;
    orders.add(key);
    const candidate=geometry(city,stations,order,style,best.choices);
    if(!candidate.conflicts.size&&unchangedWater(base,candidate)){
      const next=layoutScore(candidate,routes,stations);
      if(improves(next,score)){
        best=candidate;score=next;
      }
    }
    yield;
  }
  return best===base?null:best;
}

export function storeRails(geo,routes){
  return routes.map(route=>[route.id,edges(route).map(([a,b])=>{
    const p=geo.lines.get(route.id).get(edgeKey(a,b));
    return [p.approach,p.departure,p.lane??0,p.points.flatMap(q=>[q.x,q.y])];
  })]);
}
function restoreRails(city,stations,routes,choices,saved){
  if(saved.length!==routes.length)throw Error('Incomplete rail layout');
  const data=new Map(saved),lines=new Map(),crossings=new Map(),conflicts=new Set();
  let total=0;
  for(const route of routes){
    const paths=new Map(),forward=[],legs=edges(route),stored=data.get(route.id);
    if(stored?.length!==legs.length)throw Error('Incomplete rail layout');
    for(const [i,[a,b]] of legs.entries()){
      const [approach,departure,lane,xy]=stored[i];
      if(![approach,departure,lane].every(Number.isFinite)||xy.length<4||xy.length%2||
         !xy.every(Number.isFinite))throw Error('Invalid rail coordinates');
      const points=[];
      for(let j=0;j<xy.length;j+=2)points.push(point(xy[j],xy[j+1]));
      const path={...measuredPath(points),from:a,to:b,approach,departure,lane};
      path.bounds=pathBounds(path);
      if(!path.length||dist(path.points[0],stations[a])>90||dist(path.points.at(-1),stations[b])>90)
        throw Error('Invalid rail endpoints');
      forward.push(path);
      paths.set(edgeKey(a,b),path);
      paths.set(edgeKey(b,a),{points:path.points.slice().reverse(),lengths:path.lengths.slice().reverse().map(d=>path.length-d),length:path.length,from:b,to:a,lane,approach:departure+Math.PI,departure:approach+Math.PI});
      const spans=waterSpans(city,path);
      if(spans.length){
        if(!crossings.has(route.id))crossings.set(route.id,[]);
        for(const [start,end] of spans)crossings.get(route.id).push(crossingBanks(path,start,end));
        total+=spans.length;
      }
    }
    if(trackConflicts(forward,route.loop).count)conflicts.add(route.id);
    lines.set(route.id,paths);
  }
  return {lines,crossings,total,conflicts,choices,memberships:connectedRoutes(routes)};
}

const onLine=(line,stop,dir,kind='loco')=>line+'/'+stop+'/'+dir+(kind==='express'?'/express':'');
const serviceKind=train=>train.kind==='express'?'express':'loco';
const trainNode=(train,stop,dir)=>onLine(train.line,stop,dir,serviceKind(train));

const trackStyles=['smooth','angular','classic'];
export class Network {
  constructor(city=0,mode='Standard',seed=Date.now(),snapshot=null,overrides={},fixedOpening=false,seededPreview=false){
    this.s=snapshot??{city,mode,seed,mapRevision:MAP_REVISION,rng:seed>>>0||1,time:0,score:0,serial:0,nextStation:0,
      stations:[],routes:[],trains:[],visualFlow:[],trackStyle:'smooth',trackChoices:[],
      stock:{...CITIES[city].stock},dayLength:CITY_DAY,spawnAt:BALANCE.firstSpawn,week:0,reward:null,failed:null,
      tutorial:0,paused:false,speed:1,reliefUntil:0,service:serviceStats(),
      records:{carried:0,transfers:0,peak:0,abandoned:0,local:0,generated:0,waitMeasured:{count:0,seconds:0},intermediateMeasured:{count:0,stops:0,seconds:0}}};
    if(snapshot&&(snapshot.mapRevision!==MAP_REVISION||!trackStyles.includes(snapshot.trackStyle)||!Array.isArray(snapshot.trackChoices)||
       !Number.isSafeInteger(snapshot.nextStation)||!snapshot.records?.waitMeasured||!snapshot.service))
      throw new TypeError('Invalid Headway run');
    this.dayLength=this.s.dayLength??140;
    this.s.service.ridership??=ridershipStats(this.s.time);
    this.rules={...BALANCE,...snapshot?.balance,...overrides};
    if(Object.keys(overrides).length)this.s.balance={...overrides};
    this.city={...CITIES[this.s.city]};
    if(!snapshot&&mode!=='Daily'&&(!fixedOpening||seededPreview))this.s.terrainSeed=seed>>>0;
    if(this.s.terrainSeed!=null){
      const {water,islands}=cityGeography(this.s.city,this.s.terrainSeed);
      this.city={...this.city,terrainSeed:this.s.terrainSeed,rawWater:water,
        water:naturalWater(water,shoreRadius),islands:naturalWater(islands,shoreRadius)};
    }
    this.city.speed*=this.rules.speed;
    this.city.seats=Math.max(1,Math.round(this.city.seats*this.rules.seats));
    this.city.limit*=this.rules.grace;
    this.events=[];
    if(!snapshot){
      this.s.spawnAt=this.rules.firstSpawn;
      if(mode==='Creative')this.s.stock={loco:LOCOS_PER_LINE*MAX_LINES,car:40,cross:80,hub:80,lines:MAX_LINES};
      const opening=openingLayout(this.city.starting,seed,p=>shoreClear(this.city,p),!fixedOpening&&mode!=='Daily');
      opening.forEach((p,i)=>this.addStation(p.x,p.y,i,0,fixedOpening||mode==='Daily'?null:p));
      this.addPassenger(this.s.stations[0],1);
      this.addPassenger(this.s.stations[1],2);
      this.addPassenger(this.s.stations[2],0);
    }
    if(snapshot){
      // Don't delete a running train or its riders from an older city. Convert
      // excess undeployed stock, and prevent any further over-cap placements.
      const excess=Math.max(0,this.s.stock.loco-Math.max(0,this.fleetLimit()-this.standardFleet()));
      this.s.stock.loco-=excess;this.s.stock.car+=excess;
    }
    this.s.stock.express??=0;
    if(this.s.reward&&!this.canOfferExpress())
      this.s.reward=this.s.reward.filter(kind=>kind!=='express');
    if(this.s.frontierOpen||this.s.stations.some(p=>p.x<LAND_LIMITS.left+65||p.x>LAND_LIMITS.right-65||
       p.y<LAND_LIMITS.top+65||p.y>LAND_LIMITS.bottom-65))this.extendGeography();
    const preferences=new Map(this.s.trackChoices.map(([id,choices])=>[id,new Map(choices)]));
    try{if(snapshot?.rails)this.geo=restoreRails(this.city,this.s.stations,this.s.routes,preferences,snapshot.rails);}
    catch{delete snapshot.rails;}
    this.geo??=geometry(this.city,this.s.stations,this.s.routes,this.s.trackStyle,preferences);
    for(const train of this.s.trains)this.repairTrainMotion(train);
    this.dirty=true;
  }
  repairTrainMotion(train){
    const path=this.trainPath(train);
    if(train.stopPlan==='bend')train.stopPlan=null;
    if(!Number.isFinite(train.velocity))train.velocity=0;
    if(!Number.isFinite(train.dwell))train.dwell=0;
    if(!Number.isFinite(train.incomingSpacing))train.incomingSpacing=CAR_SPACING;
    if(!Number.isFinite(train.distance)){
      // JSON saves represent NaN as null. Use the last valid position if
      // present; otherwise start on the recorded leg, not at a global point.
      train.distance=Number.isFinite(train.prev)?train.prev:train.parked?path?.length??0:0;
    }
    if(path&&Number.isFinite(path.length))train.distance=clamp(train.distance,0,path.length);
    if(!Number.isFinite(train.prev))train.prev=train.distance;
  }
  rand(){
    let x=this.s.rng;
    x^=x<<13;x^=x>>>17;x^=x<<5;
    this.s.rng=x>>>0;
    return this.s.rng/4294967296;
  }
  addStation(x,y,shape,born=this.s.time,placed=null){
    const id=this.s.nextStation++;
    const origin={x,y};
    ({x,y}=placed??alignStation(this.city,origin,this.s.stations));
    this.s.stations.push({id,x,y,origin,shape,born,queue:[],hub:false,crowd:0,
      demand:15+this.rand()*12,activity:.7+this.rand()*.7,recentLoss:0});
    this.dirty=true;
  }
  spawnDelay(){
    const base=this.city.spawn*(.76+this.rand()*.63);
    const growth=Math.max(0,this.s.stations.length-3);
    // Mean arrival rate is 1/delay. It tends toward zero without ever
    // reaching it, while the first few arrivals stay close together.
    return base*1.32*(this.dayLength/140)*(1+.014*growth+(growth/55)**2.1);
  }
  spawn(){
    const s=this.s,count=s.stations.length;
    const growth=Math.max(0,count-25);
    // Let a coastal city expand even if several attempts found no room.
    const extra=growth?Math.min(1150,growth*7+Math.max(0,s.time-1250)*.20):0;
    const reach=164+Math.min(400,(count-3)*14)+extra;
    const room=clamp((growth-22)/70,0,1);
    // Far suburbs still need more space than the core. At very large sizes,
    // use more of the existing land instead of drifting beyond coast edges.
    const compression=this.city.id===5?.62:this.city.id===9?.53:.44;
    const space=p=>mix(stationSpacing(this.city,p),71,compression*room);
    const spacing=(p,q)=>(space(p)+space(q))*.5;
    const centralChance=mix(.72,.26,clamp(growth/95,0,1));
    const {left,right,top,bottom}=LAND_LIMITS;
    const within=p=>p.x>=left+65&&p.x<=right-65&&p.y>=top+65&&p.y<=bottom-65;
    for(let attempt=0;attempt<(growth?170:95);attempt++){
      // Core growth stays active; established networks gradually get more
      // room to develop outside the old suburb ring, at the same core clearance.
      const central=this.rand()<centralChance && attempt<65;
      const inner=central?0:Math.min(205+growth*1.5,reach*.62);
      const outer=central?Math.min(255,reach):reach;
      const radial=this.rand(),direction=this.rand();
      const radius=Math.sqrt(mix(inner*inner,outer*outer,radial));
      const angle=direction*Math.PI*2;
      const searchInBounds=growth && attempt>=95;
      const origin=searchInBounds ? {x:mix(left+65,right-65,radial),y:mix(top,bottom,direction)} :
        {x:Math.cos(angle)*radius*1.17,y:Math.sin(angle)*radius*.83*this.city.spread};
      if(!within(origin)||(searchInBounds&&cityRadius(this.city,origin)>reach))continue;
      const site=this.stationSite(origin,spacing);
      if(!site || !within(site))continue;
      // Give near-minimum pairs a second chance to spread out. The odds
      // taper to zero over the first 14% above the local hard minimum.
      // Keep every legal gap possible, even in a dense downtown, and let
      // increasingly crowded maps fall back to the original search.
      if(attempt<65){
        const relativeGap=s.stations.reduce((nearest,q)=>Math.min(nearest,dist(site,q)/spacing(site,q)),Infinity);
        const tightness=clamp((1.14-relativeGap)/.14,0,1);
        if(tightness>0&&this.rand()<mix(.55,.35,room)*tightness)continue;
      }
      const shape=naturalStationShape(this.rand(),()=>this.rand(),s.stations,site);
      this.addStation(origin.x,origin.y,shape,s.time,site);
      this.events.push({type:'station',station:s.stations.length-1,shape});
      return;
    }
    // Never force an ordinary city to sprawl just because one local draw
    // missed. Only a genuinely large, crowded network opens the hinterland.
    if(count<150)return;
    const search=(origin,site)=>{
      const shape=naturalStationShape(this.rand(),()=>this.rand(),s.stations,site);
      this.addStation(origin.x,origin.y,shape,s.time,site);
      this.events.push({type:'station',station:s.stations.length-1,shape});
      s.frontierMisses=0;
    };
    for(let i=0;i<80;i++){
      const origin={x:mix(left+65,right-65,this.rand()),y:mix(top+65,bottom-65,this.rand())};
      const site=this.stationSite(origin,spacing);
      if(site&&within(site)){search(origin,site);return;}
    }
    this.extendGeography();
    let x=0,y=0;
    for(const p of s.stations){x=Math.max(x,Math.abs(p.x));y=Math.max(y,Math.abs(p.y));}
    const misses=s.frontierMisses??0;
    const margin=130+Math.min(800,misses*20);
    const outerX=Math.max(-left,right,x+margin),outerY=Math.max(-top,bottom,y+margin);
    const innerX=outerX-margin,innerY=outerY-margin;
    // Sample the nearby frontier first. If it is all water or occupied,
    // a low-probability wider draw has unbounded reach over repeated tries.
    for(let i=0;i<80;i++){
      const spread=i<72?1:1+Math.log1p(misses)*this.rand();
      const xx=outerX*spread, yy=outerY*spread;
      const side=Math.floor(this.rand()*4),u=this.rand(),v=this.rand();
      const origin=side<2?{x:(side===0?-1:1)*mix(innerX,xx,u),y:mix(-yy,yy,v)}:
        {x:mix(-xx,xx,v),y:(side===2?-1:1)*mix(innerY,yy,u)};
      const site=this.stationSite(origin,spacing);
      if(site){search(origin,site);return;}
    }
    s.frontierMisses=misses+1;
  }
  extendGeography(){
    if(!this.city.waterSeams?.length)return;
    const water=displayWater(this.city);
    this.city={...this.city,water,waterSeams:[]};
    this.s.frontierOpen=true;
    // Keep an identical shoreline on the newly buildable side of the chart.
    this.dirty=true;
  }
  stationSite(p,separation){
    const minGap=typeof separation==='function'?separation:()=>separation;
    const usable=site=>{
      if(!shoreClear(this.city,site)||this.s.stations.some(q=>dist(site,q)<minGap(site,q)))return false;
      for(const route of this.s.routes){
        const paths=this.geo.lines.get(route.id);
        if(edges(route).some(([a,b])=>projectPath(site,paths.get(edgeKey(a,b))).gap<24))return false;
      }
      return true;
    };
    if(!usable(p))return null;
    return alignStation(this.city,p,this.s.stations,usable);
  }
  stationLocation(p,separation=47){
    // Creative mode keeps its manual placement rules independent of the
    // automatic density profile.
    const {left,right,top,bottom}=LAND_LIMITS;
    if(p.x<left+35||p.x>right-35||p.y<top+35||p.y>bottom-35||
      !shoreClear(this.city,p)||this.s.stations.some(q=>dist(p,q)<separation))return false;
    const aligned=alignStation(this.city,p,this.s.stations);
    for(const route of this.s.routes){
      const paths=this.geo.lines.get(route.id);
      if(edges(route).some(([a,b])=>projectPath(aligned,paths.get(edgeKey(a,b))).gap<24))return false;
    }
    return true;
  }
  addPassenger(station,shape){
    const rider={id:++this.s.serial,shape,born:this.s.time,origin:station.id,waitSince:this.s.time,waited:0,intermediate:{stops:0,seconds:0}};
    rider.patience=this.patience(rider);
    rider.maxJourney=rider.patience+120+(rider.id%17)*5;
    station.queue.push(rider);
    this.s.records.generated++;
    this.events.push({type:'spawnPassenger',station:station.id,shape,passenger:rider.id});
  }
  patience(passenger){
    if(passenger.patience!=null)return passenger.patience;
    const roll=(Math.imul(passenger.id,2654435761)>>>0)/4294967296;
    const i=this.rules.impatience.findIndex(([end])=>roll<end);
    const [end,min,max]=this.rules.impatience[i], start=this.rules.impatience[i-1]?.[0]??0;
    return mix(min,max,(roll-start)/(end-start))*this.rules.patience;
  }
  demandWait(station){
    // Keep saved timers in baseline seconds, but renew with bounded random
    // intervals to avoid implausible bursts from a single platform.
    return (this.s.mode==='Creative'?26:24)/station.activity*(.45+this.rand()*1.1);
  }
  destination(station,markets){
    const weights=tripDestination(station,this.s.stations,markets);
    let roll=this.rand()*weights.reduce((sum,[,weight])=>sum+weight,0);
    for(const [shape,weight] of weights){
      roll-=weight;
      if(roll<=0)return shape;
    }
    return weights.at(-1)?.[0];
  }
  crowdLimit(station){
    return (station.hub?18:this.city.crowd+(this.s.week<2?1:0));
  }
  expireWaiting(station){
    const queue=station.queue;
    for(let i=queue.length-1;i>=0;i--){
      const rider=queue[i];
      const waited=this.s.time-rider.waitSince+rider.waited;
      const patience=this.patience(rider),allowance=rider.transferred?Math.min(22,patience*.15):0;
      if(waited<patience+allowance&&this.s.time-rider.born<(rider.maxJourney??patience+170))continue;
      queue.splice(i,1);
      station.recentLoss++;
      this.s.records.abandoned++;
      this.metric('abandoned');
      this.recordFinishedWait(waited);
      this.events.push({type:'leave',station:station.id,shape:rider.shape,queueIndex:i});
    }
  }
  route(id){return this.s.routes.find(line=>line.id===id);}
  freeLine(){return Array.from({length:this.s.stock.lines},(_,i)=>i).find(i=>!this.route(i)&&!this.linePending(i));}
  linePending(id){return !this.route(id)&&this.s.trains.some(t=>t.line===id&&(t.retiring||t.parked));}
  previousEdge(path){
    if(path.from!=null&&path.to!=null)return [path.from,path.to];
    const nearest=p=>this.s.stations.reduce((best,s)=>!best||dist(s,p)<dist(best,p)?s:best,null);
    return [nearest(path.points[0])?.id,nearest(path.points.at(-1))?.id];
  }
  retiredUnderTrain(train,geo=this.geo,forPermits=false){
    const path=this.trainPath(train);
    if(!path)return [];
    const paths=geo.lines.get(train.line), result=[];
    const limit=vehiclePose(train,path,train.distance,train.cars,this.reversesNext(train)).distance;
    const add=(old,rear,force=false)=>{
      const [a,b]=this.previousEdge(old),active=paths?.get(edgeKey(a,b));
      if(!force&&active===old)return;
      const changed=forPermits||!active||[0,.25,.5,.75,1].some(f=>dist(atDistance(old,old.length*f),atDistance(active,active.length*f))>8);
      if(force||changed)result.push({path:old,rear,active,key:train.line+'/'+pair(a,b)});
    };
    add(path,Math.max(0,limit),Boolean(train.retiring||train.parked));
    let remaining=limit;
    for(const prior of train.history){
      if(remaining>=0)break;
      remaining+=prior.length;
      if(prior!==path)add(prior,Math.max(0,remaining));
    }
    return result;
  }
  permitReservation(geo,editId=null,editStops=null){
    const retiring=new Map();
    for(const train of this.s.trains){
      const held=this.retiredUnderTrain(train,geo,true);
      const oldPaths=this.geo.lines.get(editId);
      const recovery=editStops&&train.line===editId&&oldPaths&&
        (train.recovery||train.retiring||!editStops.includes(train.to))?
        this.rejoinPath(train,oldPaths,editStops):train.recovery??[];
      for(const path of recovery)held.push({path,rear:0});
      for(const {path,rear} of held){
        for(const [start,end] of waterSpans(this.city,path)){
          if(end<rear)continue;
          const banks=crossingBanks(path,start,end);
          if(!retiring.has(train.line))retiring.set(train.line,[]);
          const crossings=retiring.get(train.line);
          if(!crossings.some(crossing=>sameCrossing(crossing,banks,1)))crossings.push(banks);
        }
      }
    }
    let reserved=0;
    for(const [line,crossings] of retiring){
      const active=geo.crossings.get(line)??[];
      // A crossing can replace at most one retired span on its own line.
      const assigned=[];
      const reuse=(old,seen=new Set())=>active.some((span,index)=>{
        if(seen.has(index)||!sameCrossing(old,span))return false;
        seen.add(index);
        if(assigned[index]&&!reuse(assigned[index],seen))return false;
        assigned[index]=old;
        return true;
      });
      for(const old of crossings)if(!reuse(old))reserved++;
    }
    return reserved;
  }
  availableCross(){return Math.max(0,this.s.stock.cross-this.geo.total-this.permitReservation(this.geo));}
  validate(id,ids,loop,alignment=null,local=false){
    if(id==null||id<0||id>=this.s.stock.lines||this.linePending(id))return {error:'No route slots available'};
    if(new Set(ids).size!==ids.length||ids.some(i=>!this.s.stations[i])||(loop&&ids.length<3))return {error:'Choose a different stop'};
    const old=this.route(id);
    if(this.s.mode==='Extreme'&&old){
      const retain=old.ids.every((v,i)=>ids[ids.indexOf(old.ids[0])+i]===v);
      if(!retain||old.loop&&!loop)return {error:'Established track is permanent in Extreme'};
    }
    const routes=this.s.routes.filter(r=>r.id!==id);
    if(ids.length>=2){
      const route={id,uid:old?.uid??null,ids,loop};
      const recorded={...old?.alignment,...alignment};
      const retained=Object.fromEntries(edges(route).map(([a,b])=>pair(a,b))
        .filter(key=>Object.hasOwn(recorded,key)).map(key=>[key,recorded[key]]));
      if(Object.keys(retained).length)route.alignment=retained;
      routes.push(route);
    }
    routes.sort((a,b)=>a.id-b.id);
    let invalid,best=null,lowest=Infinity;
    const existingConflicts=this.geo.conflicts;
    const preferences=this.geo.choices;
    const existing=new Set(this.s.routes.flatMap(r=>edges(r).map(([a,b])=>pair(a,b))));
    const route=routes.find(r=>r.id===id);
    const newLegs=route?edges(route).filter(([a,b])=>!existing.has(pair(a,b))&&!Object.hasOwn(route.alignment??{},pair(a,b))):[];
    const preferDry=new Set(newLegs.map(([a,b])=>pair(a,b)));
    for(const style of trackStyles){
      const geo=geometry(this.city,this.s.stations,routes,style,preferences,preferDry,local?this.geo:null,id,local!==2);
      if([...geo.conflicts].some(line=>line===id||!existingConflicts.has(line)))continue;
      const remaining=this.s.stock.cross-geo.total-this.permitReservation(geo,id,ids.length>=2?ids:null);
      const plan={routes,geo,style,remaining};
      if(remaining<0){invalid??=plan;continue;}
      const crossings=newLegs.reduce((sum,[a,b])=>sum+waterSpans(this.city,geo.lines.get(id).get(edgeKey(a,b))).length,0);
      if(crossings<lowest){lowest=crossings;best=plan;}
      if(!crossings)break;
    }
    if(!best&&local===true)return this.validate(id,ids,loop,alignment,2);
    if(!best)return invalid?{...invalid,error:'No crossing permits available'}:
      {error:'This line would cross itself. Try a different stop order.'};
    // Remember automatic dry alignments only where water was an actual
    // alternative; keep existing explicit bridge alignments from saves.
    for(const [a,b] of newLegs){
      const p=this.s.stations[a],q=this.s.stations[b],path=best.geo.lines.get(id).get(edgeKey(a,b));
      if(!waterSpans(this.city,path).length&&[0,.5,1].some(bend=>waterSpans(this.city,pathOf(schematic(p,q,bend))).length)){
        route.alignment??={};
        route.alignment[pair(a,b)]=false;
      }
    }
    return best;
  }
  planEdit(id,ids,loop=false,local=false){
    return {id,ids:ids.slice(),loop,base:this.geo,...this.validate(id,ids,loop,null,local)};
  }
  edit(id,ids,loop=false,alignment=null){
    return this.commitEdit({id,ids,loop,base:this.geo,...this.validate(id,ids,loop,alignment)});
  }
  commitEdit(next){
    const {id,ids,base}=next;
    if(next.error)return next.error;
    if(base!==this.geo||id>=this.s.stock.lines||this.linePending(id))return 'Choose a different stop';
    // Moving trains can change the number of permits reserved on old track.
    // Recheck availability without replanning or changing the visible route.
    if(this.s.stock.cross-next.geo.total-this.permitReservation(next.geo,id,ids.length>=2?ids:null)<0)return 'No crossing permits available';
    const old=this.route(id);
    this.applyGeometry(next,id,ids);
    const committed=this.route(id);
    if(committed)committed.uid??=++this.s.serial;
    if(!old&&ids.length>=2&&this.s.stock.loco>0)this.addTrain(id,ids[0],ids[1],0);
    this.events.push({type:ids.length>=2?'route':'erase',line:id});
    return '';
  }
  applyGeometry(next,id=null,ids=null){
    for(const train of this.s.trains){
      if(train.line===id&&this.route(id)&&ids.length>=2){
        const oldPaths=this.geo.lines.get(id);
        if(train.recovery||train.retiring||!ids.includes(train.to)){
          train.recovery=this.rejoinPath(train,oldPaths,ids);
        }
        if(train.parked&&!train.exchange){
          const station=this.s.stations[train.to];
          this.startExchange(train,station,null);
        }
      }
      if(train.retiring||train.parked)continue;
      const path=this.trainPath(train),newPath=next.geo.lines.get(train.line)?.get(edgeKey(train.from,train.to));
      if(!path||path===newPath||newPath&&sameRail(path,newPath))continue;
      if(!newPath){
        train.retiring=path;train.retiringPermit=true;train.stopPlan=null;
        continue;
      }
      const before=atDistance(path,train.distance);
      const replacement=projectPath(before,newPath);
      if(replacement.gap>(id===null?1:7)){
        train.retiring=path;train.stopPlan=null;
      }else train.distance=train.prev=replacement.distance;
      if(train.stopPlan===false)train.stopPlan=null;
    }
    this.s.routes=next.routes;this.geo=next.geo;this.dirty=true;
    this.s.trackStyle=next.style;
    this.s.trackChoices=[...next.geo.choices].map(([id,choices])=>[id,[...choices]]);
    delete this.s.rails;
  }
  acceptPolish(candidate,base){
    if(this.geo!==base||this.s.failed!==null||!candidate||candidate.conflicts.size||!unchangedWater(base,candidate))return false;
    if(this.s.stock.cross<candidate.total+this.permitReservation(candidate))return false;
    for(const [line,paths] of candidate.lines)for(const [key,path] of paths){
      const old=base.lines.get(line)?.get(key);
      if(old&&sameRail(old,path))paths.set(key,old);
    }
    candidate.memberships=base.memberships;
    this.applyGeometry({routes:this.s.routes,geo:candidate,style:this.s.trackStyle});
    return true;
  }
  rejoinPath(train,oldPaths,stops){
    const origin=train.to;
    if(stops.includes(origin))return [];
    const connections=new Map();
    const record=path=>{
      if(!path)return;
      const [from,to]=this.previousEdge(path);
      if(from==null||to==null||from===to)return;
      const forward={...path,from,to};
      const reverse={...path,from:to,to:from,points:path.points.slice().reverse(),
        lengths:path.lengths.slice().reverse().map(d=>path.length-d)};
      connections.set(edgeKey(from,to),forward);
      connections.set(edgeKey(to,from),reverse);
    };
    for(const path of oldPaths?.values()??[])record(path);
    for(const path of train.recovery??[])record(path);
    record(train.retiring??train.parked);
    const best=new Map([[origin,0]]),previous=new Map(),heap=new Heap();
    heap.push([0,origin]);
    while(heap.items.length){
      const [cost,at]=heap.pop();
      if(cost!==best.get(at))continue;
      if(stops.includes(at)){
        const result=[];
        let current=at;
        while(current!==origin){
          const leg=previous.get(current);
          result.unshift(leg);current=leg.from;
        }
        return result;
      }
      for(const path of connections.values()){
        if(path.from!==at||cost+path.length>=(best.get(path.to)??Infinity))continue;
        const total=cost+path.length;
        best.set(path.to,total);previous.set(path.to,path);heap.push([total,path.to]);
      }
    }
    return [];
  }
  resumeParked(train){
    const route=this.route(train.line);
    const station=this.s.stations[train.to];
    const future=route&&nextStop(route,train.to,train.dir);
    const path=train.parked;
    if(future){
      const [oldFrom]=this.previousEdge(path);
      train.history=[path,...train.history].slice(0,7);
      [train.to,train.dir]=future;
      train.from=station.id;
      train.departedTerminal=train.to===oldFrom;
      if(train.departedTerminal){train.reversed=!train.reversed;train.history=[];}
      train.retiringPermit=false;
      train.recovery=[];train.parked=null;
      train.distance=train.prev=0;train.velocity=0;train.stopPlan=null;train.dwell=.14;
      train.incomingSpacing=CAR_SPACING;
      this.dirty=true;
      return;
    }
    if(route){
      // A loaded game may have parked the train before a rejoin was known.
      // Reconstruct from the track it still occupies and recorded history.
      if(train.recovery?.[0]?.from!==station.id){
        const paths=new Map(this.geo.lines.get(train.line));
        for(const [i,old] of train.history.entries())paths.set('history/'+i,old);
        train.recovery=this.rejoinPath(train,paths,route.ids);
      }
      if(this.startRecovery(train,path))return;
    }
    // With no continuous track left, unload via the regular exchange
    // before recovering the vehicles into inventory, not onto thin air.
    if(train.people.length){
      this.startExchange(train,station,null);
    }else this.storeTrain(train);
  }
  startRecovery(train,path){
    const next=train.recovery?.[0];
    if(!next||next.from!==train.to)return false;
    train.recovery.shift();
    const [oldFrom]=this.previousEdge(path);
    train.departedTerminal=oldFrom===next.to;
    if(train.departedTerminal){train.reversed=!train.reversed;train.history=[];}
    else train.history=[path,...train.history].slice(0,7);
    train.from=next.from;train.to=next.to;train.retiring=next;train.parked=null;
    train.retiringPermit=true;train.stopPlan=null;train.exchange=null;
    train.distance=train.prev=0;train.velocity=0;train.dwell=.14;
    this.dirty=true;
    return true;
  }
  fleetLimit(){return LOCOS_PER_LINE*Math.min(MAX_LINES,this.s.stock.lines);}
  lineHasRoom(line,except=null){
    if(except?.line===line)return true;
    return this.s.trains.reduce((count,t)=>count+Number(t!==except&&(t.line===line||t.pending?.line===line)),0)<LOCOS_PER_LINE;
  }
  standardFleet(){return this.s.trains.reduce((sum,t)=>sum+Number(t.kind!=='express'),0);}
  expressFleet(){return this.s.stock.express+this.s.trains.reduce((sum,t)=>sum+Number(t.kind==='express'),0);}
  canOfferExpress(){return this.s.stations.length>=EXPRESS_MIN_STATIONS&&this.expressFleet()<MAX_EXPRESS;}
  dailyRewardOptions(){
    const pool=['car','cross','hub',...(this.s.stock.lines<MAX_LINES?['lines']:[])];
    if(this.canOfferExpress())pool.push('express');
    const a=pool.splice(Math.floor(this.rand()*pool.length),1)[0],b=pool[Math.floor(this.rand()*pool.length)];
    return [a,b];
  }
  trainCruise(train){return this.city.speed*(train.kind==='express'?EXPRESS_SPEED:1);}
  legTravelTime(path,train,remaining=path.length){
    return train?.kind==='express'?expressTripTime(path,this.city.speed)*(remaining/path.length||0):remaining/(this.city.speed*.82);
  }
  addTrain(line,from,to,fraction=0,avoidOverlap=false,kind='loco'){
    const route=this.route(line),path=this.geo.lines.get(line)?.get(edgeKey(from,to));
    if((kind!=='loco'&&kind!=='express')||!route||!path||this.s.stock[kind]<1||
       this.s.trains.length>=this.fleetLimit()||!this.lineHasRoom(line))return false;
    if(avoidOverlap){
      const adjusted=this.placement(line,from,to,fraction);
      if(adjusted===null)return false;
      fraction=adjusted;
    }
    this.s.stock[kind]--;
    const train={kind,id:++this.s.serial,line,from,to,dir:direction(route,from,to),distance:path.length*fraction,
      prev:path.length*fraction,velocity:0,dwell:0,cars:0,people:[],retiring:null,pending:null,history:[],
      departedTerminal:false,coaches:[]};
    this.primeTrail(train);
    this.s.trains.push(train);this.dirty=true;
    if(!fraction){
      this.graph();
      this.startExchange(train,this.s.stations[from],[to,train.dir]);
    }
    this.events.push({type:'placement',line});
    return true;
  }
  upgrade(kind,target){
    if(this.s.stock[kind]<1)return false;
    if(kind==='hub'){if(!target||target.hub)return false;target.hub=true;}
    if(kind==='car'){
      if(!this.canAttach(target))return false;
      this.attachCoach(target,++this.s.serial);
    }
    this.s.stock[kind]--;this.dirty=true;
    this.events.push({type:'placement',line:target.line});
    return true;
  }
  axis(line){
    if(this.axesGeometry!==this.geo){this.axesGeometry=this.geo;this.axes=new Map();}
    if(this.axes.has(line))return this.axes.get(line);
    const route=this.route(line);
    if(!route)return null;
    const axis=routeAxis(edges(route),this.geo.lines.get(line),route.loop);
    this.axes.set(line,axis);
    return axis;
  }
  interval(train,distance=train.distance,includeBodies=false){
    const path=this.trainPath(train),axis=this.axis(train.line);
    if(!path||!axis)return null;
    const terminal=this.reversesNext(train);
    let front,back,headDistance,tailDistance;
    if(includeBodies&&!train.retiring){
      // Headway only needs two rail distances, not each carriage's XY
      // position and tangent. Keep the same spacing and addition order.
      const d=clamp(distance,0,path.length);
      headDistance=tailDistance=d;
      if(train.cars){
        const {desired,span}=clearanceLayouts[train.cars]??couplerLayout(train.cars,CLEARANCE_ZOOM,false);
        const {lead,squeeze}=consistSpacing(train,path,d,span,terminal);
        let offset=0;
        for(const gap of desired)offset+=gap*squeeze;
        headDistance=lead;tailDistance=lead-offset;
      }
    }else{
      const poses=includeBodies?visualFormation(train,path,distance,terminal,this.pathAfter(train),CLEARANCE_ZOOM):null;
      front=poses?.[0]??vehiclePose(train,path,distance,0,terminal);
      back=poses?.at(-1)??vehiclePose(train,path,distance,train.cars,terminal);
      headDistance=front.distance;tailDistance=back.distance;
    }
    if(train.retiring){
      const live=this.geo.lines.get(train.line)?.get(edgeKey(train.from,train.to));
      if(!live)return null;
      const head=projectPath(front,live),tail=projectPath(back,live);
      if(head.gap>13)return null;
      headDistance=head.distance;
      tailDistance=tail.gap<=13?tail.distance:head.distance-Math.abs(front.distance-back.distance);
    }
    const result=formationInterval(axis,train,headDistance,tailDistance);
    if(!result||!Number.isFinite(result.front)||!Number.isFinite(result.back)||!(axis.length>0))return null;
    const footprint=includeBodies?{
      nose:result.front+result.dir*bodyReach(0),
      rear:result.back-result.dir*bodyReach(train.cars)
    }:{};
    const stationary=train.exchange||train.parked||train.dwell>0;
    return {...result,...footprint,id:train.id,line:train.line,cruise:this.trainCruise(train),active:!train.parked&&!train.retiring,velocity:stationary?0:train.velocity??0};
  }
  placement(line,from,to,fraction,except=null){
    const path=this.geo.lines.get(line)?.get(edgeKey(from,to)),route=this.route(line);
    if(!path||!route||!this.lineHasRoom(line,except))return null;
    const train={line,from,to,dir:direction(route,from,to),cars:except?.cars??0,history:[]};
    this.primeTrail(train);
    const limit=this.reversesNext(train)?path.length-Math.min(path.length*.34,29):path.length;
    const base=clamp(path.length*fraction,0,limit);
    const others=this.s.trains.filter(t=>t!==except&&t.line===line).map(t=>this.interval(t)).filter(Boolean);
    const offsets=[0];
    for(let d=15;d<=path.length+15;d+=15)offsets.push(d,-d);
    for(const shift of offsets){
      const pos=clamp(base+shift,0,limit);
      const candidate=this.interval(train,pos);
      if(!candidate)continue;
      if(others.every(other=>intervalGap(candidate,other)>=45))return pos/path.length;
    }
    return null;
  }
  serviceGap(line){
    const axis=this.axis(line);
    if(!axis)return null;
    const fronts=this.s.trains.filter(t=>t.line===line).map(t=>this.interval(t)?.front)
      .filter(Number.isFinite).sort((a,b)=>a-b);
    const endpoints=[0,...fronts,axis.length];
    let best={length:0,at:0};
    for(let i=1;i<endpoints.length;i++){
      const size=endpoints[i]-endpoints[i-1];
      if(size>best.length)best={length:size,at:endpoints[i-1]+size/2};
    }
    if(axis.loop&&fronts.length>1){
      const wrap=axis.length-fronts.at(-1)+fronts[0];
      if(wrap>best.length)best={length:wrap,at:(fronts.at(-1)+wrap/2)%axis.length};
    }
    for(const [key,segment] of axis.segments){
      if(segment.dir!==1||best.at<segment.start||best.at>segment.start+segment.length)continue;
      return atDistance(this.geo.lines.get(line).get(key),best.at-segment.start);
    }
    return null;
  }
  previewTrain(hit,cars=0,visualZoom=null){
    const route=this.route(hit.line),path=this.geo.lines.get(hit.line)?.get(edgeKey(hit.from,hit.to));
    if(!route||!path)return [];
    const train={line:hit.line,from:hit.from,to:hit.to,dir:direction(route,hit.from,hit.to),
      cars,distance:hit.fraction*path.length,history:[]};
    this.primeTrail(train);
    const turn=this.reversesNext(train),next=this.pathAfter(train);
    return visualZoom==null?Array.from({length:cars+1},(_,i)=>vehiclePose(train,path,train.distance,i,turn,next)):
      visualFormation(train,path,train.distance,turn,next,visualZoom,true);
  }
  canAttach(train){
    if(!train||train.pending||train.retiring)return false;
    const pending=this.s.trains.filter(t=>t.carMove?.target===train.id).length;
    const route=this.route(train.line),paths=this.geo.lines.get(train.line);
    const length=route?edges(route).reduce((sum,[a,b])=>sum+paths.get(edgeKey(a,b)).length,0):0;
    return train.cars+pending<3&&length>=(train.cars+pending+2)*24;
  }
  coachAt(train,index){
    if(index===0)return null;
    const physical=physicalVehicleIndex(train,index);
    // When the far end leads, its coach token now identifies the former
    // locomotive at the tail. The train ID still identifies the whole consist.
    return train.coaches[physical===0?train.cars-1:physical-1];
  }
  coachBody(train,coach){
    const index=train.coaches.indexOf(coach);
    return index<0?-1:train.reversed&&index===train.cars-1?0:index+1;
  }
  coachReleaseSeat(train,seat,coach){
    const physical=this.coachBody(train,coach);
    if(physical<0)return false;
    const {seats,carSeats}=this.city;
    if(physical===0)return seat<seats||seat>=seats*2&&seat<seats+carSeats;
    return Math.floor((seat-seats)/carSeats)===physical-1;
  }
  attachCoach(train,coach){
    if(train.reversed){
      const {seats,carSeats}=this.city;
      // Preserve the old physical first vehicle and its seats as the new
      // second body; existing passengers retain their physical positions.
      if(seats<=carSeats){
        for(const rider of train.people)rider.seat+=rider.seat<seats?seats:carSeats;
        if(train.cars)train.coaches.unshift(train.coaches.pop());
        train.coaches.push(coach);
      }else{
        // Modified balance can make the original block larger than a coach.
        // Keep its seat layout and retain the established attach behavior.
        train.coaches.push(coach);
      }
    }else train.coaches.push(coach);
    train.cars=train.coaches.length;
  }
  capacity(train){return this.city.seats+train.cars*this.city.carSeats;}
  moveCoach(train,coach,target){
    if(this.s.mode==='Extreme'||!train?.coaches.includes(coach)||train.carMove||train.pending||train===target)return false;
    if(target&&!this.canAttach(target))return false;
    train.carMove={coach,target:target?.id??null};
    train.stopPlan=null;
    return true;
  }
  finishCoach(train){
    const {coach,target}=train.carMove;
    train.carMove=null;
    const index=train.coaches.indexOf(coach);
    const physical=this.coachBody(train,coach);
    train.coaches.splice(index,1);
    train.cars=train.coaches.length;
    const {seats,carSeats}=this.city;
    if(physical===0){
      // The next physical car takes over seat block zero. Keep riders in
      // their own vehicle; any seats that won't fit were emptied first.
      for(const rider of train.people)rider.seat-=rider.seat<seats+carSeats?seats:carSeats;
    }else{
      const from=seats+(physical-1)*carSeats;
      for(const rider of train.people)if(rider.seat>=from+carSeats)rider.seat-=carSeats;
    }
    const recipient=this.s.trains.find(t=>t.id===target);
    if(this.canAttach(recipient)){
      this.attachCoach(recipient,coach);
    }else this.s.stock.car++;
    this.events.push({type:'placement',line:recipient?.line??train.line});
  }
  reverseTrain(train){
    if(!train||train.retiring||train.pending||train.exchange)return false;
    train.reverseRequest=true;
    if(this.s.paused||train.velocity<1)this.turnTrain(train);
    return true;
  }
  turnTrain(train){
    const path=this.trainPath(train),route=this.route(train.line),paths=this.geo.lines.get(train.line);
    if(!path||!route)return false;
    const rear=vehiclePose(train,path,train.distance,train.cars,this.reversesNext(train));
    const options=[[train.to,train.from]];
    let at=train.from;
    for(let i=0;i<train.history.length;i++){
      const index=route.ids.indexOf(at)-train.dir;
      if(!route.loop&&(index<0||index>=route.ids.length))break;
      const before=route.ids[(index+route.ids.length)%route.ids.length];
      options.push([at,before]);at=before;
    }
    let best;
    for(const [from,to] of options){
      const next=paths.get(edgeKey(from,to));
      if(!next)continue;
      const pick=projectPath(rear,next);
      if(!best||pick.gap<best.gap)best={...pick,from,to,path:next};
    }
    if(!best||best.gap>9)return false;
    train.from=best.from;train.to=best.to;train.dir=direction(route,best.from,best.to);
    train.reversed=!train.reversed;train.velocity=0;train.stopPlan=null;train.reverseRequest=false;
    train.exchange=null;train.dwell=0;
    this.primeTrail(train);
    train.incomingSpacing=rear.spacing;
    const offset=train.departedTerminal?Math.min(CAR_SPACING*train.cars,best.path.length-4):0;
    train.distance=train.prev=clamp((best.distance-offset)*best.path.length/(best.path.length-offset),0,best.path.length);
    this.dirty=true;
    return true;
  }
  moveTrain(train,hit){
    if(this.s.mode==='Extreme'||!train||!hit||train.pending||train.carMove)return false;
    let target=hit;
    if(!hit.storage){
      const fraction=this.placement(hit.line,hit.from,hit.to,hit.fraction,train);
      if(fraction===null)return false;
      target={line:hit.line,from:hit.from,to:hit.to,fraction,sameLine:hit.line===train.line};
    }
    train.pending=target;
    if(train.exchange&&!target.sameLine)train.exchange.rebuild=true;
    train.stopPlan=null;
    this.dirty=true;
    if(!this.s.paused)this.tryPendingTrain(train);
    this.events.push({type:'placement',line:target.line??train.line});
    return true;
  }
  cancelTrainMove(train){
    if(!train?.pending)return false;
    train.pending=null;
    if(train.exchange)train.exchange.rebuild=true;
    this.dirty=true;
    return true;
  }
  tryPendingTrain(train){
    const target=train.pending;
    if(!target||train.retiring)return false;
    if(train.exchange?.exit.length||train.exchange?.landingUntil>this.s.time)return false;
    if(target.sameLine||!train.people.length)return this.finishMove(train);
    if(!train.exchange&&(train.dwell>0||train.distance<.05)){
      const station=this.s.stations[train.from];
      if(station)this.startExchange(train,station,this.route(train.line)?[train.to,train.dir]:null);
    }
    return false;
  }
  finishMove(train){
    const target=train.pending;
    train.pending=null;
    if(!target)return false;
    if(target.storage){this.storeTrain(train);return true;}
    const path=this.geo.lines.get(target.line)?.get(edgeKey(target.from,target.to));
    if(!path)return false;
    const fraction=this.placement(target.line,target.from,target.to,target.fraction,train);
    if(fraction===null)return false;
    train.line=target.line;train.from=target.from;train.to=target.to;
    train.distance=train.prev=fraction*path.length;
    train.dir=direction(this.route(train.line),train.from,train.to);
    train.exchange=null;train.parked=null;train.recovery=[];train.dwell=.15;train.velocity=0;train.stopPlan=null;train.incomingSpacing=CAR_SPACING;
    this.primeTrail(train);this.dirty=true;
    return true;
  }
  storeTrain(train){
    if(!this.s.trains.includes(train))return;
    this.s.trains=this.s.trains.filter(other=>other!==train);
    const kind=train.kind==='express'?'express':this.standardFleet()+this.s.stock.loco<this.fleetLimit()?'loco':'car';
    this.s.stock[kind]++;this.s.stock.car+=train.cars;
    this.dirty=true;
  }
  metric(kind,route=null,wait=0){
    activity(this.s.service,this.s.time,this.dayLength/7,kind,{line:route?.uid,wait});
  }
  recordFinishedWait(seconds){
    if(!Number.isFinite(seconds)||seconds<0)return;
    const records=this.s.records;
    records.waitMeasured.count++;
    records.waitMeasured.seconds+=seconds;
  }
  recordIntermediate(rider,exchange){
    if(!rider.intermediate||!exchange?.through?.includes(rider.id))return;
    rider.intermediate.stops++;
    rider.intermediate.seconds+=Math.max(0,this.s.time-exchange.started);
  }
  statistics(){
    const wait=this.s.records.waitMeasured,stops=this.s.records.intermediateMeasured;
    return {...calendar(this.s.service,this.s.time,this.dayLength/7),overallWait:{
      average:wait.count?wait.seconds/wait.count:null,
      complete:wait.count===this.s.score+this.s.records.abandoned
    },intermediateStops:{
      average:stops?.count?stops.stops/stops.count:null,
      dwell:stops?.count?stops.seconds/stops.count:null,
      complete:(stops?.count??0)===this.s.score
    }};
  }
  ridershipStatistics(){
    return ridershipCalendar(this.s.service.ridership,this.s.time,this.dayLength);
  }
  lineStatistics(line){
    const route=this.route(line),stats=this.statistics();
    if(!route)return null;
    const entry=stats.current.lines[route.uid]??{};
    const trains=this.s.trains.filter(t=>t.line===line&&!t.retiring);
    const capacity=trains.reduce((sum,t)=>sum+this.capacity(t),0);
    const sample=this.s.service.lineSamples[route.uid];
    return {entry,trains:trains.length,capacity,stops:route.ids.length,occupancy:sample?.occupancy??0,
      cycle:sample?.runs?sample.duration/sample.runs:null};
  }
  departures(route,trains,paths,byKind=false){
    const schedule=new Map();
    const add=(key,arrival)=>schedule.set(key,Math.min(schedule.get(key)??Infinity,arrival));
    for(const train of trains){
      const onTrack=paths.get(edgeKey(train.from,train.to));
      if(!onTrack)continue;
      let at=train.to,dir=train.dir;
      const node=(stop,direction)=>onLine(route.id,stop,direction,byKind?serviceKind(train):'loco');
      const fullness=train.people.length/Math.max(1,this.capacity(train));
      const stopDelay=train.exchange?Math.max(.15,train.exchange.ready-this.s.time)+.32:train.dwell;
      if(stopDelay>0)add(node(train.from,dir),stopDelay+Math.max(0,fullness-.6)*6);
      const remaining=Math.max(0,onTrack.length-train.distance);
      let eta=stopDelay+(train.kind==='express'?this.legTravelTime(onTrack,train,remaining):remaining/(this.city.speed*.9));
      if(train.kind==='express'){
        for(const leader of trains){
          if(leader===train||leader.kind==='express'||leader.from!==train.from||leader.to!==train.to||
             leader.distance<=train.distance)continue;
          // They share the same rail; a high-speed unit cannot pass a
          // slower train ahead of it on this approach.
          const ahead=Math.max(0,onTrack.length-leader.distance)/(this.city.speed*.9);
          eta=Math.max(eta,ahead+(leader.dwell??0)+.7);
        }
      }
      for(let leg=0;leg<route.ids.length*2&&eta<90;leg++){
        const [to,nextDir]=nextStop(route,at,dir);
        const key=node(at,nextDir);
        const bendDelay=this.stationBendDelay(route,paths,at,dir,train);
        eta+=bendDelay;
        add(key,eta+Math.max(0,fullness-.55-leg*.1)*7);
        const path=paths.get(edgeKey(at,to));
        eta+=(train.kind==='express'?this.legTravelTime(path,train):path.length/(this.city.speed*.90))+this.city.dwell*.75;
        at=to;dir=nextDir;
      }
    }
    return schedule;
  }
  serviceTravelTime(route,paths,from,to,dir,train){
    const path=paths.get(edgeKey(from,to));
    const dwell=this.city.dwell,bend=this.stationBendDelay(route,paths,from,dir,train);
    return this.legTravelTime(path,train)+dwell+bend;
  }
  graph(){
    if(!this.dirty)return;
    this.dirty=false;
    this.nextByShape=[];
    const rev=new Map();
    const edge=(u,v,c)=>{
      if(!rev.has(v))rev.set(v,[]);
      rev.get(v).push([u,c]);
    };
    for(const r of this.s.routes){
      const trains=this.s.trains.filter(t=>t.line===r.id&&(!t.pending||t.pending.sameLine)&&
        (!t.retiring||this.geo.lines.get(r.id)?.has(edgeKey(t.from,t.to))));
      if(!trains.length)continue;
      const paths=this.geo.lines.get(r.id);
      const standard=trains.filter(t=>serviceKind(t)==='loco').length;
      const mixed=standard>0&&standard<trains.length;
      const schedule=this.departures(r,trains,paths,true);
      for(const [kind,count] of [['loco',standard],['express',trains.length-standard]]){
        if(!count)continue;
        const train={kind};
        const loopTime=edges(r).reduce((sum,[a,b])=>sum+this.legTravelTime(paths.get(edgeKey(a,b)),train),0)+
          r.ids.reduce((sum,id)=>sum+this.stationBendDelay(r,paths,id,1,train),0);
        const interval=loopTime/count*(r.loop?.55:.85);
        const wait=clamp(interval,1.4,16);
        for(const id of r.ids)for(const dir of [-1,1]){
          const [to,nextDir]=nextStop(r,id,dir),node=onLine(r.id,id,dir,kind);
          const crowded=this.s.stations[id].queue.length>=this.crowdLimit(this.s.stations[id])?.7:0;
          const estimated=schedule.get(onLine(r.id,id,nextDir,kind));
          // Never substitute 'the next train' for 'the next express'.
          // In mixed service trust the actual predicted arrival for each kind.
          // An unobserved (far away) departure must not win on an average.
          const directionWait=mixed?(estimated??Math.max(90,interval)):
            estimated===undefined?wait*1.35:mix(wait,Math.min(estimated,wait*2.15),.62);
          edge(id,node,directionWait+crowded);
          edge(node,id,this.s.stations[id].hub?.85:1.55);
          edge(node,onLine(r.id,to,nextDir,kind),this.serviceTravelTime(r,paths,id,to,dir,train));
        }
      }
    }
    this.cost=SHAPES.map((_,shape)=>{
      const best=new Map(),heap=new Heap(),next=new Map();
      for(const p of this.s.stations)if(p.shape===shape){best.set(p.id,0);heap.push([0,p.id]);}
      while(heap.items.length){
        const [d,node]=heap.pop();
        if(best.get(node)!==d)continue;
        for(const [from,c] of rev.get(node)??[]){
          if(d+c>=(best.get(from)??Infinity))continue;
          best.set(from,d+c);next.set(from,node);heap.push([d+c,from]);
        }
      }
      this.nextByShape[shape]=next;
      return best;
    });
  }
  ride(t,p,station){
    const paths=this.geo.lines.get(t.line),path=paths?.get(edgeKey(station.id,t.to));
    if(!path)return Infinity;
    const best=this.cost[p.shape];
    const next=this.s.stations[t.to];
    const transfer=next.shape===p.shape?0:next.hub?.85:1.55;
    const tail=Math.min((best.get(t.to)??Infinity)+transfer,best.get(trainNode(t,t.to,t.dir))??Infinity);
    return this.serviceTravelTime(this.route(t.line),paths,station.id,t.to,t.dir,t)+tail;
  }
  stationTurn(incoming,outgoing){
    if(!incoming||!outgoing||(incoming.from!=null&&incoming.from===outgoing.to))return 0;
    // Look past the rounded join to find the actual track headings.
    const a=incoming.approach??atDistance(incoming,incoming.length-Math.min(32,incoming.length*.36)).angle;
    const b=outgoing.departure??atDistance(outgoing,Math.min(32,outgoing.length*.36)).angle;
    return angleBetween(a,b);
  }
  stationBendDelay(route,paths,stop,dir,train={kind:'loco'}){
    if(!route||!paths)return 0;
    const i=routeTopology(route).index.get(stop);
    if(i===undefined||!route.loop&&(i===0||i===route.ids.length-1))return 0;
    const count=route.ids.length,prev=route.ids[(i-dir+count)%count],next=route.ids[(i+dir+count)%count];
    if(!isQuarterTurn(this.stationTurn(paths.get(edgeKey(prev,stop)),paths.get(edgeKey(stop,next)))))return 0;
    const express=train.kind==='express';
    return quarterTurnDelay(this.trainCruise(train),express?EXPRESS_ACCEL:100,express?EXPRESS_BRAKE:64);
  }
  returnsToStation(train,rider,station){
    const next=this.nextByShape[rider.shape];
    let node=trainNode(train,train.to,train.dir);
    while(next?.has(node)){
      if(node===station.id||typeof node==='string'&&node.split('/')[1]===String(station.id))return true;
      node=next.get(node);
    }
    return node===station.id;
  }
  eligible(train,p,station){
    if(p.shape===station.shape||p.alightedTrain===train.id&&this.s.time-p.waitSince<2)return false;
    const direct=this.ride(train,p,station);
    const optimum=this.cost[p.shape].get(station.id)??Infinity;
    const margin=clamp(optimum*.13,1.3,4);
    return Number.isFinite(direct)&&direct<=optimum+margin&&!this.returnsToStation(train,p,station);
  }
  wantsOff(train,p,station,future){
    if(p.shape===station.shape||train.pending&&!train.pending.sameLine||!future)return true;
    if(train.carMove&&this.coachReleaseSeat(train,p.seat,train.carMove.coach))return true;
    const continuing={...train,to:future[0],dir:future[1]};
    const direct=this.ride(continuing,p,station);
    const choice=this.cost[p.shape].get(station.id)??Infinity;
    const choiceNode=this.nextByShape[p.shape]?.get(station.id);
    const newService=choiceNode!==trainNode(train,station.id,future[1]);
    return !Number.isFinite(direct)||Number.isFinite(choice)&&newService&&
      (this.returnsToStation(continuing,p,station)||choice+Math.max(3.4,direct*.15)<direct);
  }
  needsStop(train){
    const station=this.s.stations[train.to];
    const route=this.route(train.line),future=route&&nextStop(route,train.to,train.dir);
    if(train.retiring||train.pending||train.carMove||!future||future[0]===train.from)return true;
    if(train.people.some(p=>this.wantsOff(train,p,station,future)))return true;
    if(train.people.length>=this.capacity(train))return false;
    const onward={...train,to:future[0],dir:future[1]};
    return station.queue.some(p=>this.eligible(onward,p,station));
  }
  board(train,station,allowed=null,animated=false,position=0){
    if(train.pending||train.retiring)return 0;
    const capacity=this.capacity(train);
    const occupied=new Set(train.people.map(p=>p.seat));
    const congested=station.queue.length>=this.crowdLimit(station);
    const boarding=new Set();
    const eligible=station.queue.map((p,index)=>({p,index})).filter(({p})=>
      (!allowed||allowed.includes(p.id))&&this.eligible(train,p,station));
    eligible.sort((a,b)=>a.p.waitSince-b.p.waitSince||a.p.id-b.p.id);
    for(const {p,index} of eligible){
      if(occupied.size>=capacity)break;
      let seat=0;
      while(occupied.has(seat))seat++;
      p.seat=seat;occupied.add(seat);
      p.waited+=this.s.time-p.waitSince;
      train.people.push(p);boarding.add(p.id);
      if(animated){
        const flight=this.flight('board',station,train,p,index,position);
        train.exchange.landingUntil=Math.max(train.exchange.landingUntil,flight.end);
      }else this.events.push({type:'board',station:station.id,train:train.id,line:train.line,shape:p.shape,queueIndex:index,seat,passenger:p.id,settled:true});
      this.metric('boarded',this.route(train.line));
    }
    if(boarding.size)station.queue=station.queue.filter(p=>!boarding.has(p.id));
    if(congested!==(station.queue.length>=this.crowdLimit(station)))this.dirty=true;
    this.s.records.carried+=boarding.size;
    recordBoarding(this.s.service.ridership,this.s.time,this.dayLength,train.line,boarding.size);
    return boarding.size;
  }
  flight(type,station,train,p,index,position){
    const duration=.13+((p.id*31)%99)/1000;
    const record={type,station:station.id,train:train.id,line:train.line,shape:p.shape,seat:p.seat,
      queueIndex:index,passenger:p.id,position,start:this.s.time,end:this.s.time+duration,sounded:false};
    this.s.visualFlow.push(record);
    return record;
  }
  startExchange(train,station,future,arriving=false){
    if(train.exchange&&!train.exchange.rebuild)return;
    const previous=train.exchange;
    const exits=train.people.filter(p=>this.wantsOff(train,p,station,future)).map(p=>p.id);
    train.exchange={station:station.id,future,exit:exits,flights:previous?.flights??[],seq:0,
      stage:'exit',ready:this.s.time+.11,landingUntil:previous?.landingUntil??0,
      started:previous?.started??this.s.time,handled:previous?.handled??0,
      through:previous?.through??(arriving?train.people.map(p=>p.id):[]),
      allowed:station.queue.map(p=>p.id)};
    train.dwell=.12;
  }
  finishExchange(train,exchange){
    for(const rider of train.people)this.recordIntermediate(rider,exchange);
    train.exchange=null;
  }
  disembark(train,station,flow){
    const at=train.people.findIndex(p=>p.id===flow.passenger);
    if(at<0)return;
    const [p]=train.people.splice(at,1);
    if(flow.type==='deliver'){
      this.s.score++;this.recordFinishedWait(p.waited);
      if(p.intermediate){
        const measured=this.s.records.intermediateMeasured??={count:0,stops:0,seconds:0};
        measured.count++;
        measured.stops+=p.intermediate.stops;
        measured.seconds+=p.intermediate.seconds;
      }
      this.metric('delivered',this.route(train.line),p.waited);
    }else{
      this.recordIntermediate(p,train.exchange);
      p.waitSince=this.s.time;p.transferred=true;p.alightedTrain=train.id;station.queue.push(p);
      this.s.records.transfers++;this.metric('transfers',this.route(train.line));
    }
  }
  exchangeTick(train){
    const exchange=train.exchange,now=this.s.time;
    const station=this.s.stations[exchange.station];
    for(const flow of exchange.flights){
      if(flow.end<=now)this.disembark(train,station,flow);
    }
    exchange.flights=exchange.flights.filter(flow=>flow.end>now);
    if(exchange.rebuild&&!exchange.flights.length){this.startExchange(train,station,exchange.future);return;}
    if(exchange.stage==='exit'&&exchange.ready<=now){
      const id=exchange.exit.shift();
      const p=train.people.find(rider=>rider.id===id);
      if(p){
        const type=p.shape===station.shape?'deliver':'transfer';
        const index=station.queue.length+exchange.flights.filter(f=>f.type==='transfer').length;
        exchange.flights.push(this.flight(type,station,train,p,index,exchange.seq++));
        exchange.handled=(exchange.handled??0)+1;
        exchange.ready=now+.10+(p.id*17%66)/1000;
      }else if(!exchange.exit.length&&!exchange.flights.length){
        exchange.stage='board';
        const slot=60/this.city.bpm/8;
        exchange.ready=Math.max(now+.085,Math.ceil((now+.07)/slot)*slot);
        // Alighting does not consume the boarding window.
        exchange.deadline=exchange.ready+Math.max(this.rules.boardingWindow,2.4);
      }
    }
    if(exchange.stage==='board'&&exchange.ready<=now){
      if(train.carMove)this.finishCoach(train);
      if(train.pending||!exchange.future){
        this.finishExchange(train,exchange);
        if(train.pending&&this.finishMove(train))return;
        if(!exchange.future){
          if(train.parked){this.resumeParked(train);return;}
          if(!this.route(train.line)){this.storeTrain(train);return;}
          train.dwell=0;return;
        }
        train.dwell=.16;return;
      }
      const lineRoute=this.route(train.line);
      if(lineRoute?.ids[0]===station.id&&(train.dir===1||!lineRoute.loop)){
        const sample=this.s.service.lineSamples[lineRoute.uid]??={occupancy:0,duration:0,runs:0};
        if(train.cycle?.uid===lineRoute.uid&&now-train.cycle.time>1){
          sample.duration+=now-train.cycle.time;sample.runs++;
        }
        train.cycle={uid:lineRoute.uid,time:now};
      }
      if(now<exchange.deadline){
        const eligible=station.queue.filter(p=>exchange.allowed.includes(p.id)&&this.eligible(train,p,station))
          .sort((a,b)=>a.waitSince-b.waitSince||a.id-b.id);
        const rider=eligible[0];
        if(rider&&this.board(train,station,[rider.id],true,exchange.seq)){
          exchange.seq++;
          exchange.handled=(exchange.handled??0)+1;
          exchange.ready=now+.11+(rider.id*19%85)/1000;
          return;
        }
      }
      exchange.stage='leave';
      const minimum=(exchange.started??now)+this.city.dwell+(exchange.handled??0)*.20;
      exchange.ready=Math.max(now+.13,exchange.landingUntil+.13,minimum);
    }
    if(exchange.stage==='leave'&&exchange.ready<=now){
      this.finishExchange(train,exchange);train.dwell=0;
    }
  }
  arrive(t,path){
    const station=this.s.stations[t.to],route=this.route(t.line),previous=t.from;
    const stopping=t.stopPlan!==false,speed=t.velocity;
    if(route&&!route.ids.includes(station.id)&&this.startRecovery(t,path))return;
    t.stopPlan=null;
    t.incomingSpacing=vehiclePose(t,path,path.length,0,this.reversesNext(t)).spacing;
    if(t.retiring){this.dirty=true;t.retiringPermit=false;}
    t.history.unshift(path);t.history=t.history.slice(0,7);t.retiring=null;
    const future=route&&nextStop(route,station.id,t.dir);
    if(future)t.recovery=[];
    t.from=station.id;t.to=future?.[0]??station.id;t.dir=future?.[1]??t.dir;
    t.departedTerminal=t.to===previous;
    if(t.departedTerminal){
      t.incomingSpacing=CAR_SPACING;t.reversed=!t.reversed;t.history=[];
    }
    t.parked=future?null:path;
    if(!future)t.history.shift();
    t.distance=future?0:path.length;t.prev=t.distance;t.velocity=stopping?0:speed;
    if(!stopping&&future){
      t.passStops=(t.passStops??0)+1;
      return;
    }
    this.startExchange(t,station,future,true);
    this.events.push({type:'arrival',station:station.id,line:t.line});
  }
  primeTrail(train){
    const route=this.route(train.line);
    const paths=this.geo.lines.get(train.line);
    let at=train.from, remaining=CAR_SPACING*3+12;
    train.history=[];
    train.departedTerminal=false;
    for(let i=0;i<route.ids.length&&remaining>0;i++){
      const index=route.ids.indexOf(at)-train.dir;
      if(!route.loop&&(index<0||index>=route.ids.length)){
        train.departedTerminal=at===train.from;
        return;
      }
      const from=route.ids[(index+route.ids.length)%route.ids.length];
      const path=paths.get(edgeKey(from,at));
      train.history.push(path);
      remaining-=path.length;at=from;
    }
  }
  pathAfter(train){
    const route=this.route(train.line);
    if(!route||train.pending)return null;
    const stop=nextStop(route,train.to,train.dir);
    if(!stop||stop[0]===train.from)return null;
    return this.geo.lines.get(train.line)?.get(edgeKey(train.to,stop[0]));
  }
  reversesNext(train){
    const r=this.route(train.line);
    return !!r&&!r.loop&&nextStop(r,train.to,train.dir)?.[0]===train.from;
  }
  trainPath(t){return t.retiring??t.parked??this.geo.lines.get(t.line)?.get(edgeKey(t.from,t.to));}
  tick(dt=STEP){
    const s=this.s;
    if(s.paused||s.failed!==null||s.reward)return;
    s.time+=dt;
    if(s.mode!=='Creative'&&s.time>=s.spawnAt){
      // Check route membership (not passenger count or whether a train is
      // temporarily serving the line). Blocked growth never queues a burst.
      if(s.stations.length-this.geo.memberships.size>=2)s.spawnAt=s.time+3;
      else{this.spawn();s.spawnAt=s.time+this.spawnDelay();}
    }
    if(this.lastService===undefined||s.time-this.lastService>=2){this.dirty=true;this.lastService=s.time;}
    // Integrate rates as the clock advances; don't freeze the peak hour
    // into the next interval. Refresh the market once per simulation second.
    if(!this.demandMarket||Math.floor(s.time)!==this.demandMarket.second||
      s.stations.length!==this.demandMarket.stops.length){
      if(this.densityStops!==s.stations||this.density?.length!==s.stations.length){
        this.densityStops=s.stations;this.density=neighborhoodDensity(s.stations);
      }
      const stops=s.stations.map((p,i)=>stationMarket(p,Math.floor(s.time),this.city.spread,this.dayLength,this.density[i]));
      this.demandMarket={stops,second:Math.floor(s.time),weight:stops.reduce((sum,p)=>sum+p.origin,0)};
    }
    const market=this.demandMarket;
    const relief=s.time<s.reliefUntil?.79:1;
    const demandElapsed=dt*DEMAND_TUNING*ridershipAt(s.time,this.dayLength)*this.city.demand*this.rules.demand*relief*
      3*networkDemand(s.stations.length)/(market.weight||1);
    for(const [i,p] of s.stations.entries()){
      const limit=this.crowdLimit(p),wasCrowded=p.queue.length>=limit;
      this.expireWaiting(p);
      p.demand-=demandElapsed*market.stops[i].origin/p.activity;
      if(p.demand<=0){
        const shape=this.destination(p,market.stops);
        if(shape!==undefined&&p.queue.length<200)this.addPassenger(p,shape);
        p.demand+=this.demandWait(p);
      }
      const crowded=p.queue.length>=limit;
      if(crowded!==wasCrowded)this.dirty=true;
    }
    this.graph();
    const lineTrains=new Map();
    for(const t of s.trains){
      if(!Number.isFinite(t.distance)||!Number.isFinite(t.velocity))this.repairTrainMotion(t);
      if(!lineTrains.has(t.line))lineTrains.set(t.line,[]);
      lineTrains.get(t.line).push(t);
    }
    const separation=new Map();
    for(const trains of lineTrains.values()){
      if(trains.length<2)continue;
      const fleet=trains.map(t=>this.interval(t,t.distance,true)).filter(Boolean);
      for(const item of fleet)separation.set(item.id,following(item,fleet,item.cruise,dt));
    }
    const pace=this.headwayPace??=new WeakMap();
    const paceEase=1-Math.exp(-dt/1.05);
    for(const t of s.trains){
      if(t.pending&&this.tryPendingTrain(t))continue;
      const path=this.trainPath(t);
      t.prev=t.distance;
      if(t.exchange){this.exchangeTick(t);continue;}
      if(t.parked){this.resumeParked(t);continue;}
      if(t.dwell>0){t.dwell=Math.max(0,t.dwell-dt);continue;}
      if(!path)continue;
      const remaining=path.length-t.distance;
      const express=t.kind==='express',cruise=this.trainCruise(t);
      const accel=express?EXPRESS_ACCEL:100,brake=express?EXPRESS_BRAKE:130;
      if(t.reverseRequest){
        t.velocity=Math.max(0,t.velocity-(express?EXPRESS_BRAKE:155)*dt);
        if(t.velocity===0){
          if(this.turnTrain(t))continue;
          t.reverseRequest=false;
        }
      }else{
        const brakingDistance=t.velocity*t.velocity/(2*brake)+(express?Math.max(12,t.velocity*dt*2):2);
        if(t.stopPlan==null&&remaining<=brakingDistance){
          t.stopPlan=this.needsStop(t);
        }
        let speed=t.stopPlan?Math.max(6,Math.sqrt(Math.max(0,remaining)*2*brake)):cruise;
        const turnBrake=express?EXPRESS_BRAKE:undefined;
        if(!t.stopPlan&&remaining<(express?cruise*cruise/EXPRESS_BRAKE+18:90)&&
            isQuarterTurn(this.stationTurn(path,this.pathAfter(t)))){
          speed=Math.min(speed,stationCornerLimit(cruise,remaining,turnBrake));
        }
        if(!t.stopPlan&&t.distance<18&&isQuarterTurn(this.stationTurn(t.history[0],path))){
          speed=Math.min(speed,stationCornerLimit(cruise,0,turnBrake));
        }
        t.velocity=Math.min(cruise,t.velocity+accel*dt,speed,
          express?expressCurveLimit(path,t.distance,this.city.speed):curveSpeedLimit(path,t.distance,cruise));
      }
      const follow=separation.get(t.id);
      // Smooth the service-speed correction separately; changes such as
      // the leader reversing should not cause a sudden throttle jump.
      const lastPace=pace.get(t)??cruise;
      const speedTarget=Number.isFinite(follow?.pace)?follow.pace:cruise;
      const nextPace=mix(lastPace,speedTarget,paceEase);
      pace.set(t,nextPace);
      t.velocity=Math.min(t.velocity,Math.max(nextPace,t.velocity-accel*dt));
      if(Number.isFinite(follow?.safe))t.velocity=Math.min(t.velocity,Math.max(follow.safe,t.velocity-(express?EXPRESS_BRAKE:155)*dt));
      if(!Number.isFinite(t.velocity))t.velocity=0;
      const movement=Math.min(t.velocity*dt,Number.isFinite(follow?.space)?follow.space:Infinity);
      if(movement<t.velocity*dt)t.velocity=movement/dt;
      let travelled=Math.min(movement,Math.max(0,remaining));
      const riders=t.people.length;
      t.distance+=movement;
      if(t.distance>=path.length){
        const excess=t.distance-path.length, passing=t.stopPlan===false;
        this.arrive(t,path);
        if(passing&&excess>0){t.distance=excess;travelled+=excess;}
      }
      recordRiderMovement(s.service.ridership,s.time-dt,s.time,this.dayLength,riders,travelled);
    }
    for(const flow of s.visualFlow){
      if(!flow.sounded&&flow.end<=s.time){
        flow.sounded=true;this.events.push({...flow,settled:true});
      }
    }
    s.visualFlow=s.visualFlow.filter(f=>f.end>s.time-.04);
    while(s.service.rolling.length&&s.time-s.service.rolling[0]>this.dayLength*2/7)s.service.rolling.shift();
    const week=serviceDay(s.time,this.dayLength);
    if(week>(s.service.lastWeek??0)){
      recordWeek(s.service,week-1);s.service.lastWeek=week;
      trimRidership(s.service.ridership,week);
    }
    if(Math.floor(s.time)!==Math.floor(s.time-dt)){
      for(const route of s.routes){
        const sample=s.service.lineSamples[route.uid]??={occupancy:0,duration:0,runs:0};
        const trains=s.trains.filter(t=>t.line===route.id);
        const capacity=trains.reduce((sum,t)=>sum+this.capacity(t),0);
        const load=capacity?trains.reduce((sum,t)=>sum+t.people.length,0)/capacity:0;
        sample.occupancy=mix(sample.occupancy,load,.09);
      }
    }
    const lossDecay=Math.exp(-dt/this.rules.lateWaitDecay);
    for(const p of s.stations){
      p.recentLoss*=lossDecay;
      const pressure=(p.queue.length+p.recentLoss*this.rules.lateWaitWeight)/this.crowdLimit(p);
      const rate=pressure>=1?1+Math.min(.8,(pressure-1)*1.25):-mix(1.65,.32,clamp(pressure,0,1));
      p.crowd=clamp(p.crowd+dt*rate,0,this.city.limit);
      s.records.peak=Math.max(s.records.peak,p.queue.length);
      if(p.crowd>=this.city.limit&&(s.mode==='Standard'||s.mode==='Extreme'||s.mode==='Daily')){
        if(s.trains.some(t=>t.from===p.id&&t.exchange&&t.people.length<this.capacity(t)&&
          p.queue.some(rider=>this.eligible(t,rider,p))))continue;
        s.failed=p.id;this.events.push({type:'failure',station:p.id});return;
      }
    }
    if(s.mode!=='Creative'&&week>s.week){
      s.week++;
      s.grantKind=s.stock.loco+s.trains.length<this.fleetLimit()?'loco':'car';
      s.stock[s.grantKind]++;
      s.reliefUntil=s.time+21;this.dirty=true;
      s.spawnAt=Math.max(s.spawnAt,s.time+9);
      s.reward=this.dailyRewardOptions();this.events.push({type:'week'});
    }
  }
  reward(kind){
    if(!this.s.reward?.includes(kind)||kind==='express'&&!this.canOfferExpress())return false;
    this.s.stock[kind]+=kind==='cross'?2:1;
    this.s.reward=null;this.events.push({type:'confirm'});return true;
  }
}
