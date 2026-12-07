import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const app=readFileSync(new URL('../../src/app.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../../../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../../../game/style.css',import.meta.url),'utf8');
assert.match(css,/#replace-service\s*\{[^}]*pointer-events:\s*auto/,'the modal must receive pointer events despite its parent');
const dialog=html.match(/<dialog id="replace-service"[\s\S]*?<\/dialog>/)?.[0];
assert(dialog?.includes('aria-labelledby="replace-title"'));
assert(dialog?.includes('aria-describedby="replace-description"'));
assert.match(dialog, /<form method="dialog"/);
assert.match(dialog, /value="cancel" autofocus/);
assert.match(dialog, /value="replace"/);
assert.doesNotMatch(app, /\bconfirm\(/);
const flow=app.slice(app.indexOf("const replacementDialog="),app.indexOf("  clearTimeout(transitionTimer);",app.indexOf("function begin(city")));
function fixture(game){
  const events=[];
  let onClose;
  const dialog={
    open:false,returnValue:'',
    addEventListener(type,fn){assert.equal(type,'close');onClose=fn;},
    showModal(){this.open=true;events.push('open');},
    dismiss(value){this.open=false;if(value)this.returnValue=value;onClose();}
  };
  const ctx={
    $:id=>({'replace-service':dialog,'start':{focus:()=>events.push('focus')},'replace-current':{}})[id],
    progress:()=>events.push('progress'),
    game,screen:'atlas',strings:{Standard:'Standard'},RULES_VERSION:22,
    started:(...options)=>events.push(options),
  };
  runInNewContext(flow+'started(city,mode,seed,challenge,challengeRules);}',ctx);
  return {dialog,events,begin:ctx.begin};
}
for(const mode of ['Standard','Daily']){
  const saved={city:{name:'Vellum'},s:{mode:'Standard',failed:null,routes:[]}};
  const f=fixture(saved);
  f.begin(3,mode,true,123,'challenge',5);
  assert.deepEqual(f.events,['open']);
  f.dialog.dismiss(); // Escape leaves the default cancel result.
  assert.deepEqual(f.events,['open','focus']);
  f.begin(3,mode,true,123,'challenge',5);
  f.dialog.dismiss('cancel');
  assert.deepEqual(f.events,['open','focus','open','focus']);
  f.begin(3,mode,true,123,'challenge',5);
  f.dialog.dismiss('replace');
  assert.deepEqual(f.events.slice(-2),['progress',[3,mode,123,'challenge',5]]);
}
const finished=fixture({s:{failed:4}});
finished.begin(3,'Standard',false);
assert.deepEqual(finished.events,[[3,'Standard',null,null,22]]);
const first=fixture(null);
first.begin(3,'Standard');
assert.deepEqual(first.events,[[3,'Standard',null,null,22]]);
