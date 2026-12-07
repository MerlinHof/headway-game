import {createHash} from 'node:crypto';
import {Network,STEP} from '../src/network.mjs';
function world(){
  const n=new Network(0,'Creative',233,null,{},true);
  n.city={...n.city,water:[]};n.s.stations=[];n.s.nextStation=0;
  for(let line=0;line<7;line++){
    const ids=[];
    for(let i=0;i<15;i++){
      const x=-700+i*100,y=-950+line*300+(i%4-1.5)*34;
      ids.push(n.s.nextStation);n.addStation(x,y,(line+i)%3,0,{x,y});
    }
    const error=n.edit(line,ids);if(error)throw Error(error);
    for(let i=1;i<5;i++){
      const a=i*3;
      if(!n.addTrain(line,ids[a],ids[a+1],.5))throw Error('Missing train');
    }
    for(const t of n.s.trains.filter(t=>t.line===line))n.upgrade('car',t);
  }
  return n;
}
const ms=f=>{const t=performance.now();f();return performance.now()-t};
const median=xs=>xs.sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const layout=world(),bounds=layout.s.stations.length;
const route=layout.route(5),plan=()=>layout.planEdit(5,route.ids.slice(1),false);
const run=()=>{const n=world(); for(let i=0;i<180;i++)n.tick(STEP);
  const elapsed=ms(()=>{for(let i=0;i<2400;i++)n.tick(STEP);});
  return {elapsed,checksum:createHash('sha256').update(JSON.stringify(n.s)).digest('hex')};};
for(let i=0;i<2;i++)plan();
const planning=Array.from({length:7},()=>ms(plan));
const runs=Array.from({length:3},run);
console.log(JSON.stringify({stations:bounds,locomotives:layout.s.trains.length,ticks:2400,planningMs:median(planning),simulationMs:median(runs.map(r=>r.elapsed)),checksum:runs[0].checksum}));
