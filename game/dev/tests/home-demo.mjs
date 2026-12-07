import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Network,SHAPES,STEP,wet,dist} from '../../src/network.mjs';
const src=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
const exhibit=runInNewContext(src.slice(src.indexOf('function exhibit('),src.indexOf('const demo=exhibit'))+'\nexhibit',{Network,SHAPES,wet,dist});
const demo=exhibit(0,true);
assert(demo.s.stations.some(p=>p.queue.length),'people visible at menu load');
const generated=demo.s.records.generated;
for(let i=0;i<60*60;i++)demo.tick(STEP);
assert(demo.s.records.generated>generated&&demo.s.score>0,'demo generates and delivers passengers');
assert(exhibit(0,false).s.stations.every(p=>!p.queue.length&&p.demand===1e9),'atlas preview stays quiet');

const {MapView}=await import('../../src/map.mjs');
for(const [w,h,bottom] of [[320,568,350],[390,844,420],[600,700,390]]){
  globalThis.document={querySelector:s=>s==='.home-content'?{getBoundingClientRect:()=>({bottom})}:null};
  const view=Object.assign(Object.create(MapView.prototype),{
    w,h,settings:{motion:false},cam:{x:0,y:0,z:1},resize(){},
  });
  view.frame(demo,1,false,'home',true);
  for(const stop of demo.s.stations){
    const p=view.screen(stop);
    assert(p.y>bottom+14 && p.y<h-14,'demo stays in the space below the mobile menu');
  }
}
