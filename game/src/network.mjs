import {lakeOutline} from './terrain.mjs';
import {openingLayout} from './opening.mjs';
import {routeAxis,formationInterval,following,intervalGap,serviceStats,activity,calendar,recordWeek} from './service.mjs';
import {DEMAND_TUNING,networkDemand,ridershipAt,stationMarket,tripDestination} from './commute.mjs';
import {CITY_DAY,SERVICE_BUCKET,serviceDay} from './daylight.mjs';

export const SHAPES=['circle','triangle','square','diamond','star','cross','pentagon','gem'];
export const MODES=['Standard','Extreme','Endless','Creative','Daily'];
export const DAY=SERVICE_BUCKET, STEP=1/60;
export const STATION_LIMIT=144;
export const RULES_VERSION=16;
export const BALANCE=Object.freeze({
  demand:1, patience:1, firstSpawn:31, seats:1, grace:1, speed:1,
  impatience:[[.10,50,100],[.65,100,180],[.95,180,300],[1,300,420]],
  lateWaitWeight:.6, lateWaitDecay:40, boardingWindow:2.6
});
const CAR_SPACING=34;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=(x,y)=>({x,y});
const band=(p,w)=>[...p.map(([x,y])=>[x,y-w/2]),...p.slice().reverse().map(([x,y])=>[x,y+w/2])];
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
  ['Bracken Ferry','A tidal river cuts through the old rail district.',[band([[-1400,280],[-490,155],[-210,105],[10,122],[260,35],[480,65],[1400,-225]],72)],0,1,84,0],
  ['Vellum','A dense core wraps around a narrow, looping river.',[band([[-1400,85],[-520,112],[-270,30],[-105,24],[90,147],[270,98],[520,150],[1400,40]],48)],4,1.17,92,0],
  ['Gull Sound','Three landmasses share two broad channels.',[band([[-1400,375],[-370,160],[-100,45],[116,-50],[1400,-420]],94),band([[-1400,-340],[-340,-175],[44,-185],[500,-320],[1400,-500]],85)],2,1.04,80,35],
  ['Brickmark','A broad floodplain separates the outer stations.',[band([[-1400,197],[-410,160],[-80,218],[180,195],[360,143],[1400,210]],74)],3,1.08,88,55],
  ['Skerry Reach','Island hops compete for a single starting crossing.',[band([[-1400,280],[-320,115],[50,110],[280,180],[1400,315]],91),band([[-1400,-310],[-280,-215],[94,-166],[330,-202],[1400,-350]],83)],1,1.02,75,75],
  ['Lantern Bay','The peninsula pushes growth along winding corridors.',[[[-1400,90],[-220,118],[-115,158],[90,103],[230,-2],[355,-136],[1400,-160],[1400,650],[-1400,650]]],5,1.24,97,90],
  ['Swiftbank','Fast trains carry fewer riders between short stops.',[band([[-1400,-50],[-420,-82],[-172,36],[42,103],[255,125],[1400,-22]],61)],6,1.24,100,105],
  ['Wattle Junction','Small trams dwell briefly and gain capacity from carriages.',[band([[-1400,30],[-430,167],[-110,151],[85,65],[330,118],[1400,212]],55)],3,1.12,86,120],
  ['Siltgate','One wide river bisects a long, narrow city.',[[[-116,-850],[-50,-420],[-83,-180],[-100,45],[-65,215],[-58,850],[48,850],[57,210],[10,65],[27,-160],[64,-410],[21,-850]]],2,1.12,77,140],
  ['Rainport','Distributed demand grows around several inlets.',[[[-1400,244],[-560,120],[-420,147],[-280,260],[-100,166],[50,206],[165,74],[300,116],[400,260],[1400,185],[1400,900],[-1400,900]],band([[-1400,-310],[-205,-225],[87,-201],[350,-240],[1400,-250]],55)],6,1.28,95,160]
];
export const CITIES=maps.map(([name,description,rawWater,palette,demand,bpm,unlock],id)=>({
  id,name,description,rawWater,water:naturalWater(rawWater,shoreRadius),palette,demand,bpm,unlock,root:[45,48,50,43,47,51,46,49,44,52][id],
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
}));
const newWater=CITIES.map(city=>{
  // The added lake must be genuinely separate from the existing banks.
  const lake=lakeOutline(city.id);
  return lake.every(([x,y])=>shoreClear(city,{x,y},21))
    ? [...city.water,naturalWater([lake],20)[0]] : city.water;
});
export function colors(city,light,safe){
  const palette=palettes[Number(light)+Number(safe)*2];
  return Array.from({length:7},(_,i)=>palette[(i+city.palette)%7]);
}
export function wet(city,x,y){
  return city.water.some(poly=>{
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [ax,ay]=poly[i],[bx,by]=poly[j];
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    }
    return inside;
  });
}
const waterCache=new WeakMap();
function waterSpans(city,path){
  if(waterCache.has(path))return waterCache.get(path);
  const pts=path.points,spans=[];
  let open=null;
  for(let n=1;n<pts.length;n++){
    const a=pts[n-1],b=pts[n],dx=b.x-a.x,dy=b.y-a.y, intervals=[0,1];
    for(const poly of city.water)for(let i=0;i<poly.length;i++){
      const [x,y]=poly[i],[ex,ey]=poly[(i+1)%poly.length],px=ex-x,py=ey-y,det=dx*py-dy*px;
      if(Math.abs(det)<1e-8)continue;
      const t=((x-a.x)*py-(y-a.y)*px)/det,u=((x-a.x)*dy-(y-a.y)*dx)/det;
      if(t>0&&t<1&&u>=0&&u<=1)intervals.push(t);
    }
    intervals.sort((x,y)=>x-y);
    for(let i=1;i<intervals.length;i++){
      if(intervals[i]-intervals[i-1]<1e-8)continue;
      const [from,to]=[intervals[i-1],intervals[i]], t=(from+to)/2;
      if(wet(city,a.x+dx*t,a.y+dy*t)){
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
export function shoreClear(city,p,margin=17){
  if(wet(city,p.x,p.y))return false;
  return city.water.every(poly=>poly.every(([x,y],i)=>{
    const [ex,ey]=poly[(i+1)%poly.length];
    return project(p,{x,y},{x:ex,y:ey}).gap>=margin;
  }));
}
// Distances for density follow each city's elongated footprint, while actual
// clearances are measured in world units so symbols stay independently tappable.
const cityRadius=(city,p)=>Math.hypot(p.x/1.17,p.y/(.83*city.spread));
const stationSpacing=(city,p)=>{
  const t=clamp((cityRadius(city,p)-150)/350,0,1);
  return mix(66,142,t*t*(3-2*t));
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
    const m=amount/(1+a.x*b.x+a.y*b.y);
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
  while(i<points.length-1&&lengths[i]<d)i++;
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
  const physical=i=>train?physicalVehicleIndex(train,i):i;
  return (ghost?locomotiveBody.length:(vehicleBody(physical(index-1)).length+vehicleBody(physical(index)).length)/2)*scale+bodyGap(zoom,scale);
}
function projectedHalfBody(body,angle,axis,scale){
  return (body.length*Math.abs(Math.cos(angle-axis))+body.height*Math.abs(Math.sin(angle-axis)))*scale/2;
}
export function visualFormation(train,path,logicalDistance,terminalApproach=false,nextPath=null,zoom=1,ghost=false){
  const d=clamp(logicalDistance,0,path.length),cars=train.cars;
  if(!cars)return [paintPose(train,path,nextPath,d)];
  const scale=vehicleBodyScale(zoom),gap=bodyGap(zoom,scale);
  const desired=Array.from({length:cars},(_,i)=>visualCouplerDistance(i+1,zoom,ghost,train));
  const span=desired.reduce((a,b)=>a+b,0), fit=Math.max(0,path.length-4);
  // Paint from the same terminal anchor at the reversal, but use the
  // visual footprint rather than the larger service-spacing footprint.
  const lead=train.departedTerminal&&path.length?mix(Math.min(span,fit),path.length,d/path.length):d;
  const phase=terminalApproach?clamp(1-(path.length-d)/Math.max(span+15,30),0,1):0;
  const approach=phase*phase*(3-2*phase);
  const squeeze=Math.min(train.departedTerminal?lead/span:1,span>fit?mix(1,fit/span,approach):1);
  const correction=clamp((squeeze-.82)/.18,0,1);
  const onward=terminalApproach?null:nextPath;
  const poses=[paintPose(train,path,onward,lead)];
  for(let i=1;i<=cars;i++){
    const ahead=poses[i-1],nominal=desired[i-1]*squeeze;
    // Curves change the two facing silhouettes. Find a bounded correction
    // along the actual track, not a cosmetic displacement off the rail.
    const spacingError=pose=>{
      const axis=heading(ahead,pose),before=vehicleBody(ghost?0:physicalVehicleIndex(train,i-1)),after=vehicleBody(ghost?0:physicalVehicleIndex(train,i));
      return dist(ahead,pose)-projectedHalfBody(before,ahead.angle,axis,scale)-
        projectedHalfBody(after,pose.angle,axis,scale)-gap;
    };
    let minimum=nominal*.74,maximum=nominal*1.35;
    if(train.departedTerminal)maximum=Math.min(maximum,Math.max(0,ahead.distance));
    const atOffset=offset=>paintPose(train,path,onward,ahead.distance-offset);
    let offset=Math.min(nominal,maximum),pose=atOffset(offset);
    // Find a local offset near the nominal spacing. Use the best bracket
    // around nominal, then blend continuously as a short leg compresses.
    const error=spacingError(pose);
    if(correction>0&&maximum>minimum&&Math.abs(error)>1e-6){
      if(error>0)maximum=offset;else minimum=offset;
      let low=spacingError(atOffset(minimum)),high=spacingError(atOffset(maximum));
      for(let j=0;j<8;j++){
        const mid=(minimum+maximum)/2,e=spacingError(atOffset(mid));
        if(e>0){maximum=mid;high=e;}else{minimum=mid;low=e;}
      }
      const root=low>=0?minimum:high<=0?maximum:mix(minimum,maximum,-low/(high-low));
      pose=atOffset(mix(offset,root,correction*correction*(3-2*correction)));
    }
    poses.push(pose);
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
export const edges=r=>r.ids.slice(1).map((id,i)=>[r.ids[i],id]).concat(r.loop?[[r.ids.at(-1),r.ids[0]]]:[]);
export const edgeKey=(a,b)=>a+':'+b;
function heading(a,b){return Math.atan2(b.y-a.y,b.x-a.x);}
const angleBetween=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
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
  return turn*.95+turn*turn*.28-compact;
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
      if(common.some(p=>dist(p,hit)<21)||hits.some(p=>dist(p,hit)<5))continue;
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
const laneGap=11.8;
function parallelPath(path,others){
  const omit=pair(path.from,path.to);
  const neighbors=others.filter(other=>pair(other.from,other.to)!==omit&&
    other.bounds[1]+13>=path.bounds[0]&&other.bounds[0]-13<=path.bounds[1]&&
    other.bounds[3]+13>=path.bounds[2]&&other.bounds[2]-13<=path.bounds[3]);
  if(!neighbors.length||path.length<30)return path;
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
  if(!projections.some(q=>q.occupied.some(n=>Math.abs(n)<9.2)))return path;
  const orientation=path.from<path.to?1:-1;
  // Select a single lane for the shared run, so a curved or partly coincident track never swaps sides.
  const options=[1,-1,2,-2,3,-3,4,-4].map(n=>n*orientation*laneGap);
  const active=projections.filter(q=>q.occupied.some(n=>Math.abs(n)<9.2));
  const cost=shift=>active.reduce((sum,q)=>sum+q.occupied.filter(n=>Math.abs(n-shift)<9.2).length,0);
  const lane=options.reduce((best,value)=>cost(value)<cost(best)?value:best,options[0]);
  const overlaps=marks.filter((_,i)=>projections[i].occupied.some(n=>Math.abs(n)<9.2));
  const points=marks.map((s,i)=>{
    const {p,sin,cos}=projections[i];
    const nearby=Math.min(...overlaps.map(distance=>Math.abs(distance-s)));
    const weight=clamp(1-nearby/31,0,1)*clamp(Math.min(s,path.length-s)/15,0,1);
    const smoothed=weight*weight*(3-2*weight)*lane;
    return point(p.x-sin*smoothed,p.y+cos*smoothed);
  });
  return {...measuredPath(points),from:path.from,to:path.to};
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
    cost+=turn*turn*1.5+Math.max(0,32-stub)*turn*.34;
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
function buildTrack(plan,legs,loop,smooth){
  const joins=plan.map((option,i)=>{
    if(!loop&&i===plan.length-1)return null;
    const next=plan[(i+1)%plan.length];
    if(smooth)return junction(option.pts,next.pts);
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
    const {pts}=plan[i],entry=joins[(i+joins.length-1)%joins.length],exit=joins[i];
    const core=pts.slice();
    if(entry)core[0]=entry.in.at(-1);
    if(exit)core[core.length-1]=exit.out[0];
    const path={...measuredPath([...(entry?.in.slice(0,-1)??[]),...pathOf(cleanTrack(core),smooth).points,...(exit?.out.slice(1)??[])]),from,to};
    path.bounds=pathBounds(path);
    return path;
  });
}
function uncrossTrack(initial,candidates,legs,loop,smooth,rendered,stations,city,preferDry){
  const seen=new Set();
  function evaluate(plan){
    const key=plan.map(o=>o.index).join();
    if(seen.has(key))return null;
    seen.add(key);
    const paths=buildTrack(plan,legs,loop,smooth);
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
  const compare=(a,b)=>a.conflict.count-b.conflict.count||a.wetCount-b.wetCount||a.cost-b.cost;
  let best=evaluate(initial),front=[best];
  if(!best.conflict.count&&!best.crossings&&!best.wetCount)return best;
  // Preview runs during a drag. Bound the work on a long, tangled route.
  const searchBudget=108;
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
export function geometry(city,stations,routes,style='smooth',previous=null,preferDry=new Set()){
  const groups=new Map(),lines=new Map(),canonical=new Map(),shared=new Map();
  const classic=style==='classic',separated=!classic;
  const conflicts=new Set();
  const choices=new Map(), rendered=[], alignment=new Map();
  for(const route of routes)for(const [key,water] of Object.entries(route.alignment??{})){
    alignment.set(key,water);
  }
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
  for(const route of routes){
    const paths=new Map(),legs=edges(route);
    const candidates=legs.map(([a,b])=>{
      const key=pair(a,b),group=groups.get(key);
      if(!canonical.has(key)){
        const start=stations[Math.min(a,b)],end=stations[Math.max(a,b)];
        const nearby=stations.filter(p=>p.id!==a&&p.id!==b&&project(p,start,end).gap<95);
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
        if(!classic){
          const dx=Math.abs(end.x-start.x),dy=Math.abs(end.y-start.y);
          variants[112]=schematic(start,end,.26);
          variants[113]=schematic(start,end,.74);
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
          const cost=classic?used*420+Number(collision)*75+(index===0?0:1):
            used*420+collision*75+submersion*.022+(path.length-dist(start,end))*.22+
            trackShapeCost(pts)+Math.max(...pts.map(p=>project(p,start,end).gap))*.26+(index===0?0:.15);
          return [{pts,cost,index,used}];
        }));
      }
      const lane=(group.ids.indexOf(route.id)-(group.ids.length-1)/2)*(separated?laneGap:8.5);
      const old=previous?.get(route.id)?.get(key);
      let eligible=canonical.get(key).filter(o=>!shared.has(key)||o.index===shared.get(key));
      const requested=alignment.get(key);
      if(requested!==undefined){
        const matching=eligible.filter(o=>Boolean(o.used)===requested);
        if(matching.length)eligible=matching;
      }
      return eligible.map(option=>{
        const pts=offset(option.pts,lane);
        const directed=a>b?pts.slice().reverse():pts;
        const path={...pathOf(directed,style==='smooth'),from:a,to:b};
        path.bounds=pathBounds(path);
        const sharing=classic||group.ids.length>1?{crossings:0,corridor:0}:corridorCost(path,rendered,stations);
        const stability=old!=null&&old!==option.index?3.5:0;
        const baseCost=option.cost+stability-sharing.corridor+(preferDry.has(key)?option.used*10000:0);
        return {...option,path,baseCost,cost:baseCost+sharing.crossings,pts:directed,entry:heading(directed[0],directed[1]),exit:heading(directed.at(-2),directed.at(-1))};
      });
    });
    if(!legs.length){lines.set(route.id,paths);continue;}
    const smooth=style==='smooth';
    let planned=classic?candidates.map(options=>options.slice().sort((a,b)=>a.cost-b.cost)[0]):chooseRoute(candidates,route.loop);
    const track=uncrossTrack(planned,candidates,legs,route.loop,smooth,classic?[]:rendered,stations,city,preferDry);
    planned=track.plan;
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
      if(separated&&groups.get(pair(a,b)).ids.length===1){
        final[i]=parallelPath(path,others);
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
      const permits=waterSpans(city,path).length;
      const requested=alignment.get(pair(a,b));
      if(requested!==undefined&&Boolean(permits)!==requested)conflicts.add(route.id);
      total+=permits;
      rendered.push(path);
      paths.set(edgeKey(a,b),path);
      paths.set(edgeKey(b,a),{points:path.points.slice().reverse(),lengths:path.lengths.slice().reverse().map(d=>path.length-d),length:path.length,from:b,to:a});
    }
    lines.set(route.id,paths);
  }
  return {lines,total,choices,conflicts};
}

class Heap {
  items=[];
  push(item){
    let i=this.items.length;
    this.items.push(item);
    while(i>0){
      const p=(i-1)>>1;
      if(this.items[p][0]<=item[0])break;
      this.items[i]=this.items[p];i=p;
    }
    this.items[i]=item;
  }
  pop(){
    const first=this.items[0],last=this.items.pop();
    if(!this.items.length)return first;
    let i=0;
    while(i*2+1<this.items.length){
      let child=i*2+1;
      if(this.items[child+1]?.[0]<this.items[child][0])child++;
      if(this.items[child][0]>=last[0])break;
      this.items[i]=this.items[child];i=child;
    }
    this.items[i]=last;
    return first;
  }
}
function nextStop(route,id,dir){
  const i=route.ids.indexOf(id);
  if(i<0)return null;
  let j=i+dir;
  if(route.loop)j=(j+route.ids.length)%route.ids.length;
  else if(j<0||j>=route.ids.length){dir=-dir;j=i+dir;}
  return [route.ids[j],dir];
}
const direction=(r,a,b)=>r.ids[r.ids.indexOf(a)+1]===b||r.loop&&r.ids.at(-1)===a&&r.ids[0]===b?1:-1;
const onLine=(line,stop,dir)=>line+'/'+stop+'/'+dir;

const trackStyles=['smooth','angular','classic'];
export class Network {
  constructor(city=0,mode='Standard',seed=Date.now(),snapshot=null,overrides={},fixedOpening=false){
    this.s=snapshot??{city,mode,seed,terrain:fixedOpening?0:1,rng:seed>>>0||1,time:0,score:0,serial:0,nextStation:0,
      stations:[],routes:[],trains:[],visualFlow:[],trackStyle:'smooth',trackChoices:[],
      stock:{...CITIES[city].stock},dayLength:CITY_DAY,spawnAt:31,week:0,reward:null,failed:null,
      tutorial:0,paused:false,speed:1,reliefUntil:0,service:serviceStats(),
      records:{carried:0,transfers:0,peak:0,abandoned:0,local:0,generated:0,waitMeasured:{count:0,seconds:0},intermediateMeasured:{count:0,stops:0,seconds:0}}};
    if(snapshot&&(!trackStyles.includes(snapshot.trackStyle)||!Array.isArray(snapshot.trackChoices)||
       !Number.isSafeInteger(snapshot.nextStation)||!snapshot.records?.waitMeasured||!snapshot.service))
      throw new TypeError('Invalid Headway run');
    this.dayLength=this.s.dayLength??140;
    this.rules={...BALANCE,...snapshot?.balance,...overrides};
    if(Object.keys(overrides).length)this.s.balance={...overrides};
    this.city={...CITIES[this.s.city]};
    if(this.s.terrain===1)this.city.water=newWater[this.s.city];
    this.city.speed*=this.rules.speed;
    this.city.seats=Math.max(1,Math.round(this.city.seats*this.rules.seats));
    this.city.limit*=this.rules.grace;
    this.events=[];
    if(!snapshot){
      this.s.spawnAt=this.rules.firstSpawn;
      if(mode==='Creative')this.s.stock={loco:40,car:40,cross:80,hub:80,lines:7};
      const opening=openingLayout(this.city.starting,seed,p=>shoreClear(this.city,p),!fixedOpening&&mode!=='Daily');
      opening.forEach((p,i)=>this.addStation(p.x,p.y,i,0,fixedOpening||mode==='Daily'?null:p));
      this.addPassenger(this.s.stations[0],1);
      this.addPassenger(this.s.stations[1],2);
      this.addPassenger(this.s.stations[2],0);
    }
    const preferences=new Map(this.s.trackChoices.map(([id,choices])=>[id,new Map(choices)]));
    this.geo=geometry(this.city,this.s.stations,this.s.routes,this.s.trackStyle,preferences);
    this.dirty=true;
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
    const growth=Math.max(0,this.s.stations.length-25)/12;
    return base*(this.dayLength/140)*(1+growth*(.28+growth*.045));
  }
  spawn(){
    const s=this.s,count=s.stations.length,rare=count>5;
    if(count>=STATION_LIMIT)return;
    const growth=Math.max(0,count-25);
    // Let a coastal city expand even if several attempts found no room.
    const extra=growth?Math.min(1040,growth*7+Math.max(0,s.time-800)*.28):0;
    const reach=178+Math.min(545,s.time*.99)+extra;
    const room=clamp((growth-22)/70,0,1);
    // Far suburbs still need more space than the core. At very large sizes,
    // use more of the existing land instead of drifting beyond coast edges.
    const compression=this.city.id===5?.62:this.city.id===9?.53:.44;
    const space=p=>mix(stationSpacing(this.city,p),66,compression*room);
    const spacing=(p,q)=>(space(p)+space(q))*.5;
    const centralChance=mix(.68,.21,clamp(growth/95,0,1));
    const top=this.city.id===8 ? -710:-790,bottom=this.city.id===8?710:this.city.id===5?550:790;
    const within=p=>Math.abs(p.x)<=1220 && p.y>=top && p.y<=bottom;
    for(let attempt=0;attempt<(growth?170:95);attempt++){
      // Core growth stays active; established networks gradually get more
      // room to develop outside the old suburb ring, at the same core clearance.
      const central=this.rand()<centralChance && attempt<65;
      const inner=central?0:Math.min(250+growth*2,reach*.72);
      const outer=central?Math.min(255,reach):reach;
      const radial=this.rand(),direction=this.rand();
      const radius=Math.sqrt(mix(inner*inner,outer*outer,radial));
      const angle=direction*Math.PI*2;
      const searchInBounds=growth && attempt>=95;
      const origin=searchInBounds ? {x:mix(-1220,1220,radial),y:mix(top,bottom,direction)} :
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
      const roll=this.rand(),shape=rare&&roll>.78?3+Math.floor(this.rand()*Math.min(5,1+Math.floor((s.stations.length-6)/2))):roll<.48?0:roll<.74?1:2;
      this.addStation(origin.x,origin.y,shape,s.time,site);
      this.events.push({type:'station',station:s.stations.length-1,shape});
      break;
    }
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
    if(!shoreClear(this.city,p)||this.s.stations.some(q=>dist(p,q)<separation))return false;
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
      const allowance=rider.transferred?Math.min(22,this.patience(rider)*.15):0;
      if(waited<this.patience(rider)+allowance&&this.s.time-rider.born<(rider.maxJourney??this.patience(rider)+170))continue;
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
  retiredUnderTrain(train,geo=this.geo){
    const path=this.trainPath(train);
    if(!path)return [];
    const paths=geo.lines.get(train.line), result=[];
    const limit=vehiclePose(train,path,train.distance,train.cars,this.reversesNext(train)).distance;
    const add=(old,rear,force=false)=>{
      const [a,b]=this.previousEdge(old),active=paths?.get(edgeKey(a,b));
      if(!force&&active===old)return;
      const changed=!active||[0,.25,.5,.75,1].some(f=>dist(atDistance(old,old.length*f),atDistance(active,active.length*f))>8);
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
  permitReservation(geo){
    const retiring=new Map();
    for(const train of this.s.trains){
      const held=this.retiredUnderTrain(train,geo);
      for(const path of train.recovery??[]){
        const active=geo.lines.get(train.line)?.get(edgeKey(path.from,path.to));
        held.push({path,active,rear:0,key:train.line+'/'+pair(path.from,path.to)});
      }
      for(const {path,rear,active,key} of held){
        const water=waterSpans(this.city,path).filter(([,end])=>end>=rear).length;
        const shared=active?waterSpans(this.city,active).length:0;
        const needed=Math.max(0,water-shared);
        if(needed)retiring.set(key,Math.max(retiring.get(key)??0,needed));
      }
    }
    return [...retiring.values()].reduce((a,b)=>a+b,0);
  }
  availableCross(){return Math.max(0,this.s.stock.cross-this.geo.total-this.permitReservation(this.geo));}
  validate(id,ids,loop,alignment=null){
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
      const geo=geometry(this.city,this.s.stations,routes,style,preferences,preferDry);
      if([...geo.conflicts].some(line=>line===id||!existingConflicts.has(line)))continue;
      const remaining=this.s.stock.cross-geo.total-this.permitReservation(geo);
      const plan={routes,geo,style,remaining};
      if(remaining<0){invalid??=plan;continue;}
      const crossings=newLegs.reduce((sum,[a,b])=>sum+waterSpans(this.city,geo.lines.get(id).get(edgeKey(a,b))).length,0);
      if(crossings<lowest){lowest=crossings;best=plan;}
      if(!crossings)break;
    }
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
  edit(id,ids,loop=false,alignment=null){
    const next=this.validate(id,ids,loop,alignment);
    if(next.error)return next.error;
    const old=this.route(id);
    for(const train of this.s.trains){
      if(train.line===id&&old&&ids.length>=2){
        const oldPaths=this.geo.lines.get(id);
        if(train.recovery||train.retiring||!ids.includes(train.to)){
          train.recovery=this.rejoinPath(train,oldPaths,ids);
        }
        if(train.parked&&!train.exchange){
          const station=this.s.stations[train.to];
          this.startExchange(train,station,null);
        }
      }
      if(train.retiring)continue;
      const path=this.trainPath(train),newPath=next.geo.lines.get(train.line)?.get(edgeKey(train.from,train.to));
      if(!path)continue;
      if(!newPath){
        train.retiring=path;train.retiringPermit=true;train.stopPlan=null;
        continue;
      }
      const before=atDistance(path,train.distance);
      const replacement=projectPath(before,newPath);
      if(replacement.gap>7){
        train.retiring=path;train.stopPlan=null;
      }else train.distance=train.prev=replacement.distance;
      if(train.stopPlan===false)train.stopPlan=null;
    }
    this.s.routes=next.routes;this.geo=next.geo;this.dirty=true;
    const committed=this.route(id);
    if(committed)committed.uid??=++this.s.serial;
    this.s.trackStyle=next.style;
    this.s.trackChoices=[...next.geo.choices].map(([id,choices])=>[id,[...choices]]);
    if(!old&&ids.length>=2&&this.s.stock.loco>0)this.addTrain(id,ids[0],ids[1],0);
    this.events.push({type:ids.length>=2?'route':'erase',line:id});
    return '';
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
  addTrain(line,from,to,fraction=0,avoidOverlap=false){
    const route=this.route(line),path=this.geo.lines.get(line)?.get(edgeKey(from,to));
    if(!route||!path||this.s.stock.loco<1)return false;
    if(avoidOverlap){
      const adjusted=this.placement(line,from,to,fraction);
      if(adjusted===null)return false;
      fraction=adjusted;
    }
    this.s.stock.loco--;
    const train={id:++this.s.serial,line,from,to,dir:direction(route,from,to),distance:path.length*fraction,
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
      target.coaches.push(++this.s.serial);target.cars=target.coaches.length;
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
    const poses=includeBodies?visualFormation(train,path,distance,terminal,this.pathAfter(train),CLEARANCE_ZOOM):null;
    const front=poses?.[0]??vehiclePose(train,path,distance,0,terminal);
    const back=poses?.at(-1)??vehiclePose(train,path,distance,train.cars,terminal);
    let headDistance=front.distance,tailDistance=back.distance;
    if(train.retiring){
      const live=this.geo.lines.get(train.line)?.get(edgeKey(train.from,train.to));
      if(!live)return null;
      const head=projectPath(front,live),tail=projectPath(back,live);
      if(head.gap>13)return null;
      headDistance=head.distance;
      tailDistance=tail.gap<=13?tail.distance:head.distance-Math.abs(front.distance-back.distance);
    }
    const result=formationInterval(axis,train,headDistance,tailDistance);
    if(!result)return null;
    const footprint=includeBodies?{
      nose:result.front+result.dir*bodyReach(physicalVehicleIndex(train,0)),
      rear:result.back-result.dir*bodyReach(physicalVehicleIndex(train,train.cars))
    }:{};
    const stationary=train.exchange||train.parked||train.dwell>0;
    return {...result,...footprint,id:train.id,line:train.line,velocity:stationary?0:train.velocity??0};
  }
  placement(line,from,to,fraction,except=null){
    const path=this.geo.lines.get(line)?.get(edgeKey(from,to)),route=this.route(line);
    if(!path||!route)return null;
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
    const physical=physicalVehicleIndex(train,index);
    return physical===0?null:train.coaches[physical-1];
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
    train.coaches.splice(index,1);
    train.cars=train.coaches.length;
    const from=this.city.seats+index*this.city.carSeats;
    for(const rider of train.people)if(rider.seat>=from+this.city.carSeats)rider.seat-=this.city.carSeats;
    const recipient=this.s.trains.find(t=>t.id===target);
    if(this.canAttach(recipient)){
      recipient.coaches.push(coach);recipient.cars=recipient.coaches.length;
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
    this.s.stock.loco++;this.s.stock.car+=train.cars;
    this.s.trains=this.s.trains.filter(other=>other!==train);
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
  departures(route,trains,paths){
    const schedule=new Map();
    const add=(key,arrival)=>schedule.set(key,Math.min(schedule.get(key)??Infinity,arrival));
    for(const train of trains){
      const onTrack=paths.get(edgeKey(train.from,train.to));
      if(!onTrack)continue;
      let at=train.to,dir=train.dir;
      const fullness=train.people.length/Math.max(1,this.capacity(train));
      const stopDelay=train.exchange?Math.max(.15,train.exchange.ready-this.s.time)+.32:train.dwell;
      if(stopDelay>0)add(onLine(route.id,train.from,dir),stopDelay+Math.max(0,fullness-.6)*6);
      let eta=stopDelay+Math.max(0,onTrack.length-train.distance)/(this.city.speed*.9);
      for(let leg=0;leg<route.ids.length*2&&eta<90;leg++){
        const [to,nextDir]=nextStop(route,at,dir);
        const key=onLine(route.id,at,nextDir);
        add(key,eta+Math.max(0,fullness-.55-leg*.1)*7);
        eta+=paths.get(edgeKey(at,to)).length/(this.city.speed*.90)+this.city.dwell*.75;
        at=to;dir=nextDir;
      }
    }
    return schedule;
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
      const size=edges(r).reduce((sum,[a,b])=>sum+paths.get(edgeKey(a,b)).length,0);
      const wait=clamp(size/(this.city.speed*trains.length)*(r.loop?.55:.85),1.4,16);
      const schedule=this.departures(r,trains,paths);
      for(const id of r.ids)for(const dir of [-1,1]){
        const [to,nextDir]=nextStop(r,id,dir),node=onLine(r.id,id,dir);
        const crowded=this.s.stations[id].queue.length>=this.crowdLimit(this.s.stations[id])?.7:0;
        const estimated=schedule.get(onLine(r.id,id,nextDir));
        const directionWait=estimated===undefined?wait*1.35:mix(wait,Math.min(estimated,wait*2.15),.62);
        edge(id,node,directionWait+crowded);
        edge(node,id,this.s.stations[id].hub?.85:1.55);
        edge(node,onLine(r.id,to,nextDir),paths.get(edgeKey(id,to)).length/(this.city.speed*.82)+this.city.dwell);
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
    const path=this.geo.lines.get(t.line)?.get(edgeKey(station.id,t.to));
    if(!path)return Infinity;
    const best=this.cost[p.shape];
    const next=this.s.stations[t.to];
    const transfer=next.shape===p.shape?0:next.hub?.85:1.55;
    const tail=Math.min((best.get(t.to)??Infinity)+transfer,best.get(onLine(t.line,t.to,t.dir))??Infinity);
    return path.length/(this.city.speed*.82)+this.city.dwell+tail;
  }
  returnsToStation(train,rider,station){
    const next=this.nextByShape[rider.shape];
    let node=onLine(train.line,train.to,train.dir);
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
    const index=train.coaches.indexOf(train.carMove?.coach);
    if(index>=0&&Math.floor((p.seat-this.city.seats)/this.city.carSeats)===index)return true;
    const continuing={...train,to:future[0],dir:future[1]};
    const direct=this.ride(continuing,p,station);
    const choice=this.cost[p.shape].get(station.id)??Infinity;
    const choiceNode=this.nextByShape[p.shape]?.get(station.id);
    const newService=choiceNode!==onLine(train.line,station.id,future[1]);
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
          if(!this.route(train.line)){this.storeTrain(train);return;}
          if(train.parked&&this.startRecovery(train,train.parked))return;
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
    if(exchange.stage==='leave'&&exchange.ready<=now){this.finishExchange(train,exchange);train.dwell=0;}
  }
  arrive(t,path){
    const station=this.s.stations[t.to],route=this.route(t.line),previous=t.from;
    const stopping=t.stopPlan!==false, speed=t.velocity;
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
    if(s.mode!=='Creative'&&s.stations.length<STATION_LIMIT&&s.time>=s.spawnAt){this.spawn();s.spawnAt+=this.spawnDelay();}
    if(this.lastService===undefined||s.time-this.lastService>=2){this.dirty=true;this.lastService=s.time;}
    // Integrate rates as the clock advances; don't freeze the peak hour
    // into the next interval. Refresh the market once per simulation second.
    if(!this.demandMarket||Math.floor(s.time)!==this.demandMarket.second||
      s.stations.length!==this.demandMarket.stops.length){
      const stops=s.stations.map(p=>stationMarket(p,Math.floor(s.time),this.city.spread,this.dayLength));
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
      if(!lineTrains.has(t.line))lineTrains.set(t.line,[]);
      lineTrains.get(t.line).push(t);
    }
    const separation=new Map();
    for(const trains of lineTrains.values()){
      if(trains.length<2)continue;
      const fleet=trains.map(t=>this.interval(t,t.distance,true)).filter(Boolean);
      for(const item of fleet)separation.set(item.id,following(item,fleet,this.city.speed));
    }
    for(const t of s.trains){
      if(t.pending&&this.tryPendingTrain(t))continue;
      const path=this.trainPath(t);
      t.prev=t.distance;
      if(t.exchange){this.exchangeTick(t);continue;}
      if(t.parked)continue;
      if(t.dwell>0){t.dwell=Math.max(0,t.dwell-dt);continue;}
      if(!path)continue;
      const remaining=path.length-t.distance;
      if(t.reverseRequest){
        t.velocity=Math.max(0,t.velocity-155*dt);
        if(t.velocity===0){
          if(this.turnTrain(t))continue;
          t.reverseRequest=false;
        }
      }else{
        const brakingDistance=t.velocity*t.velocity/260+2;
        if(t.stopPlan==null&&remaining<=brakingDistance)t.stopPlan=this.needsStop(t);
        let speed=t.stopPlan?Math.max(6,Math.sqrt(Math.max(0,remaining)*260)):this.city.speed;
        if(!t.stopPlan&&remaining<75){
          const onward=this.pathAfter(t);
          if(onward){
            const corner=angleBetween(atDistance(path,path.length-19).angle,atDistance(onward,19).angle);
            const curveSpeed=this.city.speed*(1-.38*clamp((corner-.5)/1.3,0,1));
            speed=Math.min(speed,Math.sqrt(curveSpeed*curveSpeed+185*remaining));
          }
        }
        t.velocity=Math.min(this.city.speed,t.velocity+100*dt,speed);
      }
      const follow=separation.get(t.id);
      if(follow)t.velocity=Math.min(t.velocity,Math.max(follow.speed,t.velocity-155*dt));
      const movement=Math.min(t.velocity*dt,follow?.space??Infinity);
      if(movement<t.velocity*dt)t.velocity=movement/dt;
      t.distance+=movement;
      if(t.distance>=path.length){
        const excess=t.distance-path.length, passing=t.stopPlan===false;
        this.arrive(t,path);
        if(passing&&excess>0)t.distance=excess;
      }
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
    for(const p of s.stations){
      p.recentLoss*=Math.exp(-dt/this.rules.lateWaitDecay);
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
      s.week++;s.stock.loco++;s.reliefUntil=s.time+21;this.dirty=true;
      s.spawnAt=Math.max(s.spawnAt,s.time+9);
      const pool=['car','cross','hub',...(s.stock.lines<7?['lines']:[])];
      const a=pool.splice(Math.floor(this.rand()*pool.length),1)[0],b=pool[Math.floor(this.rand()*pool.length)];
      s.reward=[a,b];this.events.push({type:'week'});
    }
  }
  reward(kind){
    if(!this.s.reward?.includes(kind))return false;
    this.s.stock[kind]+=kind==='cross'?2:1;
    this.s.reward=null;this.events.push({type:'confirm'});return true;
  }
}
