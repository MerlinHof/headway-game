import assert from 'node:assert/strict';
import {MapView} from '../../src/map.mjs';
import {CITIES} from '../../src/network.mjs';
import {cameraZoomMin,chartBounds,constrainCamera,withinChart} from '../../src/camera.mjs';

const near=(a,b)=>Math.abs(a-b)<1e-8;
const within=(view,b)=>{
  const nw=view.world(0,0),se=view.world(view.w,view.h),eps=1e-8;
  assert(nw.x>=b.left-eps&&nw.y>=b.top-eps&&se.x<=b.right+eps&&se.y<=b.bottom+eps);
};
for(const city of CITIES){
  const bounds=chartBounds(city);
  for(const [w,h] of [[3440,1000],[1280,800],[390,844],[320,1200]]){
    const view=Object.assign(Object.create(MapView.prototype),{
      w,h,bounds,anchor:[.5,.57],cam:constrainCamera({x:0,y:0,z:1.55},w,h,[.5,.57],bounds)
    });
    for(let i=0;i<16;i++){
      view.zoomAt(i%2?0:w,i%2?h:0,.51);
      view.pan(i%2?2000:-2000,i%3?1900:-1900);
      within(view,bounds);
    }
    assert(near(view.cam.z,cameraZoomMin(w,h,bounds)));
    // A mature outlying stop is still accessible by zooming/panning, including
    // the shape-limited Siltgate and Lantern Bay shore.
    const stop={x:1220,y:city.id===5?550:city.id===8?710:790};
    assert(withinChart(stop,city,45));
    view.zoomAt(w/2,h/2,80);
    const aim=view.screen(stop);
    view.pan(w/2-aim.x,h/2-aim.y);
    const p=view.screen(stop);
    assert(p.x>0&&p.x<w&&p.y>0&&p.y<h,city.name+' far edge remains reachable');
    within(view,bounds);
  }
  assert(bounds.left>-1400&&bounds.right<1400);
  if(city.id===5)assert(bounds.bottom<650);
  if(city.id===8)assert(bounds.top>-850&&bounds.bottom<850);
  if(city.id===9)assert(bounds.bottom<900);
}
// A normal in-bounds zoom preserves the world coordinate under the pointer.
const view=Object.assign(Object.create(MapView.prototype),{
  w:1110,h:700,bounds:chartBounds(CITIES[0]),anchor:[.5,.57],cam:{x:0,y:0,z:1.55}
});
const old=view.world(303,205);
view.zoomAt(303,205,1.3);
const pinned=view.world(303,205);
assert(near(old.x,pinned.x)&&near(old.y,pinned.y));
console.log('PASS every city keeps shore caps out of the viewport, with mature stations reachable and cursor-centered zoom.');
