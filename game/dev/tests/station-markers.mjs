import assert from 'node:assert/strict';
import {stationMarkers} from '../../src/map.mjs';
import {SHAPES} from '../../src/network.mjs';

const p={x:148,y:-73};
const mean=(rows,key)=>rows.reduce((sum,row)=>sum+row[key],0)/rows.length;
const near=(a,b)=>Math.abs(a-b)<1e-8;

for(const scale of [.77,1,2.4]){
  for(const size of [7.6,13.8,18]){
    for(let shape=0;shape<SHAPES.length;shape++){
      for(const old of [null,...SHAPES.keys()]){
        for(const t of old===null?[1]:[0,.21,.49,.79,1]){
          const single=stationMarkers(p,shape,size*scale,scale,1,old,t)[0];
          assert(single.radius>0,SHAPES[shape]+' should show the marker');
          if(old===null && shape!==7){
            assert(near(single.x,p.x) && near(single.y,p.y),SHAPES[shape]+' has a centered ink balance');
          }
          if(old===null && shape===7){
            assert(single.y<p.y-.1*scale && near(single.x,p.x),'gem balances slightly above the origin');
          }
          for(let count=2;count<=4;count++){
            const dots=stationMarkers(p,shape,size*scale,scale,count,old,t);
            assert(dots.length===count);
            assert(near(mean(dots,'x'),single.x) && near(mean(dots,'y'),single.y),
              SHAPES[shape]+' markers should remain centered when grouped');
            for(let i=0;i<dots.length;i++){
              assert(dots[i].radius>0);
              for(const dot of dots.slice(i+1)){
                assert(Math.hypot(dot.x-dots[i].x,dot.y-dots[i].y)>dot.radius+dots[i].radius,
                  SHAPES[shape]+' grouped markers should not overlap');
              }
            }
          }
        }
      }
    }
  }
}
assert.deepEqual(stationMarkers(p,0,13,1,0),[]);
console.log('PASS centered, separate connected-line markers for all station shapes, morphs, radii, and zooms.');
