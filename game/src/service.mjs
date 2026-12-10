import {LOCOS_PER_LINE} from './fleet-limit.mjs';

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function journeyOutcomes(delivered,failed){
  const resolved=delivered+failed;
  return {delivered,failed,success:resolved?delivered/resolved:null};
}

export const SUCCESS_FLOOR=.95;
export function outcomeWindow(start){return {start,delivered:0,failed:0,buckets:[]};}
function trimOutcomes(window,time,dayLength){
  const cutoff=Math.floor(time-2*dayLength);
  while(window.buckets.length&&window.buckets[0][0]<=cutoff){
    const [,delivered,failed]=window.buckets.shift();
    window.delivered-=delivered;window.failed-=failed;
  }
}
export function recordOutcome(window,time,kind,dayLength){
  trimOutcomes(window,time,dayLength);
  // One simulation-second resolution keeps saved data bounded on large maps.
  const second=Math.ceil(time), last=window.buckets.at(-1), delivered=kind==='delivered';
  const bucket=last?.[0]===second?last:[second,0,0];
  if(bucket!==last)window.buckets.push(bucket);
  bucket[delivered?1:2]++;
  window[delivered?'delivered':'failed']++;
}
export function recentOutcomes(window,time,dayLength){
  trimOutcomes(window,time,dayLength);
  return {...journeyOutcomes(window.delivered,window.failed),ready:time-window.start+1e-8>=dayLength*2};
}
export function belowSuccessFloor(result){
  return result.ready&&result.failed*19>result.delivered;
}

export function routeAxis(edges,paths,loop){
  let length=0;
  const segments=new Map();
  for(const [from,to] of edges){
    const path=paths.get(from+':'+to);
    segments.set(from+':'+to,{start:length,dir:1,length:path.length});
    length+=path.length;
    segments.set(to+':'+from,{start:length,dir:-1,length:path.length});
  }
  return {length,loop,segments};
}

export function formationInterval(axis,train,head,tail){
  const area=axis?.segments.get(train.from+':'+train.to);
  if(!area)return null;
  const front=area.start+area.dir*head;
  const back=area.start+area.dir*tail;
  return {front,back,low:Math.min(front,back),high:Math.max(front,back),dir:area.dir,axis};
}

const mod=(n,length)=>((n%length)+length)%length;
const noseReach=train=>((train.nose??train.front+train.dir*15)-train.front)*train.dir;
const rearReach=train=>(train.front-(train.rear??train.back-train.dir*15))*train.dir;
const clearance=15;
const creepRate=1/3;

function physicalBuffer(current,others){
  const {axis,dir}=current;
  // A compact line can have less free track than the whole fleet plus its
  // standard clearances. Relax the buffer enough to avoid platform gridlock.
  let occupied=0,count=0;
  for(const train of others){
    if(train.dir!==dir)continue;
    occupied+=noseReach(train)+rearReach(train);count++;
  }
  return Math.min(clearance,(axis.length-occupied)/Math.max(1,count)-.65);
}

function leaderAhead(current,others){
  const {axis,front,dir}=current;
  let leader=null,frontGap=Infinity,bodyGap=Infinity;
  for(const next of others){
    if(next.id===current.id||next.dir!==dir)continue;
    let ahead=(next.front-front)*dir;
    if(axis.loop)ahead=mod(ahead,axis.length);
    if(ahead<0||(ahead===0&&next.id>current.id))continue;
    const distance=ahead-rearReach(next)-noseReach(current);
    // A longer consist's tail can be closer even if its front is farther.
    bodyGap=Math.min(bodyGap,distance);
    if(ahead<frontGap){leader=next;frontGap=ahead;}
  }
  return {leader,frontGap,bodyGap};
}

export function following(current,others,cruise,dt=1/60){
  if(!current)return {space:Infinity,speed:cruise,pace:cruise,safe:Infinity};
  const {leader,frontGap,bodyGap}=leaderAhead(current,others);
  const {axis}=current;
  const buffer=leader?physicalBuffer(current,others):0;
  const room=bodyGap-buffer;
  // A reversal or edited rail can place a consist inside the spacing
  // envelope of an already moving leader. Follow at a crawl until the
  // normal buffer opens, rather than awaiting a gap larger than this leg.
  const creep=room<=0&&frontGap>1&&buffer<clearance&&(leader?.velocity??0)>0
    ?Math.min(frontGap-1,Math.max(0,leader.velocity)*dt*creepRate):0;
  const space=leader?Math.max(creep,Math.min(room,frontGap-1)):Infinity;
  const aheadVelocity=Math.max(0,leader?.velocity??0);
  const safe=Math.sqrt(aheadVelocity*aheadVelocity+2*120*space);
  let speed=cruise;
  if(current.active!==false){
    // On a shuttle, measure service progress on the out-and-back cycle.
    // An oncoming train can be just ahead in the cycle after reversing,
    // but it never becomes a physical obstacle in the opposite direction.
    const phase=t=>t.dir===1?t.front:2*axis.length-t.front;
    const cycle=axis.length*(axis.loop?1:2);
    let gap=Infinity,behind=Infinity;
    for(const next of others){
      if(next.id===current.id||next.active===false)continue;
      if(axis.loop&&next.dir!==current.dir)continue;
      const raw=axis.loop?(next.front-current.front)*current.dir:phase(next)-phase(current);
      const ahead=mod(raw,cycle);
      const after=ahead===0&&next.id<current.id;
      gap=Math.min(gap,ahead||(after?0:cycle));
      behind=Math.min(behind,ahead?cycle-ahead:after?cycle:0);
    }
    const target=axis.length/LOCOS_PER_LINE;
    const t=clamp(1-gap/(.88*target),0,1);
    // Cut speed a little earlier if the train is at the back of a
    // convoy with a wide gap behind it. The fixed L/5 target is still
    // the baseline; this changes speed only under a large imbalance.
    // Only use measured live train geometry for this extra correction.
    const imbalance=Number.isFinite(current.rear)&&behind>target
      ?clamp((behind*.42-gap)/(target*1.25),0,1)*clamp((target*3-gap)/target,0,1):0;
    const recovery=.69*imbalance*imbalance*(3-2*imbalance);
    speed*=1-Math.max(recovery,.76*t*t*(3-2*t));
  }
  return {space,speed:Math.min(safe,speed),pace:speed,safe};
}

export function intervalGap(a,b){
  const length=a.axis.length;
  const shifts=a.axis.loop?[0,-length,length]:[0];
  return Math.min(...shifts.map(shift=>Math.max(0,a.low-b.high-shift,b.low+shift-a.high)));
}

const newDay=()=>({delivered:0,abandoned:0,waitSeconds:0,lines:{}});
export function serviceStats(){
  return {days:{},weeks:{},rolling:[],lineSamples:{}};
}
export function activity(stats,time,dayLength,kind,{line,wait=0}={}){
  const day=Math.floor((time+1e-8)/dayLength);
  const entry=stats.days[day]??=newDay();
  if(kind==='delivered'){
    entry.delivered++;entry.waitSeconds+=wait;
    stats.rolling.push(time);
  }else if(kind==='abandoned')entry.abandoned++;
  if(line!=null){
    const counts=entry.lines[line]??={delivered:0,boarded:0,transfers:0};
    counts[kind]=(counts[kind]??0)+1;
  }
}
export function calendar(stats,time,dayLength){
  const day=Math.floor((time+1e-8)/dayLength),period=Math.floor(day/7),first=period*7;
  const current=newDay();
  // Keep the storage schema: a service day spans seven of the original
  // clock buckets. Existing saves preserve counts and line attribution.
  for(let bucket=first;bucket<=day;bucket++){
    const entry=stats.days[bucket];
    if(!entry)continue;
    for(const key of ['delivered','abandoned','waitSeconds'])current[key]+=entry[key];
    for(const [id,counts] of Object.entries(entry.lines??{})){
      const line=current.lines[id]??={};
      for(const [kind,count] of Object.entries(counts))line[kind]=(line[kind]??0)+count;
    }
  }
  const previous=stats.weeks[period-1]??null;
  const dates=[];
  for(let index=Math.max(0,period-6);index<=period;index++){
    dates.push({day:index+1,delivered:index===period?current.delivered:stats.weeks[index]?.delivered??null});
  }
  const rate=(delivered,elapsed)=>elapsed>1e-8?(delivered*dayLength*7)/elapsed:null;
  const currentRate=rate(current.delivered,time-first*dayLength);
  const previousRate=previous?rate(previous.delivered,7*dayLength):null;
  const rollingStart=Math.max(time-dayLength*2,0);
  const rolling=rate(stats.rolling.filter(t=>t>=rollingStart-1e-8&&t<=time+1e-8).length,time-rollingStart);
  return {day,week:period,dates,dayCount:current.delivered,current,previous,currentRate,previousRate,rolling};
}
export function recordWeek(stats,index){
  const total={delivered:0,abandoned:0,waitSeconds:0};
  for(let day=index*7;day<index*7+7;day++){
    const value=stats.days[day];
    if(value)for(const key of Object.keys(total))total[key]+=value[key];
  }
  stats.weeks[index]=total;
  for(const day of Object.keys(stats.days))if(+day<(index-1)*7)delete stats.days[day];
  return total;
}

// A map unit is 10 simulated metres (independent of zoom and display size).
export const MAP_UNITS_PER_KM=100;

export function ridershipStats(started){
  return {started,days:{},totals:Array(7).fill(0)};
}

const ridershipDay=(stats,day)=>stats.days[day]??={boardings:Array(7).fill(0),passengerKm:0};

export function recordBoarding(stats,time,dayLength,line,count){
  if(!count)return;
  const day=Math.floor((time+1e-8)/dayLength);
  ridershipDay(stats,day).boardings[line]+=count;
  stats.totals[line]+=count;
}

export function recordRiderMovement(stats,from,to,dayLength,passengers,distance){
  if(!passengers||!(distance>0)||!(to>from))return;
  const start=Math.max(from,stats.started);
  const km=passengers*distance/MAP_UNITS_PER_KM/(to-from);
  const last=Math.floor((to+1e-8)/dayLength);
  for(let day=Math.floor((start+1e-8)/dayLength);day<=last;day++){
    const span=Math.min(to,(day+1)*dayLength)-Math.max(start,day*dayLength);
    if(span>0)ridershipDay(stats,day).passengerKm+=km*span;
  }
}

export function ridershipCalendar(stats,time,dayLength){
  const current=Math.floor((time+1e-8)/dayLength),days=[];
  for(let day=Math.max(0,current-6);day<=current;day++){
    const start=day*dayLength,end=start+dayLength;
    const available=stats.started<end&&stats.started<=time;
    const entry=available?(stats.days[day]??{boardings:Array(7).fill(0),passengerKm:0}):null;
    days.push({day:day+1,current:day===current,partial:available&&stats.started>start+1e-8,...entry});
  }
  return {days,totals:[...stats.totals],trackedSince:stats.started>1e-8};
}

export function trimRidership(stats,day){
  for(const key of Object.keys(stats.days))if(+key<day-6)delete stats.days[key];
}
