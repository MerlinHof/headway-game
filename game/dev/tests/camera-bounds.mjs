import assert from 'node:assert/strict';
import {MapView} from '../../src/map.mjs';
import {CITIES,wet} from '../../src/network.mjs';
import {cameraZoomMin,cityCameraFit,chartBounds,constrainCamera,withinChart,displayWater,detailedWater} from '../../src/camera.mjs';

const near=(a,b)=>Math.abs(a-b)<1e-8;
for(const city of CITIES){
  const bounds=chartBounds(city),water=displayWater(city);
  assert.equal(displayWater(city),water,'water geometry is built once');
  const detail=detailedWater(city);
  assert.equal(detailedWater(city),detail,'artwork geometry is cached too');
  assert(detail.reduce((n,p)=>n+p.length,0)>water.reduce((n,p)=>n+p.length,0),'extra shoreline detail in '+city.name);
  const rendered={water};
  for(let x=bounds.left+2;x<bounds.right;x+=61){
    for(let y=bounds.top+1;y<bounds.bottom;y+=33)
      assert.equal(wet(rendered,x,y),wet(city,x,y),city.name+' changed water in the playable chart');
  }
  for(const [w,h] of [[3440,1000],[1280,800],[390,844],[320,1200]]){
    const center={x:(bounds.left+bounds.right)/2,y:(bounds.top+bounds.bottom)/2};
    const view=Object.assign(Object.create(MapView.prototype),{
      w,h,bounds,anchor:[.5,.57],cam:constrainCamera({...center,z:1.55},w,h,[.5,.57],bounds)
    });
    for(let i=0;i<16;i++)view.zoomAt(w/2,h*.57,.51);
    assert(near(view.cam.z,cameraZoomMin(w,h)));
    for(const stop of [{x:bounds.left+65,y:bounds.top+65},{x:bounds.right-65,y:bounds.bottom-65}]){
      assert(withinChart(stop,city,45));
      const p=view.screen(stop);
      assert(p.x>22&&p.x<w-22&&p.y>22&&p.y<h-22,city.name+' should fit even on a narrow phone');
    }
    const nw=view.world(0,0),se=view.world(w,h);
    const spans=axis=>water.map(poly=>[Math.min(...poly.map(p=>p[axis])),Math.max(...poly.map(p=>p[axis]))]);
    if(city.id===8){
      assert(spans(1).some(([a,b])=>a<nw.y&&b>se.y),'vertical rivers must extend past the viewport');
    }else{
      assert(spans(0).some(([a,b])=>a<nw.x&&b>se.x),'horizontal waterways must extend past the viewport');
    }
    if([5,9].includes(city.id))assert(spans(1)[0][1]>se.y,'offshore edge stays out of view');
    view.pan(1e8,-1e8);
    assert(view.cam.x===bounds.left&&view.cam.y===bounds.bottom,'pan does not lose the city entirely');
  }
}
const view=Object.assign(Object.create(MapView.prototype),{
  w:1110,h:700,bounds:chartBounds(CITIES[0]),anchor:[.5,.57],cam:{x:0,y:0,z:1.55}
});
const old=view.world(303,205);
view.zoomAt(303,205,1.3);
const pinned=view.world(303,205);
assert(near(old.x,pinned.x)&&near(old.y,pinned.y));
console.log('PASS large-city fit, continuous river and coastal water, unchanged playable banks and cursor-centered zoom.');

const small=[{x:-90,y:-30},{x:0,y:55},{x:105,y:5}];
const large=[...small,{x:-1210,y:650},{x:1450,y:-840}];
for(const [w,h,top,bottom] of [[1440,900,60,90],[390,844,78,132],[320,1200,95,160],[800,390,63,100]]){
  const fit=cityCameraFit(small,w,h,top,bottom);
  const expanded=cityCameraFit(large,w,h,top,bottom);
  assert(expanded.minimum<fit.minimum,'larger city permits more zoom-out');
  for(const [stations,pose] of [[small,fit],[large,expanded]]){
    assert(near(pose.z/pose.minimum,1.5),'fit and zoom-out cap scale together');
    const chart=Object.assign(Object.create(MapView.prototype),{
      w,h,bounds:chartBounds(CITIES[0]),anchor:pose.anchor,minZoom:pose.minimum,cam:pose
    });
    for(const station of stations){
      const p=chart.screen(station);
      assert(p.x>10&&p.x<w-10&&p.y>top+8&&p.y<h-bottom-8,'fit shows every station outside the controls');
    }
    chart.zoomAt(w/2,h*pose.anchor[1],.01);
    assert(near(chart.cam.z,pose.minimum));
    const at=chart.screen(stations[0]);
    chart.pan(36,24);
    const moved=chart.screen(stations[0]);
    assert(near(moved.x-at.x,36)&&near(moved.y-at.y,24),'pan follows the pointer in screen space');
  }
}
