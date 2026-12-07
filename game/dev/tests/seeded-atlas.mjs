import assert from 'node:assert/strict';
import {cityGeography,LAND_LIMITS} from '../../src/geography.mjs';
import {CITIES,Network,wet,shoreClear} from '../../src/network.mjs';
import {regionalTerrain,regionTileBounds} from '../../src/terrain.mjs';

function inside(ring,x,y){
  let odd=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;
  }
  return odd;
}
const pointWet=(water,x,y)=>water.some(ring=>inside(ring,x,y));
const seeds=[0,7,23,123,73487,23994913];
const terrainStamp=(id,seed)=>Array.from({length:36},(_,i)=>
  regionalTerrain(id,i%6-3,Math.floor(i/6)+7,seed));
for(const city of CITIES){
  const legacy=cityGeography(city.id);
  assert.deepEqual(legacy,cityGeography(city.id,null),'old maps keep the exact authored shape');
  assert.equal(legacy.islands.length,0);
  assert.notDeepEqual(terrainStamp(city.id,11),terrainStamp(city.id,12));
  assert.deepEqual(terrainStamp(city.id,11),terrainStamp(city.id,11));
  let islandCount=0;
  for(const seed of seeds){
    const map=cityGeography(city.id,seed);
    assert.deepEqual(map,cityGeography(city.id,seed));
    assert.notDeepEqual(map.water,legacy.water);
    assert.deepEqual(map.waterSeams,legacy.waterSeams);
    assert.deepEqual(map.chart,LAND_LIMITS);
    for(const [x,y] of city.starting){
      assert(!pointWet(map.water,x,y),city.name+' authored opening must remain on dry land');
    }
    for(const ring of map.islands){
      assert(ring.length>=18);
      assert(ring.every(([x,y])=>Math.hypot(x,y)>480&&
        x>LAND_LIMITS.left&&x<LAND_LIMITS.right&&y>LAND_LIMITS.top&&y<LAND_LIMITS.bottom&&
        map.water.filter(poly=>inside(poly,x,y)).length===1),city.name+' isolated dry island fits one body');
      islandCount++;
    }
  }
  assert(islandCount>=seeds.length,city.name+' has useful seeded island sites');
}
const centerOf=ring=>ring.reduce(([x,y],[a,b])=>[x+a/ring.length,y+b/ring.length],[0,0]);
for(const city of CITIES){
  const game=new Network(city.id,'Standard',73487);
  assert.equal(game.s.terrainSeed,73487);
  assert(game.city.islands.length>0);
  assert(game.s.stations.every(p=>shoreClear(game.city,p)),city.name+' physical opening is clear');
  for(const island of game.city.islands){
    const [x,y]=centerOf(island);
    assert.equal(wet(game.city,x,y),false,'the simulation sees island land');
    assert.equal(wet({...game.city,islands:[]},x,y),true,'land is a hole in a real water body');
  }
  const reloaded=new Network(city.id,'Standard',1,JSON.parse(JSON.stringify(game.s)));
  assert.deepEqual(reloaded.city.water,game.city.water);
  assert.deepEqual(reloaded.city.islands,game.city.islands);
  assert.deepEqual(reloaded.s.stations,game.s.stations);
  const old=JSON.parse(JSON.stringify(game.s));delete old.terrainSeed;
  const legacy=new Network(city.id,'Standard',1,old);
  assert.equal(legacy.city.islands?.length??0,0);
  assert.deepEqual(legacy.city.water,CITIES[city.id].water,'existing runs keep the actual previous shoreline');
  const daily=new Network(city.id,'Daily',1);
  assert.equal(daily.s.terrainSeed,undefined);
}
const far=[27000,8000,126000,103000];
const ordinary=regionTileBounds(...far),coarse=regionTileBounds(...far,8);
const tiles=([l,t,r,b])=>(r-l+1)*(b-t+1);
assert(tiles(ordinary)>2500&&tiles(coarse)<1100,'coarse tiles cover distant geography within render budget');
const farParcels=Array.from({length:25},(_,i)=>regionalTerrain(4,coarse[0]+i%5,coarse[1]+Math.floor(i/5),23,8));
assert(farParcels.flat().length>0,'far coastline never falls back to empty foreground');
assert(farParcels.flat().every(({ring})=>ring.every(([x,y])=>Number.isFinite(x+y))));
console.log('PASS ten distinct atlas sheets, deterministic seeds, dry central openings, isolated islands and bounded far terrain.');
