import assert from 'node:assert/strict';
import {mapSymbolScale,vehicleBodyScale,vehicleBody} from '../../src/network.mjs';
import {MapView,stationOpticalScale,trackStrokeWidth} from '../../src/map.mjs';
const world=()=>({s:{stations:[{id:0,x:0,y:0},{id:1,x:50,y:0},{id:2,x:1500,y:1500}]}});
const n=world(),normal=(p,z)=>MapView.prototype.stationRadius.call({},n,p,mapSymbolScale(z));
for(const zoom of [.18,.27,.5,.75,1,1.55,2,4.2]){
  const scale=mapSymbolScale(zoom),r=normal(n.s.stations[0],zoom);
  assert.equal(r,normal(n.s.stations[1],zoom));
  assert.equal(r,normal(n.s.stations[2],zoom));
  assert.equal(vehicleBodyScale(zoom),scale);
  assert(Math.abs(vehicleBody(0).length*scale/(r*2)-32.5/29)<1e-8);
  assert(Math.abs(trackStrokeWidth(scale)/(r*2)-5.7/29)<1e-8);
  assert(Math.abs(normal({hub:true},zoom)/r-18/14.5)<1e-8);
}
assert.equal(stationOpticalScale.length,10);
assert(stationOpticalScale.every(x=>x>=.95&&x<1.4));
// A square's bounding-box width must not match the circle diameter:
// its corners and unbroken outline give it more visual weight.
assert(.77*stationOpticalScale[2]<.92);
const squareArea=(1.54*stationOpticalScale[2])**2;
assert(squareArea/Math.PI>.96&&squareArea/Math.PI<1.05);
assert(Math.sqrt(3)*stationOpticalScale[1]>2);
console.log('PASS consistent station, rail and train ratios throughout zoom, with uniform normal stations and explicit interchange emphasis.');
