import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {EN,DE} from '../../src/ui.mjs';
import {EXPRESS_SPEED} from '../../src/track-speed.mjs';

const app=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
const apply=app.slice(app.indexOf('function applyStock('),app.indexOf('function placeStation('));
const tip=app.slice(app.indexOf('function stockTip('),app.indexOf('function mapOptions('));
const events=[];
const ctx={armed:'express',strings:EN,game:{s:{stock:{express:0}},expressFleet:()=>0,canOfferExpress:()=>false,addTrain:()=>false},targetFor:()=>null,
  isEngineStock:()=>true,reject:v=>events.push(v),save:()=>events.push('saved')};
runInNewContext(apply+tip,ctx);
assert.match(ctx.stockTip('express'),/4×.*15 stations/);
assert.match(ctx.stockTip('cross'),/One permit per crossing/);
assert.match(DE.stockTips.cross,/Eine Genehmigung pro Querung/);
assert.equal(EXPRESS_SPEED,4);
ctx.applyStock('express',{},{touch:true});
assert.equal(ctx.armed,null,'empty land clears stock selection');
assert.deepEqual(events,[]);
ctx.armed='express';
ctx.applyStock('express',{},{touch:true,dropError:'full'});
assert.equal(ctx.armed,null,'an invalid line clears stock selection');
assert.deepEqual(events,['full']);
