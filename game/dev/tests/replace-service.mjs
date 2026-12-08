import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {EN,DE} from '../../src/ui.mjs';

const app=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../../../index.html',import.meta.url),'utf8');
assert.match(html, /id="start" data-t="start">Start new service<\/button>/);
assert.doesNotMatch(html, /replace-service/);
assert.equal(EN.start,'Start new service');
assert.equal(DE.start,'Neuen Betrieb starten');

const begin=app.slice(app.indexOf('function begin('),app.indexOf('function renderReward('));
const handlers=app.slice(app.indexOf("$('start').onclick"),app.indexOf("$('freeplay').onclick"));
for(const original of [null,{city:1,mode:'Standard',failed:null},{city:1,mode:'Daily',failed:2,seed:123,challenge:'today',challengeRules:22}]){
  const events=[],buttons={},profile={records:1};
  const ctx={
    $:id=>buttons[id]??={},
    progress:()=>events.push(['progress',ctx.game?.s??null]),
    Network:class {constructor(city,mode,seed){this.s={city,mode,seed,failed:null};}},
    game:original?{s:original}:null,profile,
    RULES_VERSION:22,debugging:false,transitionTimer:null,clearTimeout(){},
    freshCitySeed:()=>456,dailyScenario:()=>({city:5,day:'today',seed:123}),
    view:{frame(){}},cityPick:3,modePick:'Standard',
    show:id=>events.push(id),uiSound(){},save:()=>events.push(['saved',ctx.game.s])
  };
  runInNewContext(begin+handlers,ctx);
  if(original?.failed===2){
    buttons.retry.onclick();
    assert.equal(ctx.game.s.seed,123);
    assert.equal(ctx.game.s.challenge,'today');
  }
  ctx.game=original?{s:original}:null;
  events.length=0;
  if(original){
    buttons.resume.onclick();
    assert.equal(ctx.game.s,original);
    assert.deepEqual(events,[original.failed===null?'game':'results']);
  }
  for(const mode of ['Standard','Daily']){
    ctx.game=original?{s:original}:null;
    ctx.modePick=mode;
    events.length=0;
    buttons.start.onclick();
    assert.deepEqual(events,[['progress',original],'game',['saved',ctx.game.s]]);
    assert.notEqual(ctx.game.s,original);
    assert.equal(ctx.game.s.city,mode==='Daily'?5:3);
    assert.equal(ctx.game.s.mode,mode);
    assert.equal(ctx.profile,profile);
  }
}
