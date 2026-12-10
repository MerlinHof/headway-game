// Reproducible Standard-mode play policy. No synthetic stops, extra stock,
// or altered efficiency thresholds; only the passenger multiplier is swept.
import {Network,STEP,dist} from '../src/network.mjs';
import {CITY_DAY} from '../src/daylight.mjs';

export function run(city,seed,multiplier=1,policy='active',days=12){
  const n=new Network(city,'Standard',seed,null,{demand:multiplier});
  const {s}=n;
  let handled=-1, nextFleet=0, peak=0, peakStop=null, considered=0;
  let danger=0;
  while(s.time<days*CITY_DAY&&s.failed===null){
    if(s.reward){
      const choice=(policy==='active'?['lines','cross','hub','car']:['lines','car','cross','hub']).find(k=>s.reward.includes(k));
      n.reward(choice);nextFleet=0;
    }
    if(s.stations.length!==handled){
      handled=s.stations.length;
      for(const p of s.stations){
        if(s.routes.some(r=>r.ids.includes(p.id)))continue;
        const plans=[];
        for(const r of s.routes){
          for(let i=0;i<=r.ids.length;i++){
            const a=s.stations[r.ids[i-1]],b=s.stations[r.ids[i]];
            const extra=(a?dist(a,p):0)+(b?dist(p,b):0)-(a&&b?dist(a,b):0);
            plans.push({cost:extra+r.ids.length*7+Math.max(0,r.ids.length-7)*35,id:r.id,ids:r.ids.toSpliced(i,0,p.id)});
          }
          if(n.freeLine()!=null&&r.ids.length>=4){
            for(const a of r.ids.map(id=>s.stations[id]))plans.push({cost:dist(a,p)+85,id:n.freeLine(),ids:[a.id,p.id]});
          }
        }
        if(!s.routes.length){
          const a=s.stations.filter(q=>q.id!==p.id).sort((a,b)=>dist(a,p)-dist(b,p))[0];
          if(a)plans.push({cost:0,id:n.freeLine(),ids:[p.id,a.id]});
        }
        for(const plan of plans.sort((a,b)=>a.cost-b.cost)){
          if(!n.edit(plan.id,plan.ids))break;
        }
      }
    }
    if(s.time>=nextFleet){
      nextFleet=s.time+4;
      if(policy==='active'){
        for(const p of s.stations.toSorted((a,b)=>b.queue.length-a.queue.length)){
          if(!s.stock.hub||p.hub||p.queue.length<Math.max(3,n.crowdLimit(p)-2))continue;
          n.upgrade('hub',p);break;
        }
      }
      while(s.stock.loco&&s.routes.length){
        if(policy==='sparse'&&s.trains.length>=s.routes.length+1)break;
        const ranking=s.routes.map(r=>{
          const fleet=s.trains.filter(t=>t.line===r.id).length;
          const distance=r.ids.slice(1).reduce((sum,id,i)=>sum+n.geo.lines.get(r.id).get(r.ids[i]+':'+id).length,0);
          const pressure=r.ids.reduce((sum,id)=>sum+s.stations[id].queue.length,0);
          return {r,score:(distance/n.city.speed+r.ids.length+pressure*.7)/(fleet+.5)};
        }).sort((a,b)=>b.score-a.score);
        if(!ranking.some(({r})=>{
          const target=n.serviceGap(r.id);
          const reverse=s.trains.filter(t=>t.line===r.id&&t.dir<0).length<s.trains.filter(t=>t.line===r.id&&t.dir>0).length;
          const legs=r.ids.slice(1).map((b,i)=>[r.ids[i],b]);
          const gap=([a,b])=>target?Math.min(...n.geo.lines.get(r.id).get(a+':'+b).points.map(p=>dist(p,target))):0;
          return legs.sort((a,b)=>gap(a)-gap(b)).some(([a,b])=>reverse
            ?n.addTrain(r.id,b,a,.5,true)||n.addTrain(r.id,a,b,.5,true)
            :n.addTrain(r.id,a,b,.5,true)||n.addTrain(r.id,b,a,.5,true));
        }))break;
      }
      if(policy==='active'&&s.stock.car){
        for(const t of s.trains.toSorted((a,b)=>b.people.length-a.people.length)){
          if(n.upgrade('car',t))break;
        }
      }
    }
    n.tick(STEP);
    if(Math.floor(s.time)!==considered||s.failed!==null){
      considered=Math.floor(s.time);
      const worst=s.stations.reduce((a,b)=>a.queue.length>=b.queue.length?a:b);
      const pressure=worst.queue.length/n.crowdLimit(worst);
      if(pressure>peak){peak=pressure;peakStop=worst.id;}
      if(pressure>=.8)danger++;
    }
  }
  return {city,seed,multiplier,policy,days:s.time/CITY_DAY,stops:s.stations.length,
    served:new Set(s.routes.flatMap(r=>r.ids)).size,trains:s.trains.length,grants:s.week,
    peak:Math.round(100*peak),peakStop,danger,failed:s.failed,delivered:s.score};
}
const cityArg=process.argv[1]?.endsWith('/calibrate-survival.mjs')?process.argv[2]:null;
if(cityArg){
  for(const seed of (process.env.SEEDS??'31,89,701').split(',').map(Number))for(const policy of (process.env.POLICY??'active,sparse').split(','))
    console.log(JSON.stringify(run(Number(cityArg),seed,Number(process.argv[3]??1),policy,Number(process.argv[4]??12))));
}
