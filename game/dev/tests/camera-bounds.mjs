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

// Seams bend visibly before the edge of a wide overview. They must not
// introduce bow-tie polygons (or overlap another shore in the same chart).
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<-1e-10&&cross(c,d,a)*cross(c,d,b)<-1e-10;
for(const c of CITIES){
  assert(c.chart.right-c.chart.left>=6300&&c.chart.bottom-c.chart.top>=4500);
  const remote=c.rawWater.filter(poly=>poly.every(([x,y])=>Math.abs(x)<3150&&Math.abs(y)<2250)
    &&poly.every(([x,y])=>Math.hypot(x,y)>1300));
  assert(remote.length>=3,c.name+' lacks navigable outer lakes');
  for(const [axis,seam] of c.waterSeams){
    if(axis===1&&c.id!==8)continue; // open ocean, not a river bank
    const points=displayWater(c).flat().filter(p=>(p[axis]-seam)*Math.sign(seam)>100&&
      (p[axis]-seam)*Math.sign(seam)<5500&&Math.abs(p[1-axis])<2700);
    assert(points.length>=8,c.name+' extends an unbroken straight shore at overview zoom');
  }
  for(const bank of [c.water,displayWater(c),detailedWater(c)]){
    const edges=bank.flatMap((poly,i)=>poly.map((a,j)=>[a,poly[(j+1)%poly.length],i,j,poly.length]));
    edges.forEach(([a,b,i,j,len],k)=>{
      for(let n=k+1;n<edges.length;n++){
        const [p,q,h,m]=edges[n];
        if(i===h&&(Math.abs(j-m)<=1||Math.abs(j-m)===len-1))continue;
        assert(!intersects(a,b,p,q),c.name+' got intersecting shores');
      }
    });
  }
}
console.log('PASS 10 expanded navigable charts with curved outer waterways and no shoreline intersections.');
