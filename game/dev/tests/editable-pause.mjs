import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const app=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../../../index.html',import.meta.url),'utf8');
assert.doesNotMatch(html,/<section id="(?:pause|help)"/);
const calls=[];
const c={game:{s:{paused:false,speed:2}},screen:'game',performance:{now:()=>7},document:{hidden:false},
  simulationClock:{account:(...a)=>calls.push(a),reset:()=>{}},simRate:n=>n,
  uiSound(){},progress(){},save(){},show:id=>{c.screen=id;}};
runInNewContext(app.slice(app.indexOf('function mainMenu()'),app.indexOf("for(const button of all('[data-speed]'))")),c);
c.speed(0);assert.equal(c.screen,'game');assert.equal(c.game.s.paused,true);assert.equal(c.game.s.speed,2);assert.deepEqual(calls,[[7,2]]);
c.speed(0);assert.equal(c.game.s.paused,false);assert.equal(c.game.s.speed,2);
c.mainMenu();assert.equal(c.screen,'home');
