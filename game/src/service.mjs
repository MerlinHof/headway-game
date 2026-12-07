const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function journeyOutcomes(delivered,failed){
  const resolved=delivered+failed;
  return {delivered,failed,success:resolved?delivered/resolved:null};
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

function serviceEnvelope(current,others,leader,fleetSize){
  const {axis,dir}=current;
  const ideal=axis.length/Math.max(1,fleetSize);
  const nose=noseReach(current),tail=rearReach(leader);
  // Share the free track after allowing room for complete consists. On
  // short crowded routes, don't demand an equal gap that the fleet cannot
  // physically fit. Body clearance remains an independent hard limit.
  const same=others.filter(train=>train.dir===dir);
  const lengths=same.reduce((sum,train)=>sum+noseReach(train)+rearReach(train),0);
  const slots=Math.max(1,same.length-(axis.loop?0:1));
  const free=(axis.length-lengths)/slots;
  // Only a saturated loop has no open end at which the whole queue can
  // drain. Compress its physical buffer if the ordinary clearance won't
  // fit. If track edits shrink it even below the total body lengths, some
  // visual overlap is unavoidable; keep front order and let trains move.
  const buffer=axis.loop?Math.min(clearance,free-.65):clearance;
  const fitted=Math.max(1,nose+tail+Math.max(buffer,free));
  const target=Math.min(Math.max(ideal,nose+tail+buffer),fitted);
  return {buffer,target};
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

export function following(current,others,cruise,fleetSize=others.length){
  if(!current)return {space:Infinity,speed:cruise};
  const {leader,frontGap,bodyGap}=leaderAhead(current,others);
  if(!leader)return {space:Infinity,speed:cruise};
  const {buffer,target}=serviceEnvelope(current,others,leader,fleetSize);
  const error=frontGap-target;
  const aheadVelocity=Math.max(0,leader.velocity??0);
  const space=Math.max(0,Math.min(bodyGap-buffer,frontGap-1));
  // Regulate the front-to-front service interval, but retain a separate
  // tail-to-nose safety allowance. Falling below the target slows a
  // follower below the leader's speed, so a bunch can spread back out.
  // A tiny positive bias lets an already-even loop accelerate together.
  const pace=aheadVelocity+(error+.65)*.63;
  const motion=error<-.65?aheadVelocity*.28:0;
  const safe=Math.sqrt(aheadVelocity*aheadVelocity+2*120*space);
  return {space,speed:clamp(Math.min(safe,Math.max(motion,pace)),0,cruise)};
}

// A brief platform hold uses the same service interval as rolling control.
// It is just an early opportunity to regulate; the rolling controller will
// still respond to a leader after the bounded hold has expired.
export function departureHeadway(current,fleet,fleetSize=fleet.length){
  const {leader,frontGap}=leaderAhead(current,fleet);
  return Boolean(leader&&frontGap<serviceEnvelope(current,fleet,leader,fleetSize).target-.65);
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
