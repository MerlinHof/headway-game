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
export function following(current,others,cruise){
  if(!current)return {space:Infinity,speed:cruise};
  const {axis,front,dir}=current;
  let gap=Infinity, aheadVelocity=0;
  for(const next of others){
    if(next===current||next.dir!==dir)continue;
    let ahead=(next.front-front)*dir;
    if(axis.loop)ahead=mod(ahead,axis.length);
    if(ahead<0||(ahead===0&&next.id>current.id))continue;
    const nose=current.nose??front+dir*15;
    const rear=next.rear??next.back-dir*15;
    const distance=ahead-(next.front-rear)*dir-(nose-front)*dir;
    if(distance<gap){gap=distance;aheadVelocity=next.velocity;}
  }
  const standstill=15;
  const serviceCount=axis.loop?others.filter(train=>train.dir===dir).length:others.length;
  const ideal=axis.length*(axis.loop?1:2)/Math.max(1,serviceCount);
  const desired=clamp(ideal*.58,55,180);
  const error=gap-desired;
  const assist=clamp(-error/desired,0,1)*.20;
  const space=Math.max(0,gap-standstill);
  // A reaction-distance target and a speed cap based on the leader's braking distance.
  const reaction=Math.max(0,(space+aheadVelocity*.43)/.43);
  const safe=Math.sqrt(aheadVelocity*aheadVelocity+2*120*space);
  // Match and then give up distance to a moving leader when a stopped train has bunched the service.
  const recovery=aheadVelocity>cruise*.24&&gap<desired*1.25?
    Math.max(cruise*.14,aheadVelocity+clamp(error*.30,-cruise*.29,cruise*.24)):cruise;
  return {space,speed:Math.min(cruise*(1-assist),reaction,safe,recovery)};
}

// A stopped train should give the unit ahead room to clear the platform.
// Use the nearest same-direction train's tail; an opposing service is not
// a leader, even if it is physically closer on a bidirectional route.
export function departureHeadway(current,fleet,cruise){
  const {axis,front,dir}=current;
  let gap=Infinity, count=0;
  for(const other of fleet){
    if(other.dir!==dir)continue;
    count++;
    if(other.id===current.id)continue;
    let ahead=(other.front-front)*dir;
    if(axis.loop)ahead=mod(ahead,axis.length);
    if(ahead<0||(ahead===0&&other.id>current.id))continue;
    const tail=(other.front-(other.rear??other.back))*dir;
    const nose=((current.nose??front)-front)*dir;
    gap=Math.min(gap,ahead-tail-nose);
  }
  if(!Number.isFinite(gap))return false;
  const ideal=axis.length*(axis.loop?1:2)/Math.max(1,axis.loop?count:fleet.length);
  const target=clamp(ideal*.50,cruise*.85,cruise*3);
  return gap<target;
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
